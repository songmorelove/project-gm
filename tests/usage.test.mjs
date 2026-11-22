import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../application/usage.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {cleanEvent,keyPath,describePage,summarizeUsage,bangkokDay,countsUsage}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const NOW=Date.parse('2026-10-27T03:00:00Z');
const V='visitor-aaaa-1111',S='session-bbbb-2222';

test('only what is on screen is kept from the address',()=>{
 assert.equal(keyPath('https://x.test/?team=Police+Tero+FC&secret=1&utm=2#competitions'),'/?team=Police+Tero+FC#competitions');
 assert.equal(keyPath('https://x.test/tactics'),'/tactics');
});

test('incoming events are checked and trimmed; admin pages and bad ids are refused',()=>{
 assert.equal(cleanEvent({type:'view',v:V,s:S,path:'/admin/usage',t:NOW},NOW),null);
 assert.equal(cleanEvent({type:'view',v:'x',s:S,path:'/home',t:NOW},NOW),null);
 assert.equal(cleanEvent({type:'hack',v:V,s:S,path:'/home'},NOW),null);
 assert.equal(cleanEvent({type:'click',v:V,s:S,path:'/home',label:'  '},NOW),null);
 const c=cleanEvent({type:'click',v:V,s:S,path:'/home',label:'x'.repeat(200),t:NOW-1000,extra:'dropped'},NOW);
 assert.equal(c.label.length,60);assert.equal(c.extra,undefined);assert.equal(c.t,NOW-1000);
 assert.equal(cleanEvent({type:'leave',v:V,s:S,path:'/home',dur:99999},NOW).dur,4*3600);
 assert.equal(cleanEvent({type:'view',v:V,s:S,path:'/home',t:0},NOW).t,NOW,'a far-off client clock falls back to now');
});

test('pages are named the way the owner reads them',()=>{
 assert.deepEqual(describePage('/?opponent=Nongbua+Pitchaya+FC&reportTab=subs#opposition'),{section:'Opposition Report',detail:'Nongbua Pitchaya FC · Substitutions'});
 assert.deepEqual(describePage('/?team=Police+Tero+FC&opponentPlayer=tl-1#competitions'),{section:'Team page',detail:'Police Tero FC · player profile'});
 assert.deepEqual(describePage(keyPath('https://x.test/dream-team?f=4-3-3&p=1~2&from=share')),{section:'Dream team',detail:'opened from a shared team'},'visits that came from a shared team (22 Nov 2026)');
 assert.equal(describePage('/tactics?view=board').section,'Tactical Board');
 assert.equal(describePage('/#calendar').section,'Match calendar');
});

test('visitors, visits, pages and presses are summarised; visitors are numbered by first visit',()=>{
 const at=(min)=>NOW+min*60000;
 const W='visitor-cccc-3333',S2='session-dddd-4444';
 const ev=[
  {type:'view',v:V,s:S,path:'/home',t:at(0),at:at(0),dev:{mobile:true,width:390,browser:'Safari',os:'iOS',lang:'th'},city:'Bangkok'},
  {type:'click',v:V,s:S,path:'/home',label:'รายงานคู่แข่ง',t:at(1),at:at(1)},
  {type:'leave',v:V,s:S,path:'/home',dur:60,t:at(1),at:at(1)},
  {type:'view',v:V,s:S,path:'/#opposition',t:at(1),at:at(1)},
  {type:'view',v:W,s:S2,path:'/#calendar',t:at(5),at:at(5)},
  {type:'click',v:W,s:S2,path:'/#calendar',label:'รายงานคู่แข่ง',t:at(6),at:at(6)},
 ];
 const days=[bangkokDay(NOW),bangkokDay(NOW-86400000)];
 const s=summarizeUsage(ev,{[W]:'Coach'},days);
 assert.equal(s.visitors.length,2);assert.equal(s.sessions,2);assert.equal(s.views,3);assert.equal(s.clicks,2);
 assert.equal(s.visitors.find(x=>x.id===V).n,1);assert.equal(s.visitors.find(x=>x.id===W).n,2);
 assert.equal(s.visitors[0].id,W,'most recent visitor first');assert.equal(s.visitors[0].label,'Coach');
 assert.equal(s.visitors.find(x=>x.id===V).device.os,'iOS');
 assert.deepEqual(s.pages.find(p=>p.section==='Home'),{section:'Home',views:1,visitors:1,avgSeconds:60});
 assert.equal(s.actions.filter(a=>a.label==='รายงานคู่แข่ง').length,2,'same label on different pages stays apart');
 assert.equal(s.days.find(d=>d.day===bangkokDay(NOW)).visitors,2);
});

test('only the live site is counted; dev and preview links are not',()=>{
 assert.equal(countsUsage({VERCEL_ENV:'production'}),true);
 assert.equal(countsUsage({VERCEL_ENV:'preview'}),false);
 assert.equal(countsUsage({VERCEL_ENV:'development'}),false);
 assert.equal(countsUsage({}),true);
});
