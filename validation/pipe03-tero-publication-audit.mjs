// SELECT-only observation of an existing publication; never a commit receipt.
// No writer, replay, import, audience change or registration claim.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {prepareCombinedMatchPublication,performanceSetHash} from '../application/combined-match-publication.mjs';
import {eventIdentityFromRow,eventFactsFromRow} from '../application/competition-event-writer.server.mjs';
import {loadNextBatchRehearsal} from '../scripts/prepare-next-batch-rehearsal.mjs';
import {prepareNextPublicationCandidate} from '../scripts/prepare-next-publication-candidate.mjs';
import {previewTeroRosterReview} from '../scripts/preview-reviewed-roster-registry.mjs';

export const teroPublicationManifestHash='0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a';
export function loadTeroPublicationAuditExpectations(){
 const batch=loadNextBatchRehearsal(),candidate=prepareNextPublicationCandidate(batch),packet=previewTeroRosterReview();
 if(candidate.manifestHash!==teroPublicationManifestHash)throw Error('TERO_PUBLICATION_REFERENCE_DRIFT');
 const commands=candidate.inputs.map(input=>{
  const prepared=prepareCombinedMatchPublication(input,undefined,batch.playerSnapshot.rows.map(p=>p.id));
  if(prepared.status!=='READY')throw Error('TERO_PUBLICATION_PREPARATION_FAILED');
  return prepared.command;
 });
 const players=packet.rows.filter(r=>r.candidate).map(r=>{
  const player=batch.playerSnapshot.rows.find(p=>p.id===r.candidate.candidateCanonicalPlayerId);
  if(!player||player.date_of_birth!==r.candidate.baselineDateOfBirth)throw Error('TERO_CANONICAL_REFERENCE_DRIFT');
  return player;
 }).sort((a,b)=>a.id.localeCompare(b.id));
 return {projectRef:candidate.manifest.projectRef,manifestHash:candidate.manifestHash,packetHash:packet.evidenceHash,commands,players};
}

export function verifyTeroPublicationObservation(expected,observation){
 const issues=[],events=[];
 const requireFact=(ok,issue)=>{if(!ok)issues.push(issue);};
 for(const c of expected.commands){
  const roots=observation.events.filter(e=>e.id===c.event.id),revisions=observation.revisions.filter(e=>e.event_id===c.event.id);
  const reports=observation.reports.filter(r=>r.source_reference===c.sourceReference);
  const links=observation.links.filter(l=>l.event_id===c.event.id||l.source_reference===c.sourceReference);
  const es=revisions.filter(e=>e.revision===c.eventRevision),rs=reports.filter(r=>r.revision===c.reportRevision);
  const ps=observation.performances.filter(p=>p.source_reference===c.sourceReference&&p.revision===c.reportRevision);
  const e=es[0],r=rs[0],prefix=c.event.id+':';
  requireFact(roots.length===1&&fingerprint(eventIdentityFromRow(roots[0]))===fingerprint(c.event),prefix+'EVENT_IDENTITY');
  requireFact(es.length===1&&e.content_sha256===c.eventHash&&fingerprint(eventFactsFromRow(e))===c.eventHash,prefix+'EVENT_FACTS');
  requireFact(rs.length===1&&r.report_hash===c.reportHash&&fingerprint(r.report)===c.reportHash&&r.reader_club_id===c.readerClubId,prefix+'REPORT');
  requireFact(roots[0]?.published===true&&e?.published===true&&revisions.filter(v=>v.published).length===1&&revisions.every(v=>v.revision<=c.eventRevision),prefix+'EVENT_NOT_CURRENT');
  requireFact(r?.published===true&&reports.filter(v=>v.published).length===1&&reports.every(v=>v.revision<=c.reportRevision),prefix+'REPORT_NOT_CURRENT');
  requireFact(links.length===1&&links[0].event_id===c.event.id&&links[0].event_revision===c.eventRevision&&links[0].source_reference===c.sourceReference&&links[0].report_revision===c.reportRevision&&links[0].review_reference===c.mapping.reviewReference,prefix+'LINK');
  requireFact(ps.length===c.performances.length&&new Set(ps.map(p=>p.player_id)).size===ps.length&&ps.every(p=>p.player_id===p.performance?.canonicalPlayerId&&p.performance.fixtureReference===c.sourceReference&&p.performance.revision===c.reportRevision)&&performanceSetHash(ps.map(p=>p.performance))===c.performanceHash,prefix+'PERFORMANCES');
  events.push({eventId:c.event.id,sourceReference:c.sourceReference,eventRevision:c.eventRevision,reportRevision:c.reportRevision,
   eventHash:c.eventHash,reportHash:c.reportHash,performanceHash:c.performanceHash,performanceCount:c.performances.length,
   canonicalPlayerIds:c.performances.map(p=>p.canonicalPlayerId).sort()});
 }
 requireFact(observation.events.length===expected.commands.length,'EVENT_SCOPE');
 requireFact(fingerprint([...observation.players].sort((a,b)=>a.id.localeCompare(b.id)))===fingerprint(expected.players),'CANONICAL_PLAYERS');
 return {status:issues.length?'CONFLICT':'EXISTING_PUBLICATION_VERIFIED',issues,
  projectRef:expected.projectRef,manifestHash:expected.manifestHash,rosterPacketHash:expected.packetHash,
  historicalPayloadsMatch:issues.every(i=>i.endsWith('NOT_CURRENT')),currentPublicationVerified:issues.length===0,
  events,canonicalPlayers:expected.players,canonicalPlayersHash:fingerprint(expected.players),databaseWrites:0,mode:'SELECT_ONLY'};
}

