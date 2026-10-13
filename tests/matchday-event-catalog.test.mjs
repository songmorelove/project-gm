import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {applyEventCatalog,validEventCatalogResponse} from '../application/matchday-event-catalog.mjs';
import * as reader from '../application/matchday-event-catalog.mjs';
import {createFixtureCatalog,applyPublishedFixture} from '../application/matchday-catalog.mjs';
import {loadCorrectionFixture} from '../validation/pipe03-correction-fixture.mjs';
const {command:c,original}=loadCorrectionFixture(),clubId=c.readerClubId;
const matches=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/matches-normalized.json',import.meta.url),'utf8')).matches;
const base=createFixtureCatalog(matches,[original.reportPublication.report]);
const event={eventId:c.event.id,editionId:c.event.editionId,providerNamespace:'thaileague',providerEventKey:c.event.providerEventKey,
 homeClubId:c.event.homeClubId,awayClubId:c.event.awayClubId,home:c.report.home,away:c.report.away,
 revision:1,facts:c.facts,sourceReference:c.sourceReference,reportRevision:1,reportState:'published'};
const payload=(e=event)=>({status:'available',editionId:c.event.editionId,readerClubId:clubId,readableEventCount:1,events:[e]});
const unavailable={status:'unavailable',editionId:c.event.editionId,readerClubId:clubId,readableEventCount:0,events:[]};

test('canonical projection keeps all 306 rows and stable selection anchors; only one bound fixture changes',()=>{
 const next=applyEventCatalog(base,payload(),clubId),i=base.findIndex(m=>m.sourceReference===c.sourceReference);
 assert.equal(next.length,306);assert.equal(next[i].fixtureKey,base[i].fixtureKey);assert.equal(next[i].eventId,c.event.id);
 assert.equal(next[i].eventRevision,1);assert.equal(next[i].reportRevision,1);assert.equal(next[i].kickoffAsDisplayed,c.report.kickoff);
 assert.ok(next.every((m,j)=>i===j||m===base[j]));assert.equal(base[i].eventId,undefined);
 assert.equal(applyEventCatalog(next,payload(),clubId),next);
});
test('newer facts update before opening report, but a delayed catalog cannot overwrite a newer opened report',()=>{
 const correction={...event,revision:2,reportRevision:2,facts:{...event.facts,localDate:'2026-09-06',kickoffAt:null,venueName:null}};
 const next=applyEventCatalog(base,payload(correction),clubId),m=next.find(m=>m.eventId===event.eventId);
 assert.equal(m.date,'2026-09-06');assert.equal(m.venue,null);assert.equal(m.kickoffAsDisplayed,'—');
 assert.equal(applyEventCatalog(next,payload(),clubId),next);
 const opened=applyPublishedFixture(base,{...c.report,date:'2026-09-07',kickoff:null,venue:null},3);
 assert.equal(applyEventCatalog(opened,payload(correction),clubId),opened);
});
test('empty visibility, unknown anchors, no-report and non-final events never remove or append snapshot fixtures',()=>{
 assert.equal(applyEventCatalog(base,unavailable,clubId),base);
 for(const e of [{...event,sourceReference:'["thaileague","2026/27",226,999]'},
  {...event,reportState:'not-readable',sourceReference:null,reportRevision:null},
  {...event,reportState:'not-readable',sourceReference:null,reportRevision:null,facts:{...event.facts,status:'POSTPONED',localDate:null,kickoffAt:null,homeScore:null,awayScore:null}}])assert.equal(applyEventCatalog(base,payload(e),clubId),base);
});
test('wrong teams, duplicate anchors and canonical identity rebinding reject the whole projection',()=>{
 assert.throws(()=>applyEventCatalog(base,payload({...event,home:'Other club'}),clubId));
 const m=base.find(m=>m.sourceReference===c.sourceReference);
 assert.throws(()=>applyEventCatalog([...base,m],payload(),clubId));
 const next=applyEventCatalog(base,payload(),clubId);
 assert.throws(()=>applyEventCatalog(next,payload({...event,eventId:'EVT_OTHER'}),clubId));
});
test('malformed, cross-scope, duplicate and incomplete responses cannot enter browser state',()=>{
 const malformed=[null,{...payload(),readerClubId:'CLB_OTHER'},{...payload(),editionId:'CPS_OTHER'},
  {...payload(),readableEventCount:2},{...payload(),events:[event,event],readableEventCount:2},
  payload({...event,reportRevision:0}),payload({...event,providerEventKey:''}),payload({...event,sourceReference:'["thaileague","2025/26",226,3]'}),
  payload({...event,facts:{...event.facts,localDate:'2026-02-30'}}),payload({...event,facts:{...event.facts,kickoffAt:'bad'}}),
  payload({...event,facts:{...event.facts,kickoffAt:'2026-01-01T00:00:00Z'}}),payload({...event,facts:{...event.facts,homeScore:-1}}),
  {...unavailable,events:[event],readableEventCount:1}];
 for(const data of malformed){assert.equal(validEventCatalogResponse(data,clubId),false);assert.throws(()=>applyEventCatalog(base,data,clubId));}
});

