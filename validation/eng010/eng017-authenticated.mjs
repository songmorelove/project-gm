// Explicit ENG-017 DEV approval only. Secrets stay in this isolated process.
// First stdin line: modern publishable key. Commands documented in ENG017_FINAL_VALIDATION.md.
// Failed checks retain sessions until close; never rerun password resets to retry a check.
import {createClient} from '@supabase/supabase-js';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
const ids=['add02668-0cdd-4509-b56c-ece413cd1799','31b0643c-e88d-400b-a30b-bcecdae74194','b270233f-beb8-4932-90fc-7d1776cc8805'];
const owner='CLB_POLICE_TERO',opponent='CLB_ENG008_001',match='MCH_ENG008_001',season='SEA_2026_27';
const origin='http://localhost:4217',path='/api/training',reportPath=path;
const check=v=>{if(!v)throw Error('Validation failed');},equal=(a,b)=>check(isDeepStrictEqual(a,b));
const pass=s=>console.log('PASS '+s);
let stage='configuration',server,browser;const contexts=[],tokens=[],auths=[],dbs=[];
const lines=createInterface({input:process.stdin,crlfDelay:Infinity});
let initialized=false;
async function initialize(key){
 // Do not repeat the known hosted 40001 retry loop or reset users before its separately approved correction.
 // Migration already externally applied and verified; never apply schema here.
 const url=process.env.PROJECT_GM_SUPABASE_URL,secret=process.env.PROJECT_GM_SUPABASE_SECRET_KEY;
 check(url&&secret&&key.startsWith('sb_publishable_')&&new URL(url).hostname==='fkfzuvuiqlvioamcnyqe.supabase.co');
 const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
 const admin=createClient(url,secret,options);
 for(const id of ids){
  stage='approved password-only reset '+id;
  let password=randomBytes(36).toString('base64url')+'aA1!';
  const reset=await admin.auth.admin.updateUserById(id,{password});check(!reset.error&&reset.data.user?.id===id);
  const client=createClient(url,key,options);auths.push(client);
  const login=await client.auth.signInWithPassword({email:reset.data.user.email,password});password=null;
  check(!login.error&&login.data.user?.id===id&&login.data.session?.access_token);
  const verified=await client.auth.getUser(login.data.session.access_token);check(!verified.error&&verified.data.user.id===id);
  tokens.push(login.data.session.access_token);
 }pass('three approved password-only resets and real Auth verification');
 const env={...process.env,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,PROJECT_GM_DATA_ADAPTER:'database',NODE_ENV:'production'};
 for(const name of Object.keys(env))if(/SECRET|TOKEN|PASSWORD|SERVICE_ROLE|PROJECT_GM_SUPABASE/.test(name))delete env[name];
 stage='runtime';server=spawn(process.execPath,[root+'/node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','4217'],{cwd:root,env,stdio:'ignore',windowsHide:true});
 let ready=false;for(let i=0;i<60;i++){try{await fetch(origin+path);ready=true;break;}catch{await new Promise(r=>setTimeout(r,500));}}check(ready);
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',env});
 for(const token of tokens){const ctx=await browser.newContext();contexts.push(ctx);stage='application session';check((await ctx.request.post(origin+'/api/auth/session',{headers:{Authorization:'Bearer '+token}})).status()===200);check((await ctx.cookies()).some(c=>c.name==='project_gm_access_token'&&c.httpOnly&&c.sameSite==='Strict'));dbs.push(createClient(url,key,{...options,global:{headers:{Authorization:'Bearer '+token}}}));}
 contexts.push(await browser.newContext());dbs.push(createClient(url,key,options));
 pass('HttpOnly application sessions; server/client processes exclude privileged credentials');
}
const get=async(ctx,p=path)=>{const r=await ctx.request.get(origin+p);check(r.status()===200);return r.json();};
const post=(ctx,p,data,workspace=owner+':'+season)=>ctx.request.post(origin+p,{headers:{Origin:origin,'X-Project-GM-Workspace':workspace},data,timeout:15000});
const rows=async(db,table)=>{const r=await db.from(table).select('*');check(!r.error);return r.data;};
async function baseline(){
 stage='pre-role unauthorized member';for(const ctx of contexts.slice(0,3))check((await ctx.request.get(origin+path)).status()===403);
 check((await contexts[3].request.get(origin+path)).status()===401);
 for(const db of dbs.slice(0,3))equal(await rows(db,'project_gm_training_sessions'),[]);
 pass('existing members without permission, no-membership and anonymous denied before role assignment');
}
async function validate(mode='core'){const modules={core:'eng017-provider-checks',browser:'eng017-provider-browser',extra:'eng017-provider-extra','reference-denial':'eng017-reference-denial'};check(Object.hasOwn(modules,mode));const checks=await import('./'+modules[mode]+'.mjs?run='+Date.now());return checks.validate({contexts,dbs,ids,origin,path,reportPath,owner,opponent,match,season,check,equal,pass,get,post,rows});}
try{
 for await(const line of lines){if(!initialized){await initialize(line.trim());initialized=true;console.log('READY baseline');continue;}if(line==='close')break;try{if(line==='baseline')await baseline();else if(['core','browser','extra','reference-denial'].includes(line))await validate(line);else if(line==='cleanup-check'){for(const db of dbs.slice(0,3)){equal(await rows(db,'project_gm_training_sessions'),[]);equal(await rows(db,'project_gm_football_operations_events'),[]);}for(const ctx of contexts.slice(0,3))check((await ctx.request.get(origin+path)).status()===403);pass('post-cleanup authenticated reads empty and application permission revoked');}console.log('READY command');}catch{console.log('FAIL at '+stage+'; details suppressed; sessions retained');}}
}catch{console.log('FAIL at '+stage+'; details suppressed');process.exitCode=1;}
finally{for(const client of auths)await client.auth.signOut({scope:'local'}).catch(()=>{});tokens.fill(null);for(const c of contexts){await c.request.delete(origin+'/api/auth/session').catch(()=>{});await c.close();}if(browser)await browser.close();if(server)server.kill();auths.length=0;dbs.length=0;delete process.env.PROJECT_GM_SUPABASE_SECRET_KEY;lines.close();}
