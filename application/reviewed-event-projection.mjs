import {planEventFixtureBindings} from './event-fixture-binding-plan.mjs';

// A successful scoped read can establish lack of current visibility, not deletion.
// Preserve last-known facts/anchors, but do not keep offering a current report.
export function reconcileReviewedEvents(catalog,data,readerClubId,review){
 const projected=projectReviewedEvents(catalog,data,readerClubId,review);
 const visible=new Map(data.events.map(event=>[event.eventId,event]));
 let changed=false;
 const reconciled=projected.map(row=>{
  if(!row.eventId)return row;
  const event=visible.get(row.eventId);
  const stale=event&&(event.revision<row.eventRevision||(event.reportState==='published'&&event.reportRevision<(row.reportRevision??0)));
  const availability=!event?'unavailable':stale?(row.eventAvailability??'available'):'available';
  if(row.eventAvailability===availability)return row;
  changed=true;return {...row,eventAvailability:availability};
 });
 return changed?reconciled:projected;
}

// Only a caller-owned, evidence-backed registry may be supplied. This is a
// read projection, not publication or permission to discover unreviewed IDs.
export function projectReviewedEvents(catalog,data,readerClubId,review){
 let plan=planEventFixtureBindings({catalog,data,readerClubId,review});
 if(plan.status==='REVIEW_REQUIRED'){
  // A report can finish loading after the catalog request started. Preserve
  // that newer row, while allowing unrelated current events to refresh.
  if(!plan.issues.every(i=>i.code==='STALE_REVISION'))throw Error('Unreviewed event projection');
  const stale=new Set(plan.issues.map(i=>i.eventId));
  const events=data.events.filter(e=>!stale.has(e.eventId));
  if(!events.length)return catalog;
  plan=planEventFixtureBindings({catalog,data:{...data,events,readableEventCount:events.length},readerClubId,review});
  if(plan.status==='REVIEW_REQUIRED')throw Error('Unreviewed event projection');
 }
 if(plan.status==='NO_READABLE_EVENTS')return catalog;
 const byKey=new Map(plan.entries.map(entry=>[entry.fixtureKey,entry]));
 let changed=false;
 const project=(entry,prior={})=>{
  const e=entry.event,f=e.facts;
  const fields={fixtureKey:entry.fixtureKey,round:entry.round,home:e.home,away:e.away,
   eventId:e.eventId,eventRevision:e.revision,eventStatus:f.status,reportState:e.reportState,
   sourceReference:e.sourceReference,reportRevision:e.reportRevision,date:f.localDate,
   kickoffAsDisplayed:f.kickoffAt?new Date(Date.parse(f.kickoffAt)+7*3600000).toISOString().slice(11,16):'—',
   venue:f.venueName,homeScore:f.homeScore,awayScore:f.awayScore};
  if(Object.entries(fields).every(([key,value])=>prior[key]===value))return prior;
  changed=true;return {...prior,...fields};
 };
 const projected=catalog.map(row=>{
  const entry=byKey.get(row.fixtureKey);if(!entry)return row;
  byKey.delete(row.fixtureKey);return project(entry,row);
 });
 for(const entry of byKey.values())projected.push(project(entry));
 return changed?projected:catalog;
}
