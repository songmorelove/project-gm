import {preparePublicMatchPublication} from './public-match-publication.mjs';

export class PublicationCommitUnknownError extends Error {
 constructor(cause,command){
  super('Publication commit outcome is unknown; reconcile the stored revision before retrying.',{cause});
  this.name='PublicationCommitUnknownError';
  this.code='PUBLICATION_COMMIT_UNKNOWN';
  this.sourceReference=command.sourceReference;
  this.revision=command.revision;
  this.reportHash=command.reportHash;
 }
}

// Call only on a fresh trusted connection after an uncertain COMMIT. Historical
// rows matter: a successful publication may already have been superseded.
export async function reconcilePublicMatchCommit(client,{sourceReference,revision,reportHash}){
 const {rows}=await client.query('SELECT revision,report_hash,published FROM public.project_gm_public_match_revisions WHERE source_reference=$1 ORDER BY revision',[sourceReference]);
 const same=rows.find(row=>row.revision===revision);
 if(same)return {status:same.report_hash===reportHash?'COMMITTED':'CONFLICT',revision,published:same.published};
 if(rows.some(row=>row.revision>=revision))return {status:'CONFLICT',revision};
 // Absence alone does not prove the original backend finished its COMMIT.
 // Retrying is safe only through the locked writer with the same expected
 // revision and content, never by issuing raw INSERTs here.
 return {status:'NOT_OBSERVED',revision};
}

// A dedicated, trusted pg-compatible connection, never a pooled query facade.
// No network/source fetching inside this transaction. No credentials here.
export async function publishPublicMatch(client,input,{dryRun=true}={}){
 if(typeof dryRun!=='boolean')throw Error('EXPLICIT_BOOLEAN_COMMIT_MODE_REQUIRED');
 let committing=null;
 await client.query('BEGIN');
 try{
  await client.query("SET LOCAL statement_timeout = '10s'");
  await client.query("SET LOCAL lock_timeout = '5s'");
  // Covers first publication as well as existing rows. Bounded pilot writer;
  // replace with scoped locks before enabling multi-league throughput.
  await client.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
  const reference=JSON.stringify(['thaileague',input.report.season,input.report.tournament,input.report.sourceMatchNumber]);
  const {rows}=await client.query('SELECT source_reference,revision,reader_club_id,report_hash,report,review_reference FROM public.project_gm_public_match_revisions WHERE source_reference=$1 AND published FOR UPDATE',[reference]);
  if(rows.length>1)throw Error('Ambiguous current revision');
  const row=rows[0];
  const previous=row?(await client.query('SELECT player_id FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2',[reference,row.revision])).rows:[];
  const inventory=await client.query('SELECT id FROM public.project_gm_players WHERE id=ANY($1::text[])',[(input.bindings??[]).map(b=>b.canonicalPlayerId)]);
  const current=row?{sourceReference:row.source_reference,revision:row.revision,readerClubId:row.reader_club_id,reportHash:row.report_hash,report:row.report,reviewReference:row.review_reference,linkedPlayerIds:previous.map(p=>p.player_id)}:null;
  const prepared=preparePublicMatchPublication({...input,current,knownPlayerIds:inventory.rows.map(p=>p.id)});
  if(prepared.status!=='READY'){await client.query('ROLLBACK');return prepared;}
  // Once a report belongs to a shared event, neither standalone writer may
  // correct one side alone. The combined workflow must publish both atomically.
  const linked=(await client.query('SELECT EXISTS(SELECT 1 FROM public.project_gm_event_report_links WHERE source_reference=$1) linked',[reference])).rows[0]?.linked;
  if(linked!==false){await client.query('ROLLBACK');return {status:'BLOCKED',issues:[linked===true?'LINKED_EVENT_REQUIRES_ATOMIC_REPORT_WORKFLOW':'INVALID_EVENT_LINK_STATE'],command:null};}
  const c=prepared.command;
  if(row)await client.query('UPDATE public.project_gm_public_match_revisions SET published=false WHERE source_reference=$1 AND revision=$2',[reference,row.revision]);
  await client.query('INSERT INTO public.project_gm_public_match_revisions(source_reference,revision,reader_club_id,published,report_hash,report,review_reference) VALUES($1,$2,$3,true,$4,$5::jsonb,$6)',[reference,c.revision,c.readerClubId,c.reportHash,JSON.stringify(c.report),c.reviewReference]);
  for(const p of c.performances)await client.query('INSERT INTO public.project_gm_public_match_performances(source_reference,revision,player_id,performance) VALUES($1,$2,$3,$4::jsonb)',[reference,c.revision,p.canonicalPlayerId,JSON.stringify(p)]);
  if(!dryRun)committing=c;
  await client.query(dryRun?'ROLLBACK':'COMMIT');
  return {status:dryRun?'DRY_RUN':'PUBLISHED',revision:c.revision,performances:c.performances.length,unresolved:c.unresolvedCount};
 }catch(error){
  // A lost COMMIT response does not prove rollback: the server may have
  // committed already. Dispose of this connection and reconcile via a fresh
  // connection before deciding whether to retry the same publication.
  if(committing)throw new PublicationCommitUnknownError(error,committing);
  await client.query('ROLLBACK').catch(()=>{});throw error;
 }
}
