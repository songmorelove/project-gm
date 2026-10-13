import {competitionEventIdentity,prepareCompetitionEventPublication} from './competition-event-publication.mjs';

export class EventCommitUnknownError extends Error {
  constructor(cause,receipt){super('Event commit outcome unknown; reconcile using a fresh connection.',{cause});this.code='EVENT_COMMIT_UNKNOWN';this.receipt=receipt;}
}
export const eventIdentityFromRow=row=>({id:row.id,editionId:row.edition_id,providerNamespace:row.provider_namespace,providerEventKey:row.provider_event_key,
  homeClubId:row.home_club_id,awayClubId:row.away_club_id,reviewReference:row.review_reference,evidenceSha256:row.evidence_sha256});
export const eventFactsFromRow=row=>({localDate:row.local_date,kickoffAt:row.kickoff_at,venueName:row.venue_name,status:row.status,homeScore:row.home_score,awayScore:row.away_score});
const revisionSelect=`SELECT revision,published,to_char(local_date,'YYYY-MM-DD') local_date,
  to_char(kickoff_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') kickoff_at,
  venue_name,status,home_score,away_score,content_sha256 FROM public.project_gm_competition_event_revisions WHERE event_id=$1 ORDER BY revision`;

// Dedicated trusted connection. No HTTP route, scheduler, audience grants or
// source fetch; explicit commit option is still subject to reviewed batch approval.
export async function publishCompetitionEvent(client,input,{dryRun=true}={}) {
  if(typeof dryRun!=='boolean')throw Error('EXPLICIT_BOOLEAN_COMMIT_MODE_REQUIRED');
  const identity=competitionEventIdentity.safeParse(input?.event);
  if(!identity.success)return {status:'BLOCKED',issues:['INVALID_EVENT_IDENTITY'],command:null};
  let committing=null;
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'");
    // Lock both the canonical ID and provider key, always in deterministic order.
    const locks=['event-id:'+identity.data.id,'event-provider:'+JSON.stringify([identity.data.providerNamespace,identity.data.editionId,identity.data.providerEventKey])].sort();
    for(const lock of locks)await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[lock]);
    const e=identity.data;
    const {rows}=await client.query('SELECT * FROM public.project_gm_competition_events WHERE id=$1 OR (provider_namespace=$2 AND edition_id=$3 AND provider_event_key=$4) FOR UPDATE',[e.id,e.providerNamespace,e.editionId,e.providerEventKey]);
    if(rows.length>1||rows.some(r=>r.id!==e.id)){await client.query('ROLLBACK');return {status:'CONFLICT',issues:['PROVIDER_EVENT_IDENTITY_COLLISION'],command:null};}
    const revisions=(await client.query(revisionSelect,[e.id])).rows.map(r=>({revision:r.revision,published:r.published,facts:eventFactsFromRow(r),contentHash:r.content_sha256}));
    const linked=(await client.query('SELECT EXISTS(SELECT 1 FROM public.project_gm_event_report_links WHERE event_id=$1) linked',[e.id])).rows[0]?.linked;
    const prepared=prepareCompetitionEventPublication(input,{event:rows[0]?{identity:eventIdentityFromRow(rows[0]),published:rows[0].published}:null,revisions,linkedReports:linked});
    if(prepared.status!=='READY'){await client.query('ROLLBACK');return prepared;}
    const p=prepared.command;
    if(p.insertEvent)await client.query('INSERT INTO public.project_gm_competition_events(id,edition_id,provider_namespace,provider_event_key,home_club_id,away_club_id,published,review_reference,evidence_sha256) VALUES($1,$2,$3,$4,$5,$6,true,$7,$8)',[e.id,e.editionId,e.providerNamespace,e.providerEventKey,e.homeClubId,e.awayClubId,e.reviewReference,e.evidenceSha256]);
    if(p.expectedRevision)await client.query('UPDATE public.project_gm_competition_event_revisions SET published=false WHERE event_id=$1 AND revision=$2',[e.id,p.expectedRevision]);
    const f=p.facts;
    await client.query('INSERT INTO public.project_gm_competition_event_revisions(event_id,revision,published,local_date,kickoff_at,venue_name,status,home_score,away_score,content_sha256,review_reference) VALUES($1,$2,true,$3,$4,$5,$6,$7,$8,$9,$10)',[e.id,p.revision,f.localDate,f.kickoffAt,f.venueName,f.status,f.homeScore,f.awayScore,p.contentHash,p.reviewReference]);
    const receipt={event:p.event,revision:p.revision,contentHash:p.contentHash,facts:p.facts};
    if(!dryRun)committing=receipt;
    await client.query(dryRun?'ROLLBACK':'COMMIT');
    return {status:dryRun?'DRY_RUN':'PUBLISHED',receipt};
  }catch(error){
    if(committing)throw new EventCommitUnknownError(error,committing);
    await client.query('ROLLBACK').catch(()=>{});throw error;
  }
}

export async function reconcileCompetitionEvent(client,receipt) {
  const event=competitionEventIdentity.parse(receipt.event);
  const rows=(await client.query('SELECT * FROM public.project_gm_competition_events WHERE id=$1',[event.id])).rows;
  if(!rows.length)return {status:'NOT_OBSERVED'};
  const revisions=(await client.query(revisionSelect,[event.id])).rows;
  const stored=revisions.find(r=>r.revision===receipt.revision);
  if(JSON.stringify(eventIdentityFromRow(rows[0]))!==JSON.stringify(event))return {status:'CONFLICT'};
  if(stored){
    const expected=prepareCompetitionEventPublication({event,facts:receipt.facts,reviewReference:'Commit reconciliation',expectedRevision:0,expectedHash:null});
    if(expected.status!=='READY'||expected.command.contentHash!==receipt.contentHash||stored.content_sha256!==receipt.contentHash)return {status:'CONFLICT'};
    const actual=prepareCompetitionEventPublication({event,facts:eventFactsFromRow(stored),reviewReference:'Commit reconciliation',expectedRevision:0,expectedHash:null});
    return {status:actual.status==='READY'&&actual.command.contentHash===receipt.contentHash?'COMMITTED':'CONFLICT',published:stored.published};
  }
  return {status:revisions.some(r=>r.revision>=receipt.revision)?'CONFLICT':'NOT_OBSERVED'};
}
