import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planEventFixtureBindings} from '../application/event-fixture-binding-plan.mjs';
import {createFixtureCatalog,reportReference} from '../application/matchday-catalog.mjs';
import {prepareNextPublicationCandidate} from '../scripts/prepare-next-publication-candidate.mjs';
import {prepareExpansionCandidate} from '../scripts/prepare-expansion-candidate.mjs';

// All identities below are synthetic test inputs, never production allocations.
const editionId='CPS_ENG008_001',readerClubId='CLB_POLICE_TERO';
const sourceReference='["thaileague","2026/27",226,900000001]';
const identity={eventId:'EVT_SYNTHETIC_BINDING_1',editionId,providerNamespace:'thaileague',providerEventKey:'SYNTHETIC_1',
 homeClubId:'CLB_SYNTHETIC_HOME',awayClubId:'CLB_SYNTHETIC_AWAY',home:'Synthetic home',away:'Synthetic away'};
const event={...identity,revision:1,facts:{localDate:'2026-10-07',kickoffAt:null,venueName:null,status:'FINISHED',homeScore:2,awayScore:1},
 reportState:'not-readable',sourceReference:null,reportRevision:null};
const snapshot={fixtureKey:JSON.stringify(['snapshot','2026/27',226,1,identity.home,identity.away]),round:1,
 home:identity.home,away:identity.away,sourceReference:null,reportRevision:null};
const binding={...identity,sourceReference:null,reviewReference:'SYNTHETIC_REVIEW_ONLY',evidenceSha256:'a'.repeat(64),
 target:{kind:'snapshot',fixtureKey:snapshot.fixtureKey}};
const published=()=>({...event,reportState:'published',sourceReference,reportRevision:1});
function input(){return structuredClone({catalog:[snapshot],data:{status:'available',editionId,readerClubId,readableEventCount:1,events:[event]},
 readerClubId,review:{status:'REVIEWED',editionId,readerClubId,bindings:[binding]}});}
function ready(q){const r=planEventFixtureBindings(q);assert.equal(r.status,'READY_FOR_PROJECTION_REVIEW',JSON.stringify(r.issues));
 assert.equal(r.canPublish,false);assert.equal(r.writesPerformed,0);return r;}
function blocked(q,code){const r=planEventFixtureBindings(q);assert.equal(r.status,'REVIEW_REQUIRED');assert.deepEqual(r.entries,[]);
 assert.ok(r.issues.some(i=>i.code===code),JSON.stringify(r.issues));assert.equal(r.canPublish,false);return r;}
function newEventInput(){const q=input();q.catalog=[];q.review.bindings[0].target={kind:'new-event',round:5,absenceReviewReference:'SYNTHETIC_ABSENCE_REVIEW'};return q;}
function observedFixture(entry){return {fixtureKey:entry.fixtureKey,round:entry.round,home:entry.event.home,away:entry.event.away,
 eventId:entry.event.eventId,eventRevision:entry.event.revision,sourceReference:entry.event.sourceReference,reportRevision:entry.event.reportRevision};}

test('reviewed no-report snapshot binding stages real result facts without inventing a report or mutating inputs',()=>{
 const q=input(),before=structuredClone(q),r=ready(q),entry=r.entries[0];
 assert.equal(entry.action,'USE_EXISTING_FIXTURE');assert.equal(entry.fixtureKey,snapshot.fixtureKey);
 assert.deepEqual(entry.event,event);assert.equal(entry.event.facts.homeScore,2);assert.deepEqual(q,before);
 entry.event.facts.homeScore=99;assert.deepEqual(q,before);
});

test('dates, score and venue corrections do not become identity or allocate another fixture',()=>{
 const q=input();Object.assign(q.data.events[0].facts,{localDate:'2026-10-08',homeScore:3,awayScore:2,venueName:'Synthetic venue'});
 const r=ready(q);assert.equal(r.entries.length,1);assert.equal(r.entries[0].fixtureKey,snapshot.fixtureKey);
 assert.equal(r.entries[0].event.facts.localDate,'2026-10-08');
});

test('new events require explicit absence and round review; key uses the existing canonical ID',()=>{
 const q=newEventInput(),entry=ready(q).entries[0];
 assert.equal(entry.action,'ADD_REVIEWED_EVENT');assert.equal(entry.fixtureKey,JSON.stringify(['event',editionId,identity.eventId]));assert.equal(entry.round,5);
 for(const target of [{kind:'new-event',round:5},{kind:'new-event',round:0,absenceReviewReference:'review'},{kind:'auto',round:5},null]){
  const bad=newEventInput();bad.review.bindings[0].target=target;blocked(bad,'INVALID_REVIEWED_BINDING');
 }
});

test('late report reuses a new-event anchor, with a separately reviewed report reference',()=>{
 const q=newEventInput(),first=ready(q).entries[0];q.catalog=[observedFixture(first)];q.data.events=[published()];
 blocked(q,'UNREVIEWED_EVENT_IDENTITY');
 q.review.bindings[0].sourceReference=sourceReference;
 const second=ready(q).entries[0];assert.equal(second.action,'USE_EXISTING_FIXTURE');assert.equal(second.fixtureKey,first.fixtureKey);
 assert.equal(second.event.sourceReference,sourceReference);
});

