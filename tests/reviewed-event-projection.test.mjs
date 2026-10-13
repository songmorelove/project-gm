import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectReviewedEvents,reconcileReviewedEvents} from '../application/reviewed-event-projection.mjs';
import {createFixtureCatalog,reportReference,applyPublishedFixture} from '../application/matchday-catalog.mjs';
import {prepareNextPublicationCandidate} from '../scripts/prepare-next-publication-candidate.mjs';
import {prepareExpansionCandidate} from '../scripts/prepare-expansion-candidate.mjs';
import * as presentation from '../application/matchday-fixture-state.mjs';

const root=new URL('../',import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const review=json('application/reviewed-event-fixtures.json'),club=review.readerClubId;
const source=readFileSync(new URL('application/match-report.ts',root),'utf8');
const reports=[...source.matchAll(/import \w+ from '(\.\.\/data-staging\/[^']+\.json)'/g)].map(m=>json(m[1].slice(3)));
const base=createFixtureCatalog(json('data-staging/thai-league-2/2026-27/matches-normalized.json').matches,reports);
const candidates=[prepareNextPublicationCandidate(),prepareExpansionCandidate()];
const events=candidates.flatMap(c=>c.inputs.map(i=>{
 const e=i.eventPublication.event,r=i.reportPublication.report;
 return {eventId:e.id,editionId:e.editionId,providerNamespace:e.providerNamespace,providerEventKey:e.providerEventKey,
  homeClubId:e.homeClubId,awayClubId:e.awayClubId,home:r.home,away:r.away,revision:1,facts:i.eventPublication.facts,
  reportState:'published',sourceReference:reportReference(r),reportRevision:1};
}));
const payload=(items=events)=>({status:'available',readerClubId:club,editionId:review.editionId,readableEventCount:items.length,events:items});
const apply=(catalog=base,items=events,registry=review)=>projectReviewedEvents(catalog,payload(items),club,registry);
const noReport=e=>({...structuredClone(e),reportState:'not-readable',sourceReference:null,reportRevision:null});

test('successful missing-event reconciliation keeps 306 anchors and last facts but marks only previously observed events unavailable',()=>{
 const current=reconcileReviewedEvents(base,payload(),club,review),next=reconcileReviewedEvents(current,payload(events.slice(1)),club,review);
 assert.equal(next.length,306);assert.deepEqual(next.map(m=>m.fixtureKey),base.map(m=>m.fixtureKey));
 const prior=current.find(m=>m.eventId===events[0].eventId),missing=next.find(m=>m.eventId===events[0].eventId);
 assert.equal(missing.eventAvailability,'unavailable');assert.equal(missing.homeScore,prior.homeScore);assert.equal(missing.date,prior.date);
 assert.equal(next.filter(m=>m.eventAvailability==='available').length,7);assert.equal(next.filter(m=>m.eventAvailability===undefined).length,298);
 const report=reports.find(r=>reportReference(r)===missing.sourceReference);
 assert.equal(applyPublishedFixture(next,report,99),next,'late opened-report callback cannot bypass lost event visibility');
 assert.equal(reconcileReviewedEvents(next,payload(events.slice(1)),club,review),next,'replay keeps stable row references');
});

test('empty visibility is not deletion; returning visibility restores only a non-stale reviewed revision',()=>{
 const fresh={...events[0],revision:2,reportRevision:2};
 const current=reconcileReviewedEvents(base,payload([fresh]),club,review);
 const empty={status:'unavailable',editionId:review.editionId,readerClubId:club,readableEventCount:0,events:[]};
 const missing=reconcileReviewedEvents(current,empty,club,review);assert.equal(missing.length,306);
 assert.equal(missing.find(m=>m.eventId===fresh.eventId).eventAvailability,'unavailable');
 const stale=reconcileReviewedEvents(missing,payload([events[0]]),club,review);
 assert.equal(stale.find(m=>m.eventId===fresh.eventId).eventAvailability,'unavailable');
 const restored=reconcileReviewedEvents(missing,payload([fresh]),club,review);
 assert.equal(restored.find(m=>m.eventId===fresh.eventId).eventAvailability,'available');
 assert.throws(()=>reconcileReviewedEvents(current,{...empty,readerClubId:'OTHER'},club,review));
 assert.equal(current.find(m=>m.eventId===fresh.eventId).eventAvailability,'available','invalid payload did not mutate prior state');
});

test('runtime registry exactly freezes the eight committed-manifest identities and existing report anchors',()=>{
 assert.deepEqual(review.manifestHashes,candidates.map(c=>c.manifestHash));assert.equal(review.bindings.length,8);
 const inputs=candidates.flatMap(c=>c.inputs);
 for(const b of review.bindings){
  const input=inputs.find(i=>i.eventPublication.event.id===b.eventId);assert.ok(input);
  const {evidenceSha256,reviewReference}=input.mapping;
  assert.equal(b.evidenceSha256,evidenceSha256);assert.equal(b.reviewReference,reviewReference);
  const e=events.find(e=>e.eventId===b.eventId);
  for(const key of ['editionId','providerNamespace','providerEventKey','homeClubId','awayClubId','home','away','sourceReference'])assert.equal(b[key],e[key]);
  assert.deepEqual(b.target,{kind:'snapshot',fixtureKey:base.find(m=>m.sourceReference===b.sourceReference).fixtureKey});
 }
});

test('projection preserves all 306 fixtures, updates eight, is immutable and replay-idempotent',()=>{
 const before=structuredClone(base),next=apply();
 assert.equal(next.length,306);assert.equal(next.filter(m=>m.eventId).length,8);assert.deepEqual(base,before);assert.equal(apply(next),next);
 assert.equal(next.filter((m,i)=>m!==base[i]).length,8);
 for(const e of events){const m=next.find(m=>m.eventId===e.eventId);assert.equal(m.eventStatus,'FINISHED');assert.equal(m.reportState,'published');assert.equal(m.date,e.facts.localDate);}
});

test('readable event with no readable report clears prior report pointer while preserving result',()=>{
 const current=apply(),event=noReport(events[0]),next=apply(current,[event]);
 const row=next.find(m=>m.eventId===event.eventId);
 assert.equal(row.sourceReference,null);assert.equal(row.reportRevision,null);assert.equal(row.reportState,'not-readable');
 assert.equal(row.homeScore,event.facts.homeScore);assert.equal(presentation.isFixtureResult(row),true);
 assert.equal(apply(next,[events[0]]).find(m=>m.eventId===event.eventId).fixtureKey,row.fixtureKey);
});

test('non-final revisions remove stale scores and tolerate unknown dates; delayed old events cannot restore them',()=>{
 for(const status of ['POSTPONED','CANCELLED','ABANDONED','SCHEDULED']){
  const e=noReport(events[0]);e.revision=2;e.facts={...e.facts,status,localDate:null,kickoffAt:null,homeScore:null,awayScore:null};
  const next=apply(apply(),[e]),row=next.find(m=>m.eventId===e.eventId);
  assert.equal(row.date,null);assert.equal(row.homeScore,null);assert.equal(row.sourceReference,null);assert.equal(presentation.isFixtureResult(row),false);
  assert.equal(presentation.isFixtureUpcoming(row),status==='SCHEDULED');assert.equal(apply(next,[events[0]]),next);
 }
});

test('late catalog preserves newer observed report but still updates unrelated fresh event',()=>{
 const current=apply().map(m=>m.eventId===events[0].eventId?{...m,reportRevision:3,date:'2026-10-01'}:m);
 const fresh=structuredClone(events[1]);fresh.revision=2;fresh.reportRevision=2;fresh.facts.localDate='2026-10-02';fresh.facts.kickoffAt=null;
 const next=apply(current,[events[0],fresh]);assert.equal(next.find(m=>m.eventId===events[0].eventId).date,'2026-10-01');
 assert.equal(next.find(m=>m.eventId===fresh.eventId).date,'2026-10-02');
});

test('unreviewed or conflicting event rejects the entire projection instead of falling back to names',()=>{
 for(const change of [{eventId:'EVT_UNREVIEWED'},{providerEventKey:'UNREVIEWED'},{home:'OTHER'},{sourceReference:'["thaileague","2026/27",226,900000002]'}]){
  assert.throws(()=>apply(base,[events[1],{...events[0],...change}]));
 }
 const stale=apply().map(m=>({...m,eventRevision:3}));
 assert.throws(()=>apply(stale,[events[0],{...events[1],home:'WRONG'}]));
});

test('unavailable response does not delete fixtures or manufacture full-season coverage',()=>{
 const current=apply();assert.equal(projectReviewedEvents(current,{status:'unavailable',editionId:review.editionId,readerClubId:club,events:[],readableEventCount:0},club,review),current);
});

test('synthetic explicitly reviewed new event appends once and late report uses that same key',()=>{
 const e=noReport(events[0]);e.eventId='EVT_SYNTHETIC_DISCOVERY';e.providerEventKey='SYNTHETIC_DISCOVERY';
 const registry=structuredClone(review);registry.bindings=[{...registry.bindings[0],eventId:e.eventId,providerEventKey:e.providerEventKey,sourceReference:null,
  target:{kind:'new-event',round:99,absenceReviewReference:'SYNTHETIC_TEST_ONLY'}}];
 const first=apply(base,[e],registry);assert.equal(first.length,307);assert.equal(apply(first,[e],registry),first);
 e.reportState='published';e.sourceReference='["thaileague","2026/27",226,900000003]';e.reportRevision=1;
 assert.throws(()=>apply(first,[e],registry));registry.bindings[0].sourceReference=e.sourceReference;
 const next=apply(first,[e],registry);assert.equal(next.length,307);assert.equal(next[306].fixtureKey,first[306].fixtureKey);assert.equal(next[306].sourceReference,e.sourceReference);
});

test('status text and ordering handle unknown dates without treating cancellations as upcoming or 0-0',()=>{
 const unknown={date:null,kickoffAsDisplayed:'—',homeScore:null,awayScore:null,eventStatus:'CANCELLED'};
 assert.equal(presentation.fixtureDateLabel(null),'Date to be confirmed');assert.equal(presentation.fixtureScoreLabel(unknown),'Cancelled');
 assert.equal(presentation.isFixtureUpcoming(unknown),false);assert.equal(presentation.isFixtureResult(unknown),false);
 const dated={...unknown,date:'2026-10-08'};assert.deepEqual([unknown,dated].sort(presentation.compareFixtureDates),[dated,unknown]);
 assert.equal(presentation.fixtureDateLabel('2026-10-08',{weekday:'short'}),'Thu');
 assert.equal(presentation.fixtureScoreLabel({...unknown,eventStatus:'FINISHED',homeScore:0,awayScore:0}),'0 – 0');
});
