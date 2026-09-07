// Run only under explicit ENG-012 provider approval. Never output credentials/errors.
// Modern publishable key via stdin; admin key stays in isolated parent memory.
import {createClient} from '@supabase/supabase-js';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright-core';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
const root=fileURLToPath(new URL('../..',import.meta.url));
const ids=['add02668-0cdd-4509-b56c-ece413cd1799','31b0643c-e88d-400b-a30b-bcecdae74194','b270233f-beb8-4932-90fc-7d1776cc8805'];
const A='CLB_POLICE_TERO:SEA_2026_27',B='CLB_ENG012_DEV:SEA_ENG012_DEV';
const check=v=>{if(!v)throw Error('Validation failed');};
const equal=(a,b)=>check(isDeepStrictEqual(a,b));
const pass=s=>console.log('PASS '+s);
let stage='configuration',server,browser,admin,membershipInactive=false;
const tokens=[],contexts=[];
const resumeBrowserOnly=process.env.ENG012_RESUME_BROWSER_ONLY==='1';
try{
 let key='';for await(const chunk of process.stdin)key+=chunk;key=key.trim();
 const url=process.env.PROJECT_GM_SUPABASE_URL,secret=process.env.PROJECT_GM_SUPABASE_SECRET_KEY;
 check(url&&secret&&key.startsWith('sb_publishable_')&&new URL(url).hostname==='fkfzuvuiqlvioamcnyqe.supabase.co');
 const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
 admin=createClient(url,secret,options);
 const rows=async(db,table)=>{const r=await db.from(table).select('*');if(r.error)console.log('Read unavailable: '+table+' HTTP '+r.status);check(!r.error);return r.data;};
 const canonical=async()=>{const out={};for(const t of ['project_gm_players','project_gm_player_positions','project_gm_squad_memberships','project_gm_matches','project_gm_fixture_import_runs','project_gm_squad_depth_charts','project_gm_squad_depth_entries'])out[t]=(await rows(admin,t)).map(r=>JSON.stringify(r)).sort();return out;};
 stage='canonical baseline';const before=await canonical();check(before.project_gm_players.length===30&&before.project_gm_matches.length===17);
 for(const id of ids){
  if(resumeBrowserOnly&&id!==ids[1]){tokens.push(null);continue;}
  stage='approved password reset and login';let password=randomBytes(36).toString('base64url')+'aA1!';
  const reset=await admin.auth.admin.updateUserById(id,{password});check(!reset.error&&reset.data.user?.id===id);
  const auth=createClient(url,key,options);const login=await auth.auth.signInWithPassword({email:reset.data.user.email,password});password=null;
  check(!login.error&&login.data.user?.id===id&&login.data.session?.access_token);
  const verified=await auth.auth.getUser(login.data.session.access_token);check(!verified.error&&verified.data.user.id===id);
  tokens.push(login.data.session.access_token);
 }pass(resumeBrowserOnly?'fresh multi-club session only; existing users otherwise untouched':'approved password-only resets and verified real Auth logins');
 const env={...process.env,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,PROJECT_GM_DATA_ADAPTER:'database',NODE_ENV:'production'};
 for(const name of Object.keys(env))if(/SECRET|TOKEN|PASSWORD|SERVICE_ROLE|PROJECT_GM_SUPABASE/.test(name))delete env[name];
 stage='runtime';server=spawn(process.execPath,[root+'/node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','4202'],{cwd:root,env,stdio:'ignore',windowsHide:true});
 const origin='http://localhost:4202';let ready=false;for(let i=0;i<60;i++){try{await fetch(origin+'/api/tactics');ready=true;break;}catch{await new Promise(r=>setTimeout(r,500));}}check(ready);
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',env});
 for(const token of tokens){if(!token){contexts.push(null);continue;}const ctx=await browser.newContext();contexts.push(ctx);stage='session';check((await ctx.request.post(origin+'/api/auth/session',{headers:{Authorization:'Bearer '+token}})).status()===200);check((await ctx.cookies()).some(c=>c.name==='project_gm_access_token'&&c.httpOnly&&c.sameSite==='Strict'));}
 const [one,multi,none]=contexts;
 const dbs=tokens.map(token=>createClient(url,key,{...options,global:{headers:{Authorization:'Bearer '+token}}}));
 const emptyInternal=async()=>{check((await rows(dbs[1],'project_gm_tactics')).length===0);check((await rows(dbs[1],'project_gm_fixture_tactical_plans')).length===0);};
 await emptyInternal();
 const list=db=>rows(db,'project_gm_my_workspaces_v1');
 const select=(ctx,workspace)=>ctx.request.post(origin+'/api/club-context',{headers:{Origin:origin},data:{workspace}});
 if(!resumeBrowserOnly){
 stage='workspace lists';equal((await list(dbs[0])).map(r=>r.club_id),['CLB_POLICE_TERO']);equal((await list(dbs[1])).map(r=>r.club_id).sort(),['CLB_ENG012_DEV','CLB_POLICE_TERO']);equal(await list(dbs[2]),[]);
 check((await rows(dbs[0],'project_gm_clubs')).length>1);pass('one/multi/zero workspace lists; public opponents are not workspaces');
 stage='automatic one club';check((await one.request.get(origin+'/api/tactics')).status()===200);
 check((await none.request.get(origin+'/api/tactics')).status()===403);
 const p=await multi.newPage();await p.goto(origin);await p.getByRole('heading',{name:'Select a club workspace',exact:true}).waitFor();
 check((await select(multi,A)).status()===200);
 stage='old tab';await p.goto(origin+'/tactics');await p.getByLabel('Tactic name',{exact:true}).waitFor();await p.getByLabel('Tactic name',{exact:true}).fill('DISPOSABLE UNSAVED ENG012 DRAFT');
 check((await select(multi,B)).status()===200);
 const denied=p.waitForResponse(r=>r.url().endsWith('/api/tactics')&&r.request().method()==='POST');await p.getByRole('button',{name:'SAVE TACTIC',exact:true}).click();check((await denied).status()===403);
 equal(await canonical(),before);await emptyInternal();await p.close();pass('old-tab rendered Club+Season write rejected; no tactic created');
 stage='tampering';check((await select(multi,'CLB_UNAUTHORIZED:SEA_2026_27')).status()===403);
 check((await multi.request.get(origin+'/api/tactics',{headers:{'X-Project-GM-Workspace':A}})).status()===403);
 const savedCookies=await multi.cookies();await multi.addCookies([{name:'project_gm_active_club_v1',value:'CLB_UNAUTHORIZED:SEA_2026_27',url:origin,httpOnly:true,sameSite:'Strict'}]);
 check((await multi.request.get(origin+'/api/tactics')).status()===403);check((await multi.request.post(origin+'/api/tactics',{headers:{Origin:origin,'X-Project-GM-Workspace':A},data:{}})).status()===403);
 await multi.addCookies(savedCookies);check((await select(multi,B)).status()===200);
 const foreign=await dbs[0].from('project_gm_my_workspaces_v1').select('*').eq('club_id','CLB_ENG012_DEV');check(!foreign.error&&foreign.data.length===0);
 const badRpc=await dbs[0].rpc('project_gm_save_master_tactic',{p_club_id:'CLB_ENG012_DEV',p_season_id:'SEA_ENG012_DEV',p_command:{}});check(badRpc.error);
 const anon=createClient(url,key,options);check((await anon.from('project_gm_my_workspaces_v1').select('*')).error);pass('tampered cookie/context, cross-club RPC and anonymous database denial');
 stage='membership invalidation';
 const membership=async status=>{const r=await admin.from('project_gm_club_memberships').update({status}).eq('id','MEM_ENG012_MULTI_DEV').eq('auth_user_id',ids[1]).eq('club_id','CLB_ENG012_DEV').select('id,status');check(!r.error&&r.data.length===1&&r.data[0].status===status);};
 membershipInactive=true;await membership('inactive');equal((await list(dbs[1])).map(r=>r.club_id),['CLB_POLICE_TERO']);check((await multi.request.get(origin+'/api/tactics')).status()===403);await membership('active');membershipInactive=false;check((await list(dbs[1])).length===2);pass('only synthetic membership inactive/active; stale selection fails immediately');
 }
 for(const width of [1440,390]){
  stage='browser '+width;const page=await multi.newPage();await page.setViewportSize({width,height:900});const errors=[];
  page.on('pageerror',()=>errors.push('page'));page.on('console',m=>{if(m.type()==='error')errors.push('console');});page.on('dialog',d=>d.accept());page.on('response',r=>{if(r.status()>=400){const path=new URL(r.url()).pathname;console.log('Browser HTTP '+r.status()+' '+(path.startsWith('/api/')?path:path.endsWith('.ico')?'favicon':'resource'));}});
  stage='Squad/Profile '+width;check((await select(multi,A)).status()===200);const home=await page.goto(origin+'/#squad');check(home.status()===200);await page.getByText('Anipong Kijkam',{exact:true}).waitFor();await page.getByText('Anipong Kijkam',{exact:true}).click();await page.getByRole('dialog').waitFor();
  stage='Squad Depth '+width;await page.goto(origin+'/#squad');await page.getByRole('button',{name:'Squad depth',exact:true}).click();
  for(const view of ['fixtures','calendar']){stage=view+' Match Centre '+width;await page.goto(origin+'/#'+view);await page.getByRole('link',{name:'Open Match Centre',exact:true}).first().waitFor();await page.getByRole('link',{name:'Open Match Centre',exact:true}).first().click();await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();}
  stage='A-B switch '+width;await page.goto(origin+'/#competitions');await Promise.all([page.waitForResponse(r=>r.request().isNavigationRequest()),page.getByLabel('Active club').selectOption(B)]);await page.waitForLoadState('networkidle');check(await page.getByLabel('Active club').inputValue()===B);await page.reload();check(await page.getByLabel('Active club').inputValue()===B);
  for(const view of ['squad','fixtures','calendar','competitions','tactics']){stage='empty '+view+' '+width;await page.goto(origin+'/#'+view);await page.getByLabel('Active club').waitFor();await page.waitForTimeout(150);check(await page.getByText('Anipong Kijkam',{exact:true}).count()===0);check(!(await page.evaluate(()=>document.body.scrollWidth>innerWidth)));}
  stage='foreign Match route '+width;await page.goto(origin+'/matches/MCH_ENG008_001');await page.getByRole('heading',{name:'Match unavailable',exact:true}).waitFor();
  stage='B-A switch '+width;await page.goto(origin+'/#squad');await Promise.all([page.waitForResponse(r=>r.request().isNavigationRequest()),page.getByLabel('Active club').selectOption(A)]);await page.waitForLoadState('networkidle');await page.getByText('Anipong Kijkam',{exact:true}).waitFor();check(await page.getByLabel('Active club').inputValue()===A);stage='console/page error count '+width;console.log('Browser error count '+errors.length);check(errors.length===0);await page.close();pass('real desktop/mobile modules, A-B-A switching/reload, empty state and no overflow/errors '+width);
 }
 stage='canonical final';equal(await canonical(),before);await emptyInternal();check((await rows(dbs[1],'project_gm_tactic_slot_templates')).length===66);pass('canonical unchanged, Master/Fixture Plans 0/0, formation slots 66');
}catch{console.error('FAIL at '+stage+'; sensitive details suppressed');process.exitCode=1;}
finally{
 if(membershipInactive&&admin){const r=await admin.from('project_gm_club_memberships').update({status:'active'}).eq('id','MEM_ENG012_MULTI_DEV').eq('auth_user_id',ids[1]).eq('club_id','CLB_ENG012_DEV');console.log(r.error?'RESTORE REQUIRED: synthetic membership':'Synthetic membership restored active');}
 tokens.fill(null);for(const ctx of contexts)if(ctx)await ctx.close();if(browser)await browser.close();if(server)server.kill();delete process.env.PROJECT_GM_SUPABASE_SECRET_KEY;
}
