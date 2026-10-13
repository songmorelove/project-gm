// Fixed validation database. There is deliberately no commit option.
// Nested writer COMMIT releases a savepoint; outer transaction ALWAYS rolls back.
import assert from 'node:assert/strict';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {loadNextBatchRehearsal} from '../scripts/prepare-next-batch-rehearsal.mjs';
import {publishCombinedMatch,reconcileCombinedMatch} from '../application/combined-match-writer.server.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {prepareNextPublicationCandidate} from '../scripts/prepare-next-publication-candidate.mjs';
import {prepareExpansionCandidate,loadExpansionCandidateEvidence} from '../scripts/prepare-expansion-candidate.mjs';
import {auditExpansionReferences} from './pipe03-expansion-reference-audit.mjs';
import {checkExpansionPreflight} from './pipe03-expansion-preflight.mjs';

const args=process.argv.slice(2);
assert.ok(args.length===0||(args.length===1&&['--candidate','--expansion-candidate'].includes(args[0])),'Unknown option; this runner never commits');
const expansion=args[0]==='--expansion-candidate'?loadExpansionCandidateEvidence():null;
const batch=expansion?null:loadNextBatchRehearsal(),c=createValidationClient(),observer=createValidationClient();
const candidate=expansion?prepareExpansionCandidate(expansion):args[0]==='--candidate'?prepareNextPublicationCandidate(batch):null;
const inputs=candidate?.inputs??batch.inputs,expectedPerformances=expansion?80:70;
const checks=[],receipts=[];
let snapshotSql;
const state=async client=>(await client.query(snapshotSql)).rows;
const nested={async query(sql,args){
 if(sql==='BEGIN'||sql==='BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')return c.query('SAVEPOINT next_batch_writer');
 if(sql==='COMMIT')return c.query('RELEASE SAVEPOINT next_batch_writer');
 if(sql==='ROLLBACK'){await c.query('ROLLBACK TO SAVEPOINT next_batch_writer');return c.query('RELEASE SAVEPOINT next_batch_writer');}
 return c.query(sql,args);
}};
try{
 await c.connect();await observer.connect();
 if(expansion){
  const fresh=await auditExpansionReferences(observer,candidate.manifest.events.map(e=>e.eventId));
  checkExpansionPreflight(candidate,fresh);
  checks.push('fresh read-only canonical/player snapshot and proposed/provider/report collision preflight passed immediately before rehearsal');
 }
 const tables=(await c.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'project_gm_%' ORDER BY tablename")).rows;
 snapshotSql=tables.map(({tablename:t})=>{assert.match(t,/^project_gm_[a-z0-9_]+$/);return `SELECT '${t}' name,count(*)::text count,md5(coalesce(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) digest FROM public.${t} t`;}).join(' UNION ALL ')+' ORDER BY name';
 await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
 await c.query("SET LOCAL idle_in_transaction_session_timeout='60s'");
 const before=await state(c);
 if(!expansion)for(const t of ['project_gm_competition_events','project_gm_competition_event_revisions','project_gm_event_report_links','project_gm_edition_audiences','project_gm_club_event_links'])assert.equal(before.find(r=>r.name===t)?.count,'0','Empty event foundation required');
 const players=expansion?(await c.query('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players WHERE id=ANY($1::text[]) ORDER BY id',[expansion.snapshot.scope.playerIds])).rows:
  (await c.query('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players ORDER BY id')).rows;
 assert.deepEqual(players,expansion?expansion.snapshot.players:batch.playerSnapshot.rows,'Canonical player evidence changed; review again');
 if(!expansion){
 const fixtures=(await c.query(`SELECT id,competition_season_id,home_club_id,away_club_id,to_char(kickoff_at at time zone 'Asia/Bangkok','YYYY-MM-DD') date,to_char(kickoff_at at time zone 'Asia/Bangkok','HH24:MI:SS') kickoff,venue_name,status,home_score,away_score FROM public.project_gm_matches WHERE id=ANY($1::text[]) ORDER BY id`,[batch.canonicalSnapshot.fixtures.map(f=>f.id)])).rows;
 assert.deepEqual(fixtures,batch.canonicalSnapshot.fixtures,'Canonical fixture evidence changed; review again');
 checks.push('fresh 75-player and four-private-fixture snapshots equal reviewed evidence');
 }else checks.push('42 reviewed players unchanged inside write rehearsal; private fixtures are not mapped or modified');
 for(const input of inputs){
  assert.match(input.eventPublication.event.id,expansion?/^EVT_PIPE03_20261005_000[1-4]$/:candidate?/^EVT_PIPE03_20260930_000[1-4]$/:/^EVT_REHEARSAL_NEXT4_\d+$/);
  const initial=await state(c),dry=await publishCombinedMatch(nested,input);
  assert.equal(dry.status,'DRY_RUN',JSON.stringify(dry));assert.deepEqual(await state(c),initial);
  const totalWrites=dry.receipt.performanceCount+4;
  for(const failAt of [1,2,3,4,totalWrites]){
   let writes=0;const failing={async query(sql,args){const result=await nested.query(sql,args);if(/^(INSERT|UPDATE)/.test(sql)&&++writes===failAt)throw Error('INJECTED_NEXT_BATCH_FAILURE');return result;}};
   await assert.rejects(publishCombinedMatch(failing,input,{dryRun:false}),/INJECTED_NEXT_BATCH_FAILURE/);
   assert.deepEqual(await state(c),initial);
  }
  const result=await publishCombinedMatch(nested,input,{dryRun:false});
  assert.equal(result.status,'PUBLISHED',JSON.stringify(result));receipts.push(result.receipt);
  assert.equal((await reconcileCombinedMatch(nested,result.receipt)).status,'COMMITTED');
  const applied=await state(c);assert.equal((await publishCombinedMatch(nested,input,{dryRun:false})).status,'NO_CHANGE');assert.deepEqual(await state(c),applied);
  const records=(await c.query('SELECT performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=1 ORDER BY player_id',[result.receipt.sourceReference])).rows;
  assert.equal(records.length,result.receipt.performanceCount);
  assert.ok(records.every(({performance:p})=>p.minutes===null&&p.assists===null&&p.rating==null),'Unknown stats must remain unknown');
  assert.equal((await observer.query('SELECT count(*)::int n FROM public.project_gm_competition_events WHERE id=$1',[input.eventPublication.event.id])).rows[0].n,0);
 }
 checks.push('four real report payloads: default dry-run, 20 injected write failures, exact receipt, no-op replay and observer isolation passed');
 assert.equal(receipts.reduce((n,r)=>n+r.performanceCount,0),expectedPerformances);
 const changed=await state(c),allowed=new Set(['project_gm_competition_events','project_gm_competition_event_revisions','project_gm_public_match_revisions','project_gm_public_match_performances','project_gm_event_report_links']);
 for(const row of before)if(!allowed.has(row.name))assert.deepEqual(changed.find(v=>v.name===row.name),row,'Unrelated table changed: '+row.name);
 const deltas=Object.fromEntries([...allowed].map(name=>[name,Number(changed.find(v=>v.name===name).count)-Number(before.find(v=>v.name===name).count)]));
 assert.deepEqual(deltas,{project_gm_competition_events:4,project_gm_competition_event_revisions:4,project_gm_public_match_revisions:4,project_gm_public_match_performances:expectedPerformances,project_gm_event_report_links:4});
 checks.push(`exact in-transaction delta 4 events / 4 revisions / 4 reports / ${expectedPerformances} performances / 4 links; all other tables unchanged`);
 await c.query('SAVEPOINT next_batch_permissions');
 const member=(await c.query("SELECT m.auth_user_id FROM public.project_gm_club_memberships m JOIN public.project_gm_users u ON u.auth_user_id=m.auth_user_id JOIN public.project_gm_role_assignments a ON a.membership_id=m.id JOIN public.project_gm_role_permissions p ON p.role_id=a.role_id WHERE m.club_id=$1 AND m.status='active' AND u.is_active AND p.permission_code='fixtures:read' LIMIT 1",['CLB_POLICE_TERO'])).rows[0];assert.ok(member);
 await c.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[member.auth_user_id]);await c.query('SET LOCAL ROLE authenticated');
 const references=receipts.map(r=>r.sourceReference);
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_revisions WHERE source_reference=ANY($1::text[]) AND published',[references])).rows[0].n,4);
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_performances WHERE source_reference=ANY($1::text[])',[references])).rows[0].n,expectedPerformances);
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_competition_events')).rows[0].n,0);
 await c.query('RESET ROLE');await c.query("SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true)");await c.query('SET LOCAL ROLE authenticated');
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_revisions WHERE source_reference=ANY($1::text[])',[references])).rows[0].n,0);
 assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_performances WHERE source_reference=ANY($1::text[])',[references])).rows[0].n,0);
 await c.query('ROLLBACK TO SAVEPOINT next_batch_permissions');await c.query('RELEASE SAVEPOINT next_batch_permissions');
 checks.push(`existing authorized reader sees four reports/${expectedPerformances} histories; unrelated user sees none; no event audience granted`);
 await c.query('ROLLBACK');
 assert.deepEqual(await state(observer),before,'Post-rollback tables differ; investigate concurrent work or failed rollback');
 for(const receipt of receipts)assert.equal((await reconcileCombinedMatch(observer,receipt)).status,'NOT_OBSERVED');
 console.log(JSON.stringify({status:'PASSED_ROLLBACK_ONLY',candidateManifestHash:candidate?.manifestHash??null,durableWrites:0,tablesUnchanged:before.length,stateFingerprint:fingerprint(before),checks,deltas,summary:expansion?candidate.manifest.delta:batch.summary},null,2));
}finally{
 await c.query('ROLLBACK').catch(()=>{});await observer.query('ROLLBACK').catch(()=>{});
 await c.end();await observer.end();
}
