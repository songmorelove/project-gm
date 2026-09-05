// Explicitly approved DEV-only runner. Never emit caught errors or credential data.
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../..',import.meta.url));
let stage='configuration', server, browser;
const identities=['add02668-0cdd-4509-b56c-ece413cd1799','31b0643c-e88d-400b-a30b-bcecdae74194','b270233f-beb8-4932-90fc-7d1776cc8805'];
const tid='TAC_98adbd4f-4e8f-436f-bc49-2bc95bb9fa9f';
const tokens=[];
const check=(v)=>{if(!v)throw new Error('validation failed');};
const pass=label=>console.log('PASS '+label);
try {
  const url=process.env.PROJECT_GM_SUPABASE_URL;
  const secret=process.env.PROJECT_GM_SUPABASE_SECRET_KEY;
  const key=process.env.ENG010_PUBLIC_KEY;
  check(url&&secret&&key);
  const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
  const admin=createClient(url,secret,opts);
  for(const id of identities){
    stage='admin reset '+id;
    let password=randomBytes(36).toString('base64url')+'aA1!';
    const reset=await admin.auth.admin.updateUserById(id,{password});
    check(!reset.error&&reset.data.user?.id===id);
    pass('approved existing synthetic user reset '+id);
    const auth=createClient(url,key,opts);
    stage='login '+id;
    const login=await auth.auth.signInWithPassword({email:reset.data.user.email,password});
    password=null;
    check(!login.error&&login.data.user?.id===id&&login.data.session?.access_token);
    tokens.push(login.data.session.access_token);
    pass('real Auth login '+id);
  }
  stage='application startup';
  const env={...process.env,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,PROJECT_GM_DATA_ADAPTER:'database',NODE_ENV:'production'};
  delete env.PROJECT_GM_SUPABASE_SECRET_KEY; delete env.SUPABASE_SECRET_KEY; delete env.ENG010_PUBLIC_KEY;
  server=spawn(process.execPath,[root+'/node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','4199'],{cwd:root,env,stdio:'ignore',windowsHide:true});
  const origin='http://localhost:4199';
  for(let i=0;i<60;i++){try{await fetch(origin+'/api/tactics');break;}catch{await new Promise(r=>setTimeout(r,500));}}
  browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',env:{...env,PROJECT_GM_SUPABASE_URL:''}});
  const contexts=[];
  for(let i=0;i<3;i++){
    stage='verified application session '+i;
    const ctx=await browser.newContext(); contexts.push(ctx);
    const response=await ctx.request.post(origin+'/api/auth/session',{headers:{Authorization:'Bearer '+tokens[i]}});
    check(response.status()===200);
    const cookies=await ctx.cookies();check(cookies.some(c=>c.name==='project_gm_access_token'&&c.httpOnly&&c.sameSite==='Strict'));
  }
  pass('verified JWT to HttpOnly application sessions');
  const [reader,editor,outsider]=contexts;
  const read=async ctx=>{const r=await ctx.request.get(origin+'/api/tactics');console.log('Tactics read HTTP '+r.status());check(r.status()===200);return r.json();};
  stage='reader and editor reads';
  const r=await read(reader), e=await read(editor);
  check(!r.canWrite&&e.canWrite);
  let tactic=e.tactics.find(t=>t.id===tid);check(tactic&&tactic.revision===2);
  const command={id:tid,expectedRevision:2,isActive:tactic.isActive,isDefault:tactic.isDefault,tactic};
  const write=(ctx,c)=>ctx.request.post(origin+'/api/tactics',{headers:{Origin:origin},data:c});
  check((await write(reader,command)).status()===403); pass('reader loads and cannot write; editor confirms revision 2');
  stage='editor save';
  command.tactic.name='ENG-010 SYNTHETIC DEV VALIDATION — AUTH VERIFIED';
  const result=await write(editor,command);check(result.status()===200);
  const saved=(await result.json()).tactic;check(saved.revision===3);
  const reloaded=(await read(editor)).tactics.find(t=>t.id===tid);
  check(reloaded.name===command.tactic.name&&JSON.stringify(reloaded.placements)===JSON.stringify(saved.placements));
  check((await write(editor,command)).status()===409);
  const invalid=structuredClone(command);invalid.expectedRevision=3;invalid.tactic.placements.formation.gk=invalid.tactic.placements.formation.lb;
  check((await write(editor,invalid)).status()===422);
  pass('editor save/reload revision 3; stale and duplicate denial');
  stage='negative authentication';
  check((await outsider.request.get(origin+'/api/tactics')).status()===403);
  const anonymous=await browser.newContext();check((await anonymous.request.get(origin+'/api/tactics')).status()===401);await anonymous.close();
  const db=createClient(url,key,{...opts,global:{headers:{Authorization:'Bearer '+tokens[1]}}});
  const cross=await db.from('project_gm_master_tactics_v1').select('id').eq('club_id','CLB_UNAUTHORIZED');check(!cross.error&&cross.data.length===0);
  const noMember=createClient(url,key,{...opts,global:{headers:{Authorization:'Bearer '+tokens[2]}}});
  const denied=await noMember.from('project_gm_master_tactics_v1').select('id');check(!denied.error&&denied.data.length===0);
  pass('no-membership application/RLS, cross-club, anonymous denial');
  for(const width of [1440,390]){
    stage='browser '+width;
    const page=await editor.newPage();await page.setViewportSize({width,height:900});
    const errors=[];page.on('pageerror',()=>errors.push('page'));page.on('console',m=>{if(m.type()==='error')errors.push('console');});
    await page.goto(origin+'/#tactics');
    await page.getByLabel('Tactic name',{exact:true}).waitFor();
    await page.waitForFunction(()=>document.querySelector('[aria-label="Tactic name"]').value.includes('AUTH VERIFIED'));
    await page.getByRole('button',{name:/In Possession/}).click();
    await page.reload();await page.getByLabel('Tactic name',{exact:true}).waitFor();
    check(!(await page.evaluate(()=>document.body.scrollWidth>innerWidth)));
    const nav=page.getByRole('navigation',{name:width<700?'Mobile navigation':'Primary navigation'});
    for(const name of ['Squad','Fixtures','Calendar','Competitions']){await nav.getByRole('button',{name:new RegExp(name,'i')}).click();check(!(await page.evaluate(()=>document.body.scrollWidth>innerWidth)));}
    await nav.getByRole('button',{name:/Squad/i}).click();check(await page.locator('.player-row').count()===30);
    await page.locator('.player-row').first().click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Squad depth',exact:true}).click();await page.getByText('UNRANKED FACTUAL GROUP').first().waitFor();
    check(errors.length===0);await page.close();pass('hosted-data desktop/mobile regression '+width);
  }
  stage='complete';pass('authenticated validation complete');
}catch{console.error('FAIL at '+stage+'; sensitive error details suppressed');process.exitCode=1;}
finally{
  tokens.fill(null);
  if(browser)await browser.close();
  if(server){server.kill();await Promise.race([once(server,'exit'),new Promise(r=>setTimeout(r,3000))]);}
  delete process.env.PROJECT_GM_SUPABASE_SECRET_KEY;
  // Process exit releases SDK/password/JWT references; no persisted browser profile or storage state.
}
