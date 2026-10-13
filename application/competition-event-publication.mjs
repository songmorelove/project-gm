import {z} from 'zod';
import {fingerprint} from './ingestion.mjs';

const text=z.string().trim().min(1).max(500);
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const id=prefix=>z.string().regex(new RegExp('^'+prefix+'_[A-Z0-9_]+$'));
const calendar=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s);
export const competitionEventIdentity=z.object({
  id:id('EVT'),editionId:id('CPS'),providerNamespace:text,providerEventKey:text,
  homeClubId:id('CLB'),awayClubId:id('CLB'),reviewReference:text,evidenceSha256:hash,
}).strict().refine(e=>e.homeClubId!==e.awayClubId);
export const competitionEventFacts=z.object({
  localDate:calendar.nullable(),
  kickoffAt:z.string().datetime({offset:true}).nullable(),
  venueName:text.nullable(),
  status:z.enum(['SCHEDULED','FINISHED','POSTPONED','CANCELLED','ABANDONED']),
  homeScore:z.number().int().min(0).max(2147483647).nullable(),
  awayScore:z.number().int().min(0).max(2147483647).nullable(),
}).strict().superRefine((f,ctx)=>{
  if((f.status==='FINISHED')!==(f.homeScore!==null&&f.awayScore!==null)||((f.homeScore===null)!==(f.awayScore===null)))ctx.addIssue({code:'custom',message:'Result/status mismatch'});
  if(f.kickoffAt){
    const timestamp=Date.parse(f.kickoffAt);
    if(!Number.isFinite(timestamp)){ctx.addIssue({code:'custom',message:'Invalid kickoff timestamp'});return;}
    const date=new Date(timestamp+7*3600000).toISOString().slice(0,10);
    if(date!==f.localDate)ctx.addIssue({code:'custom',message:'Bangkok calendar mismatch'});
  }
});
const inputSchema=z.object({event:competitionEventIdentity,facts:competitionEventFacts,
  reviewReference:text,expectedRevision:z.number().int().min(0).max(2147483646),expectedHash:hash.nullable(),
}).strict();
const normalizeFacts=f=>({...f,kickoffAt:f.kickoffAt?new Date(f.kickoffAt).toISOString():null});

// Trusted preparation, not an authorization decision. No IDs are allocated here.
// Inputs must already have an explicit reviewed provider-event identity.
export function prepareCompetitionEventPublication(input,stored={event:null,revisions:[],linkedReports:false}) {
  const blocked=issue=>({status:'BLOCKED',issues:[issue],command:null});
  const conflict=issue=>({status:'CONFLICT',issues:[issue],command:null});
  const parsed=inputSchema.safeParse(input);
  if(!parsed.success)return blocked('INVALID_EVENT_INPUT');
  const value=parsed.data,facts=normalizeFacts(value.facts),contentHash=fingerprint(facts);
  if((value.expectedRevision===0)!==(value.expectedHash===null))return blocked('EXPECTED_TOKEN_PAIR_REQUIRED');
  if(!stored||typeof stored!=='object'||Array.isArray(stored)||!Array.isArray(stored.revisions)||typeof stored.linkedReports!=='boolean'||(stored.event!==null&&(!stored.event||typeof stored.event!=='object'||Array.isArray(stored.event))))return blocked('INVALID_STORED_STATE');
  const event=stored.event;
  if(event){
    const prior=competitionEventIdentity.safeParse(event.identity);
    if(!prior.success||typeof event.published!=='boolean')return blocked('INVALID_STORED_IDENTITY');
    if(fingerprint(prior.data)!==fingerprint(value.event))return conflict('IMMUTABLE_EVENT_IDENTITY_CHANGED');
    if(!event.published)return blocked('WITHDRAWN_EVENT_REQUIRES_REVIEW');
  }else if(stored.revisions.length)return blocked('ORPHAN_REVISIONS');
  const seen=new Set();
  for(const r of stored.revisions){
    if(!r||typeof r!=='object'||Array.isArray(r))return blocked('INVALID_STORED_REVISION');
    const parsedFacts=competitionEventFacts.safeParse(r.facts);
    if(!Number.isInteger(r.revision)||r.revision<1||r.revision>2147483647||seen.has(r.revision)||typeof r.published!=='boolean'||!parsedFacts.success||r.contentHash!==fingerprint(normalizeFacts(parsedFacts.data)))return blocked('INVALID_STORED_REVISION');
    seen.add(r.revision);
  }
  const published=stored.revisions.filter(r=>r.published);
  if(published.length>1)return blocked('AMBIGUOUS_CURRENT_REVISION');
  const current=published[0];
  if(event&&!current&&stored.revisions.length)return blocked('WITHDRAWN_HISTORY_REQUIRES_REVIEW');
  // Identical retry is safe even after the caller missed a successful response.
  if(current?.contentHash===contentHash)return {status:'NO_CHANGE',issues:[],command:null,revision:current.revision};
  if((current?.revision??0)!==value.expectedRevision||(current?.contentHash??null)!==value.expectedHash)return conflict('STALE_REVISION');
  if(stored.linkedReports)return blocked('LINKED_REPORT_REQUIRES_ATOMIC_REPORT_WORKFLOW');
  if(stored.revisions.some(r=>r.revision>(current?.revision??0)))return blocked('DRAFT_REVISION_REQUIRES_REVIEW');
  const revision=(current?.revision??0)+1;
  return {status:'READY',issues:[],command:{event:value.event,facts,reviewReference:value.reviewReference,
    expectedRevision:value.expectedRevision,expectedHash:value.expectedHash,revision,contentHash,insertEvent:!event}};
}
