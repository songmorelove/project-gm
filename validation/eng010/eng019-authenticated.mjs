// ENG019 explicitly approved one-user DEV validation. No credential output or storage.
import {createClient} from '@supabase/supabase-js';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
const uid='31b0643c-e88d-400b-a30b-bcecdae74194',club='CLB_POLICE_TERO',season='SEA_2026_27',match='MCH_ENG008_001';
const origin='http://localhost:4219',scope={'Origin':origin,'X-Project-GM-Workspace':club+':'+season};
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const check=v=>{if(!v)throw Error('Validation failed');},equal=(a,b)=>check(isDeepStrictEqual(a,b));
const pass=s=>console.log('PASS '+s),lines=createInterface({input:process.stdin,crlfDelay:Infinity});
let stage='configuration',server,browser,ctx,auth,db,key,token,master,plan,tactic;
const url=process.env.PROJECT_GM_SUPABASE_URL,secret=process.env.PROJECT_GM_SUPABASE_SECRET_KEY;
const get=async path=>{const r=await ctx.request.get(origin+path,{headers:scope});check(r.status()===200);return r.json();};
const post=async(path,data)=>ctx.request.post(origin+path,{headers:scope,data,timeout:15000});
const readMaster=async()=> (await get('/api/tactics')).tactics;
const readPlan=async()=> (await get('/api/match-plan?match='+match)).plan;
const masterCommand=()=>({id:master.id,expectedRevision:master.revision,isActive:true,isDefault:false,tactic:{...tactic,name:'ENG019 SYNTHETIC InternalData MASTER'}});
const planCommand=()=>({id:plan.id,expectedRevision:plan.revision,sourceMasterTacticId:plan.sourceMasterTacticId,sourceMasterTacticRevision:plan.sourceMasterTacticRevision,tactic:{...tactic,name:'ENG019 SYNTHETIC InternalData PLAN'},plannedXi:[],plannedBench:[]});
async function rpcConflict(name,command){
 const start=performance.now();const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',signal:AbortSignal.timeout(10000),headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({p_club_id:club,p_season_id:season,...(name.includes('fixture')?{p_match_id:match}:{}),p_command:command})});
 check(r.status===409&&(await r.json()).code==='PT409');const ms=Math.round(performance.now()-start);check(ms<10000);pass(name+' direct PT409 HTTP409 '+ms+'ms');
}
async function init(k){
 key=k;check(url&&secret&&key.startsWith('sb_publishable_')&&new URL(url).hostname==='fkfzuvuiqlvioamcnyqe.supabase.co');
 const admin=createClient(url,secret,options);stage='single approved reset';
 let password=randomBytes(36).toString('base64url')+'aA1!';
 const r=await admin.auth.admin.updateUserById(uid,{password});check(!r.error&&r.data.user.id===uid);
 auth=createClient(url,key,options);stage='login';let login=await auth.auth.signInWithPassword({email:r.data.user.email,password});password=null;
 check(!login.error&&login.data.user.id===uid);token=login.data.session.access_token;login=null;
 check((await auth.auth.getUser(token)).data.user.id===uid);
 const env={...process.env,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,PROJECT_GM_DATA_ADAPTER:'database',NODE_ENV:'production'};
 for(const n of Object.keys(env))if(/SECRET|TOKEN|PASSWORD|SERVICE_ROLE|PROJECT_GM_SUPABASE/.test(n))delete env[n];
 server=spawn(process.execPath,[root+'/node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','4219'],{cwd:root,env,stdio:'ignore',windowsHide:true});
 stage='server startup';let ready=false;for(let i=0;i<60;i++){try{await fetch(origin+'/api/tactics');ready=true;break;}catch{await new Promise(r=>setTimeout(r,500));}}check(ready);
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',env});
 ctx=await browser.newContext();check((await ctx.request.post(origin+'/api/auth/session',{headers:{Authorization:'Bearer '+token}})).status()===200);
 check((await ctx.cookies()).some(c=>c.httpOnly&&c.name==='project_gm_access_token'));
 db=createClient(url,key,{...options,global:{headers:{Authorization:'Bearer '+token}}});
 pass('one password reset; real login; verified JWT; HttpOnly application session');
}
async function baseline(){
 stage='baseline';check((await ctx.request.get(origin+'/api/tactics')).status()===403);
 const r=await db.from('project_gm_master_tactics_v1').select('id');check(!r.error&&r.data.length===0);pass('authenticated non-editor denied before temporary roles');
}
async function run(){
 stage='catalogue';const r=await db.from('project_gm_tactic_slot_templates').select('*');check(!r.error&&r.data.length===66);
 const phases=['formation','in-possession','out-of-possession','possession-won','possession-lost'];
 tactic={version:1,name:'ENG019 SYNTHETIC InternalData MASTER',baseFormation:'4-3-3',xiPlayerIds:[],benchPlayerIds:[],phaseFormations:Object.fromEntries(phases.map(p=>[p,'4-3-3'])),placements:Object.fromEntries(phases.map(p=>[p,Object.fromEntries(r.data.filter(s=>s.formation==='4-3-3').map(s=>[s.slot_id,null]))]))};
 check((await readMaster()).length===0&&(await readPlan())===null);
 stage='create master';let response=await post('/api/tactics',{id:null,expectedRevision:null,isActive:true,isDefault:false,tactic});check(response.status()===200);master=(await response.json()).tactic;console.log('SYNTHETIC_MASTER_ID '+master.id);
 const page=await ctx.newPage();const errors=[];page.on('pageerror',()=>errors.push('page'));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('409'))errors.push('console');});
 await page.goto(origin+'/tactics');await page.getByLabel('Tactic name',{exact:true}).waitFor();await page.getByLabel('Tactic name',{exact:true}).fill('ENG019 SYNTHETIC UNSAVED MASTER DRAFT');
 const stale=masterCommand();response=await post('/api/tactics',masterCommand());check(response.status()===200);master=(await response.json()).tactic;
 stage='master conflict';const before=await readMaster();await rpcConflict('project_gm_save_master_tactic',stale);equal(await readMaster(),before);
 await browserConflict(page,'/api/tactics',()=>page.getByRole('button',{name:'SAVE TACTIC',exact:true}).click(),'Tactic changed. Reload before saving.','ENG019 SYNTHETIC UNSAVED MASTER DRAFT');equal(await readMaster(),before);
 stage='source snapshot conflict';await page.goto(origin+'/matches/'+match);await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();await page.getByLabel('Tactic name',{exact:true}).fill('ENG019 SYNTHETIC UNSAVED PLAN DRAFT');await page.getByRole('button',{name:'Create from Master Tactic',exact:true}).click();
 const label=master.name+' · revision '+master.revision;await page.getByRole('button',{name:label,exact:true}).waitFor();
 const sourceCommand={id:null,expectedRevision:null,sourceMasterTacticId:master.id,sourceMasterTacticRevision:master.revision,tactic,plannedXi:[],plannedBench:[]};
 response=await post('/api/tactics',masterCommand());check(response.status()===200);master=(await response.json()).tactic;
 await rpcConflict('project_gm_save_fixture_plan',sourceCommand);
 await browserConflict(page,'/api/match-plan',()=>page.getByRole('button',{name:label,exact:true}).click(),'Snapshot was not created. Reload the source and try again.','ENG019 SYNTHETIC UNSAVED PLAN DRAFT');check((await readPlan())===null);
 stage='create plan';sourceCommand.sourceMasterTacticRevision=master.revision;response=await post('/api/match-plan?match='+match,sourceCommand);check(response.status()===200);plan=(await response.json()).plan;console.log('SYNTHETIC_PLAN_ID '+plan.id);
 await page.reload();await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();await page.getByLabel('Tactic name',{exact:true}).fill('ENG019 SYNTHETIC UNSAVED SAVED-PLAN DRAFT');
 const stalePlan=planCommand();response=await post('/api/match-plan?match='+match,planCommand());check(response.status()===200);plan=(await response.json()).plan;
 stage='plan conflict';await rpcConflict('project_gm_save_fixture_plan',stalePlan);equal(await readPlan(),plan);
 await browserConflict(page,'/api/match-plan',()=>page.getByRole('button',{name:'SAVE TACTIC',exact:true}).click(),'Plan changed. Reload before saving.','ENG019 SYNTHETIC UNSAVED SAVED-PLAN DRAFT');equal(await readPlan(),plan);
 stage='existing snapshot independence';response=await post('/api/tactics',masterCommand());check(response.status()===200);master=(await response.json()).tactic;equal(await readPlan(),plan);
 await rpcConflict('project_gm_save_fixture_plan',{...sourceCommand,sourceMasterTacticRevision:plan.sourceMasterTacticRevision});equal(await readPlan(),plan);
 stage='isolation';const anon=await browser.newContext();check((await anon.request.get(origin+'/api/tactics')).status()===401);await anon.close();
 const cross=await db.rpc('project_gm_save_master_tactic',{p_club_id:'CLB_ENG008_001',p_season_id:season,p_command:masterCommand()});check(cross.error);
 const denied=await db.from('project_gm_tactics').update({name:'UNAUTHORIZED'}).eq('id',master.id);check(denied.error);equal((await readMaster()).find(t=>t.id===master.id),master);
 check((await post('/api/tactics',{...masterCommand()},)).status()===200);master=(await readMaster()).find(t=>t.id===master.id);
 const crossApp=await ctx.request.post(origin+'/api/tactics',{headers:{...scope,'X-Project-GM-Workspace':'CLB_ENG008_001:'+season},data:masterCommand()});check(crossApp.status()===403);
 for(const width of [1440,390]){await page.setViewportSize({width,height:900});await page.goto(origin+'/matches/'+match);await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();check(!(await page.evaluate(()=>document.body.scrollWidth>innerWidth)));}
 check(errors.length===0);await page.close();pass('scope/anonymous/direct-write denial; snapshot independence; desktop/mobile no errors/overflow');
 pass('VALIDATION_COMPLETE retained exact one master and one plan pending guarded cleanup');
}
async function browserConflict(page,path,action,message,draft){
 let calls=0;const listener=req=>{if(req.method()==='POST'&&new URL(req.url()).pathname===path)calls++;};page.on('request',listener);
 const start=performance.now();const response=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===path,{timeout:10000});await action();check((await response).status()===409);await page.getByText(message,{exact:true}).waitFor({timeout:10000});
 check(calls===1);check(await page.getByLabel('Tactic name',{exact:true}).inputValue()===draft);const ms=Math.round(performance.now()-start);check(ms<10000);page.off('request',listener);pass(path+' browser conflict '+ms+'ms one request draft retained');
}
try{let initialized=false;for await(const line of lines){if(!initialized){await init(line.trim());initialized=true;console.log('READY');continue;}if(line==='close')break;try{if(line==='baseline')await baseline();if(line==='run')await run();if(line==='cleanup-check'){check((await ctx.request.get(origin+'/api/tactics')).status()===403);const r=await db.from('project_gm_master_tactics_v1').select('id');check(!r.error&&r.data.length===0);pass('post-cleanup authorization revoked and empty RLS view');}console.log('READY');}catch{console.log('FAIL '+stage+'; details suppressed; session retained');}}}
catch{console.log('FAIL '+stage+'; details suppressed');process.exitCode=1;}
finally{if(auth)await auth.auth.signOut({scope:'local'}).catch(()=>{});if(ctx){await ctx.request.delete(origin+'/api/auth/session').catch(()=>{});await ctx.close();}if(browser)await browser.close();if(server)server.kill();token=null;auth=null;db=null;delete process.env.PROJECT_GM_SUPABASE_SECRET_KEY;lines.close();console.log('CLOSED ephemeral session and transient credentials');}

