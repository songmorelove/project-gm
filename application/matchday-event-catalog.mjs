import {parseReportReference} from './match-report-read.mjs';
const positive=n=>Number.isSafeInteger(n)&&n>0;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const text=s=>typeof s==='string'&&s.trim().length>0;

// Browser projection only. Server authorization/hash checks remain authoritative.
export function validEventCatalogResponse(data,readerClubId){
 if(!data||data.readerClubId!==readerClubId||!Array.isArray(data.events)||data.readableEventCount!==data.events.length||data.events.length>500)return false;
 if(data.status==='unavailable')return data.events.length===0&&(data.editionId===null||data.editionId==='CPS_ENG008_001');
 if(data.status!=='available'||data.editionId!=='CPS_ENG008_001'||!data.events.length)return false;
 const ids=new Set(),providers=new Set(),refs=new Set();
 for(const e of data.events){
  const f=e?.facts;
  if(!e||!/^EVT_[A-Z0-9_]+$/.test(e.eventId??'')||ids.has(e.eventId)||e.editionId!==data.editionId||
   e.providerNamespace!=='thaileague'||!text(e.providerEventKey)||providers.has(e.providerEventKey)||
   ![e.homeClubId,e.awayClubId].every(id=>/^CLB_[A-Z0-9_]+$/.test(id??''))||e.homeClubId===e.awayClubId||
   !text(e.home)||!text(e.away)||e.home===e.away||!positive(e.revision)||!f||
   !(f.localDate===null||date(f.localDate))||!(f.venueName===null||text(f.venueName))||
   !['SCHEDULED','FINISHED','POSTPONED','CANCELLED','ABANDONED'].includes(f.status)||
   !(f.kickoffAt===null||(typeof f.kickoffAt==='string'&&Number.isFinite(Date.parse(f.kickoffAt)))))return false;
  if(f.status==='FINISHED'?(!date(f.localDate)||!count(f.homeScore)||!count(f.awayScore)):(f.homeScore!==null||f.awayScore!==null))return false;
  if(f.kickoffAt!==null){
   const local=new Date(Date.parse(f.kickoffAt)+7*3600000).toISOString();
   if(local.slice(0,10)!==f.localDate||local.slice(17)!=='00.000Z')return false;
  }
  if(e.reportState==='published'){
   const ref=parseReportReference(e.sourceReference);
   if(!ref||ref[1]!=='2026/27'||ref[2]!==226||refs.has(e.sourceReference)||!positive(e.reportRevision)||f.status!=='FINISHED')return false;
   refs.add(e.sourceReference);
  }else if(e.reportState!=='not-readable'||e.sourceReference!==null||e.reportRevision!==null)return false;
  ids.add(e.eventId);providers.add(e.providerEventKey);
 }
 return true;
}

// Legacy first-activation projection, retained for its regression contract.
// Matchday now uses projectReviewedEvents with an explicit reviewed registry.
// This helper intentionally updates only existing reviewed report anchors.
// Unknown/new events, unlinked results and non-final fixtures need a separate
// reviewed snapshot binding/status presentation; never infer one from names.
export function applyEventCatalog(catalog,data,readerClubId){
 if(!validEventCatalogResponse(data,readerClubId))throw Error('Invalid event catalog');
 if(data.status!=='available')return catalog;
 let changed=false;
 const result=catalog.map(m=>{
  if(!m.sourceReference)return m;
  const e=data.events.find(e=>e.reportState==='published'&&e.sourceReference===m.sourceReference);
  if(!e)return m;
  if(catalog.filter(other=>other.sourceReference===m.sourceReference).length!==1||e.home!==m.home||e.away!==m.away||
   (m.eventId&&m.eventId!==e.eventId))throw Error('Unreviewed event binding');
  // A report opened after this request started may already be newer.
  if((m.reportRevision??0)>e.reportRevision||(m.eventRevision??0)>e.revision)return m;
  if(m.eventId===e.eventId&&m.eventRevision===e.revision&&m.reportRevision===e.reportRevision)return m;
  const f=e.facts;
  changed=true;
  return {...m,eventId:e.eventId,eventRevision:e.revision,reportRevision:e.reportRevision,
   date:f.localDate,kickoffAsDisplayed:f.kickoffAt?new Date(Date.parse(f.kickoffAt)+7*3600000).toISOString().slice(11,16):'—',
   venue:f.venueName,homeScore:f.homeScore,awayScore:f.awayScore};
 });
 return changed?result:catalog;
}
