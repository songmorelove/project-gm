import {z} from 'zod';
import {fingerprint} from './ingestion.mjs';
import {prepareCompetitionEventPublication} from './competition-event-publication.mjs';
import {preparePublicMatchPublication} from './public-match-publication.mjs';
import {reportScope,validatePostMatch} from './post-match-revisions.mjs';

const text=z.string().trim().min(1).max(500);
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const token=z.object({expectedRevision:z.number().int().min(0).max(2147483646),expectedHash:hash.nullable()}).passthrough()
  .refine(v=>(v.expectedRevision===0)===(v.expectedHash===null));
const mappingSchema=z.object({sourceReference:text,eventId:text,editionId:text,homeClubId:text,awayClubId:text,
  reportHome:text,reportAway:text,reviewReference:text,evidenceSha256:hash}).strict();
const stop=(issue,status='BLOCKED')=>({status,issues:[issue],command:null});
const ordered=values=>[...values].sort((a,b)=>a.canonicalPlayerId.localeCompare(b.canonicalPlayerId));
// Retained identity-review metadata may contain enrichment evidence. Compare the
// football projection separately, then retain the original JSON on a no-op attach.
const football=p=>Object.fromEntries(Object.entries(p).filter(([k])=>k!=='identityReview'&&k!=='revision'));
export const performanceSetHash=values=>fingerprint(ordered(values));

