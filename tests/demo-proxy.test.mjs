import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// The hosted demo is password-protected and never indexed; local development stays open.
const code=ts.transpileModule(readFileSync(new URL('../proxy.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
class Res{constructor(body,init={}){this.body=body;this.status=init.status??200;this.headers=new Map(Object.entries(init.headers??{}));}static next(){return new Res(null,{status:200});}}
Res.prototype.headers=null;
const load=()=>{const exports={};new Function('require','exports','process',code)(n=>{if(n==='next/server')return {NextResponse:Res};throw Error(n)},exports,{env:globalThis.__env});return exports;};
const req=auth=>({headers:{get:k=>k==='authorization'?auth:null}});
const basic=pass=>'Basic '+Buffer.from('anyone:'+pass).toString('base64');
const run=(env,auth)=>{globalThis.__env=env;return load().proxy(req(auth));};

test('correct password passes and every response carries noindex',()=>{
 const r=run({DEMO_PASSWORD:'s3cret'},basic('s3cret'));
 assert.equal(r.status,200);assert.match(r.headers.get('X-Robots-Tag'),/noindex/);
});
test('missing or wrong password is asked for again',()=>{
 for(const auth of [null,basic('nope'),'Bearer x','Basic !!!']){const r=run({DEMO_PASSWORD:'s3cret'},auth);assert.equal(r.status,401);assert.match(r.headers.get('WWW-Authenticate'),/Basic/);}
});
test('on the host a missing DEMO_PASSWORD closes the site instead of publishing it',()=>{
 assert.equal(run({VERCEL:'1'},null).status,503);
 assert.equal(run({},null).status,200,'local development without a password stays open');
});
test('password may contain a colon',()=>{
 globalThis.__env={};assert.equal(load().passwordFromBasicAuth(basic('a:b')),'a:b');
});
