import test,{after} from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'vite';import {readFile} from 'node:fs/promises';
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});after(()=>vite.close());
test('ENG019 password boundary rejects malformed input, fails closed and suppresses provider errors',async()=>{
 const {passwordSession}=await vite.ssrLoadModule('/application/login.server.ts');const old={url:process.env.SUPABASE_URL,key:process.env.SUPABASE_PUBLISHABLE_KEY};
 try{delete process.env.SUPABASE_URL;assert.equal((await passwordSession({email:'test@example.invalid',password:'synthetic'})).status,503);
 process.env.SUPABASE_URL='https://example.invalid';process.env.SUPABASE_PUBLISHABLE_KEY='synthetic-public';
 assert.equal((await passwordSession(null)).status,400);
 let calls=0;const fake=async(url,init)=>{calls++;assert.ok(init.signal);assert.equal(init.headers.Authorization,undefined);return new Response(JSON.stringify({access_token:'synthetic-access',expires_in:7200,refresh_token:'not-returned'}));};
 const session=await passwordSession({email:'test@example.invalid',password:'synthetic'},fake);assert.equal(session.maxAge,3600);assert.equal(calls,1);assert.equal(session.refresh_token,undefined);
 for(const code of [400,401,429,503]){const result=await passwordSession({email:'test@example.invalid',password:'synthetic'},async()=>new Response('private provider detail',{status:code}));assert.equal(result.token,undefined);}
 assert.deepEqual(await passwordSession({email:'test@example.invalid',password:'synthetic'},async()=>{throw Error('private error');}),{status:503});
 }finally{if(old.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=old.url;if(old.key===undefined)delete process.env.SUPABASE_PUBLISHABLE_KEY;else process.env.SUPABASE_PUBLISHABLE_KEY=old.key;}
});
test('ENG019 bounded fetch never retries 409 and sanitizes network failure',async()=>{
 const {boundedFetch}=await vite.ssrLoadModule('/application/request.ts');const old=globalThis.fetch;let calls=0;
 try{globalThis.fetch=async(url,init)=>{calls++;assert.ok(init.signal);return new Response('{}',{status:409});};assert.equal((await boundedFetch('/synthetic',{method:'POST'})).status,409);assert.equal(calls,1);globalThis.fetch=async()=>{throw Error('internal secret endpoint');};await assert.rejects(boundedFetch('/synthetic'),e=>!e.message.includes('endpoint')&&e.message.includes('Draft retained'));}
 finally{globalThis.fetch=old;}
});
test('ENG019 login cookies, origin boundary and safe release fallbacks are explicit',async()=>{
 const login=await readFile('app/api/auth/login/route.ts','utf8');assert.match(login,/origin/);assert.match(login,/httpOnly:true/);assert.match(login,/sameSite:'strict'/);assert.match(login,/no-store/);assert.doesNotMatch(login,/SECRET_KEY|SERVICE_ROLE/);
 const error=await readFile('app/error.tsx','utf8');assert.doesNotMatch(error,/error\.message|error\.stack/);
 const sql=await readFile('supabase/migrations/20260912075038_eng019_business_conflict_pt409.sql','utf8');assert.match(sql,/changed<>expected/);assert.match(sql,/PT409/);assert.doesNotMatch(sql,/insert into|delete from|update public/i);
});
