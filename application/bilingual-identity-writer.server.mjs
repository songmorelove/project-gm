import {prepareBilingualIdentityPublication} from './bilingual-identity-publication.mjs';
import {reconcileIdentityBatch} from './identity-batch-reconcile.server.mjs';
import {preparePublicMatchEnrichment} from './public-match-enrichment.mjs';
import {fingerprint} from './ingestion.mjs';

export class IdentityBatchCommitUnknownError extends Error{
 constructor(cause,receipt){super('Identity batch commit outcome unknown; dispose connection and reconcile exact receipt.',{cause});this.code='IDENTITY_BATCH_COMMIT_UNKNOWN';this.receipt=receipt;}
}
const specs=[
 ['sources','project_gm_source_records','id,source_name,source_url,data_category','retrieved_at'],
 ['policies','project_gm_source_identity_policies','id,namespace,rights,reference'],
 ['players','project_gm_players','id,name,full_name,date_of_birth','last_updated_at'],
 ['observations','project_gm_player_observations','id,source_id,source_player_id,reference,player_id,state,review_basis,review_reference,observed_name','observed_at'],
 ['facts','project_gm_player_fact_evidence','id,player_id,observation_id,field,value,state'],
 ['performances','project_gm_public_match_performances','source_reference,revision,player_id,performance']
];
export async function publishBilingualIdentityBatch(client,evidence,{dryRun=true}={}){
 if(typeof dryRun!=='boolean')throw Error('EXPLICIT_BOOLEAN_MODE_REQUIRED');
 // Rebuild rather than accept a caller-supplied mutable SQL plan.
 const plan=prepareBilingualIdentityPublication(evidence);
 let committing=false;
 await client.query('BEGIN');
 try{
  await client.query("SET LOCAL statement_timeout='10s'");await client.query("SET LOCAL lock_timeout='5s'");
  await client.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
  await client.query('LOCK TABLE public.project_gm_players IN SHARE ROW EXCLUSIVE MODE');
  await client.query('LOCK TABLE public.project_gm_player_aliases IN SHARE MODE');
  const observed=await reconcileIdentityBatch(client,plan.receipt);
  if(observed.status==='COMMITTED'){await client.query('ROLLBACK');return {status:'NO_CHANGE',receipt:plan.receipt};}
  if(observed.status!=='NOT_OBSERVED')throw Error('BATCH_'+observed.status);
  // Exact combined receipts require immutable linked performance sets. A new
  // enrichment must use a separately reviewed versioned workflow, not append
  // rows to an already linked report. Completed legacy replay remains safe.
  const linked=(await client.query('SELECT EXISTS(SELECT 1 FROM public.project_gm_event_report_links WHERE source_reference=$1) linked',[plan.receipt.sourceReference])).rows[0]?.linked;
  if(linked!==false)throw Error(linked===true?'LINKED_EVENT_REQUIRES_VERSIONED_ENRICHMENT':'INVALID_EVENT_LINK_STATE');
  const inventory=(await client.query('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players ORDER BY id')).rows;
  if(inventory.length!==plan.expected.playerCount)throw Error('INVENTORY_CHANGED');
  const aliases=(await client.query('SELECT player_id,alias FROM public.project_gm_player_aliases')).rows;
  const norm=s=>String(s??'').normalize('NFKC').trim().toUpperCase();
  for(const p of evidence.manifest.proposed){
   const names=[norm(p.reportedName),norm(p.localName)];
   if(inventory.some(v=>v.id===p.proposedPlayerId||v.date_of_birth===p.dateOfBirth||[v.name,v.full_name].some(n=>names.includes(norm(n))))||aliases.some(a=>names.includes(norm(a.alias))))throw Error('IDENTITY_COLLISION');
  }
  if((await client.query('SELECT id FROM public.project_gm_source_records WHERE id=$1',['SRC_PIPE03_MATCH35'])).rows.length!==1)throw Error('ENGLISH_SOURCE_REQUIRED');
  const state=(await client.query('SELECT source_reference,revision,reader_club_id,report_hash,report,review_reference FROM public.project_gm_public_match_revisions WHERE source_reference=$1 AND published FOR UPDATE',[plan.receipt.sourceReference])).rows;
  if(state.length!==1)throw Error('CURRENT_REPORT_REQUIRED');
  const s=state[0];
  const existing=(await client.query('SELECT player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2',[s.source_reference,s.revision])).rows;
  if(existing.length!==plan.expected.performanceCount||existing.some(p=>p.player_id!==p.performance?.canonicalPlayerId))throw Error('PERFORMANCE_BASELINE_CHANGED');
  const enriched=preparePublicMatchEnrichment({current:{sourceReference:s.source_reference,revision:s.revision,readerClubId:s.reader_club_id,reportHash:s.report_hash,report:s.report,reviewReference:s.review_reference},expectedRevision:plan.receipt.revision,expectedHash:plan.receipt.reportHash,readerClubId:plan.readerClubId,bindings:plan.bindings,knownPlayerIds:[...inventory.map(p=>p.id),...plan.rows.players.map(p=>p.id)],existingPerformances:existing.map(p=>p.performance),reviewReference:evidence.manifest.batchId+'; '+evidence.manifest.reviewReference});
  if(enriched.status!=='READY'||fingerprint(enriched.inserts)!==fingerprint(plan.rows.performances.map(p=>p.performance)))throw Error('PERFORMANCE_PLAN_CHANGED');
  for(const [kind,table,columns,time] of specs){
   const params=[JSON.stringify(plan.rows[kind])];
   const extra=time?','+time:'';
   const value=time?(time==='last_updated_at'?',current_timestamp':',$2::timestamptz'):'';
   if(time&&time!=='last_updated_at')params.push(plan.reviewedOn+'T00:00:00Z');
   await client.query(`INSERT INTO public.${table}(${columns}${extra}) SELECT ${columns}${value} FROM jsonb_populate_recordset(NULL::public.${table},$1::jsonb)`,params);
  }
  if((await reconcileIdentityBatch(client,plan.receipt)).status!=='COMMITTED')throw Error('READBACK_FAILED');
  if(!dryRun)committing=true;
  await client.query(dryRun?'ROLLBACK':'COMMIT');
  return {status:dryRun?'DRY_RUN':'COMMITTED',insertedPlayers:37,insertedPerformances:37,receipt:plan.receipt};
 }catch(error){
  if(committing)throw new IdentityBatchCommitUnknownError(error,plan.receipt);
  await client.query('ROLLBACK').catch(()=>{});throw error;
 }
}
