import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// The hosted demo asks for a password on its own page (cookie), never indexes, and stays open locally.
const t=p=>ts.transpileModule(readFileSync(new URL('../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const gate={};new Function('require','exports',t('application/demo-gate.ts'))(()=>({}),gate);
const fresh={};new Function('exports',t('application/fresh-cookie.ts'))(fresh);
const indexing={};new Function('require','exports',t('application/site-indexing.ts'))(()=>({}),indexing);
class Res{constructor(body,init={}){this.body=body;this.status=init.status??200;this.headers=new Map(Object.entries(init.headers??{}));}static next(){return new Res(null);}static redirect(url){const r=new Res(null,{status:307});r.location=String(url);return r;}}
const load=env=>{const exports={};new Function('require','exports','process',t('proxy.ts'))(n=>n==='next/server'?{NextResponse:Res}:n.endsWith('demo-gate')?gate:n.endsWith('site-indexing')?indexing:n.endsWith('admin-gate')?admin:n.endsWith('fresh-cookie')?fresh:(()=>{throw Error(n)})(),exports,{env:{DEMO_GATE:'on',...env}});return exports.proxy;};
const req=(path,cookie)=>{const u=new URL('https://demo.test'+path);return {nextUrl:Object.assign(u,{clone:()=>new URL(u)}),cookies:{get:k=>k==='gm_demo'&&cookie?{value:cookie}:undefined}};};

test('without the cookie a page goes to the sign-in page and keeps where it was going',async()=>{
 const r=await load({DEMO_PASSWORD:'s3cret'})(req('/tactics?x=1'));
 assert.equal(r.status,307);const u=new URL(r.location);assert.equal(u.pathname,'/demo-access');assert.equal(u.searchParams.get('next'),'/tactics?x=1');
 assert.match(r.headers.get('X-Robots-Tag'),/noindex/);
});
test('the right cookie passes; a wrong cookie and API calls without it do not',async()=>{
 const proxy=load({DEMO_PASSWORD:'s3cret'});
 assert.equal((await proxy(req('/home',await gate.demoToken('s3cret')))).status,200);
 assert.equal((await proxy(req('/home',await gate.demoToken('other')))).status,307);
 assert.equal((await proxy(req('/api/public-data'))).status,401);
 assert.equal((await proxy(req('/demo-access'))).status,200);assert.equal((await proxy(req('/api/demo-access'))).status,200);
});
test('only the pose detector page is open without the cookie (owner approved 25 Oct 2026), still noindex',async()=>{
 const proxy=load({DEMO_PASSWORD:'s3cret'});const r=await proxy(req('/tools/detect.html'));
 assert.equal(r.status,200);assert.match(r.headers.get('X-Robots-Tag'),/noindex/);
 for(const p of ['/tools/other.html','/tools/detect.html/x','/tools/','/data/public/x.json'])assert.equal((await proxy(req(p))).status,307);
});
test('a personal link /k/<token> opens without the password (5 Nov 2026), with the reserved-rights headers; nothing else under /k does',async()=>{
 const proxy=load({DEMO_PASSWORD:'s3cret'});const r=await proxy(req('/k/AbC_-12345678901234567'));
 assert.equal(r.status,200);assert.match(r.headers.get('X-Robots-Tag'),/noindex/);assert.equal(r.headers.get('tdm-reservation'),'1');assert.match(r.headers.get('X-Copyright'),/All rights reserved/);
 for(const p of ['/k','/k/','/k/a/b','/k/a.json','/kx/abc','/api/k/abc'])assert.notEqual((await proxy(req(p))).status,200,p);
 // The links API is back office: demo cookie alone is not enough once the admin password is set.
 const both=load({DEMO_PASSWORD:'s3cret',ADMIN_PASSWORD:'adm1n'});
 assert.equal((await both(req('/api/admin/links',await gate.demoToken('s3cret')))).status,401);
});
test('on the host a missing DEMO_PASSWORD closes the site; local development stays open',async()=>{
 assert.equal((await load({VERCEL:'1'})(req('/home'))).status,503);
 assert.equal((await load({})(req('/home'))).status,200);
});
test('after sign-in only same-site paths are followed',()=>{
 assert.equal(gate.safeNext('/tactics'),'/tactics');
 for(const bad of ['https://evil.test','//evil.test','/\\evil.test','',null])assert.equal(gate.safeNext(bad),'/home');
});

// Back office: its own password (ADMIN_PASSWORD), checked after the demo gate; locked on the host without it.
const admin={};new Function('require','exports',t('application/admin-gate.ts'))(()=>({}),admin);
const loadA=env=>{const exports={};new Function('require','exports','process',t('proxy.ts'))(n=>n==='next/server'?{NextResponse:Res}:n.endsWith('demo-gate')?gate:n.endsWith('site-indexing')?indexing:n.endsWith('fresh-cookie')?fresh:n.endsWith('admin-gate')?admin:(()=>{throw Error(n)})(),exports,{env:{DEMO_GATE:'on',...env}});return exports.proxy;};
const reqA=(path,cookies={})=>{const u=new URL('https://demo.test'+path);return {nextUrl:Object.assign(u,{clone:()=>new URL(u)}),cookies:{get:k=>cookies[k]?{value:cookies[k]}:undefined}};};
test('admin pages need the admin cookie on top of the demo cookie',async()=>{
 const proxy=loadA({DEMO_PASSWORD:'s3cret',ADMIN_PASSWORD:'b0ss',VERCEL:'1'});
 const demo=await gate.demoToken('s3cret'),boss=await admin.adminToken('b0ss');
 const r=await proxy(reqA('/admin/database',{gm_demo:demo}));
 assert.equal(r.status,307);const u=new URL(r.location);assert.equal(u.pathname,'/admin-access');assert.equal(u.searchParams.get('next'),'/admin/database');
 assert.equal((await proxy(reqA('/admin/database',{gm_demo:demo,gm_admin:boss}))).status,200);
 assert.equal((await proxy(reqA('/admin',{gm_demo:demo,gm_admin:await admin.adminToken('other')}))).status,307);
 assert.equal(new URL((await proxy(reqA('/admin',{gm_admin:boss}))).location).pathname,'/demo-access');
 assert.equal((await proxy(reqA('/home',{gm_demo:demo}))).status,200);
 assert.equal((await proxy(reqA('/administrator',{gm_demo:demo}))).status,200);
});
test('hosted without ADMIN_PASSWORD the back office stays locked; locally it is open',async()=>{
 const demo=await gate.demoToken('s3cret');
 assert.equal((await loadA({DEMO_PASSWORD:'s3cret',VERCEL:'1'})(reqA('/admin',{gm_demo:demo}))).status,307);
 assert.equal((await loadA({})(reqA('/admin'))).status,200);
});
test('after admin sign-in only admin paths are followed',()=>{
 assert.equal(admin.safeAdminNext('/admin/plan'),'/admin/plan');
 for(const bad of ['/home','https://evil.test','//admin','/administrator','',null])assert.equal(admin.safeAdminNext(bad),'/admin');
});

// The dev link (owner, 16 Nov 2026: "ยกเลิกใส่รหัสที่ dev"): only the preview built from the dev branch opens without the
// password; the live site and other branches' previews keep it; noindex and the back-office password stay.
test('the dev link opens without the demo password; live and other previews keep it',async()=>{
 const dev={VERCEL:'1',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'dev',DEMO_PASSWORD:'s3cret'};
 const open=loadA(dev);
 const r=await open(reqA('/champ7?school=x'));
 assert.equal(r.status,200);assert.match(r.headers.get('X-Robots-Tag'),/noindex/);assert.equal(r.headers.get('tdm-reservation'),'1');
 assert.equal((await open(reqA('/api/public-data'))).status,200);
 const back=await open(reqA('/demo-access?next=%2Fchamp7%3Ftab%3Dschools'));
 assert.equal(back.status,307);assert.equal(new URL(back.location).pathname+new URL(back.location).search,'/champ7?tab=schools');
 assert.equal(new URL((await open(reqA('/demo-access?next=https://evil.test'))).location).host,'demo.test','no open redirect');
 assert.equal((await loadA({...dev,DEMO_PASSWORD:undefined})(reqA('/home'))).status,200,'no 503 on the dev link without a password');
 assert.equal((await open(reqA('/admin'))).status,307,'the back office stays locked (no ADMIN_PASSWORD on the preview)');
 assert.equal((await open(reqA('/api/admin/feedback'))).status,401);
 for(const env of [{...dev,VERCEL_ENV:'production'},{...dev,VERCEL_GIT_COMMIT_REF:'eng-018-data'},{...dev,VERCEL_GIT_COMMIT_REF:'claude-workspace-20261014'}])
  assert.equal((await loadA(env)(reqA('/home'))).status,307,JSON.stringify(env));
});

// Owner, 16 Nov 2026: "ลบรหัสออกให้หมดเลยครับที่ต้องมีใส่" … "ยกเว้นหน้า admin". Unless DEMO_GATE=on, no host asks for the
// demo password; noindex stays, the back office keeps its password, personal links still work.
test('no demo password anywhere unless DEMO_GATE=on; the back office keeps its password',async()=>{
 for(const env of [{VERCEL:'1',VERCEL_ENV:'production',DEMO_PASSWORD:'s3cret',ADMIN_PASSWORD:'b0ss'},{VERCEL:'1',VERCEL_ENV:'production',ADMIN_PASSWORD:'b0ss'},{VERCEL:'1',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'eng-018'}]){
  const proxy=loadA({...env,DEMO_GATE:undefined});
  const r=await proxy(reqA('/champ7'));
  assert.equal(r.status,200,JSON.stringify(env));assert.match(r.headers.get('X-Robots-Tag'),/noindex/);
  assert.equal((await proxy(reqA('/api/public-data'))).status,200);
  assert.equal((await proxy(reqA('/k/AbC_-12345678901234567'))).status,200,'personal links still work');
  const back=await proxy(reqA('/demo-access?next=%2Fhome'));assert.equal(back.status,307);assert.equal(new URL(back.location).pathname,'/home');
  assert.equal((await proxy(reqA('/admin'))).status,307,'the back office still asks for its password');
  assert.equal((await proxy(reqA('/api/admin/feedback'))).status,401);
 }
 assert.equal((await loadA({VERCEL:'1',DEMO_PASSWORD:'s3cret',DEMO_GATE:'on'})(reqA('/home'))).status,307,'DEMO_GATE=on brings it back');
});

test('search engines stay out until SITE_INDEXING=on on the live site; the dev link never opens to them',async()=>{
 const page=async env=>(await load(env)(req('/home'))).headers.get('X-Robots-Tag');
 assert.match(await page({}),/^noindex/);
 assert.match(await page({SITE_INDEXING:'on',VERCEL_ENV:'preview'}),/^noindex/);
 const open=await page({SITE_INDEXING:'on',VERCEL_ENV:'production'});
 assert.match(open,/^index, follow/);assert.match(open,/noai/);assert.match(open,/noarchive/);
});
test('robots.txt: AI crawlers always blocked, link-preview bots always let in, everyone else only once indexing is on',()=>{
 const closed=indexing.robotsTxt({},'https://projectgmdata.com');
 const block=(txt,bot)=>txt.split(/\n\n+/).find(x=>x.split('\n').some(l=>l===`User-agent: ${bot}`));
 assert.match(block(closed,'GPTBot'),/Disallow: \/$/m);assert.match(block(closed,'ClaudeBot'),/Disallow: \/$/m);
 assert.match(block(closed,'facebookexternalhit'),/Allow: \//);assert.match(block(closed,'Twitterbot'),/Allow: \//);
 assert.match(block(closed,'*'),/^Disallow: \/$/m);assert.doesNotMatch(closed,/Sitemap:/);
 const open=indexing.robotsTxt({SITE_INDEXING:'on',VERCEL_ENV:'production'},'https://projectgmdata.com');
 assert.match(block(open,'*'),/^Allow: \/$/m);assert.match(block(open,'*'),/Disallow: \/admin$/m);assert.match(block(open,'*'),/Disallow: \/api\/$/m);
 assert.match(open,/Sitemap: https:\/\/projectgmdata\.com\/sitemap\.xml/);assert.match(block(open,'GPTBot'),/Disallow: \/$/m);
 assert.equal(indexing.robotsTxt({SITE_INDEXING:'on',VERCEL_ENV:'preview'},'x'),indexing.robotsTxt({},'x'),'dev link stays closed');
 const map=indexing.sitemapXml('https://projectgmdata.com','2026-12-01');
 assert.match(map,/<loc>https:\/\/projectgmdata\.com\/champ7<\/loc>/);assert.doesNotMatch(map,/admin|api/);
 assert.equal(indexing.siteOrigin({VERCEL_ENV:'production',VERCEL_PROJECT_PRODUCTION_URL:'projectgmdata.com'},'https://project-gm-eight.vercel.app'),'https://projectgmdata.com');
});
// Wrong tries counted per connection (23 Nov 2026); here a stand-in that never locks.
const limit={clientAddress:()=>'test',adminLocked:async()=>false,noteWrongPassword:async()=>{},clearWrongPasswords:async()=>{}};
test('the back-office sign-in answers a post that is not a form like a wrong password, not with an error (QC 22 Nov 2026)',async()=>{
 const adminGate={};new Function('require','exports',t('application/admin-gate.ts'))(n=>n.endsWith('demo-gate')?gate:{},adminGate);
 class R{constructor(){this.cookies={set(){}};}static redirect(url,status){const r=new R();r.status=status;r.location=String(url);return r;}}
 const route={};new Function('require','exports','process',t('app/api/admin-access/route.ts'))(n=>n==='next/server'?{NextResponse:R}:n.endsWith('admin-gate')?adminGate:n.endsWith('demo-gate')?gate:n.endsWith('admin-limit.server')?limit:(()=>{throw Error(n)})(),route,{env:{ADMIN_PASSWORD:'adm1n'}});
 const r=await route.POST({url:'https://demo.test/api/admin-access',formData:async()=>{throw new TypeError('not a form')}});
 assert.equal(r.status,303);const u=new URL(r.location);assert.equal(u.pathname,'/admin-access');assert.equal(u.searchParams.get('error'),'1');
});
