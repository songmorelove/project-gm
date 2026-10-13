import test from 'node:test';
import assert from 'node:assert/strict';
import {eventCatalogPath,readEventCatalogTransport,fetchEventCatalog} from '../application/event-catalog-transport.server.mjs';
import {loadCorrectionFixture} from '../validation/pipe03-correction-fixture.mjs';
const {command:c}=loadCorrectionFixture();
const scope={editionId:c.event.editionId,readerClubId:c.readerClubId,season:c.report.season,tournament:c.report.tournament,
 participants:[{editionId:c.event.editionId,clubId:c.event.homeClubId,reportName:c.report.home},{editionId:c.event.editionId,clubId:c.event.awayClubId,reportName:c.report.away}]};
function row(){
 const e=c.event,f=c.facts;
 return {id:e.id,edition_id:e.editionId,provider_namespace:e.providerNamespace,provider_event_key:e.providerEventKey,
  home_club_id:e.homeClubId,away_club_id:e.awayClubId,published:true,review_reference:e.reviewReference,evidence_sha256:e.evidenceSha256,
  edition:{edition_id:e.editionId,audiences:[{edition_id:e.editionId,reader_club_id:c.readerClubId,active:true}]},
  current_revisions:[{event_id:e.id,revision:c.eventRevision,published:true,local_date:f.localDate,kickoff_at:f.kickoffAt,
   venue_name:f.venueName,status:f.status,home_score:f.homeScore,away_score:f.awayScore,content_sha256:c.eventHash,
   report_link:{event_id:e.id,event_revision:c.eventRevision,source_reference:c.sourceReference,report_revision:c.reportRevision,
    report:{source_reference:c.sourceReference,revision:c.reportRevision,reader_club_id:c.readerClubId,published:true,report_hash:c.reportHash,report:c.report}}}]};
}
const read=(rows=[row()],range='0-0/1')=>readEventCatalogTransport(rows,range,scope);
const headers={Authorization:'Bearer synthetic-user-token',apikey:'synthetic-publishable-key'};
const options={providerUrl:'https://validation.example.test',headers,scope};
test('one nested query follows actual FK chain with exact workspace filters and no child inner joins',()=>{
 const url=new URL(eventCatalogPath(scope),'https://validation.example.test'),q=url.searchParams;
 assert.equal(url.pathname,'/rest/v1/project_gm_competition_events');
 assert.equal(q.get('edition_id'),'eq.'+scope.editionId);assert.equal(q.get('limit'),'501');assert.equal(q.get('order'),'id.asc');
 assert.equal(q.get('current_revisions.published'),'eq.true');assert.equal(q.get('current_revisions.limit'),'2');
 assert.equal(q.get('edition.audiences.reader_club_id'),'eq.'+scope.readerClubId);
 assert.equal(q.get('current_revisions.report_link.report.reader_club_id'),'eq.'+scope.readerClubId);
 const select=q.get('select');assert.match(select,/current_revisions:project_gm_competition_event_revisions\(.*report_link:project_gm_event_report_links\(.*report:project_gm_public_match_revisions/);
 assert.ok(!select.includes('!inner'));assert.ok(!select.includes('*'));
 assert.throws(()=>eventCatalogPath({...scope,editionId:'CPS_TEST,or=(published.eq.false)'}));
});
test('normalizes one-to-one report link without leaking raw report/review payload or mutating response',()=>{
 const input=[row()],before=JSON.stringify(input),result=read(input);
 assert.equal(result.status,'available');assert.equal(result.events[0].sourceReference,c.sourceReference);
 assert.equal(result.events[0].eventId,c.event.id);assert.equal(result.events[0].reportRevision,1);
 assert.equal(JSON.stringify(input),before);assert.ok(!JSON.stringify(result).includes('report_hash'));
});
test('empty roots are unavailable rather than an invented active audience or coverage claim',()=>{
 const result=read([],'*/0');assert.equal(result.status,'unavailable');assert.deepEqual(result.events,[]);
 for(const range of [null,'0-0/0','*/1','*/*'])assert.throws(()=>read([],range));
});
test('partial, offset, unknown count, duplicate and oversized root sets fail closed',()=>{
 for(const range of [null,'0-0/2','1-1/2','0-0/*'])assert.throws(()=>read([row()],range));
 assert.throws(()=>read([row(),row()],'0-1/2'));
 assert.throws(()=>read(Array.from({length:501},()=>row()),'0-500/501'));
});
test('every event independently requires exactly one matching active audience',()=>{
 for(const alter of [r=>r.edition=null,r=>r.edition=[],r=>r.edition.edition_id='CPS_OTHER',
  r=>r.edition.audiences=[],r=>r.edition.audiences.push(r.edition.audiences[0]),r=>r.edition.audiences[0].active=false,
  r=>r.edition.audiences[0].reader_club_id='CLB_OTHER',r=>r.edition.audiences[0].edition_id='CPS_OTHER']){
  const r=row();alter(r);assert.throws(()=>read([r]));
 }
 const first=row(),second=row();second.id='EVT_OTHER';second.provider_event_key='TEST_OTHER';second.edition.audiences=[];
 assert.throws(()=>read([first,second],'0-1/2'));
});
test('missing or ambiguous current revisions and malformed one-to-one embeds are errors',()=>{
 for(const alter of [r=>r.current_revisions=[],r=>r.current_revisions.push(r.current_revisions[0]),
  r=>r.current_revisions[0]=null,r=>delete r.current_revisions[0].report_link,r=>r.current_revisions[0].report_link=[],
  r=>r.current_revisions[0].report_link.report=null,r=>r.current_revisions[0].report_link.report.reader_club_id='CLB_OTHER',
  r=>r.current_revisions[0].report_link.event_revision=2,r=>r.current_revisions[0].content_sha256='0'.repeat(64)]){
  const r=row();alter(r);assert.throws(()=>read([r]));
 }
});
test('explicit null link preserves result while leaving report availability unknown',()=>{
 const r=row();r.current_revisions[0].report_link=null;const e=read([r]).events[0];
 assert.equal(e.reportState,'not-readable');assert.equal(e.sourceReference,null);assert.deepEqual(e.facts,c.facts);
});
test('transport makes one no-store GET with supplied user headers and rejects redirects',async()=>{
 const calls=[];const result=await fetchEventCatalog({...options,request:async(...args)=>{
  calls.push(args);return new Response(JSON.stringify([row()]),{headers:{'content-range':'0-0/1'}});
 }});
 assert.equal(result.status,'available');assert.equal(calls.length,1);
 const [url,init]=calls[0];assert.equal(url,options.providerUrl+eventCatalogPath(scope));
 assert.deepEqual(init,{method:'GET',headers:{...headers,Prefer:'count=exact'},cache:'no-store',redirect:'error'});
 assert.deepEqual(headers,{Authorization:'Bearer synthetic-user-token',apikey:'synthetic-publishable-key'});
});
test('auth/provider/JSON/validation/timeout failures have no retry or snapshot fallback',async()=>{
 for(const request of [async()=>new Response('{}',{status:401}),async()=>new Response('{}',{status:403}),
  async()=>new Response('{}',{status:503}),async()=>new Response('invalid'),async()=>new Response('[]'),
  async()=>{throw Error('sensitive provider detail')}]){
  let calls=0;
  await assert.rejects(fetchEventCatalog({...options,request:async(...args)=>{calls++;return request(...args)}}),/^Error: Event catalog unavailable$/);
  assert.equal(calls,1);
 }
});
test('bad scope, absent user headers and unsafe base URLs never start an IO request',async()=>{
 for(const delta of [{scope:{...scope,editionId:'invalid'}},{headers:{}},{headers:{apikey:'test'}},
  {providerUrl:'http://validation.example.test'},{providerUrl:'https://name:secret@validation.example.test'},
  {providerUrl:'https://validation.example.test/other'},{providerUrl:'https://validation.example.test/?token=test'}]){
  let calls=0;await assert.rejects(fetchEventCatalog({...options,...delta,request:async()=>{calls++;throw Error()}}));assert.equal(calls,0);
 }
});
test('caller mutation while awaiting response cannot change the expected edition or reader club',async()=>{
 const mutable=structuredClone(scope);
 const result=await fetchEventCatalog({...options,scope:mutable,request:async()=>{
  mutable.readerClubId='CLB_OTHER';mutable.participants[0].reportName='OTHER';
  return new Response(JSON.stringify([row()]),{headers:{'content-range':'0-0/1'}});
 }});
 assert.equal(result.readerClubId,scope.readerClubId);assert.equal(result.events[0].home,c.report.home);
});