test('late report reuses the reviewed snapshot anchor too',()=>{
 const q=input();q.catalog=[observedFixture(ready(q).entries[0])];q.data.events=[published()];q.review.bindings[0].sourceReference=sourceReference;
 assert.equal(ready(q).entries[0].fixtureKey,snapshot.fixtureKey);
});

test('scheduled, postponed, cancelled and abandoned events retain null scores/date, not a fake 0-0',()=>{
 for(const status of ['SCHEDULED','POSTPONED','CANCELLED','ABANDONED']){
  const q=input();Object.assign(q.data.events[0].facts,{status,localDate:null,homeScore:null,awayScore:null});
  const staged=ready(q).entries[0].event;assert.equal(staged.facts.status,status);assert.equal(staged.facts.homeScore,null);assert.equal(staged.facts.localDate,null);
 }
});

test('lost report readability stages null reference instead of carrying the old saved report',()=>{
 const q=input();q.catalog[0].sourceReference=sourceReference;q.catalog[0].reportRevision=2;q.review.bindings[0].sourceReference=sourceReference;
 const staged=ready(q).entries[0].event;assert.equal(staged.reportState,'not-readable');assert.equal(staged.sourceReference,null);assert.equal(staged.reportRevision,null);
 assert.equal(q.catalog[0].sourceReference,sourceReference);
});

test('unavailable visibility yields no entries and is not a delete or season completeness instruction',()=>{
 const q=input();q.data={status:'unavailable',editionId:null,readerClubId,readableEventCount:0,events:[]};
 const before=structuredClone(q),r=planEventFixtureBindings(q);assert.equal(r.status,'NO_READABLE_EVENTS');assert.deepEqual(r.entries,[]);assert.deepEqual(q,before);
});

test('unknown events and candidate-only reviews cannot bind on matching names/date',()=>{
 const q=input();q.review.bindings=[];blocked(q,'EVENT_BINDING_REQUIRED');
 for(const review of [undefined,{...input().review,status:'CANDIDATE'},{...input().review,readerClubId:'CLB_OTHER'},{...input().review,editionId:'CPS_OTHER'}]){
  const q=input();q.review=review;blocked(q,'REVIEWED_BINDINGS_REQUIRED');
 }
});

test('provider, canonical teams, ordered labels and report reference must all match the review',()=>{
 for(const [field,value] of [['eventId','EVT_OTHER'],['providerEventKey','OTHER'],['homeClubId','CLB_OTHER'],['awayClubId','CLB_OTHER'],['home','Other'],['away','Other']]){
  const q=input();q.data.events[0][field]=value;blocked(q,field==='eventId'?'EVENT_BINDING_REQUIRED':'UNREVIEWED_EVENT_IDENTITY');
 }
 const q=input();q.data.events=[published()];blocked(q,'UNREVIEWED_EVENT_IDENTITY');
});

test('missing or malformed review evidence and target are rejected',()=>{
 for(const change of [{evidenceSha256:''},{reviewReference:''},{sourceReference:undefined},{sourceReference:'["thaileague","2025/26",226,1]'},{target:{kind:'snapshot',fixtureKey:'missing'}}]){
  const q=input();Object.assign(q.review.bindings[0],change);blocked(q,change.target?'SNAPSHOT_TARGET_REQUIRED':'INVALID_REVIEWED_BINDING');
 }
});

test('duplicate reviewed IDs, providers, targets and reports fail the whole plan',()=>{
 for(const change of [{},{eventId:'EVT_OTHER'},{eventId:'EVT_OTHER',providerEventKey:'OTHER'},
  {eventId:'EVT_OTHER',providerEventKey:'OTHER',target:{kind:'new-event',round:2,absenceReviewReference:'review'}}]){
  const q=input();q.review.bindings[0].sourceReference=sourceReference;
  q.review.bindings.push({...structuredClone(q.review.bindings[0]),...change});blocked(q,'DUPLICATE_REVIEWED_BINDING');
 }
});

test('duplicate fixture keys/events/reports are rejected even if the response is unavailable',()=>{
 for(const mode of ['key','event','report']){
  const q=input();if(mode==='event')q.catalog[0].eventId=identity.eventId;if(mode==='report')q.catalog[0].sourceReference=sourceReference;
  const other=structuredClone(q.catalog[0]);if(mode!=='key'){other.round=2;other.fixtureKey=JSON.stringify(['snapshot','2026/27',226,2,identity.home,identity.away]);}
  q.catalog.push(other);q.data={status:'unavailable',editionId,readerClubId,readableEventCount:0,events:[]};
  blocked(q,{key:'DUPLICATE_FIXTURE_KEY',event:'DUPLICATE_BOUND_EVENT',report:'DUPLICATE_BOUND_REPORT'}[mode]);
 }
});

