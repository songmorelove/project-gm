import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('UX000 local desktop/mobile shell, read-only affordances, compact discovery and comparison removal',async()=>{
 const fixture={name:'ux000',configureServer(server){server.middlewares.use(async(req,res,next)=>{
  if(!['/','/squad-planner','/login','/tactics','/scouting','/training','/opponents','/matches/local','/missing','/failure'].includes(req.url.split('?')[0]))return next();
  res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux000-ui.tsx"></script></body></html>'));
 });}};
 const vite=await createServer({root,configFile:false,cacheDir:root+'/work/ux000-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5200,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
 try{await vite.listen();const {StaticDataAdapter}=await vite.ssrLoadModule('/application/adapters/static-data-adapter.ts');const {ProjectGmQueryService}=await vite.ssrLoadModule('/application/query-service.ts');const q=new ProjectGmQueryService(new StaticDataAdapter());const squad=q.getSquad();
 browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});
 mkdirSync(root+'/work/ux000b-evidence',{recursive:true});
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];let writes=0;
  let matchStatus=200,tacticEditor=false,tacticStatus=409;
  page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error'&&!/Failed to load resource:.*(401|403|409|500)|net::ERR_TIMED_OUT/.test(e.text()))errors.push(e.text());});
  await page.route('**/api/**',async route=>{const url=new URL(route.request().url());if(route.request().method()!=='GET'){writes++;assert.equal(url.pathname,'/api/tactics');if(tacticStatus===0)return route.abort('timedout');return route.fulfill({status:tacticStatus,json:{error:'SYNTHETIC_PRIVATE_DETAIL'}});}
   if(url.pathname==='/api/scouting')return route.fulfill({json:{total:squad.length,players:squad.map(p=>({id:p.id,name:p.name,nationality:p.nationality,date_of_birth:p.dateOfBirth,preferred_foot:p.preferredFoot,positions:[{code:p.positionCode,status:p.positionStatus}]})),records:{watchlist:[],observation:[],report:[],case:[]},canScoutingRead:true,canRecruitmentRead:true,canScoutingWrite:false,canRecruitmentWrite:false}});
   if(url.pathname==='/api/tactics')return route.fulfill({json:{tactics:[],canWrite:tacticEditor}});
   if(url.pathname==='/api/match-plan')return route.fulfill({status:matchStatus,json:matchStatus===200?{plan:null,canWrite:false}:{error:'SYNTHETIC_PRIVATE_DETAIL'}});
   return route.fulfill({json:{sessions:[],operations:[]}});
  });
  const capture=async name=>{
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' overflow');
   assert.equal(await page.locator('h1:visible').count(),1,name+' page H1');
   if(['squad','depth','calendar','match-centre','opponent','403','404'].includes(name))await page.screenshot({path:root+`/work/ux000b-evidence/${width}-${name}.png`,fullPage:true,animations:'disabled'});
  };
  const reader=async()=>{for(const b of await page.getByRole('button',{name:/^(Save|Create|New |Delete|Edit depth)/i}).all())assert.equal(await b.isEnabled(),false,'reader write affordance');};
  const go=async path=>{await page.goto('http://127.0.0.1:5200'+path);try{await page.locator('h1, .data-panel').first().waitFor();}catch(cause){throw Error(JSON.stringify({path,errors,body:await page.locator('body').innerText()}),{cause});}};
  await go('/login');await capture('login');
  await go('/');assert.equal(await page.locator('.gm-sidebar nav[aria-label="Primary navigation"]').count(),1);await capture('squad');
  const chrome=await page.locator(width===390?'.gm-mobile-bar':'.gm-context').evaluate(e=>e.getBoundingClientRect().bottom);
  if(width===390)assert.ok(chrome<=140,'mobile shell '+chrome+'px exceeds 140px');
  if(width===390){await page.getByRole('button',{name:'Open navigation',exact:true}).click();assert.equal(await page.getByRole('dialog').getByRole('navigation',{name:'Primary navigation'}).getByRole('link').count(),13);await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'detached'});}
  console.log(JSON.stringify({width,shellBottom:chrome}));
  await page.getByText(squad[1].name,{exact:true}).filter({visible:true}).first().click();await page.getByRole('region',{name:'Player profile',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'← Back to Squad List',exact:true}).count(),1);await capture('profile');await page.getByRole('button',{name:'← Back to Squad List',exact:true}).click();
  await page.goto(new URL('/squad-planner',page.url()).href);await page.getByText('Saved factual depth ordering',{exact:true}).waitFor();await page.getByText('Saved factual depth ordering',{exact:true}).click();assert.equal(await page.getByRole('button',{name:/^Move .* (up|down)$/}).count(),0);await reader();await capture('depth');
  for(const name of ['calendar','fixtures','competitions']){await go('/#'+name);await page.locator('.'+name+'-page, .competition-view').first().waitFor();await capture(name);}
  await go('/tactics');await page.getByText('Read only. Browse tactical phases and saved player placements.').waitFor();assert.equal(await page.getByRole('button',{name:'SAVE TACTIC',exact:true}).count(),0);await capture('tactics');
  await reader();assert.equal(await page.getByRole('button',{name:/05 Possession Lost/}).isEnabled(),true);
  const active=page.locator('.gm-sidebar nav [aria-current="page"]');assert.equal(await active.textContent(),'Tactics');
  await go('/matches/local');await page.getByText('Internal match preparation',{exact:true}).waitFor();await page.getByText('Read only. Browse tactical phases and saved player placements.').waitFor();await reader();await capture('match-centre');
  await go('/opponents');await reader();await capture('opponent');await go('/training');await reader();await capture('training');
  await go('/scouting');await page.getByRole('button',{name:'Discovery',exact:true}).click();assert.equal(await page.locator('.discovery-table tbody tr').count(),30);await capture('discovery');
  await page.keyboard.press('Tab');await page.locator('.discovery-table-wrap').focus();assert.equal(await page.locator('.discovery-table-wrap').evaluate(e=>document.activeElement===e),true);
  assert.notEqual(await page.locator('.discovery-table-wrap').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
  const checks=page.getByRole('checkbox',{name:'Compare',exact:true});for(let i=0;i<3;i++)await checks.nth(i).check();assert.equal(await checks.nth(3).isDisabled(),true);
  await page.getByRole('button',{name:'Compare',exact:true}).click();assert.equal(await page.getByRole('button',{name:/^Remove .* from comparison$/}).count(),3);await capture('comparison');await page.getByRole('button',{name:/^Remove .* from comparison$/}).first().click();assert.equal(await page.getByRole('button',{name:/^Remove .* from comparison$/}).count(),2);
  await page.getByRole('button',{name:'Pipeline',exact:true}).click();await reader();await capture('recruitment');
  await page.getByRole('button',{name:'Discovery',exact:true}).click();await page.getByRole('button',{name:squad[0].name,exact:true}).click();await reader();await capture('scouting-player');assert.equal(writes,0);
  for(const status of [401,403]){matchStatus=status;await go('/matches/local');await page.getByRole('alert').waitFor();assert.match(await page.getByRole('alert').innerText(),/unavailable or access is denied/);assert.equal(await page.getByRole('link',{name:'← Fixtures',exact:true}).count(),1);await capture(String(status));}
  await go('/missing');await page.getByRole('heading',{name:'Page not found'}).waitFor();await capture('404');
  await go('/failure');await page.getByRole('button',{name:'Try again',exact:true}).waitFor();assert.equal(await page.getByText('SYNTHETIC_PRIVATE_DETAIL').count(),0);await capture('500');
  tacticEditor=true;await go('/tactics');await page.getByRole('button',{name:'SAVE TACTIC',exact:true}).waitFor();await page.getByLabel('Tactic name',{exact:true}).fill('SYNTHETIC retained local draft');
  for(const status of [409,500,0]){tacticStatus=status;const count=writes;await page.getByRole('button',{name:'SAVE TACTIC',exact:true}).click();await page.getByRole('alert').waitFor();assert.equal(writes,count+1);assert.equal(await page.getByLabel('Tactic name',{exact:true}).inputValue(),'SYNTHETIC retained local draft');assert.equal(await page.getByText('SYNTHETIC_PRIVATE_DETAIL').count(),0);assert.match(await page.getByRole('alert').innerText(),status===409?/changed.*Reload/:status===0?/timed out.*Draft retained/:/draft has been kept/);await capture('failure-'+status);}
  assert.deepEqual(errors,[]);await context.close();
 }
 }finally{await browser?.close();await vite.close();}
});