// Trusted input only. The mapping is an explicit reviewed crosswalk, never a
// name matcher or provider-key allocator. No permission/audience change here.
export function prepareCombinedMatchPublication(input,stored={event:null,revisions:[],report:null,performances:[],links:[]},knownPlayerIds=[]){
  try{return prepare(input,stored,knownPlayerIds);}catch{return stop('INVALID_COMBINED_STATE');}
}
function prepare(input,s,knownPlayerIds){
  const e=input?.eventPublication,r=input?.reportPublication,m=mappingSchema.safeParse(input?.mapping);
  if(!m.success||!token.safeParse(e).success||!token.safeParse(r).success||!text.safeParse(r?.reviewReference).success)return stop('INVALID_COMBINED_INPUT');
  if(validatePostMatch(r.report).length)return stop('INVALID_REPORT');
  const reference=reportScope(r.report),map=m.data;
  const expected={sourceReference:reference,eventId:e.event.id,editionId:e.event.editionId,homeClubId:e.event.homeClubId,
    awayClubId:e.event.awayClubId,reportHome:r.report.home,reportAway:r.report.away};
  if(Object.entries(expected).some(([k,v])=>map[k]!==v))return stop('REVIEWED_MAPPING_MISMATCH');
  if(r.report.kickoff!=null&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.report.kickoff))return stop('INVALID_REPORT_KICKOFF');
  const facts={localDate:r.report.date,kickoffAt:r.report.kickoff?new Date(`${r.report.date}T${r.report.kickoff}:00+07:00`).toISOString():null,
    venueName:r.report.venue??null,status:'FINISHED',homeScore:r.report.homeScore,awayScore:r.report.awayScore};
  const fresh=prepareCompetitionEventPublication({...e,facts,expectedRevision:0,expectedHash:null});
  const requested=prepareCompetitionEventPublication({...e,expectedRevision:0,expectedHash:null});
  if(fresh.status!=='READY'||requested.status!=='READY')return stop('INVALID_EVENT_INPUT');
  if(fresh.command.contentHash!==requested.command.contentHash)return stop('EVENT_REPORT_FACTS_DISAGREE');
  if(!s||!Array.isArray(s.links)||!Array.isArray(s.performances)||!Array.isArray(s.revisions))return stop('INVALID_STORED_STATE');
  // Existing linked history is checked here; standalone preparation stays guarded.
  const event=prepareCompetitionEventPublication(e,{event:s.event,revisions:s.revisions,linkedReports:false});
  if(!['READY','NO_CHANGE'].includes(event.status))return event;
  const currentEvent=s.revisions.find(v=>v.published);
  if(s.event&&!currentEvent)return stop('INCOMPLETE_EVENT_STATE');
  if(s.revisions.some(v=>v.revision>(currentEvent?.revision??0)))return stop('DRAFT_REVISION_REQUIRES_REVIEW');
  if(s.report){
    if(s.report.sourceReference!==reference||s.report.readerClubId!==r.readerClubId||fingerprint(s.report.report)!==s.report.reportHash)return stop('CURRENT_REPORT_SCOPE_OR_HASH_MISMATCH');
    if(!Number.isInteger(s.report.revision)||s.report.revision<1||s.report.revision>2147483646)return stop('INVALID_CURRENT_REPORT_REVISION');
    if(s.report.report.home!==r.report.home||s.report.report.away!==r.report.away)return stop('REPORT_IDENTITY_CHANGED');
  }else if(s.performances.length||s.links.length)return stop('ORPHAN_REPORT_STATE');
  if(s.links.some(l=>l.sourceReference!==reference||l.eventId!==e.event.id||!Number.isInteger(l.reportRevision)||!Number.isInteger(l.eventRevision)))return stop('LINK_IDENTITY_CONFLICT','CONFLICT');
  const activeLinks=s.links.filter(l=>l.reportRevision===s.report?.revision||l.eventRevision===currentEvent?.revision);
  const active=activeLinks[0];
  if(s.links.length&&(activeLinks.length!==1||active.reportRevision!==s.report?.revision||active.eventRevision!==currentEvent?.revision))return stop('PARTIAL_LINKED_STATE');
  // Build from scratch even for replay: the legacy no-change fast path does not
  // validate the supplied player bindings. Never inherit that shortcut here.
  const projected=preparePublicMatchPublication({...r,current:null,expectedRevision:0,knownPlayerIds});
  if(projected.status!=='READY')return projected;
  const p=projected.command;
  if(!Array.isArray(r.bindings)||r.bindings.some(b=>!b||!p.performances.some(v=>v.canonicalPlayerId===b.canonicalPlayerId&&v.matchLocalReference===JSON.stringify([b.fixtureReference,b.side,b.shirtNumber]))))return stop('INVALID_REVIEWED_BINDING');
  if(new Set(s.performances.map(v=>v.canonicalPlayerId)).size!==s.performances.length)return stop('DUPLICATE_STORED_PLAYER');
  if(s.performances.some(v=>v.fixtureReference!==reference||v.revision!==s.report?.revision||!v.identityReview))return stop('INVALID_STORED_PERFORMANCE');
  if(s.report){
    const retainedBindings=s.performances.map(v=>({fixtureReference:reference,side:JSON.parse(v.matchLocalReference)[1],shirtNumber:v.shirtNumber,
      canonicalPlayerId:v.canonicalPlayerId,club:v.club,reportedName:v.name,reviewReference:v.identityReview.reference,evidenceSha256:v.identityReview.evidenceSha256}));
    const old=preparePublicMatchPublication({report:s.report.report,bindings:retainedBindings,readerClubId:s.report.readerClubId,
      reviewReference:'Retained projection integrity check',knownPlayerIds});
    if(old.status!=='READY'||fingerprint(ordered(old.command.performances).map(football))!==fingerprint(ordered(s.performances).map(football)))return stop('STORED_PERFORMANCE_FACTS_MISMATCH');
    if(active){
      const oldReport=s.report.report;
      const oldFacts={localDate:oldReport.date,kickoffAt:oldReport.kickoff?new Date(`${oldReport.date}T${oldReport.kickoff}:00+07:00`).toISOString():null,
        venueName:oldReport.venue??null,status:'FINISHED',homeScore:oldReport.homeScore,awayScore:oldReport.awayScore};
      if(fingerprint(oldFacts)!==currentEvent.contentHash)return stop('STORED_EVENT_REPORT_FACTS_DISAGREE');
    }
  }
  if(s.performances.some(v=>!p.performances.some(n=>n.canonicalPlayerId===v.canonicalPlayerId&&n.matchLocalReference===v.matchLocalReference)))return stop('IDENTITY_CHANGE_REQUIRES_REVIEW');
  const sameReport=s.report?.reportHash===p.reportHash;
  if(sameReport&&fingerprint(ordered(s.performances).map(football))!==fingerprint(ordered(p.performances).map(football)))return stop('PERFORMANCE_PARITY_MISMATCH');
  if(active&&sameReport&&event.status==='NO_CHANGE')return {status:'NO_CHANGE',issues:[],command:null};
  // Both tokens must match for any mutation, including attaching an unchanged
  // report to a new event. Exact fully-linked replay above is the only exception.
  if((s.report?.revision??0)!==r.expectedRevision||(s.report?.reportHash??null)!==r.expectedHash||
    (currentEvent?.revision??0)!==e.expectedRevision||(currentEvent?.contentHash??null)!==e.expectedHash)return stop('STALE_COMBINED_REVISION','CONFLICT');
  const writeReport=!sameReport;
  // One-to-one link constraints require a fresh event revision for report-only
  // corrections too, even if its score/date hash is unchanged.
  const writeEvent=event.status==='READY'||Boolean(active&&writeReport);
  const eventRevision=writeEvent?(currentEvent?.revision??0)+1:currentEvent.revision;
  const reportRevision=writeReport?(s.report?.revision??0)+1:s.report.revision;
  if(eventRevision>2147483647||reportRevision>2147483647)return stop('REVISION_LIMIT_REQUIRES_REVIEW');
  if(active&&!writeReport)return stop('ONE_SIDED_CORRECTION_REQUIRES_REVIEW');
  const performances=writeReport?p.performances.map(v=>({...v,revision:reportRevision})):structuredClone(s.performances);
  return {status:'READY',issues:[],command:{event:fresh.command.event,facts:fresh.command.facts,eventHash:fresh.command.contentHash,eventRevision,
    eventReviewReference:e.reviewReference,insertEvent:!s.event,writeEvent,previousEventRevision:currentEvent?.revision??0,
    sourceReference:reference,report:structuredClone(r.report),reportHash:p.reportHash,readerClubId:r.readerClubId,reportRevision,
    reportReviewReference:r.reviewReference,writeReport,previousReportRevision:s.report?.revision??0,performances,
    performanceHash:performanceSetHash(performances),mapping:map}};
}
