import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
const vite=await createServer({configFile:false,resolve:{alias:{'@':fileURLToPath(new URL('..',import.meta.url))}},server:{middlewareMode:true,hmr:false}});
after(()=>vite.close());
const origin='https://project-gm-validation-eng019-34fe008.onrender.com';
const request=(value,extra={})=>new Request('https://0.0.0.0:10000/api/auth/login',{method:'POST',headers:{...(value===undefined?{}:{Origin:value}),...extra},body:'{}'});
async function environment(run){
 const names=['NODE_ENV','PROJECT_GM_ENVIRONMENT','PROJECT_GM_PUBLIC_ORIGIN','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY'];
 const before=Object.fromEntries(names.map(n=>[n,process.env[n]]));
 try{process.env.NODE_ENV='production';delete process.env.PROJECT_GM_ENVIRONMENT;process.env.PROJECT_GM_PUBLIC_ORIGIN=origin;await run();}
 finally{for(const n of names){if(before[n]===undefined)delete process.env[n];else process.env[n]=before[n];}}
}
test('ENG019 exact configured origin, not request URL or proxy headers, authorizes login',()=>environment(async()=>{
 const {loginOriginStatus}=await vite.ssrLoadModule('/application/login-origin.server.ts');
 assert.equal(loginOriginStatus(request(origin)),200);
 for(const value of ['https://foreign.example','https://project-gm-validation-eng019-34fe008.onrender.com.evil.example','https://child.project-gm-validation-eng019-34fe008.onrender.com',origin+'/',origin+':443','not a URL','null',undefined,origin.replace('https:','http:'),'https://0.0.0.0:10000']){
  assert.equal(loginOriginStatus(request(value)),403);
  assert.equal(loginOriginStatus(request(value,{Host:'foreign.example','X-Forwarded-Host':'foreign.example','X-Forwarded-Proto':'https'})),403);
 }
 assert.equal(loginOriginStatus(request('https://foreign.example',{Host:'project-gm-validation-eng019-34fe008.onrender.com','X-Forwarded-Host':'project-gm-validation-eng019-34fe008.onrender.com'})),403);
}));
test('ENG019 missing/invalid deployed origin fails closed; development loopback is explicit',()=>environment(async()=>{
 const {loginOriginStatus}=await vite.ssrLoadModule('/application/login-origin.server.ts');
 for(const value of [undefined,'','*','https://*.example.invalid','null','not-url',origin+'/','https://user:pass@example.invalid','http://localhost:3000']){
  if(value===undefined)delete process.env.PROJECT_GM_PUBLIC_ORIGIN;else process.env.PROJECT_GM_PUBLIC_ORIGIN=value;
  assert.equal(loginOriginStatus(request(origin)),503);
 }
 process.env.NODE_ENV='development';delete process.env.PROJECT_GM_PUBLIC_ORIGIN;
 assert.equal(loginOriginStatus(request('http://localhost:3000')),200);
 assert.equal(loginOriginStatus(request('http://localhost:5173')),403);
 process.env.PROJECT_GM_PUBLIC_ORIGIN='http://127.0.0.1:5173';
 assert.equal(loginOriginStatus(request('http://127.0.0.1:5173')),200);
 process.env.PROJECT_GM_PUBLIC_ORIGIN='http://foreign.example';assert.equal(loginOriginStatus(request('http://foreign.example')),503);
 process.env.PROJECT_GM_ENVIRONMENT='validation';delete process.env.PROJECT_GM_PUBLIC_ORIGIN;
 assert.equal(loginOriginStatus(request('http://localhost:3000')),503);
}));
test('ENG019 real login route reaches payload validation, rejects CSRF before auth, preserves cookies/logout',()=>environment(async()=>{
 const {POST}=await vite.ssrLoadModule('/app/api/auth/login/route.ts');
 const originalFetch=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({access_token:'synthetic-access',expires_in:3600}));};
  assert.equal((await POST(request(origin))).status,400);assert.equal(calls,0);
  assert.equal((await POST(request('https://foreign.example'))).status,403);assert.equal(calls,0);
  delete process.env.PROJECT_GM_PUBLIC_ORIGIN;const missing=await POST(request(origin));assert.equal(missing.status,503);assert.equal((await missing.json()).code,'LOGIN_ORIGIN_NOT_CONFIGURED');assert.equal(calls,0);
  process.env.PROJECT_GM_PUBLIC_ORIGIN=origin;process.env.SUPABASE_URL='https://example.invalid';process.env.SUPABASE_PUBLISHABLE_KEY='synthetic-public';
  const response=await POST(new Request('https://0.0.0.0:10000/api/auth/login',{method:'POST',headers:{Origin:origin},body:JSON.stringify({email:'test@example.invalid',password:'synthetic'})}));
  assert.equal(response.status,200);assert.equal(calls,1);
  const cookie=response.headers.get('set-cookie');for(const flag of [/HttpOnly/i,/Secure/i,/SameSite=strict/i,/project_gm_access_token=/])assert.match(cookie,flag);
  assert.deepEqual(await response.json(),{ok:true});assert.equal(response.headers.get('cache-control'),'no-store');
  const session=await vite.ssrLoadModule('/app/api/auth/session/route.ts');
  assert.equal((await session.POST(new Request('https://example.invalid/api/auth/session',{method:'POST'}))).status,401);
  const logout=await session.DELETE();assert.equal(logout.status,200);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/i);assert.match(logout.headers.get('set-cookie'),/HttpOnly/i);assert.match(logout.headers.get('set-cookie'),/Secure/i);
 }finally{globalThis.fetch=originalFetch;}
}));
