import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// The back office at public scale (owner, 23 Nov 2026: get the back office ready for the 1 Dec launch). Reading every event
// broke at a few hundred visitors a day, and the free Upstash database also keeps members, saved teams and feedback. So:
// one store write per batch, raw events 30 days, each day's numbers kept as a small summary, visitors counted once
// across a range, a small visitor list, a command meter, 5 wrong back-office passwords then a wait, feedback deletable.
const tr=f=>ts.transpileModule(readFileSync(new URL(f,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const url=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const usageUrl=url(tr('../application/usage.ts'));
const storeUrl=url(tr('../application/usage-store.server.ts').replace(/from '\.\/usage'/,`from '${usageUrl}'`));
const U=await import(usageUrl);
const St=await import(storeUrl);
const Sum=await import(url(tr('../application/usage-summary.server.ts').replace(/from '\.\/usage'/,`from '${usageUrl}'`).replace(/from '\.\/usage-store\.server'/,`from '${storeUrl}'`)));
const gateUrl=url(tr('../application/admin-gate.ts'));
const Lim=await import(url(tr('../application/admin-limit.server.ts').replace(/from "\.\/admin-gate"/,`from "${gateUrl}"`).replace(/from "\.\/usage-store\.server"/,`from "${storeUrl}"`)));
const fbUrl=url(tr('../application/feedback.ts'));
const Fb=await import(url(tr('../application/feedback-store.server.ts')
 .replace(/from "\.\/membership"/,`from "${url('export const memberSpace=()=>"local";')}"`)
 .replace(/from "\.\/usage-store\.server"/,`from "${storeUrl}"`)
 .replace(/from "\.\/visit-alert\.server"/,`from "${url('export const alertTopic=()=>({topic:"t-test",server:"https://push.test"});')}"`)
 .replace(/from "\.\/feedback"/,`from "${fbUrl}"`)));

for(const k of ['KV_REST_API_URL','KV_REST_API_TOKEN','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','VERCEL'])delete process.env[k];
const mem=()=>globalThis.__gmMemoryStore;
const DAY=86_400_000,NOW=Date.parse('2026-12-03T05:00:00Z');
const today=U.bangkokDay(NOW),yesterday=U.bangkokDay(NOW-DAY);
const ev=(v,s,at,type='view',extra={})=>({t:at,type,v:`visitor-${v}-xxxx`,s:`session-${s}-yyyy`,path:'/home',...extra});

test('a batch is one write; the expiry is set when a day starts; past the cap the oldest go and the day says so',async()=>{
 const day='2026-12-01',at=Date.parse('2026-12-01T03:00:00Z');
 await St.saveUsageEvents([ev(1,1,at),ev(1,1,at+1000)]);
 await St.saveUsageEvents([ev(2,2,at+2000)]);
 assert.equal(mem().lists.get(St.dayKey(day)).length,3);
 const many=Array.from({length:St.MAX_PER_DAY},(_,i)=>ev(3,3,at+3000+i));
 for(let i=0;i<many.length;i+=6000)await St.saveUsageEvents(many.slice(i,i+6000));
 assert.equal(mem().lists.get(St.dayKey(day)).length,St.MAX_PER_DAY);
 const {dropped}=await St.loadDay(day,1);assert.equal(dropped,3);
 const sum=U.daySummary((await St.loadDay(day)).events,day,dropped);
 assert.equal(sum.dropped,3);assert.equal(sum.visitors,1,'the oldest events (visitors 1 and 2) were the ones dropped');
 mem().lists.delete(St.dayKey(day));mem().values.delete(St.droppedKey(day));
 // the source: no LTRIM / EXPIRE on every batch any more
 const src=readFileSync(new URL('../application/usage-store.server.ts',import.meta.url),'utf8');
 assert.match(src,/if\(n===list\.length\)more\.push\(\['EXPIRE'/);assert.match(src,/RAW_DAYS=30/);
});

test('a day in numbers keeps no ids; a range counts a returning visitor once',()=>{
 const a=[ev('a','a1',NOW-DAY-60000,'view',{dev:{mobile:true,width:390,browser:'Safari',os:'iOS',lang:'th'}}),ev('a','a1',NOW-DAY-30000,'click',{label:'แชร์ทีม',path:'/dream-team'}),ev('a','a1',NOW-DAY-20000,'leave',{dur:40})];
 const b=[ev('a','a2',NOW-60000),ev('b','b1',NOW-50000,'view',{path:'/champ7'})];
 const y=U.daySummary(a,yesterday),t=U.daySummary(b,today);
 assert.doesNotMatch(JSON.stringify(y),/visitor-/,'no visitor ids in a summary');
 assert.deepEqual([y.visitors,y.sessions,y.views,y.clicks,y.mobile],[1,1,1,1,1]);
 assert.deepEqual(y.pages[0],{section:'Home',views:1,visitors:1,secs:40,secsN:1});
 const sums=new Map([[today,t],[yesterday,y]]);
 const added=U.combineDays([today,yesterday],sums,null);
 assert.equal(added.visitors,3,'without the sketches the days are added up');assert.equal(added.estimated,false);
 const once=U.combineDays([today,yesterday],sums,new Map([['all',2],['p:Home',1]]));
 assert.equal(once.visitors,2);assert.equal(once.visitorDays,3);assert.equal(once.estimated,true);
 assert.equal(once.pages.find(p=>p.section==='Home').visitors,1);assert.equal(once.pages.find(p=>p.section==='Home').avgSeconds,40);
 assert.deepEqual(once.days.map(d=>d.day),[yesterday,today],'oldest day first in the chart');
 assert.equal(U.combineDays([today],new Map([[today,t]]),new Map([['all',99]])).visitors,2,'one day uses its own exact count');
 assert.match(U.bucketHash('p:Dream team'),/^[0-9a-z]+$/);assert.equal(U.bucketHash('all'),U.bucketHash('all'));
});

test('the Usage page reads summaries, makes a missing one, counts visitors once and lists only the newest',async()=>{
 await St.saveUsageEvents([ev('r','r1',NOW-DAY-3600000),ev('q','q1',NOW-DAY-3500000)]);
 await St.saveUsageEvents([ev('r','r2',NOW-60000),ev('n','n1',NOW-50000)]);
 const page=await Sum.usagePage(7,NOW);
 assert.equal(page.overview.visitors,3,'r came both days: counted once');assert.equal(page.overview.visitorDays,4);
 assert.equal(page.overview.days.length,7);assert.deepEqual(page.overview.missing,[]);
 assert.ok(mem().values.has(`gm:usage:sum:${yesterday}`),'yesterday was summarised and kept');
 assert.equal(JSON.parse(mem().values.get(`gm:usage:sum:${yesterday}`).v).visitors,2);
 assert.deepEqual(page.people.map(p=>p.id.split('-')[1]),['n','r','q'],'newest first');
 assert.equal(page.people[0].sessions,undefined,'the list carries no events');assert.equal(page.people[1].visits,2,'r: one visit yesterday, one today');
 const r=page.people[1],visits=await Sum.visitorVisits(r.id,NOW-2*DAY,r.last);
 assert.equal(visits.length,2,'opening a visitor loads both visits (yesterday and today)');assert.equal(visits[0].events.length,1);
 const one=await Sum.usagePage(1,NOW);assert.equal(one.overview.visitors,2);assert.equal(one.overview.days.length,1);
});

test('a busy fortnight stays small enough for the page (Vercel sends at most 4.5 MB)',async()=>{
 const LATER=NOW+60*DAY,start=LATER-13*DAY;// days no earlier test has summarised
 for(let d=0;d<14;d++){const base=start+d*DAY-4*3600000;const batch=[];
  for(let i=0;i<400;i++)for(let k=0;k<12;k++)batch.push(ev(`${d}x${i}`,`${d}s${i}`,base+i*60000+k*1000,k%3===2?'click':'view',k%3===2?{label:'แชร์ทีม'}:{path:['/home','/dream-team','/champ7','/asia'][k%4]}));
  for(let i=0;i<batch.length;i+=6000)await St.saveUsageEvents(batch.slice(i,i+6000));}
 const t0=Date.now();const page=await Sum.usagePage(14,LATER);const ms=Date.now()-t0;
 const size=JSON.stringify(page).length;
 assert.ok(size<1_500_000,`page data ${size} bytes`);assert.ok(page.people.length<=Sum.PEOPLE_MAX);
 assert.equal(page.overview.visitors,400*14);assert.deepEqual(page.overview.missing,[]);assert.ok(ms<20000,`${ms} ms`);
});

test('raw events older than 30 days are deleted (the lists kept 180 days before too)',async()=>{
 const old=U.bangkokDay(NOW-40*DAY),recent=U.bangkokDay(NOW-20*DAY);
 mem().lists.set(St.dayKey(old),['{}']);mem().lists.set(St.dayKey(recent),['{}']);
 await Sum.sweepOldRaw(NOW);
 assert.ok(!mem().lists.has(St.dayKey(old)));assert.ok(mem().lists.has(St.dayKey(recent)));
});

test('the meter counts every command the site sends, month by month',async()=>{
 for(let i=0;i<50;i++)await St.storePipeline([['GET','x']]);
 const m=await St.storeMeter(Date.now());
 assert.ok(m.commands>=50,`${m.commands}`);assert.equal(m.month,U.bangkokDay(Date.now()).slice(0,7));assert.ok(m.since>0);
 assert.deepEqual(U.quotaShare({commands:350000,bytes:25000000}),{commands:70,bytes:10});
 // a quiet instance: the back office's own read counts what it has not added yet (23 Nov 2026: the live page showed "—")
 await St.storePipeline([['GET','y']]);const before=(await St.storeMeter(Date.now())).commands;
 await St.storePipeline([['GET','y']],undefined);const after=(await St.storeMeter(Date.now())).commands;
 assert.ok(after>before,`${before} -> ${after}`);
 assert.equal(m.bytes,null,'no size from the store counts as unknown, not 0');
 assert.match(readFileSync(new URL('../application/usage-store.server.ts',import.meta.url),'utf8'),/now-lastFlush>=METER_EVERY/);
});

test('the store size falls back to the usage records kept (summaries, else list lengths)',async()=>{
 const T=Date.parse('2027-03-10T05:00:00Z'),d0=U.bangkokDay(T),d1=U.bangkokDay(T-DAY),d2=U.bangkokDay(T-2*DAY);
 await St.saveUsageEvents([ev('s','s1',T-DAY-60000),ev('s','s1',T-DAY-50000)]);
 await St.saveUsageEvents([ev('t','t1',T-2*DAY-60000)]);
 const sum=await Sum.finalizeDay(d1);
 assert.equal(sum.bytes,(await St.loadDay(d1)).events.reduce((n,e)=>n+JSON.stringify(e).length,0));
 const bytes=await Sum.storedUsageBytes(T,new Map([[d0,null]]));
 assert.equal(bytes,sum.bytes+1*U.EVENT_BYTES,'yesterday from its summary, the day before from its list length');
});

test('five wrong back-office passwords from one connection, then a wait; the right one clears the count',async()=>{
 const h=new Headers({'x-forwarded-for':'203.0.113.9, 10.0.0.1'});
 assert.equal(Lim.clientAddress(h),'203.0.113.9');assert.equal(Lim.clientAddress(null),'unknown');
 for(let i=0;i<Lim.ADMIN_TRIES;i++){assert.equal(await Lim.adminLocked('203.0.113.9','pw'),false);await Lim.noteWrongPassword('203.0.113.9','pw')}
 assert.equal(await Lim.adminLocked('203.0.113.9','pw'),true);assert.equal(await Lim.adminLocked('198.51.100.1','pw'),false,'another connection is not locked');
 assert.ok(![...mem().values.keys()].some(k=>k.includes('203.0.113.9')),'the address itself is never stored');
 await Lim.clearWrongPasswords('203.0.113.9','pw');assert.equal(await Lim.adminLocked('203.0.113.9','pw'),false);
 const route=readFileSync(new URL('../app/api/admin-access/route.ts',import.meta.url),'utf8');
 assert.match(route,/adminLocked\(address, password\)/);assert.match(route,/"wait"/);
});

test('a feedback message can be deleted; pushes stop after 30 a day',async()=>{
 const pushes=[];const real=globalThis.fetch;globalThis.fetch=async(u,o)=>{pushes.push(JSON.parse(o.body));return new Response('{}')};
 try{
  const a=await Fb.saveFeedback({kind:'problem',message:'หน้าโหลดช้า',page:'/home',contact:null,device:null,lang:'th',visitor:'visitor-f1-xxxx'});
  const b=await Fb.saveFeedback({kind:'idea',message:'อยากได้ตารางยิง',page:'/home',contact:null,device:null,lang:'th',visitor:'visitor-f2-xxxx'});
  assert.equal((await Fb.listFeedback('local')).length,2);
  assert.equal(await Fb.deleteFeedback(a.feedback.id,'local'),true);
  assert.deepEqual((await Fb.listFeedback('local')).map(r=>r.id),[b.feedback.id]);
  assert.equal(await Fb.deleteFeedback(a.feedback.id,'local'),false);
  for(let i=0;i<Fb.FEEDBACK_PUSHES+3;i++)await Fb.alertFeedback(b.feedback,'https://x.test',{});
  assert.equal(pushes.length,Fb.FEEDBACK_PUSHES);assert.match(pushes.at(-1).message,/ครบ 30 ข้อความของวันนี้แล้ว/);
 }finally{globalThis.fetch=real}
});

test('back office: Members on the free plan can delete an account; the 90-day plan is off the menu; policy says 30 days',()=>{
 const api=readFileSync(new URL('../app/api/admin/members/route.ts',import.meta.url),'utf8');assert.match(api,/action === "delete"\) \{ await deleteMember/);
 const view=readFileSync(new URL('../app/admin-members.tsx',import.meta.url),'utf8');assert.match(view,/function FreeMembers/);
 const shell=readFileSync(new URL('../app/admin-shell.tsx',import.meta.url),'utf8');assert.doesNotMatch(shell,/href: "\/admin\/plan"/);
 const legal=readFileSync(new URL('../app/legal-page.tsx',import.meta.url),'utf8');
 assert.match(legal,/บันทึกการเข้าชมรายคน: 30 วัน/);assert.match(legal,/Visit records of each browser: 30 days/);assert.doesNotMatch(legal,/180 วัน|180 days/);
});

// 28 Nov 2026 (owner: "ถ้ามีคนอยากแกล้งเรา"): the browser id is chosen by the browser, so feedback is also limited per
// connection; the visit counter drops a flood from one connection before the store; safety headers on every page.
test('feedback is limited per connection too; the visit counter drops floods; safety headers',async()=>{
 const Rl=await import(url(tr('../application/request-limit.server.ts')));
 const h=new Headers({'x-forwarded-for':'203.0.113.50, 10.0.0.1'});
 const key=Rl.connectionKey(h);assert.match(key,/^[0-9a-f]{24}$/);assert.ok(!key.includes('203'));assert.equal(Rl.connectionKey(new Headers()),null);
 let sent=0,limited=0;
 for(let i=0;i<25;i++){const r=await Fb.saveFeedback({kind:'idea',message:'ข้อความทดสอบ '+i,page:'/home',contact:null,device:null,lang:'th',visitor:'visitor-x'+i},Date.now(),key);r.ok?sent++:limited++}
 assert.equal(sent,20);assert.equal(limited,5);
 assert.equal((await Fb.saveFeedback({kind:'idea',message:'อีกเครื่อง',page:'/home',contact:null,device:null,lang:'th',visitor:'visitor-y'},Date.now(),Rl.connectionKey(new Headers({'x-real-ip':'198.51.100.7'})))).ok,true);
 const t0=1_000_000;let over=0;for(let i=0;i<35;i++)if(Rl.overLimit('track',key,30,60_000,t0+i))over++;
 assert.equal(over,5);assert.equal(Rl.overLimit('track',key,30,60_000,t0+60_000),false,'a new minute starts again');
 assert.equal(Rl.overLimit('track',null,30,60_000,t0),false);
 assert.match(readFileSync(new URL('../app/api/track/route.ts',import.meta.url),'utf8'),/overLimit\("track", connectionKey\(request\.headers\), 30, 60_000\)/);
 assert.match(readFileSync(new URL('../app/api/feedback/route.ts',import.meta.url),'utf8'),/saveFeedback\(entry, Date\.now\(\), connectionKey\(request\.headers\)\)/);
 const cfg=readFileSync(new URL('../next.config.mjs',import.meta.url),'utf8');
 assert.match(cfg,/X-Frame-Options", value: "SAMEORIGIN"/);assert.match(cfg,/tools\/detect/);assert.match(cfg,/nosniff/);
});

// 6 Dec 2026, owner: "foreign visitors make it hard to see how many real people use it".
test('probable bots are left out of the counts and the visitor list, and counted on their own',()=>{
 const at=Date.parse('2026-12-05T11:52:00Z'),day=U.bangkokDay(at);
 const evs=[
  ev(1,1,at,'view',{country:'US',city:'San Jose'}),                                   // host check: one page, gone
  ev(2,2,at,'view',{country:'US',city:'Council Bluffs'}),ev(2,2,at+3000,'leave',{dur:3}),
  ev(3,3,at,'view',{country:'TH',city:'Bangkok'}),                                    // a Thai visitor who left quickly stays
  ev(4,4,at,'view',{country:'JP'}),ev(4,4,at+1000,'click',{label:'ทีม'}),              // pressed a button: a person
  ev(5,5,at,'view',{country:'US'}),ev(5,5,at+40000,'leave',{dur:40}),                // stayed 40 s: a person
  ev(6,6,at,'view'),                                                                  // no country: never a bot
 ];
 assert.deepEqual([...U.botVisitors(evs)].sort(),['visitor-1-xxxx','visitor-2-xxxx']);
 const sum=U.daySummary(evs,day);
 assert.equal(sum.v,2);assert.equal(sum.visitors,4);assert.equal(sum.bots,2);assert.equal(sum.events,evs.length);
 assert.equal(U.usageBuckets(evs,day).get('all').size,4);
 const s=U.summarizeUsage(evs,{},[day],{hideBots:true});
 assert.equal(s.visitors.length,4);assert.equal(s.bots,2);
 assert.equal(U.summarizeUsage(evs,{},[day]).visitors.length,6,'without hideBots everyone is listed');
 assert.equal(U.combineDays([day],new Map([[day,sum]]),null).bots,2);
 assert.ok(U.BOT_UA.test('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36'));
 assert.ok(!U.BOT_UA.test('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/500.0]'));
 const tracker=readFileSync(new URL('../app/usage-tracker.tsx',import.meta.url),'utf8');
 assert.match(tracker,/navigator\.webdriver\|\|BOT_UA\.test\(navigator\.userAgent\)/);
 assert.match(readFileSync(new URL('../app/api/track/route.ts',import.meta.url),'utf8'),/BOT_UA\.test\(request\.headers\.get\("user-agent"\)/);
});

test('days summarised before bots were left out are made again while their raw events are kept',()=>{
 const src=readFileSync(new URL('../application/usage-summary.server.ts',import.meta.url),'utf8');
 assert.match(src,/sums\.get\(d\)\?\.v!==2&&d>=oldest/);
 assert.match(src,/humanKey/);
});
