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
  if(!['/','/login','/tactics','/scouting','/training','/opponents','/matches/local'].includes(req.url.split('?')[0]))return next();
  res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux000-ui.tsx"></script></body></html>'));
 });}};
 const vite=await createServer({root,configFile:false,cacheDir:root+'/work/ux000-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5200,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
 try{await vite.listen();const {StaticDataAdapter}=await vite.ssrLoadModule('/application/adapters/static-data-adapter.ts');const {ProjectGmQueryService}=await vite.ssrLoadModule('/application/query-service.ts');const q=new ProjectGmQueryService(new StaticDataAdapter());const squad=q.getSquad();
 browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});
 mkdirSync(root+'/docs/UX_000/after',{recursive:true});
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];let writes=0;
  page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.route('**/api/**',async route=>{const url=new URL(route.request().url());if(route.request().method()!=='GET'){writes++;return route.abort();}
   if(url.pathname==='/api/scouting')return route.fulfill({json:{total:squad.length,players:squad.map(p=>({id:p.id,name:p.name,nationality:p.nationality,date_of_birth:p.dateOfBirth,preferred_foot:p.preferredFoot,positions:[{code:p.positionCode,status:p.positionStatus}]})),records:{watchlist:[],observation:[],report:[],case:[]},canScoutingRead:true,canRecruitmentRead:true,canScoutingWrite:false,canRecruitmentWrite:false}});
   if(url.pathname==='/api/tactics')return route.fulfill({json:{tactics:[],canWrite:false}});
   if(url.pathname==='/api/match-plan')return route.fulfill({json:{plan:null,canWrite:false}});
   return route.fulfill({json:{sessions:[],operations:[]}});
  });
  const capture=async name=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' overflow');await page.screenshot({path:root+`/docs/UX_000/after/${width}-${name}.png`,fullPage:true,animations:'disabled'});};
  const go=async path=>{await page.goto('http://127.0.0.1:5200'+path);try{await page.locator('h1, .data-panel').first().waitFor();}catch(cause){throw Error(JSON.stringify({path,errors,body:await page.locator('body').innerText()}),{cause});}};
  await go('/login');await capture('login');
  await go('/');assert.equal(await page.getByRole('navigation',{name:'Primary navigation',exact:true}).count(),1);await capture('squad');
  await page.getByText(squad[1].name,{exact:true}).first().click();await page.getByRole('dialog').waitFor();await capture('profile');await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Squad depth',exact:true}).click();assert.equal(await page.getByRole('button',{name:/^Move .* (up|down)$/}).count(),0);await capture('depth');
  for(const name of ['calendar','fixtures','competitions']){await page.getByRole('navigation',{name:'Primary navigation',exact:true}).getByRole('link',{name:new RegExp('^'+name+'$','i')}).click();await page.locator('.'+name+'-page, .competition-view').first().waitFor();await capture(name);}
  await go('/tactics');await page.getByText('Read only. Browse tactical phases and saved player placements.').waitFor();assert.equal(await page.getByRole('button',{name:'SAVE TACTIC',exact:true}).count(),0);await capture('tactics');
  await go('/matches/local');await page.getByText('Internal match preparation',{exact:true}).waitFor();await capture('match-centre');
  await go('/opponents');await capture('opponent');await go('/training');await capture('training');
  await go('/scouting');await page.getByRole('button',{name:'Discovery',exact:true}).click();assert.equal(await page.locator('.discovery-table tbody tr').count(),30);await capture('discovery');
  const checks=page.getByRole('checkbox',{name:'Compare',exact:true});for(let i=0;i<3;i++)await checks.nth(i).check();assert.equal(await checks.nth(3).isDisabled(),true);
  await page.getByRole('button',{name:'Compare',exact:true}).click();assert.equal(await page.getByRole('button',{name:/^Remove .* from comparison$/}).count(),3);await capture('comparison');await page.getByRole('button',{name:/^Remove .* from comparison$/}).first().click();assert.equal(await page.getByRole('button',{name:/^Remove .* from comparison$/}).count(),2);
  await page.getByRole('button',{name:'Pipeline',exact:true}).click();await capture('recruitment');assert.equal(writes,0);assert.deepEqual(errors,[]);await context.close();
 }
 }finally{await browser?.close();await vite.close();}
});
