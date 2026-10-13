import {preparePublicMatchEnrichment} from './public-match-enrichment.mjs';
import {fingerprint} from './ingestion.mjs';

export class EnrichmentCommitUnknownError extends Error {
 constructor(cause,prepared){
  super('Enrichment commit outcome is unknown; reconcile performance rows on a fresh connection.',{cause});
  this.name='EnrichmentCommitUnknownError';
  this.code='ENRICHMENT_COMMIT_UNKNOWN';
  this.receipt={sourceReference:prepared.sourceReference,revision:prepared.revision,reportHash:prepared.reportHash,
   performances:prepared.inserts.map(p=>({playerId:p.canonicalPlayerId,hash:fingerprint(p)}))};
 }
}

// An existing report is NOT evidence that its enrichment committed.
export async function reconcilePublicMatchEnrichment(client,receipt){
 if(!receipt?.performances?.length)throw Error('Nonempty enrichment receipt required');
 const {rows}=await client.query('SELECT r.report_hash,p.player_id,p.performance FROM public.project_gm_public_match_revisions r LEFT JOIN public.project_gm_public_match_performances p ON p.source_reference=r.source_reference AND p.revision=r.revision WHERE r.source_reference=$1 AND r.revision=$2',[receipt.sourceReference,receipt.revision]);
 if(!rows.length)return {status:'NOT_OBSERVED'};
 if(rows[0].report_hash!==receipt.reportHash)return {status:'CONFLICT'};
 const found=new Map(rows.filter(r=>r.player_id).map(r=>[r.player_id,r.performance]));
 let observed=0;
 for(const expected of receipt.performances){
  if(!found.has(expected.playerId))continue;
  if(fingerprint(found.get(expected.playerId))!==expected.hash)return {status:'CONFLICT'};
  observed++;
 }
 return {status:observed===receipt.performances.length?'COMMITTED':observed?'PARTIAL_REVIEW_REQUIRED':'NOT_OBSERVED'};
}

// Dedicated trusted connection only. Publication and enrichment share a lock.
// No report mutation, identity creation, network fetch, or privilege changes.
export async function enrichPublicMatch(client,input,{dryRun=true}={}){
 if(typeof dryRun!=='boolean')throw Error('EXPLICIT_BOOLEAN_COMMIT_MODE_REQUIRED');
 let committing=null;
 await client.query('BEGIN');
 try{
  await client.query("SET LOCAL statement_timeout = '10s'");
  await client.query("SET LOCAL lock_timeout = '5s'");
  await client.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
  const {rows}=await client.query('SELECT source_reference,revision,reader_club_id,report_hash,report,review_reference FROM public.project_gm_public_match_revisions WHERE source_reference=$1 AND published FOR UPDATE',[input.sourceReference]);
  if(rows.length!==1){await client.query('ROLLBACK');return {status:'BLOCKED',issues:['CURRENT_REPORT_REQUIRED'],inserts:[]};}
  const row=rows[0];
  const existing=await client.query('SELECT player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2',[input.sourceReference,row.revision]);
  if(existing.rows.some(p=>p.player_id!==p.performance?.canonicalPlayerId))throw Error('Stored performance identity mismatch');
  const inventory=await client.query('SELECT id FROM public.project_gm_players WHERE id=ANY($1::text[])',[(input.bindings??[]).map(b=>b.canonicalPlayerId)]);
  const current={sourceReference:row.source_reference,revision:row.revision,readerClubId:row.reader_club_id,reportHash:row.report_hash,report:row.report,reviewReference:row.review_reference};
  const prepared=preparePublicMatchEnrichment({...input,current,existingPerformances:existing.rows.map(p=>p.performance),knownPlayerIds:inventory.rows.map(p=>p.id)});
  if(prepared.status!=='READY'){await client.query('ROLLBACK');return prepared;}
  const linked=(await client.query('SELECT EXISTS(SELECT 1 FROM public.project_gm_event_report_links WHERE source_reference=$1) linked',[input.sourceReference])).rows[0]?.linked;
  if(linked!==false){await client.query('ROLLBACK');return {status:'BLOCKED',issues:[linked===true?'LINKED_EVENT_REQUIRES_VERSIONED_ENRICHMENT':'INVALID_EVENT_LINK_STATE'],inserts:[]};}
  for(const p of prepared.inserts)await client.query('INSERT INTO public.project_gm_public_match_performances(source_reference,revision,player_id,performance) VALUES($1,$2,$3,$4::jsonb)',[prepared.sourceReference,prepared.revision,p.canonicalPlayerId,JSON.stringify(p)]);
  if(!dryRun)committing=prepared;
  await client.query(dryRun?'ROLLBACK':'COMMIT');
  return {status:dryRun?'DRY_RUN':'ENRICHED',revision:prepared.revision,inserted:prepared.inserts.length};
 }catch(error){
  if(committing)throw new EnrichmentCommitUnknownError(error,committing);
  await client.query('ROLLBACK').catch(()=>{});
  throw error;
 }
}
