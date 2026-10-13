import {validEventCatalogResponse} from './matchday-event-catalog.mjs';
import {parseReportReference} from './match-report-read.mjs';

const editionId='CPS_ENG008_001';
const text=value=>typeof value==='string'&&value.trim().length>0;
const positive=value=>Number.isSafeInteger(value)&&value>0;
const identityFields=['eventId','editionId','providerNamespace','providerEventKey','homeClubId','awayClubId','home','away'];
const result=(status,issues=[],entries=[])=>({status,issues,entries,writesPerformed:0,canPublish:false});
const eventKey=id=>JSON.stringify(['event',editionId,id]);

function validReference(reference){
 if(reference===null)return true;
 const parsed=parseReportReference(reference);
 return parsed?.[1]==='2026/27'&&parsed[2]===226;
}

function validFixture(row){
 if(!row||!text(row.fixtureKey)||!text(row.home)||!text(row.away)||row.home===row.away||!positive(row.round)||
  !validReference(row.sourceReference)||
  (row.eventId!==undefined&&!/^EVT_[A-Z0-9_]+$/.test(row.eventId))||
  (row.eventRevision!==undefined&&!positive(row.eventRevision))||
  (row.reportRevision!==null&&!positive(row.reportRevision)))return false;
 try{
  const key=JSON.parse(row.fixtureKey);
  return JSON.stringify(key)===row.fixtureKey&&(
   (key.length===6&&key[0]==='snapshot'&&key[1]==='2026/27'&&key[2]===226&&key[3]===row.round&&key[4]===row.home&&key[5]===row.away)||
   (key.length===3&&key[0]==='event'&&key[1]===editionId&&key[2]===row.eventId));
 }catch{return false;}
}

function validBinding(binding){
 if(!binding||binding.editionId!==editionId||binding.providerNamespace!=='thaileague'||
  !/^EVT_[A-Z0-9_]+$/.test(binding.eventId??'')||!text(binding.providerEventKey)||
  ![binding.homeClubId,binding.awayClubId].every(id=>/^CLB_[A-Z0-9_]+$/.test(id??''))||binding.homeClubId===binding.awayClubId||
  !text(binding.home)||!text(binding.away)||binding.home===binding.away||!validReference(binding.sourceReference)||
  !text(binding.reviewReference)||!(/^[a-f0-9]{64}$/.test(binding.evidenceSha256??'')))return false;
 const target=binding.target;
 return target?.kind==='snapshot'?text(target.fixtureKey):target?.kind==='new-event'&&positive(target.round)&&text(target.absenceReviewReference);
}

/**
 * Read-only binding preflight, NOT an importer, access check or projection.
 * `review` must come from retained human-reviewed identity/absence evidence;
 * an object carrying a review flag/hash does not establish that evidence.
 * New-event keys use an already allocated canonical ID, never names or dates.
 * A READY plan requires a caller-owned registry and status-aware consumer;
 * it does not authorize publication or prove withdrawal/full-season coverage.
 */
export function planEventFixtureBindings({catalog,data,readerClubId,review}={}){
 const issues=[];
 const issue=(code,eventId=null)=>issues.push({code,eventId});
 if(!/^CLB_[A-Z0-9_]+$/.test(readerClubId??'')||!validEventCatalogResponse(data,readerClubId))return result('REVIEW_REQUIRED',[{code:'INVALID_EVENT_CATALOG',eventId:null}]);
 if(!Array.isArray(catalog)||!catalog.every(validFixture))return result('REVIEW_REQUIRED',[{code:'INVALID_FIXTURE_CATALOG',eventId:null}]);
 const fixtures=new Map(),boundEvents=new Map(),boundReports=new Map();
 for(const row of catalog){
  if(fixtures.has(row.fixtureKey))issue('DUPLICATE_FIXTURE_KEY');
  fixtures.set(row.fixtureKey,row);
  if(row.eventId){
   if(boundEvents.has(row.eventId))issue('DUPLICATE_BOUND_EVENT',row.eventId);
   boundEvents.set(row.eventId,row.fixtureKey);
  }
  if(row.sourceReference){
   if(boundReports.has(row.sourceReference))issue('DUPLICATE_BOUND_REPORT',row.eventId??null);
   boundReports.set(row.sourceReference,row.fixtureKey);
  }
 }
 if(review?.status!=='REVIEWED'||review.editionId!==editionId||review.readerClubId!==readerClubId||!Array.isArray(review.bindings)){
  issue('REVIEWED_BINDINGS_REQUIRED');return result('REVIEW_REQUIRED',issues);
 }
 const bindings=new Map(),providers=new Set(),targets=new Set(),reports=new Set();
 for(const binding of review.bindings){
  if(!validBinding(binding)){issue('INVALID_REVIEWED_BINDING');continue;}
  const id=binding.eventId,key=binding.target.kind==='snapshot'?binding.target.fixtureKey:eventKey(id);
  if(bindings.has(id)||providers.has(binding.providerEventKey)||targets.has(key)||(binding.sourceReference&&reports.has(binding.sourceReference)))issue('DUPLICATE_REVIEWED_BINDING',id);
  bindings.set(id,binding);providers.add(binding.providerEventKey);targets.add(key);
  if(binding.sourceReference)reports.add(binding.sourceReference);
  const prior=fixtures.get(key);
  if(binding.target.kind==='snapshot'&&(!prior||!key.startsWith('["snapshot",')))issue('SNAPSHOT_TARGET_REQUIRED',id);
  if(prior&&(prior.home!==binding.home||prior.away!==binding.away||(prior.eventId&&prior.eventId!==id)||
   (prior.sourceReference&&prior.sourceReference!==binding.sourceReference)||
   (binding.target.kind==='new-event'&&prior.round!==binding.target.round)))issue('TARGET_IDENTITY_CONFLICT',id);
  if((boundEvents.has(id)&&boundEvents.get(id)!==key)||
   (binding.sourceReference&&boundReports.has(binding.sourceReference)&&boundReports.get(binding.sourceReference)!==key))issue('EXISTING_ANCHOR_CONFLICT',id);
 }
 const entries=[];
 for(const event of data.events){
  const binding=bindings.get(event.eventId);
  if(!binding){issue('EVENT_BINDING_REQUIRED',event.eventId);continue;}
  if(!identityFields.every(field=>binding[field]===event[field])||
   (event.reportState==='published'&&binding.sourceReference!==event.sourceReference)){
   issue('UNREVIEWED_EVENT_IDENTITY',event.eventId);continue;
  }
  const fixtureKey=binding.target.kind==='snapshot'?binding.target.fixtureKey:eventKey(event.eventId),prior=fixtures.get(fixtureKey);
  if(prior&&((prior.eventRevision??0)>event.revision||
   (event.reportState==='published'&&(prior.reportRevision??0)>event.reportRevision))){
   issue('STALE_REVISION',event.eventId);continue;
  }
  entries.push({action:prior?'USE_EXISTING_FIXTURE':'ADD_REVIEWED_EVENT',fixtureKey,
   round:prior?.round??binding.target.round,
   // A not-readable event carries null report fields. Never spread a prior
   // snapshot/report over it or interpret it as a pending/deleted report.
   event:structuredClone(event)});
 }
 if(issues.length)return result('REVIEW_REQUIRED',issues);
 return result(data.status==='available'?'READY_FOR_PROJECTION_REVIEW':'NO_READABLE_EVENTS',[],entries);
}
