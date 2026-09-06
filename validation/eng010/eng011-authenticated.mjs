// Explicit ENG-011 approval required. DEV only; never logs caught errors or credentials.
// Public key arrives on stdin; privileged key is consumed only in this parent process.
import {createClient} from '@supabase/supabase-js';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright-core';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
const root=fileURLToPath(new URL('../..',import.meta.url));
const ids=['add02668-0cdd-4509-b56c-ece413cd1799','31b0643c-e88d-400b-a30b-bcecdae74194','b270233f-beb8-4932-90fc-7d1776cc8805'];
const phases=['formation','in-possession','out-of-possession','possession-won','possession-lost'];
const club='CLB_POLICE_TERO',season='SEA_2026_27',match='MCH_ENG008_001',copyMatch='MCH_ENG008_002';
const check=v=>{if(!v)throw Error('Validation failed');};
const equal=(a,b)=>check(isDeepStrictEqual(a,b));
const pass=s=>console.log('PASS '+s);
let stage='configuration',server,browser;
const tokens=[],contexts=[];
try{
 let key='';for await(const chunk of process.stdin)key+=chunk;key=key.trim();
 const url=process.env.PROJECT_GM_SUPABASE_URL,secret=process.env.PROJECT_GM_SUPABASE_SECRET_KEY;
 check(url&&secret&&key.startsWith('sb_publishable_')&&new URL(url).hostname==='fkfzuvuiqlvioamcnyqe.supabase.co');
 const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
 const admin=createClient(url,secret,options);
 const rows=async(db,table,columns='*')=>{const r=await db.from(table).select(columns);if(r.error){console.log('Database read failed: '+table+' HTTP '+r.status);}check(!r.error);return r.data;};
 const canonical=async()=>{
  const tables=['project_gm_players','project_gm_player_positions','project_gm_squad_memberships','project_gm_matches','project_gm_fixture_import_runs','project_gm_squad_depth_charts','project_gm_squad_depth_entries'];
  const result={};for(const t of tables)result[t]=(await rows(admin,t)).map(r=>JSON.stringify(r)).sort();return result;
 };
 stage='read-only baseline';const before=await canonical();
 check(before.project_gm_players.length===30&&before.project_gm_player_positions.length===30&&before.project_gm_matches.length===17);
 check(before.project_gm_squad_depth_charts.length===0&&before.project_gm_squad_depth_entries.length===0);
 for(const id of ids){
  stage='approved password-only reset '+id;
  let password=randomBytes(36).toString('base64url')+'aA1!';
  const reset=await admin.auth.admin.updateUserById(id,{password});check(!reset.error&&reset.data.user?.id===id);
  const auth=createClient(url,key,options);stage='real Auth login '+id;
  const login=await auth.auth.signInWithPassword({email:reset.data.user.email,password});password=null;
  check(!login.error&&login.data.user?.id===id&&login.data.session?.access_token);tokens.push(login.data.session.access_token);
 }pass('three approved password-only resets and real Auth logins');
 const env={...process.env,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,PROJECT_GM_DATA_ADAPTER:'database',NODE_ENV:'production'};
 for(const name of Object.keys(env))if(/SECRET|TOKEN|PASSWORD|SERVICE_ROLE|PROJECT_GM_SUPABASE/.test(name))delete env[name];
 stage='application startup';server=spawn(process.execPath,[root+'/node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','4199'],{cwd:root,env,stdio:'ignore',windowsHide:true});
 const origin='http://localhost:4199';
 for(let i=0;i<60;i++){try{await fetch(origin+'/api/tactics');break;}catch{await new Promise(r=>setTimeout(r,500));}}
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',env});
 for(const token of tokens){
  stage='verified application session';const ctx=await browser.newContext();contexts.push(ctx);
  check((await ctx.request.post(origin+'/api/auth/session',{headers:{Authorization:'Bearer '+token}})).status()===200);
  check((await ctx.cookies()).some(c=>c.name==='project_gm_access_token'&&c.httpOnly&&c.sameSite==='Strict'));
 }pass('verified JWT / HttpOnly application sessions');
 const [reader,editor,outsider]=contexts;
 const dbs=tokens.map(token=>createClient(url,key,{...options,global:{headers:{Authorization:'Bearer '+token}}}));
 check((await rows(dbs[0],'project_gm_tactics')).length===0&&(await rows(dbs[1],'project_gm_fixture_tactical_plans')).length===0);
 const read=async(ctx,m=match)=>{const r=await ctx.request.get(origin+'/api/match-plan?match='+m);check(r.status()===200);return r.json();};
 const write=(ctx,c,m=match)=>ctx.request.post(origin+'/api/match-plan?match='+m,{headers:{Origin:origin},data:c});
 const rpc=(db,c,m=match,cid=club)=>db.rpc('project_gm_save_fixture_plan',{p_club_id:cid,p_season_id:season,p_match_id:m,p_command:c});
 const catalogue=await rows(dbs[0],'project_gm_tactic_slot_templates');check(catalogue.length===66);
 const slots=catalogue.filter(s=>s.formation==='4-3-3');
 const tactic={version:1,name:'ENG-011 DISPOSABLE SYNTHETIC DEV BLANK',baseFormation:'4-3-3',xiPlayerIds:[],benchPlayerIds:[],phaseFormations:Object.fromEntries(phases.map(p=>[p,'4-3-3'])),placements:Object.fromEntries(phases.map(p=>[p,Object.fromEntries(slots.map(s=>[s.slot_id,null]))]))};
 const blank={id:null,expectedRevision:null,sourceMasterTacticId:null,sourceMasterTacticRevision:null,tactic,plannedXi:[],plannedBench:[]};
 stage='reader and blank save';check(!(await read(reader)).canWrite&&(await read(editor)).canWrite);
 check((await write(reader,blank)).status()===403);check((await rpc(dbs[0],blank)).error);
 let response=await write(editor,blank);check(response.status()===200);let first=(await response.json()).plan;
 equal((await read(editor)).plan,first);check(first.revision===1&&Object.keys(first.tactic.boards).length===5);pass('blank save/reload and Reader read/write denial');
 let edit={...blank,id:first.id,expectedRevision:1,tactic:structuredClone(tactic),plannedXi:['PLY_000002'],plannedBench:['PLY_000003']};
 edit.tactic.xiPlayerIds=['PLY_000001'];for(const p of phases)edit.tactic.placements[p].gk='PLY_000001';
 stage='planned and board persistence';response=await write(editor,edit);check(response.status()===200);const second=(await response.json()).plan;
 equal(second.plannedXi,edit.plannedXi);equal(second.plannedBench,edit.plannedBench);equal(second.tactic.placements,edit.tactic.placements);equal((await read(reader)).plan,second);
 check((await write(editor,edit)).status()===409);check((await rpc(dbs[1],edit)).error);
 for(const mutate of [c=>c.plannedXi.push('PLY_000002'),c=>c.plannedBench.push('PLY_000002'),c=>{c.plannedXi=Array.from({length:12},(_,i)=>'PLY_'+String(i+1).padStart(6,'0'));c.plannedBench=[];},c=>c.plannedBench.push('PLY_999999'),c=>{c.tactic.placements.formation.lb='PLY_000001';},c=>{c.tactic.placements['possession-lost'].gk='PLY_000003';}]){
  stage='invalid assignment / atomic rejection';const bad=structuredClone(edit);bad.expectedRevision=2;mutate(bad);
  check((await write(editor,bad)).status()===422);check((await rpc(dbs[1],bad)).error);equal((await read(editor)).plan,second);
 }pass('Planned XI/Bench, five boards, stale revision, invalid assignments and atomic failed-save preservation');
 stage='independent Master source';const masterCommand={id:null,expectedRevision:null,isActive:true,isDefault:false,tactic:{...edit.tactic,name:'ENG-011 DISPOSABLE SYNTHETIC DEV MASTER'}};
 const masterWrite=(ctx,c)=>ctx.request.post(origin+'/api/tactics',{headers:{Origin:origin},data:c});
 check((await masterWrite(editor,masterCommand)).status()===403);
 const mr=await masterWrite(reader,masterCommand);check(mr.status()===200);const master=(await mr.json()).tactic;
 const masterRead=async()=>{const r=await reader.request.get(origin+'/api/tactics');check(r.status()===200);return (await r.json()).tactics.find(t=>t.id===master.id);};
 const copy={...blank,sourceMasterTacticId:master.id,sourceMasterTacticRevision:master.revision,tactic:structuredClone(edit.tactic)};
 check((await rpc(dbs[1],{...copy,sourceMasterTacticRevision:99},copyMatch)).error);
 response=await write(editor,copy,copyMatch);check(response.status()===200);const copied=(await response.json()).plan;
 equal(copied.plannedXi,[]);equal(copied.plannedBench,[]);equal(copied.tactic.placements,master.placements);check(copied.sourceMasterTacticId===master.id&&copied.sourceMasterTacticRevision===1);
 copy.id=copied.id;copy.expectedRevision=1;copy.tactic.name='ENG-011 DISPOSABLE SYNTHETIC DEV INDEPENDENT PLAN';
 response=await write(editor,copy,copyMatch);check(response.status()===200);const independent=(await response.json()).plan;equal(await masterRead(),master);
 masterCommand.id=master.id;masterCommand.expectedRevision=1;masterCommand.tactic.name='ENG-011 DISPOSABLE SYNTHETIC DEV MASTER REVISION 2';
 check((await masterWrite(reader,masterCommand)).status()===200);equal((await read(editor,copyMatch)).plan,independent);
 pass('Master snapshot provenance and both-direction independence; Match Prep Editor cannot write Master');
 stage='access isolation';check((await outsider.request.get(origin+'/api/match-plan?match='+match)).status()===403);
 equal(await rows(dbs[2],'project_gm_fixture_plans_v1'),[]);check((await rpc(dbs[2],edit)).error);
 const cross=await dbs[1].from('project_gm_fixture_plans_v1').select('id').eq('club_id','CLB_UNAUTHORIZED');check(!cross.error&&cross.data.length===0);check((await rpc(dbs[1],edit,match,'CLB_UNAUTHORIZED')).error);
 const anonymous=await browser.newContext();check((await anonymous.request.get(origin+'/api/match-plan?match='+match)).status()===401);await anonymous.close();
 const anon=createClient(url,key,options);check((await anon.from('project_gm_fixture_plans_v1').select('id')).error);check((await rpc(anon,edit)).error);
 pass('no-membership, cross-club, anonymous application/database denial');
 for(const width of [1440,390]){
  stage='real browser '+width;const page=await editor.newPage();await page.setViewportSize({width,height:900});
  const errors=[];page.on('pageerror',()=>errors.push('page'));page.on('console',m=>{if(m.type()==='error')errors.push('console');});
  await page.goto(origin+'/matches/'+match);await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();
  await page.getByText('Edit / view planned squad',{exact:true}).click();const selects=page.locator('.planned-squad select');check(await selects.count()===30);
  await selects.nth(4).selectOption('BENCH');await page.getByLabel('Tactic name',{exact:true}).fill('ENG-011 DISPOSABLE SYNTHETIC DEV BROWSER '+width);
  await page.getByRole('button',{name:'SAVE TACTIC',exact:true}).click();await page.getByRole('button',{name:'SAVED',exact:true}).waitFor();
  await page.reload();await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();
  await page.getByText('Edit / view planned squad',{exact:true}).click();check(await selects.nth(4).inputValue()==='BENCH');
  check(await page.getByLabel('Tactic name',{exact:true}).inputValue()==='ENG-011 DISPOSABLE SYNTHETIC DEV BROWSER '+width);
  for(const phase of ['In Possession','Out of Possession','Possession Won','Possession Lost'])await page.getByRole('button',{name:new RegExp(phase)}).click();
  check(!(await page.evaluate(()=>document.body.scrollWidth>innerWidth)));
  await page.goto(origin+'/#fixtures');await page.getByRole('link',{name:'Open Match Centre',exact:true}).first().waitFor();
  await page.getByRole('link',{name:'Open Match Centre',exact:true}).first().click();await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();
  await page.goto(origin+'/#calendar');await page.getByRole('link',{name:'Open Match Centre',exact:true}).first().waitFor();
  await page.getByRole('link',{name:'Open Match Centre',exact:true}).first().click();await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();
  check(!(await page.evaluate(()=>document.body.scrollWidth>innerWidth)));check(errors.length===0);await page.close();pass('real desktop/mobile UI, save/reload, Fixtures and Calendar links '+width);
 }
 stage='Reader browser';const page=await reader.newPage();await page.goto(origin+'/matches/'+match);await page.getByRole('heading',{name:'Planned Match Squad',exact:true}).waitFor();check(await page.getByRole('button',{name:'SAVE TACTIC',exact:true}).isDisabled());await page.close();
 stage='canonical final';equal(await canonical(),before);equal(await rows(dbs[0],'project_gm_tactic_slot_templates'),catalogue);check((await rows(dbs[0],'project_gm_tactics')).length===1&&(await rows(dbs[1],'project_gm_fixture_tactical_plans')).length===2);
 pass('canonical unchanged; exactly one disposable Master and two plans retained');
 console.log('SYNTHETIC_IDS '+JSON.stringify({master:master.id,blankPlan:first.id,snapshotPlan:copied.id}));
}catch{console.error('FAIL at '+stage+'; sensitive details suppressed');process.exitCode=1;}
finally{tokens.fill(null);for(const ctx of contexts)await ctx.close();if(browser)await browser.close();if(server)server.kill();delete process.env.PROJECT_GM_SUPABASE_SECRET_KEY;}
