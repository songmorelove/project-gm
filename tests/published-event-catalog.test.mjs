import test from 'node:test';
import assert from 'node:assert/strict';
import {readPublishedEventCatalog,EVENT_CATALOG_LIMIT} from '../application/published-event-catalog.server.mjs';
import {loadCorrectionFixture,stateFromCommand} from '../validation/pipe03-correction-fixture.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {fingerprint} from '../application/ingestion.mjs';
const f=loadCorrectionFixture(),c=f.command;
const scope={editionId:c.event.editionId,readerClubId:c.readerClubId,season:c.report.season,tournament:c.report.tournament,
 participants:[{editionId:c.event.editionId,clubId:c.event.homeClubId,reportName:c.report.home},{editionId:c.event.editionId,clubId:c.event.awayClubId,reportName:c.report.away}]};
function row(command=c){
 const e=command.event,facts=command.facts;
 return {id:e.id,edition_id:e.editionId,provider_namespace:e.providerNamespace,provider_event_key:e.providerEventKey,
  home_club_id:e.homeClubId,away_club_id:e.awayClubId,published:true,review_reference:e.reviewReference,evidence_sha256:e.evidenceSha256,
  current_revisions:[{event_id:e.id,revision:command.eventRevision,published:true,local_date:facts.localDate,kickoff_at:facts.kickoffAt,
   venue_name:facts.venueName,status:facts.status,home_score:facts.homeScore,away_score:facts.awayScore,content_sha256:command.eventHash}],
  report_links:[{event_id:e.id,event_revision:command.eventRevision,source_reference:command.sourceReference,report_revision:command.reportRevision,
   report:{source_reference:command.sourceReference,revision:command.reportRevision,reader_club_id:command.readerClubId,published:true,report_hash:command.reportHash,report:command.report}}]};
}
const envelope=(events=[row()])=>({audience:{edition_id:scope.editionId,reader_club_id:scope.readerClubId,active:true},events});
const read=(input=envelope(),range='0-0/1',options=scope)=>readPublishedEventCatalog(input,range,options);
const changeFacts=(r,facts)=>{Object.assign(r.current_revisions[0],{local_date:facts.localDate,kickoff_at:facts.kickoffAt,venue_name:facts.venueName,
 status:facts.status,home_score:facts.homeScore,away_score:facts.awayScore,content_sha256:fingerprint(facts)});};

