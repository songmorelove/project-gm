import {fingerprint} from './ingestion.mjs';
import {z} from 'zod';
import {competitionEventIdentity} from './competition-event-publication.mjs';
import {eventIdentityFromRow,eventFactsFromRow} from './competition-event-writer.server.mjs';
import {reportScope} from './post-match-revisions.mjs';
import {prepareCombinedMatchPublication,performanceSetHash} from './combined-match-publication.mjs';

const revisionSql=`SELECT revision,published,to_char(local_date,'YYYY-MM-DD') local_date,
  to_char(kickoff_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') kickoff_at,
  venue_name,status,home_score,away_score,content_sha256
  FROM public.project_gm_competition_event_revisions WHERE event_id=$1 ORDER BY revision`;
const reportSql='SELECT * FROM public.project_gm_public_match_revisions WHERE source_reference=$1 ORDER BY revision';
const performancesSql='SELECT player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2 ORDER BY player_id';
const linksSql='SELECT * FROM public.project_gm_event_report_links WHERE event_id=$1 OR source_reference=$2';
const linkFromRow=l=>({sourceReference:l.source_reference,reportRevision:l.report_revision,eventId:l.event_id,eventRevision:l.event_revision,reviewReference:l.review_reference});
const blocked=issue=>({status:'BLOCKED',issues:[issue],command:null});
const digest=z.string().regex(/^[a-f0-9]{64}$/),revision=z.number().int().positive().max(2147483647);
const receiptSchema=z.object({event:competitionEventIdentity,eventRevision:revision,eventHash:digest,sourceReference:z.string().min(1),
  reportRevision:revision,reportHash:digest,readerClubId:z.string().regex(/^CLB_[A-Z0-9_]+$/),performanceHash:digest,
  performanceCount:z.number().int().positive(),linkReviewReference:z.string().trim().min(1),reusedReport:z.boolean()}).strict();
export class CombinedCommitUnknownError extends Error{
  constructor(cause,receipt){super('Combined commit outcome unknown; reconcile all components on a fresh connection.',{cause});this.code='COMBINED_COMMIT_UNKNOWN';this.receipt=receipt;}
}

// Dedicated trusted connection only. No route, scheduler, source fetch, identity
// allocation or audience mutation. All cooperating writers take report-table
// lock before event locks (standalone event writer never takes report-table lock).
export async function publishCombinedMatch(client,input,{dryRun=true}={}){
  if(typeof dryRun!=='boolean')throw Error('EXPLICIT_BOOLEAN_COMMIT_MODE_REQUIRED');
  try{input=structuredClone(input);}catch{return blocked('INVALID_COMBINED_INPUT');}
  const parsed=competitionEventIdentity.safeParse(input?.eventPublication?.event);
  if(!parsed.success||!input?.reportPublication?.report)return blocked('INVALID_COMBINED_INPUT');
  const e=parsed.data,reference=reportScope(input.reportPublication.report);
  let committing;
  await client.query('BEGIN');
  try{
    await client.query("SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'");
    await client.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
    for(const key of ['event-id:'+e.id,'event-provider:'+JSON.stringify([e.providerNamespace,e.editionId,e.providerEventKey])].sort())
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]);
    const edition=(await client.query('SELECT s.label FROM public.project_gm_competition_edition_details d JOIN public.project_gm_football_seasons s ON s.id=d.football_season_id WHERE d.edition_id=$1',[e.editionId])).rows;
    if(edition.length!==1||edition[0].label!==input.reportPublication.report.season){await client.query('ROLLBACK');return blocked('EDITION_SEASON_MISMATCH');}
    const events=(await client.query('SELECT * FROM public.project_gm_competition_events WHERE id=$1 OR (provider_namespace=$2 AND edition_id=$3 AND provider_event_key=$4) FOR UPDATE',[e.id,e.providerNamespace,e.editionId,e.providerEventKey])).rows;
    if(events.length>1||events.some(v=>v.id!==e.id)){await client.query('ROLLBACK');return blocked('PROVIDER_EVENT_IDENTITY_COLLISION');}
    const revisions=(await client.query(revisionSql,[e.id])).rows.map(v=>({revision:v.revision,published:v.published,contentHash:v.content_sha256,facts:eventFactsFromRow(v)}));
    const reports=(await client.query(reportSql,[reference])).rows,current=reports.filter(v=>v.published);
    const row=current[0];
    if(current.length>1||(reports.length&&!row)||reports.some(v=>v.revision>(row?.revision??0))){await client.query('ROLLBACK');return blocked('WITHDRAWN_OR_DRAFT_REPORT');}
    const performanceRows=row?(await client.query(performancesSql,[reference,row.revision])).rows:[];
    if(performanceRows.some(v=>v.player_id!==v.performance?.canonicalPlayerId)){await client.query('ROLLBACK');return blocked('PERFORMANCE_KEY_MISMATCH');}
    const links=(await client.query(linksSql,[e.id,reference])).rows.map(linkFromRow);
    const bindings=input.reportPublication.bindings;
    if(!Array.isArray(bindings)){await client.query('ROLLBACK');return blocked('INVALID_BINDINGS');}
    const inventory=(await client.query('SELECT id FROM public.project_gm_players WHERE id=ANY($1::text[])',[bindings.map(v=>v?.canonicalPlayerId)])).rows.map(v=>v.id);
    const prepared=prepareCombinedMatchPublication(input,{event:events[0]?{identity:eventIdentityFromRow(events[0]),published:events[0].published}:null,revisions,
      report:row?{sourceReference:row.source_reference,revision:row.revision,readerClubId:row.reader_club_id,reportHash:row.report_hash,report:row.report}:null,
      performances:performanceRows.map(v=>v.performance),links},inventory);
    if(prepared.status!=='READY'){await client.query('ROLLBACK');return prepared;}
    const c=prepared.command,f=c.facts;
    if(c.insertEvent)await client.query('INSERT INTO public.project_gm_competition_events(id,edition_id,provider_namespace,provider_event_key,home_club_id,away_club_id,published,review_reference,evidence_sha256) VALUES($1,$2,$3,$4,$5,$6,true,$7,$8)',[e.id,e.editionId,e.providerNamespace,e.providerEventKey,e.homeClubId,e.awayClubId,e.reviewReference,e.evidenceSha256]);
    if(c.writeEvent){
      if(c.previousEventRevision)await client.query('UPDATE public.project_gm_competition_event_revisions SET published=false WHERE event_id=$1 AND revision=$2',[e.id,c.previousEventRevision]);
      await client.query('INSERT INTO public.project_gm_competition_event_revisions(event_id,revision,published,local_date,kickoff_at,venue_name,status,home_score,away_score,content_sha256,review_reference) VALUES($1,$2,true,$3,$4,$5,$6,$7,$8,$9,$10)',[e.id,c.eventRevision,f.localDate,f.kickoffAt,f.venueName,f.status,f.homeScore,f.awayScore,c.eventHash,c.eventReviewReference]);
    }
    if(c.writeReport){
      if(c.previousReportRevision)await client.query('UPDATE public.project_gm_public_match_revisions SET published=false WHERE source_reference=$1 AND revision=$2',[reference,c.previousReportRevision]);
      await client.query('INSERT INTO public.project_gm_public_match_revisions(source_reference,revision,reader_club_id,published,report_hash,report,review_reference) VALUES($1,$2,$3,true,$4,$5::jsonb,$6)',[reference,c.reportRevision,c.readerClubId,c.reportHash,JSON.stringify(c.report),c.reportReviewReference]);
      for(const p of c.performances)await client.query('INSERT INTO public.project_gm_public_match_performances(source_reference,revision,player_id,performance) VALUES($1,$2,$3,$4::jsonb)',[reference,c.reportRevision,p.canonicalPlayerId,JSON.stringify(p)]);
    }
    await client.query('INSERT INTO public.project_gm_event_report_links(source_reference,report_revision,event_id,event_revision,review_reference) VALUES($1,$2,$3,$4,$5)',[reference,c.reportRevision,e.id,c.eventRevision,c.mapping.reviewReference]);
    const receipt={event:e,eventRevision:c.eventRevision,eventHash:c.eventHash,sourceReference:reference,reportRevision:c.reportRevision,
      reportHash:c.reportHash,readerClubId:c.readerClubId,performanceHash:c.performanceHash,performanceCount:c.performances.length,linkReviewReference:c.mapping.reviewReference,reusedReport:!c.writeReport};
    if(!dryRun)committing=receipt;
    await client.query(dryRun?'ROLLBACK':'COMMIT');
    return {status:dryRun?'DRY_RUN':'PUBLISHED',receipt};
  }catch(error){
    if(committing)throw new CombinedCommitUnknownError(error,committing);
    await client.query('ROLLBACK').catch(()=>{});throw error;
  }
}

