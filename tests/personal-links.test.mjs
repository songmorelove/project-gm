import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// Personal links (owner, 5 Nov 2026): one sign-in link per person instead of the shared password; Usage and the visit
// alert name whoever opened it. Only a hash of the token is stored; failed lookups are limited per client.
const tr=f=>ts.transpileModule(readFileSync(new URL(f,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const url=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const usageUrl=url(tr('../application/usage.ts'));
const linksUrl=url(tr('../application/personal-links.ts'));
const storeUrl=url(tr('../application/usage-store.server.ts').replace(/from '\.\/usage'/,`from '${usageUrl}'`));
const gateUrl=url(tr('../application/demo-gate.ts'));
const L=await import(linksUrl);
const U=await import(storeUrl);
const S=await import(url(tr('../application/personal-links-store.server.ts')
 .replace(/from "\.\/demo-gate"/,`from "${gateUrl}"`).replace(/from "\.\/personal-links"/g,`from "${linksUrl}"`).replace(/from "\.\/usage-store\.server"/,`from "${storeUrl}"`)));

// The local in-memory stand-in: no store connected, not on Vercel.
for(const k of ['KV_REST_API_URL','KV_REST_API_TOKEN','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','VERCEL'])delete process.env[k];
const mem=()=>globalThis.__gmMemoryStore;

test('tokens are 128-bit, URL-safe and new every time; only a SHA-256 hash is kept',async()=>{
 const a=L.newToken(),b=L.newToken();
 assert.match(a,/^[A-Za-z0-9_-]{22}$/);assert.notEqual(a,b);assert.ok(L.isToken(a));
 assert.equal(Buffer.from(a.replace(/-/g,'+').replace(/_/g,'/'),'base64').length,16);
 const h=await L.hashToken(a);
 assert.match(h,/^[0-9a-f]{64}$/);assert.equal(h,await L.hashToken(a));assert.notEqual(h,await L.hashToken(b));
 assert.ok(!L.isToken('short')&&!L.isToken(a+'x')&&!L.isToken('a/b+c=0123456789012345'));
 assert.match(L.newLinkId(),/^[A-Za-z0-9_-]{12}$/);
 assert.equal(L.linkUrl('https://demo.test/','abc'),'https://demo.test/k/abc');
});

test('names and notes are trimmed and capped; cookies and client addresses are read safely',()=>{
 assert.equal(L.cleanName('  คุณ   กัน \n'),'คุณ กัน');assert.equal(L.cleanName('x'.repeat(80)).length,40);assert.equal(L.cleanName(5),'');
 assert.equal(L.cleanNote('n'.repeat(300)).length,120);
 assert.equal(L.readCookie('a=1; gm_link=AbCdEfGhIjKl; gm_demo=x','gm_link'),'AbCdEfGhIjKl');
 assert.equal(L.readCookie('xgm_link=1',  'gm_link'),null);assert.equal(L.readCookie(null,'gm_link'),null);
 const h=o=>({get:k=>o[k]??null});
 assert.equal(L.clientAddress(h({'x-real-ip':'203.0.113.9'})),'203.0.113.9');
 assert.equal(L.clientAddress(h({'x-forwarded-for':'198.51.100.7, 10.0.0.1'})),'198.51.100.7');
 assert.equal(L.clientAddress(h({'x-real-ip':'<script>'})),'c');assert.equal(L.clientAddress(h({})),'unknown');
});

test('chat link previews are not signed in or counted; the in-app browsers people use are',()=>{
 for(const ua of ['facebookexternalhit/1.1;line-poker/1.0','facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)','Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
  'WhatsApp/2.23.20.0','TelegramBot (like TwitterBot)','Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)','Twitterbot/1.0','Mozilla/5.0 (compatible; Discordbot/2.0)'])
  assert.ok(L.isLinkPreview(ua),ua);
 for(const ua of ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.9.1',
  'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36 [FBAN/EMA;FBLC/th_TH]',
  'Mozilla/5.0 (Linux; Android 9; CUBOT X20 PRO) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',null])
  assert.ok(!L.isLinkPreview(ua),String(ua));
});

test('on a laptop without a store the in-memory stand-in is used; on Vercel without one, links are off',async()=>{
 assert.equal(S.linkStoreKind({}),'memory');
 assert.equal(S.linkStoreKind({VERCEL:'1'}),null);
 assert.equal(S.linkStoreKind({KV_REST_API_URL:'https://x.upstash.io',KV_REST_API_TOKEN:'t',VERCEL:'1'}),'store');
 await assert.rejects(U.storePipeline([['GET','x']],{VERCEL:'1'}),/NOT_CONNECTED/);
 assert.equal(U.usageReady({VERCEL:'1'}),false);assert.equal(U.usageReady({}),true);
});

test('a link opens with its token, counts the open, and the raw token is never stored',async()=>{
 const {token,link}=await S.createLink('คุณกัน','ฝ่ายสรรหา',Date.UTC(2026,10,5,1));
 assert.equal(link.name,'คุณกัน');assert.equal(link.hash,undefined,'the hash stays on the server');
 assert.ok(!JSON.stringify([...mem().hashes].map(([k,v])=>[k,[...v]])).includes(token),'token not stored');
 const first=await S.openLink(token,'203.0.113.1',Date.UTC(2026,10,5,2));
 assert.equal(first.ok,true);assert.equal(first.link.id,link.id);
 await S.openLink(token,'203.0.113.1',Date.UTC(2026,10,5,3));
 const row=(await S.listLinks()).find(l=>l.id===link.id);
 assert.equal(row.opens,2);assert.equal(row.lastOpened,Date.UTC(2026,10,5,3));assert.equal(row.note,'ฝ่ายสรรหา');assert.equal(row.hash,undefined);
});

test('revoked, deleted and unknown links fail; a revoked link can be restored',async()=>{
 const {token,link}=await S.createLink('Revoke me','');
 assert.ok(await S.setRevoked(link.id,true));
 assert.deepEqual(await S.openLink(token,'198.51.100.2'),{ok:false,reason:'revoked'});
 assert.equal((await S.listLinks()).at(-1).id,link.id,'revoked links after active ones');
 assert.ok(await S.setRevoked(link.id,false));
 assert.equal((await S.openLink(token,'198.51.100.2')).ok,true);
 assert.ok(await S.deleteLink(link.id));
 assert.deepEqual(await S.openLink(token,'198.51.100.2'),{ok:false,reason:'unknown'});
 assert.deepEqual(await S.openLink('not-a-token','198.51.100.2'),{ok:false,reason:'unknown'});
 assert.equal(await S.setRevoked(link.id,true),false);assert.equal(await S.deleteLink('bad'),false);
});

test('20 failed lookups from one client in 10 minutes lock it out, even with a good link; others are not affected',async()=>{
 const {token}=await S.createLink('Rate limited','');
 for(let i=0;i<20;i++)assert.equal((await S.openLink(L.newToken(),'192.0.2.50')).reason,'unknown');
 assert.deepEqual(await S.openLink(token,'192.0.2.50'),{ok:false,reason:'limit'});
 assert.equal((await S.openLink(token,'192.0.2.51')).ok,true);
 // The window passes: the counter expires.
 const key=[...mem().values.keys()].find(k=>k.startsWith('gm:links:fail:')&&Number(mem().values.get(k).v)>=20);
 assert.ok(key&&!key.includes('192.0.2.50'),'the address itself is not kept');
 mem().values.get(key).until=Date.now()-1;
 assert.equal((await S.openLink(token,'192.0.2.50')).ok,true);
});

test('/api/track names the visitor after their link, unless the owner already named them; revoked links do not',async()=>{
 const {link}=await S.createLink('คุณกัน','');
 const view=v=>({t:1,type:'view',v,s:'s-'+v,path:'/home'});
 await S.labelFromLinkCookie(`gm_demo=x; gm_link=${link.id}`,[view('visitor-aaaa1111')]);
 await U.setVisitorLabel('visitor-bbbb2222','Head coach');
 await S.labelFromLinkCookie(`gm_link=${link.id}`,[view('visitor-bbbb2222')]);
 await S.labelFromLinkCookie(`gm_link=${link.id}`,[{...view('visitor-cccc3333'),type:'click',label:'x'}]);
 await S.labelFromLinkCookie('gm_link=../../etc',[view('visitor-dddd4444')]);
 const {labels}=await U.loadUsage([]);
 assert.equal(labels['visitor-aaaa1111'],'คุณกัน');
 assert.equal(labels['visitor-bbbb2222'],'Head coach','the owner’s name wins');
 assert.equal(labels['visitor-cccc3333'],undefined,'only a batch that opens a page looks the link up');
 assert.equal(labels['visitor-dddd4444'],undefined);
 await S.setRevoked(link.id,true);
 await S.labelFromLinkCookie(`gm_link=${link.id}`,[view('visitor-eeee5555')]);
 assert.equal((await U.loadUsage([])).labels['visitor-eeee5555'],undefined);
});

test('the phone alert for a visit through a link names the person: "มีคนเปิด Project GM: คุณกัน"',async()=>{
 const A=await import(url(tr('../application/visit-alert.server.ts').replace(/from '\.\/usage'/,`from '${usageUrl}'`).replace(/from '\.\/usage-store\.server'/,`from '${storeUrl}'`)));
 const {link}=await S.createLink('คุณกัน','');
 const at=Date.UTC(2026,10,5,4);
 const events=[{t:at,at,type:'view',v:'visitor-gggg7777',s:'session-gggg7777',path:'/home'}];
 const sent=[],realFetch=globalThis.fetch;
 process.env.NTFY_TOPIC='projectgm-test01';
 globalThis.fetch=async(u,init)=>{sent.push({u:String(u),body:JSON.parse(init.body)});return new Response(null,{status:200})};
 try{
  // The order in /api/track: label from the link cookie, then the alert.
  await S.labelFromLinkCookie(`gm_link=${link.id}`,events);
  await A.alertNewVisits(events,'https://demo.test');
 }finally{globalThis.fetch=realFetch;delete process.env.NTFY_TOPIC;}
 assert.equal(sent.length,1);
 assert.equal(sent[0].u,'https://ntfy.sh');
 assert.equal(sent[0].body.title,'มีคนเปิด Project GM: คุณกัน');
});

test('usage events still round-trip through the stand-in (newest first per day)',async()=>{
 const at=Date.UTC(2026,10,5,5);
 await U.saveUsageEvents([{t:at,at,type:'view',v:'visitor-ffff6666',s:'s1',path:'/home'},{t:at+1,at:at+1,type:'click',v:'visitor-ffff6666',s:'s1',path:'/home',label:'Squad'}]);
 const {events}=await U.loadUsage(['2026-11-05']);
 assert.deepEqual(events.map(e=>e.type),['click','view']);
});
