import {competitionEventIdentity,competitionEventFacts} from './competition-event-publication.mjs';
import {fingerprint} from './ingestion.mjs';
import {parseReportReference,validReportShape} from './match-report-read.mjs';

export const EVENT_CATALOG_LIMIT=500;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const text=v=>typeof v==='string'&&v.trim().length>0;
const reject=()=>{throw Error('Invalid or incomplete event catalog');};

// Read contract used by the authenticated event-catalog route. Caller must first
// authorize fixtures:read and obtain this projection in one consistent,
// user-scoped read. This validator is NOT an authorization or RLS replacement.
// Exact count is for readable events only, never a season-coverage claim.
export function validateEventCatalogScope(scope){
 const {editionId,readerClubId,season,tournament,participants}=scope??{};
 if(!/^CPS_[A-Z0-9_]+$/.test(editionId??'')||!/^CLB_[A-Z0-9_]+$/.test(readerClubId??'')||
  !parseReportReference(JSON.stringify(['thaileague',season,tournament,1]))||!Array.isArray(participants))reject();
 const names=new Map();
 for(const p of participants){
  if(!p||p.editionId!==editionId||!/^CLB_[A-Z0-9_]+$/.test(p.clubId??'')||!text(p.reportName)||names.has(p.clubId))reject();
  names.set(p.clubId,p.reportName);
 }
 return names;
}
export function readPublishedEventCatalog(input,contentRange,scope){
 const names=validateEventCatalogScope(scope);
 const {editionId,readerClubId,season,tournament}=scope;
 const audience=input?.audience,rows=input?.events;
 if(!audience||audience.edition_id!==editionId||audience.reader_club_id!==readerClubId||audience.active!==true||!Array.isArray(rows))reject();
 if(rows.length>EVENT_CATALOG_LIMIT||contentRange!==(rows.length?`0-${rows.length-1}/${rows.length}`:'*/0'))reject();
 const ids=new Set(),providers=new Set(),reports=new Set();
 const events=rows.map(row=>{
  if(!row)reject();
  const identity=competitionEventIdentity.safeParse({id:row.id,editionId:row.edition_id,
   providerNamespace:row.provider_namespace,providerEventKey:row.provider_event_key,
   homeClubId:row.home_club_id,awayClubId:row.away_club_id,reviewReference:row.review_reference,evidenceSha256:row.evidence_sha256});
  if(!identity.success||row.published!==true||identity.data.editionId!==editionId||identity.data.providerNamespace!=='thaileague')reject();
  const e=identity.data;
  if(ids.has(e.id)||providers.has(e.providerEventKey)||!names.has(e.homeClubId)||!names.has(e.awayClubId))reject();
  ids.add(e.id);providers.add(e.providerEventKey);
  if(!Array.isArray(row.current_revisions)||row.current_revisions.length!==1||!Array.isArray(row.report_links)||row.report_links.length>1)reject();
  const revision=row.current_revisions[0];
  if(!revision||revision.event_id!==e.id||revision.published!==true||!positive(revision.revision))reject();
  const parsed=competitionEventFacts.safeParse({localDate:revision.local_date,kickoffAt:revision.kickoff_at,
   venueName:revision.venue_name,status:revision.status,homeScore:revision.home_score,awayScore:revision.away_score});
  if(!parsed.success)reject();
  const facts={...parsed.data,kickoffAt:parsed.data.kickoffAt?new Date(parsed.data.kickoffAt).toISOString():null};
  if(fingerprint(facts)!==revision.content_sha256)reject();
  let sourceReference=null,reportRevision=null;
  const link=row.report_links[0];
  if(link){
   const r=link.report,ref=parseReportReference(link.source_reference);
   if(link.event_id!==e.id||link.event_revision!==revision.revision||!positive(link.report_revision)||
    !ref||ref[1]!==season||ref[2]!==tournament||reports.has(link.source_reference)||!r||
    r.source_reference!==link.source_reference||r.revision!==link.report_revision||r.reader_club_id!==readerClubId||r.published!==true||
    !validReportShape(r.report,link.source_reference)||fingerprint(r.report)!==r.report_hash)reject();
   const report=r.report;
   if(report.home!==names.get(e.homeClubId)||report.away!==names.get(e.awayClubId))reject();
   const reportFacts={localDate:report.date,kickoffAt:report.kickoff?new Date(`${report.date}T${report.kickoff}:00+07:00`).toISOString():null,
    venueName:report.venue,status:'FINISHED',homeScore:report.homeScore,awayScore:report.awayScore};
   if(fingerprint(reportFacts)!==revision.content_sha256)reject();
   reports.add(link.source_reference);sourceReference=link.source_reference;reportRevision=link.report_revision;
  }
  return {eventId:e.id,editionId,providerNamespace:e.providerNamespace,providerEventKey:e.providerEventKey,
   homeClubId:e.homeClubId,awayClubId:e.awayClubId,home:names.get(e.homeClubId),away:names.get(e.awayClubId),
   revision:revision.revision,facts,sourceReference,reportRevision,
   reportState:link?'published':'not-readable'};
 });
 return {editionId,readerClubId,readableEventCount:events.length,events};
}
