// Exact post-commit verification; replay is dry-run and must be NO_CHANGE.
import assert from 'node:assert/strict';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {prepareNextPublicationCandidate} from '../scripts/prepare-next-publication-candidate.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {publishCombinedMatch,reconcileCombinedMatch} from '../application/combined-match-writer.server.mjs';
import {loadNextBatchRehearsal} from '../scripts/prepare-next-batch-rehearsal.mjs';
import {prepareExpansionCandidate,loadExpansionCandidateEvidence} from '../scripts/prepare-expansion-candidate.mjs';

const args=process.argv.slice(2);
assert.ok(args.length===0||(args.length===1&&args[0]==='--expansion-candidate'),'UNKNOWN_READBACK_OPTION');
const expansion=args[0]==='--expansion-candidate'?loadExpansionCandidateEvidence():null;
const batch=expansion?null:loadNextBatchRehearsal(),candidate=expansion?prepareExpansionCandidate(expansion):prepareNextPublicationCandidate(batch),c=createValidationClient();
const performanceCount=expansion?80:70;
const results=[];
try{
 await c.connect();
 for(const input of candidate.inputs){
  const prepared=prepareCombinedMatchPublication(input,undefined,(expansion?expansion.snapshot.players:batch.playerSnapshot.rows).map(p=>p.id));
  assert.equal(prepared.status,'READY');
  const p=prepared.command;
  const receipt={event:p.event,eventRevision:1,eventHash:p.eventHash,sourceReference:p.sourceReference,
   reportRevision:1,reportHash:p.reportHash,readerClubId:p.readerClubId,performanceHash:p.performanceHash,
   performanceCount:p.performances.length,linkReviewReference:p.mapping.reviewReference,reusedReport:false};
  assert.equal((await reconcileCombinedMatch(c,receipt)).status,'COMMITTED');
  assert.equal((await publishCombinedMatch(c,input)).status,'NO_CHANGE');
  results.push({eventId:p.event.id,performances:p.performances.length,replay:'NO_CHANGE'});
 }
 await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const member=(await c.query("SELECT m.auth_user_id FROM public.project_gm_club_memberships m JOIN public.project_gm_users u ON u.auth_user_id=m.auth_user_id JOIN public.project_gm_role_assignments a ON a.membership_id=m.id JOIN public.project_gm_role_permissions p ON p.role_id=a.role_id WHERE m.club_id=$1 AND m.status='active' AND u.is_active AND p.permission_code='fixtures:read' LIMIT 1",['CLB_POLICE_TERO'])).rows[0];
 assert.ok(member);
 const scopes=candidate.manifest.events.map(e=>e.sourceReference);
 await c.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[member.auth_user_id]);
 await c.query('SET LOCAL ROLE authenticated');
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_performances WHERE source_reference=ANY($1::text[])',[scopes])).rows[0].n,performanceCount);
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_revisions WHERE source_reference=ANY($1::text[]) AND published',[scopes])).rows[0].n,4);
 await c.query('RESET ROLE');
 await c.query("SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true)");
 await c.query('SET LOCAL ROLE authenticated');
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_performances WHERE source_reference=ANY($1::text[])',[scopes])).rows[0].n,0);
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_revisions WHERE source_reference=ANY($1::text[])',[scopes])).rows[0].n,0);
 await c.query('ROLLBACK');
 console.log(JSON.stringify({status:'PASSED_COMMITTED_READBACK',manifestHash:candidate.manifestHash,results,
  observedAt:new Date().toISOString(),authorizedPerformanceCount:performanceCount,authorizedReportCount:4,unrelatedUserPerformanceCount:0,unrelatedUserReportCount:0,newWrites:0},null,2));
}finally{await c.query('ROLLBACK').catch(()=>{});await c.end();}
