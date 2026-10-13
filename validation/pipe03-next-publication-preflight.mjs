// Read-only live check. No write mode, no credentials or private records in output.
import assert from 'node:assert/strict';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {readNextCanonicalReferences} from './pipe03-next-canonical-reference-audit.mjs';
import {prepareNextPublicationCandidate} from '../scripts/prepare-next-publication-candidate.mjs';
import {fingerprint} from '../application/ingestion.mjs';

const candidate=prepareNextPublicationCandidate(),client=createValidationClient();
try{
 await client.connect();
 await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 await client.query("SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'");
 const references=await readNextCanonicalReferences(client);
 assert.equal(references.fingerprint,candidate.manifest.canonicalSnapshotHash,'CANONICAL_REFERENCE_DRIFT');
 const players=(await client.query('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players ORDER BY id')).rows;
 assert.equal(fingerprint(players),candidate.manifest.playerSnapshotHash,'PLAYER_REFERENCE_DRIFT');
 const ids=candidate.manifest.events.map(e=>e.eventId),keys=candidate.manifest.events.map(e=>e.providerKey);
 const conflicts=(await client.query(`SELECT id FROM public.project_gm_competition_events
 WHERE id=ANY($1::text[]) OR (provider_namespace=$2 AND edition_id=$3 AND provider_event_key=ANY($4::text[]))`,
 [ids,'thaileague',candidate.inputs[0].eventPublication.event.editionId,keys])).rows;
 assert.equal(conflicts.length,0,'EVENT_ALREADY_PRESENT_RECONCILE_BEFORE_WRITING');
 const scopes=candidate.manifest.events.map(e=>e.sourceReference);
 for(const table of ['project_gm_public_match_revisions','project_gm_public_match_performances','project_gm_event_report_links']){
  const found=(await client.query(`SELECT count(*)::int n FROM public.${table} WHERE source_reference=ANY($1::text[])`,[scopes])).rows[0].n;
  assert.equal(found,0,'REPORT_ALREADY_PRESENT_RECONCILE_BEFORE_WRITING');
 }
 await client.query('ROLLBACK');
 console.log(JSON.stringify({status:'PASSED_READ_ONLY_PREFLIGHT',canImport:false,durableWrites:0,
  manifestHash:candidate.manifestHash,canonicalReferencesMatch:true,playerReferencesMatch:true,
  collisions:0,delta:candidate.manifest.delta,
  nextGate:'Rehearse exact candidate IDs and freeze reviewed manifest before a separately controlled commit.'},null,2));
}finally{
 await client.query('ROLLBACK').catch(()=>{});
 await client.end();
}