test('reads reviewed canonical identity and current report link without allocating IDs or leaking report/review payload',()=>{
 const input=envelope(),before=JSON.stringify(input),result=read(input);
 assert.equal(result.readableEventCount,1);assert.equal(result.events[0].eventId,c.event.id);
 assert.equal(result.events[0].sourceReference,c.sourceReference);assert.equal(result.events[0].reportState,'published');
 assert.equal(result.events[0].home,c.report.home);assert.deepEqual(result.events[0].facts,c.facts);
 assert.ok(!JSON.stringify(result).includes('review_reference'));assert.equal(result.events[0].report,undefined);
 assert.equal(JSON.stringify(input),before);
});
test('a result without readable report remains an event; a late report adds its link without changing event identity',()=>{
 const r=row();r.report_links=[];
 const before=read(envelope([r])).events[0],after=read().events[0];
 assert.equal(before.reportState,'not-readable');assert.equal(before.sourceReference,null);assert.equal(before.reportRevision,null);
 assert.equal(before.eventId,after.eventId);assert.equal(before.revision,after.revision);assert.deepEqual(before.facts,after.facts);
});
test('scheduled/postponed/cancelled/abandoned and unknown date/time/venue remain explicit null facts',()=>{
 for(const status of ['SCHEDULED','POSTPONED','CANCELLED','ABANDONED']){
  const r=row();r.report_links=[];const facts={localDate:null,kickoffAt:null,venueName:null,status,homeScore:null,awayScore:null};changeFacts(r,facts);
  assert.deepEqual(read(envelope([r])).events[0].facts,facts);
 }
});
test('correction retains event/provider identity while both current revisions move forward',()=>{
 const prepared=prepareCombinedMatchPublication(f.correction,stateFromCommand(c),f.ids);assert.equal(prepared.status,'READY');
 const result=read(envelope([row(prepared.command)])).events[0];
 assert.equal(result.eventId,c.event.id);assert.equal(result.providerEventKey,c.event.providerEventKey);
 assert.equal(result.revision,2);assert.equal(result.reportRevision,2);assert.equal(result.sourceReference,c.sourceReference);
});
test('empty readable scope is not full-season absence; partial counts and oversized catalogs fail closed',()=>{
 assert.deepEqual(read(envelope([]),'*/0').events,[]);
 for(const range of [null,'0-0/*','0-0/2','1-1/2','*/1'])assert.throws(()=>read(envelope(),range));
 assert.throws(()=>read(envelope([]),'*/1'));
 const tooMany=Array.from({length:EVENT_CATALOG_LIMIT+1},()=>row());
 assert.throws(()=>read(envelope(tooMany),`0-${tooMany.length-1}/${tooMany.length}`));
});
test('wrong or inactive audience, wrong edition/provider and withdrawn events are never returned',()=>{
 for(const delta of [{active:false},{reader_club_id:'CLB_OTHER'},{edition_id:'CPS_OTHER'}]){
  const input=envelope();Object.assign(input.audience,delta);assert.throws(()=>read(input));
 }
 for(const delta of [{edition_id:'CPS_OTHER'},{provider_namespace:'other'},{published:false}])assert.throws(()=>read(envelope([{...row(),...delta}])));
 assert.throws(()=>read(envelope(),'0-0/1',{...scope,participants:[]}));
 assert.throws(()=>read(envelope(),'0-0/1',{...scope,participants:[...scope.participants,scope.participants[0]]}));
});
test('duplicate canonical IDs/provider keys/report links and inconsistent revisions fail closed',()=>{
 const first=row(),second=row();second.id='EVT_TEST_OTHER';
 for(const rs of [[first,first],[first,second]])assert.throws(()=>read(envelope(rs),'0-1/2'));
 for(const alter of [r=>r.current_revisions=[],r=>r.current_revisions.push(r.current_revisions[0]),r=>r.current_revisions[0].published=false,
  r=>r.current_revisions[0].revision=0,r=>r.current_revisions[0].event_id='EVT_OTHER',r=>r.report_links.push(r.report_links[0]),
  r=>r.report_links[0].event_revision=99,r=>r.report_links[0].report_revision=99,r=>r.report_links[0].event_id='EVT_OTHER']){
  const r=row();alter(r);assert.throws(()=>read(envelope([r])));
 }
});
test('malformed, foreign, missing or retired report child is an error, not a fake no-report result',()=>{
 for(const alter of [r=>r.report_links[0].report=null,r=>r.report_links[0].report.published=false,
  r=>r.report_links[0].report.reader_club_id='CLB_OTHER',r=>r.report_links[0].report.report_hash='0'.repeat(64),
  r=>r.report_links[0].source_reference='wrong',r=>r.report_links[0].report.source_reference='wrong',
  r=>r.report_links[0].report.report={...c.report,events:[]}]){
  const r=structuredClone(row());alter(r);assert.throws(()=>read(envelope([r])));
 }
});
test('rehashing cannot conceal wrong teams, mismatched facts or a report from another season',()=>{
 for(const delta of [{home:'Wrong club'},{date:'2026-09-06'},{venue:'OTHER'},{season:'2025/26'}]){
  const r=structuredClone(row()),p=r.report_links[0].report;p.report={...p.report,...delta};p.report_hash=fingerprint(p.report);
  assert.throws(()=>read(envelope([r])));
 }
 const r=row();changeFacts(r,{...c.facts,homeScore:99});assert.throws(()=>read(envelope([r])));
});
test('event hashes, calendar dates and Bangkok kickoff consistency are checked independently',()=>{
 for(const facts of [{...c.facts,localDate:'2026-02-30'},{...c.facts,kickoffAt:'2026-09-07T00:00:00Z'},{...c.facts,status:'SCHEDULED'}]){
  const r=row();r.report_links=[];changeFacts(r,facts);assert.throws(()=>read(envelope([r])));
 }
 const r=row();r.current_revisions[0].content_sha256='0'.repeat(64);assert.throws(()=>read(envelope([r])));
});

test('up to 500 readable events fit one bounded response; identical club pairs are not collapsed',()=>{
 const rows=Array.from({length:EVENT_CATALOG_LIMIT},(_,i)=>{
  const r=row();r.id=`EVT_TEST_${i}`;r.provider_event_key=`SYNTHETIC_TEST_${i}`;
  r.current_revisions[0].event_id=r.id;r.report_links=[];return r;
 });
 const result=read(envelope(rows),`0-${rows.length-1}/${rows.length}`);
 assert.equal(result.readableEventCount,EVENT_CATALOG_LIMIT);
 assert.equal(new Set(result.events.map(e=>e.eventId)).size,EVENT_CATALOG_LIMIT);
 assert.ok(result.events.every(e=>e.homeClubId===c.event.homeClubId));
});
test('a report cannot be reused by a second event even when both events and provider keys are unique',()=>{
 const a=row(),b=row();b.id='EVT_TEST_OTHER';b.provider_event_key='SYNTHETIC_TEST_OTHER';
 b.current_revisions[0].event_id=b.id;b.report_links[0].event_id=b.id;
 assert.throws(()=>read(envelope([a,b]),'0-1/2'));
});
test('equivalent timezone serialization normalizes before the stored factual hash is checked',()=>{
 const r=row();r.current_revisions[0].kickoff_at=`${c.report.date}T${c.report.kickoff}:00+07:00`;
 assert.equal(read(envelope([r])).events[0].facts.kickoffAt,c.facts.kickoffAt);
});