function hookFixture(){
 const code=ts.transpileModule(readFileSync(new URL('../app/use-event-catalog.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const states=[],effects=[],pending=[],exports={},timers=new Map();let cursor=0,timerId=0,refreshListener=null,workspace={clubId,seasonId:'SEA_2026_27'};
 const require=name=>{
  if(name==='react')return {useState:init=>{const i=cursor++;if(!(i in states))states[i]=init;return [states[i],v=>states[i]=typeof v==='function'?v(states[i]):v]},useEffect:fn=>effects.push(fn)};
  if(name.endsWith('demo-mode'))return {isDemoWorkspace:w=>w?.clubId==='DEMO_PUBLIC_POLICE_TERO'};
  if(name.endsWith('club-workspace'))return {useClubWorkspace:()=>workspace,useWorkspaceHeaders:()=>workspace?{'X-Project-GM-Workspace':`${workspace.clubId}:${workspace.seasonId}`}:{}};
  if(name.endsWith('matchday-event-catalog.mjs'))return reader;
  if(name.endsWith('read-refresh.mjs'))return {subscribeReadRefresh:fn=>{refreshListener=fn;return ()=>{refreshListener=null}}};
  throw Error(name);
 };
 const fetch=(url,options)=>new Promise(resolve=>pending.push({url,options,resolve}));
 new Function('require','exports','fetch','setTimeout','clearTimeout',code)(require,exports,fetch,(fn,ms)=>{assert.equal(ms,15000);timers.set(++timerId,fn);return timerId},id=>timers.delete(id));
 return {pending,timers,refresh:()=>refreshListener?.(),timeout:()=>{for(const fn of timers.values())fn()},render:(w=workspace)=>{workspace=w;cursor=0;effects.length=0;return exports.useEventCatalog()},effect:()=>effects[0]()};
}
const settle=async(p,data,ok=true)=>{p.resolve({ok,json:async()=>data});await new Promise(resolve=>setImmediate(resolve));};
test('hook fetches through rendered workspace headers, no-store; unavailable is not a fake successful catalog',async()=>{
 const q=hookFixture();assert.equal(q.render().status,'loading');q.effect();
 assert.equal(q.pending[0].url,'/api/event-catalog');assert.equal(q.pending[0].options.cache,'no-store');
 assert.equal(q.pending[0].options.headers['X-Project-GM-Workspace'],'CLB_POLICE_TERO:SEA_2026_27');
 await settle(q.pending[0],unavailable);assert.equal(q.render().status,'unavailable');assert.equal(q.render().count,0);
});
test('hook rejects invalid/provider errors, clears prior request result and retries uncached',async()=>{
 for(const [body,ok] of [[{ok:false},false],[{...payload(),readerClubId:'CLB_OTHER'},true]]){
  const q=hookFixture();q.render();q.effect();await settle(q.pending[0],body,ok);assert.equal(q.render().status,'error');
  q.render().retry();assert.equal(q.render().status,'loading');assert.equal(q.render().data,null);q.effect();
  await settle(q.pending[1],payload());assert.equal(q.render().status,'available');assert.equal(q.render().count,1);
 }
});
test('workspace change hides previous data immediately and aborts late responses; missing workspace starts no read',async()=>{
 const q=hookFixture();q.render();const cleanup=q.effect();await settle(q.pending[0],payload());assert.equal(q.render().status,'available');
 cleanup();const other={clubId:'CLB_OTHER',seasonId:'SEA_2026_27'};assert.equal(q.render(other).data,null);q.effect();
 await settle(q.pending[1],{...unavailable,readerClubId:other.clubId});assert.equal(q.render(other).status,'unavailable');
 const late=hookFixture();late.render();const cancel=late.effect();cancel();late.render(other);late.effect();
 await settle(late.pending[0],payload());assert.equal(late.render(other).data,null);assert.equal(late.pending[0].options.signal.aborted,true);
 const absent=hookFixture();assert.equal(absent.render(null).status,'unavailable');absent.effect();assert.equal(absent.pending.length,0);
});

test('catalog revalidation retains same-workspace accepted data during loading and provider failure, then accepts real unavailable visibility',async()=>{
 const q=hookFixture(),data=payload();q.render();let cleanup=q.effect();await settle(q.pending[0],data);
 q.render().retry();assert.equal(q.render().status,'loading');assert.equal(q.render().data,data);cleanup();cleanup=q.effect();
 await settle(q.pending[1],{},false);assert.equal(q.render().status,'error');assert.equal(q.render().data,data);
 q.refresh();assert.equal(q.pending[1].options.signal.aborted,true);cleanup();q.render();cleanup=q.effect();
 await settle(q.pending[2],unavailable);assert.equal(q.render().status,'unavailable');assert.equal(q.render().data,unavailable);assert.equal(q.render().count,0);cleanup();
});

test('catalog timeout cannot hang checking or accept late data, and an old workspace result cannot leak into a new one',async()=>{
 const q=hookFixture();q.render();let cleanup=q.effect();await settle(q.pending[0],payload());q.refresh();cleanup();q.render();cleanup=q.effect();
 q.timeout();assert.equal(q.render().status,'error');assert.equal(q.render().count,1);assert.equal(q.pending[1].options.signal.aborted,true);
 await settle(q.pending[1],unavailable);assert.equal(q.render().status,'error');assert.equal(q.render().count,1);
 cleanup();assert.equal(q.timers.size,0);const changed={clubId,seasonId:'SEA_OTHER'};
 assert.equal(q.render(changed).data,null);assert.equal(q.render(changed).count,0);cleanup=q.effect();
 await settle(q.pending[2],{},false);assert.equal(q.render(changed).data,null);cleanup();
});
