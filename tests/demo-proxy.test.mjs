import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// The hosted demo asks for a password on its own page (cookie), never indexes, and stays open locally.
const t=p=>ts.transpileModule(readFileSync(new URL('../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const gate={};new Function('require','exports',t('application/demo-gate.ts'))(()=>({}),gate);
class Res{constructor(body,init={}){this.body=body;this.status=init.status??200;this.headers=new Map(Object.entries(init.headers??{}));}static next(){return new Res(null);}static redirect(url){const r=new Res(null,{status:307});r.location=String(url);return r;}}
const load=env=>{const exports={};new Function('require','exports','process',t('proxy.ts'))(n=>n==='next/server'?{NextResponse:Res}:n.endsWith('demo-gate')?gate:(()=>{throw Error(n)})(),exports,{env});return exports.proxy;};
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
test('on the host a missing DEMO_PASSWORD closes the site; local development stays open',async()=>{
 assert.equal((await load({VERCEL:'1'})(req('/home'))).status,503);
 assert.equal((await load({})(req('/home'))).status,200);
});
test('after sign-in only same-site paths are followed',()=>{
 assert.equal(gate.safeNext('/tactics'),'/tactics');
 for(const bad of ['https://evil.test','//evil.test','/\\evil.test','',null])assert.equal(gate.safeNext(bad),'/home');
});
