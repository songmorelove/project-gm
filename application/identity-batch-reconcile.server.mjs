import {identityReceiptKinds,validateIdentityBatchReceipt,inspectIdentityBatchReceipt} from './identity-batch-receipt.mjs';

// A single SELECT gives all six collections the same statement snapshot.
// Table names are fixed here; receipt values are never SQL identifiers.
const tables={players:'project_gm_players',sources:'project_gm_source_records',policies:'project_gm_source_identity_policies',observations:'project_gm_player_observations',facts:'project_gm_player_fact_evidence',performances:'project_gm_public_match_performances'};
export async function reconcileIdentityBatch(client,receipt){
 if(!validateIdentityBatchReceipt(receipt))throw Error('INVALID_RECEIPT');
 const params=[receipt.sourceReference,receipt.revision];
 const parts=[`(SELECT coalesce(jsonb_agg(jsonb_build_object('report_hash',report_hash)),'[]'::jsonb) FROM public.project_gm_public_match_revisions WHERE source_reference=$1 AND revision=$2) AS reports`];
 for(const kind of identityReceiptKinds){
  params.push(receipt.entries[kind].map(e=>e.key));
  const filter=kind==='performances'?'player_id':'id';
  const scope=kind==='performances'?' AND source_reference=$1 AND revision=$2':'';
  parts.push(`(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM public.${tables[kind]} t WHERE ${filter}=ANY($${params.length}::text[])${scope}) AS ${kind}`);
 }
 const result=await client.query('SELECT '+parts.join(','),params);
 if(result.rows.length!==1)throw Error('INVALID_RECONCILIATION_SNAPSHOT');
 return inspectIdentityBatchReceipt(receipt,result.rows[0]);
}
