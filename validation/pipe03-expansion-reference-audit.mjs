// Bounded read-only validation snapshot. No write mode or credential output.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {loadExpansionSelectionReview} from '../scripts/review-expansion-selections.mjs';
import {loadExpansionExportLinks} from '../scripts/check-expansion-export-links.mjs';

const editionId='CPS_ENG008_001';
const clubIds=['CLB_ENG008_002','CLB_ENG008_013','CLB_ENG008_015','CLB_ENG008_016','CLB_ENG008_017'];
function expansionScope(proposedEventIds){
 if(!Array.isArray(proposedEventIds)||![0,4].includes(proposedEventIds.length)||new Set(proposedEventIds).size!==proposedEventIds.length||
   proposedEventIds.some(id=>typeof id!=='string'||!/^EVT_PIPE03_20261005_000[1-4]$/.test(id)))throw Error('PROPOSED_EVENT_SCOPE');
 const review=loadExpansionSelectionReview(),exports=loadExpansionExportLinks();
 const playerIds=[...new Set(review.bindings.map(b=>b.canonicalPlayerId))].sort();
 const providerKeys=exports.entries.map(e=>e.providerMatchKey);
 const scopes=exports.entries.map(e=>JSON.stringify(['thaileague','2026/27',226,e.sourceMatchNumber]));
 return {editionId,clubIds,playerIds,providerKeys,sourceReferences:scopes,proposedEventIds};
}
// SELECT-only helper for an already-owned transaction. Does not BEGIN, COMMIT,
// assert read-only mode, or label a write transaction as a read-only audit.
export async function readExpansionReferenceRows(client,proposedEventIds=[]){
 const scope=expansionScope(proposedEventIds);
 const {playerIds,providerKeys,sourceReferences:scopes}=scope;
 const clubs=(await client.query(`SELECT c.id,c.name,d.official_name,d.evidence_id FROM public.project_gm_clubs c
   LEFT JOIN public.project_gm_club_details d ON d.club_id=c.id WHERE c.id=ANY($1::text[]) ORDER BY c.id`,[clubIds])).rows;
  const aliases=(await client.query(`SELECT club_id,name,locale,provider_namespace,source_entity_id,evidence_id
   FROM public.project_gm_club_aliases WHERE club_id=ANY($1::text[]) ORDER BY club_id,locale,name`,[clubIds])).rows;
  const editions=(await client.query(`SELECT d.edition_id,d.competition_id,d.football_season_id,d.sponsored_name,d.evidence_id,s.label,s.start_year,s.end_year
   FROM public.project_gm_competition_edition_details d JOIN public.project_gm_football_seasons s ON s.id=d.football_season_id
   WHERE d.edition_id=$1`,[editionId])).rows;
  const participants=(await client.query(`SELECT p.competition_season_id,p.club_id,p.source_record_id,e.evidence_id
   FROM public.project_gm_competition_participants p LEFT JOIN public.project_gm_participant_evidence e
   ON e.edition_id=p.competition_season_id AND e.club_id=p.club_id
   WHERE p.competition_season_id=$1 AND p.club_id=ANY($2::text[]) ORDER BY p.club_id`,[editionId,clubIds])).rows;
  const evidenceIds=[...new Set([...clubs,...aliases,...editions,...participants].map(r=>r.evidence_id).filter(Boolean))].sort();
  const evidence=(await client.query(`SELECT id,source_record_id,source_entity_id,reference,category,verification
   FROM public.project_gm_foundation_evidence WHERE id=ANY($1::text[]) ORDER BY id`,[evidenceIds])).rows;
  const players=(await client.query('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players WHERE id=ANY($1::text[]) ORDER BY id',[playerIds])).rows;
  const events=(await client.query(`SELECT id,edition_id,provider_namespace,provider_event_key,home_club_id,away_club_id,published
   FROM public.project_gm_competition_events WHERE (provider_namespace=$1 AND edition_id=$2 AND provider_event_key=ANY($3::text[])) OR id=ANY($4::text[]) ORDER BY id`,['thaileague',editionId,providerKeys,proposedEventIds])).rows;
  const revisions=(await client.query(`SELECT event_id,revision,published,content_sha256
   FROM public.project_gm_competition_event_revisions WHERE event_id=ANY($1::text[]) ORDER BY event_id,revision`,[events.map(e=>e.id)])).rows;
  const reports=(await client.query(`SELECT source_reference,revision,published,reader_club_id,report_hash
   FROM public.project_gm_public_match_revisions WHERE source_reference=ANY($1::text[]) ORDER BY source_reference,revision`,[scopes])).rows;
  const performances=(await client.query(`SELECT source_reference,revision,count(*)::int AS count
   FROM public.project_gm_public_match_performances WHERE source_reference=ANY($1::text[]) GROUP BY source_reference,revision ORDER BY source_reference,revision`,[scopes])).rows;
  const links=(await client.query(`SELECT source_reference,report_revision,event_id,event_revision
   FROM public.project_gm_event_report_links WHERE source_reference=ANY($1::text[]) OR event_id=ANY($2::text[]) ORDER BY source_reference,report_revision`,[scopes,events.map(e=>e.id)])).rows;
  const audiences=(await client.query(`SELECT edition_id,reader_club_id,active FROM public.project_gm_edition_audiences
   WHERE edition_id=$1 AND reader_club_id=$2`,[editionId,'CLB_POLICE_TERO'])).rows;
  const data={clubs,aliases,editions,participants,evidence,players,events,revisions,reports,performances,links,audiences};
  return {scope,fingerprint:fingerprint(data),...data};
}
export async function auditExpansionReferences(client,proposedEventIds=[]){
 expansionScope(proposedEventIds);
 let begun=false;
 try{
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');begun=true;
  await client.query("SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'");
  const meta=(await client.query("SELECT current_timestamp::text AS observed_at,current_setting('transaction_read_only') AS read_only")).rows[0];
  if(meta?.read_only!=='on')throw Error('READ_ONLY_TRANSACTION_REQUIRED');
  const snapshot=await readExpansionReferenceRows(client,proposedEventIds);
  await client.query('ROLLBACK');begun=false;
  return {status:'READ_ONLY_EXPANSION_REFERENCE_SNAPSHOT',canImport:false,writesPerformed:0,
   target:'fkfzuvuiqlvioamcnyqe',observedAt:meta.observed_at,readOnly:true,
   ...snapshot};
 }finally{if(begun)await client.query('ROLLBACK');}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const client=createValidationClient();
 try{await client.connect();console.log(JSON.stringify(await auditExpansionReferences(client),null,2));}
 catch(e){console.error(JSON.stringify({status:'AUDIT_FAILED',code:e.code??null,message:e.message}));process.exitCode=1;}
 finally{await client.end();}
}