// One consistent read snapshot, including historical (superseded) rows. A
// report that predates this operation is NOT evidence that the combined commit
// succeeded. Partial observations are a conflict, never a successful receipt.
export async function reconcileCombinedMatch(client,receipt){
  receipt=receiptSchema.parse(receipt);
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{
    await client.query("SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'");
    const events=(await client.query('SELECT * FROM public.project_gm_competition_events WHERE id=$1',[receipt.event.id])).rows;
    const revisions=(await client.query(revisionSql,[receipt.event.id])).rows;
    const reports=(await client.query(reportSql,[receipt.sourceReference])).rows;
    const links=(await client.query(linksSql,[receipt.event.id,receipt.sourceReference])).rows;
    const e=revisions.find(v=>v.revision===receipt.eventRevision),r=reports.find(v=>v.revision===receipt.reportRevision);
    const l=links.find(v=>v.event_id===receipt.event.id&&v.event_revision===receipt.eventRevision&&v.source_reference===receipt.sourceReference&&v.report_revision===receipt.reportRevision);
    const ps=(await client.query(performancesSql,[receipt.sourceReference,receipt.reportRevision])).rows;
    let status='CONFLICT';
    if(!events.length&&!e&&!links.length&&(!r||receipt.reusedReport))status='NOT_OBSERVED';
    else if(events.length===1&&e&&r&&l&&fingerprint(eventIdentityFromRow(events[0]))===fingerprint(receipt.event)&&
      e.content_sha256===receipt.eventHash&&fingerprint(eventFactsFromRow(e))===receipt.eventHash&&
      r.report_hash===receipt.reportHash&&fingerprint(r.report)===receipt.reportHash&&r.reader_club_id===receipt.readerClubId&&
      l.review_reference===receipt.linkReviewReference&&ps.length===receipt.performanceCount&&
      ps.every(p=>p.player_id===p.performance?.canonicalPlayerId&&p.performance.fixtureReference===receipt.sourceReference&&p.performance.revision===receipt.reportRevision)&&
      performanceSetHash(ps.map(p=>p.performance))===receipt.performanceHash)status='COMMITTED';
    await client.query('ROLLBACK');
    return {status,eventPublished:e?.published??false,reportPublished:r?.published??false};
  }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
}