export async function readTeroPublicationAudit(client,expected=loadTeroPublicationAuditExpectations()){
 const ids=expected.commands.map(c=>c.event.id),refs=expected.commands.map(c=>c.sourceReference),first=expected.commands[0].event;
 await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 try{
  await client.query("SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'");
  const read=async(sql,params)=>(await client.query(sql,params)).rows;
  const events=await read(`SELECT id,edition_id,provider_namespace,provider_event_key,home_club_id,away_club_id,published,review_reference,evidence_sha256
   FROM public.project_gm_competition_events WHERE id=ANY($1::text[]) OR (provider_namespace=$2 AND edition_id=$3 AND provider_event_key=ANY($4::text[]))`,
   [ids,first.providerNamespace,first.editionId,expected.commands.map(c=>c.event.providerEventKey)]);
  const revisions=await read(`SELECT event_id,revision,published,to_char(local_date,'YYYY-MM-DD') local_date,
   to_char(kickoff_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') kickoff_at,
   venue_name,status,home_score,away_score,content_sha256 FROM public.project_gm_competition_event_revisions WHERE event_id=ANY($1::text[]) ORDER BY event_id,revision`,[ids]);
  const reports=await read('SELECT source_reference,revision,published,reader_club_id,report_hash,report FROM public.project_gm_public_match_revisions WHERE source_reference=ANY($1::text[]) ORDER BY source_reference,revision',[refs]);
  const links=await read('SELECT event_id,event_revision,source_reference,report_revision,review_reference FROM public.project_gm_event_report_links WHERE event_id=ANY($1::text[]) OR source_reference=ANY($2::text[])',[ids,refs]);
  const performances=await read('SELECT source_reference,revision,player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=ANY($1::text[]) ORDER BY source_reference,revision,player_id',[refs]);
  const players=await read('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players WHERE id=ANY($1::text[]) ORDER BY id',[expected.players.map(p=>p.id)]);
  const result=verifyTeroPublicationObservation(expected,{events,revisions,reports,links,performances,players});
  await client.query('ROLLBACK');
  return {...result,observedAt:new Date().toISOString()};
 }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==2)throw Error('NO_WRITE_OR_REPLAY_OPTIONS_SUPPORTED');
 const {createValidationClient}=await import('./pipe03-validation-client.mjs');
 const client=createValidationClient();
 try{
  await client.connect();
  const result=await readTeroPublicationAudit(client);
  console.log(JSON.stringify(result,null,2));
  if(result.status!=='EXISTING_PUBLICATION_VERIFIED')process.exitCode=1;
 }
 catch(error){console.error(JSON.stringify({status:'AUDIT_FAILED',code:error.code??'READBACK_ERROR'}));process.exitCode=1;}
 finally{await client.end();}
}