test('a new-event declaration cannot duplicate an already bound event or report',()=>{
 for(const mode of ['event','report']){
  const q=newEventInput();q.catalog=[structuredClone(snapshot)];
  if(mode==='event')q.catalog[0].eventId=identity.eventId;
  else{q.catalog[0].sourceReference=sourceReference;q.review.bindings[0].sourceReference=sourceReference;}
  blocked(q,'EXISTING_ANCHOR_CONFLICT');
 }
});

test('existing fixture identity cannot be rebound to another event or report',()=>{
 for(const change of [{eventId:'EVT_OTHER'},{sourceReference:'["thaileague","2026/27",226,900000002]'}]){
  const q=input();Object.assign(q.catalog[0],change);blocked(q,'TARGET_IDENTITY_CONFLICT');
 }
 const q=newEventInput(),entry=ready(q).entries[0];q.catalog=[observedFixture(entry)];q.review.bindings[0].target.round=6;blocked(q,'TARGET_IDENTITY_CONFLICT');
});

test('stale event or report revisions yield no partial plan, while current replay retains the same key',()=>{
 for(const change of [{eventRevision:2},{reportRevision:2}]){
  const q=input();q.data.events=[published()];q.review.bindings[0].sourceReference=sourceReference;Object.assign(q.catalog[0],change);blocked(q,'STALE_REVISION');
 }
 const q=input();q.catalog=[observedFixture(ready(q).entries[0])];assert.equal(ready(q).entries[0].fixtureKey,snapshot.fixtureKey);
});

test('one unreviewed event suppresses otherwise valid entries; no partial success',()=>{
 const q=input();q.data.events.push({...structuredClone(event),eventId:'EVT_OTHER',providerEventKey:'OTHER'});q.data.readableEventCount=2;
 blocked(q,'EVENT_BINDING_REQUIRED');
});

test('malformed inputs and cross-edition snapshots fail closed without exceptions',()=>{
 assert.equal(planEventFixtureBindings().status,'REVIEW_REQUIRED');
 const unscoped=input();delete unscoped.readerClubId;delete unscoped.data.readerClubId;delete unscoped.review.readerClubId;blocked(unscoped,'INVALID_EVENT_CATALOG');
 for(const data of [null,{...input().data,readableEventCount:2},{...input().data,readerClubId:'CLB_OTHER'}]){const q=input();q.data=data;blocked(q,'INVALID_EVENT_CATALOG');}
 for(const catalog of [null,[{}],[{...snapshot,fixtureKey:'not-json'}],[{...snapshot,fixtureKey:JSON.stringify(['snapshot','2025/26',226,1,identity.home,identity.away])}]]){
  const q=input();q.catalog=catalog;blocked(q,'INVALID_FIXTURE_CATALOG');
 }
});

test('retained eight-event manifests resolve eight existing anchors in the full 306/35 snapshot, offline only',()=>{
 const candidates=[prepareNextPublicationCandidate(),prepareExpansionCandidate()];
 assert.deepEqual(candidates.map(c=>c.manifestHash),[
  '0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a',
  '1102c98bc4b9aca1bbf1ba43f3cae0addcfd9b61572ced9f30731b60fbb5a5bf']);
 const root=new URL('../',import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
 const source=readFileSync(new URL('application/match-report.ts',root),'utf8');
 const reports=[...source.matchAll(/import \w+ from '(\.\.\/data-staging\/[^']+\.json)'/g)].map(m=>json(m[1].slice(3)));
 const catalog=createFixtureCatalog(json('data-staging/thai-league-2/2026-27/matches-normalized.json').matches,reports);
 const events=[],bindings=[];
 for(const candidate of candidates)for(const input of candidate.inputs){
  const {event:e,facts}=input.eventPublication,r=input.reportPublication.report,reference=reportReference(r);
  const identity={eventId:e.id,editionId:e.editionId,providerNamespace:e.providerNamespace,providerEventKey:e.providerEventKey,
   homeClubId:e.homeClubId,awayClubId:e.awayClubId,home:r.home,away:r.away};
  // Only reuse the already reviewed frozen report anchor, not a date/name search.
  const anchors=catalog.filter(m=>m.sourceReference===reference);assert.equal(anchors.length,1);
  events.push({...identity,revision:1,facts,reportState:'published',sourceReference:reference,reportRevision:1});
  bindings.push({...identity,sourceReference:reference,reviewReference:input.mapping.reviewReference,evidenceSha256:input.mapping.evidenceSha256,
   target:{kind:'snapshot',fixtureKey:anchors[0].fixtureKey}});
 }
 const q={catalog,readerClubId,data:{status:'available',editionId,readerClubId,readableEventCount:8,events},review:{status:'REVIEWED',editionId,readerClubId,bindings}};
 const before=structuredClone(q),r=ready(q);assert.equal(r.entries.length,8);assert.equal(new Set(r.entries.map(e=>e.fixtureKey)).size,8);
 assert.ok(r.entries.every(e=>e.action==='USE_EXISTING_FIXTURE'));assert.equal(catalog.length,306);assert.equal(catalog.filter(m=>m.sourceReference).length,35);assert.deepEqual(q,before);
});
