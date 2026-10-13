import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
// Actual workspace components, isolated HTTP fixtures. No live records or credentials.
test('FM workspace review: all routes, three screen sizes, sorting, empty states, keyboard and dark mode',async()=>{
 const routes=['/','/home','/staff','/medical','/finances','/development','/schedule/match-reports','/squad-planner','/tactics','/training','/scouting','/opponents','/matches/local','/login','/missing','/failure'];
 const fixture={name:'fm-review',configureServer(s){s.middlewares.use(async(req,res,next)=>{if(!routes.includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux002-ui.tsx"></script></body></html>'));});}};
 const vite=await createServer({root,configFile:false,cacheDir:root+'/work/fm-workspace-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5214,strictPort:true,hmr:false,watch:{ignored:['**/work/**','**/.next/**']}}});let browser;
 try{
  await vite.listen();const {StaticDataAdapter}=await vite.ssrLoadModule('/application/adapters/static-data-adapter.ts');const {ProjectGmQueryService}=await vite.ssrLoadModule('/application/query-service.ts');const q=new ProjectGmQueryService(new StaticDataAdapter()),squad=q.getSquad();
  mkdirSync(root+'/work/fm-review',{recursive:true});browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
  for(const width of [1366,1024,390]){
   const context=await browser.newContext({viewport:{width,height:width===1366?768:900}}),page=await context.newPage(),errors=[];let writes=0;
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/api/**',route=>{if(route.request().method()!=='GET'){writes++;return route.fulfill({status:403,json:{error:'Read-only test'}});}const path=new URL(route.request().url()).pathname;
    if(path==='/api/scouting')return route.fulfill({json:{total:squad.length,players:squad.map(p=>({id:p.id,name:p.name,nationality:p.nationality,date_of_birth:p.dateOfBirth,preferred_foot:p.preferredFoot,positions:[{code:p.positionCode,status:p.positionStatus}]})),records:{watchlist:[],observation:[],report:[],case:[]},canScoutingRead:true,canRecruitmentRead:true,canScoutingWrite:false,canRecruitmentWrite:false}});
    if(path==='/api/tactics')return route.fulfill({json:{tactics:[],canWrite:false}});
    if(path==='/api/match-plan')return route.fulfill({json:{plan:null,canWrite:false}});
    return route.fulfill({json:{sessions:[],operations:[]}});
   });
   const cases=[['home','/home'],['squad','/#squad'],['planner','/squad-planner'],['tactics','/tactics'],['staff','/staff'],['training','/training'],['medical','/medical'],['calendar','/#calendar'],['fixtures','/#fixtures'],['match-centre','/matches/local'],['opponents','/opponents'],['competitions','/#competitions'],['scouting','/scouting'],['recruitment','/scouting?view=Pipeline'],['finances','/finances'],['development','/development'],['match-reports','/schedule/match-reports'],['login','/login'],['not-found','/missing'],['error','/failure']];
   const shot=async name=>{await page.evaluate(()=>{window.scrollTo(0,0);document.querySelectorAll('.discovery-table-wrap').forEach(e=>e.scrollLeft=0);});await page.screenshot({path:root+`/work/fm-review/${width}-${name}.png`,fullPage:true,animations:'disabled'});};
   for(const [name,path] of cases){
    await page.goto('http://127.0.0.1:5214'+path);try{await page.locator('h1:visible').first().waitFor();}catch(cause){throw Error(JSON.stringify({path,width,errors,body:await page.locator('body').innerText()}),{cause});}
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' horizontal page overflow at '+width);
    await shot(name);
    if(name==='training'){const week=page.getByLabel('Week of');const initial=await week.inputValue();await page.getByRole('button',{name:'Next week',exact:true}).click();assert.notEqual(await week.inputValue(),initial);await page.getByRole('button',{name:'This week',exact:true}).click();assert.equal(await week.inputValue(),initial);assert.equal(await page.locator('.training-week article').count(),7);}
    if(name==='scouting'){
     await page.getByRole('button',{name:'Discovery',exact:true}).click();await page.getByLabel('Name',{exact:true}).fill('No such synthetic player');await page.getByText('No players match these filters.',{exact:false}).waitFor();await page.getByRole('button',{name:'Clear filters',exact:true}).click();assert.equal(await page.locator('.discovery-table tbody tr').count(),30);
     await page.getByLabel('Sort by').selectOption('position');await page.getByLabel('Sort by').selectOption('name');const names=await page.locator('.discovery-table tbody td:first-child button').allTextContents();assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b)));
     await page.getByRole('checkbox',{name:'Compare',exact:true}).nth(0).check();await page.getByRole('checkbox',{name:'Compare',exact:true}).nth(1).check();await shot('discovery');await page.getByRole('button',{name:'Compare selected (2)',exact:true}).click();assert.equal(await page.locator('.scouting-comparison article').count(),2);await shot('comparison');
     await page.getByRole('button',{name:'Watchlist',exact:true}).click();await shot('watchlist');
    }
    if(name==='recruitment'){assert.equal(await page.locator('.recruitment-register details').count(),10);await page.locator('.recruitment-register summary').first().click();await page.locator('.recruitment-register details[open]').getByText('No internal records.').waitFor();}
    if(name==='competitions'){assert.equal(await page.locator('.competition-table .points-cell').first().innerText(),'—');assert.equal(await page.locator('.totw-card').getAttribute('open'),null);}
    if(name==='opponents')assert.ok(await page.locator('.opponent-workspace').evaluate(e=>e.scrollHeight)<1500,'Empty analysis must not create oversized blank grid rows');
    if(name==='calendar'&&width===390){assert.equal(await page.locator('.calendar-grid').isVisible(),false);assert.ok(await page.locator('.calendar-mobile-agenda button').count()>0);await page.locator('.calendar-mobile-agenda button').last().click();assert.equal(await page.locator('.calendar-mobile-agenda button').last().getAttribute('aria-pressed'),'true');}
    if(name==='squad'){
     await page.getByText(squad[0].name,{exact:true}).filter({visible:true}).first().click();await page.getByRole('region',{name:'Player profile',exact:true}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot('profile');
    }
   }
   await page.goto('http://127.0.0.1:5214/home');await page.getByRole('navigation',{name:'Start a task'}).waitFor();await page.getByRole('link',{name:'Skip to workspace'}).focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#gm-main-content').evaluate(e=>e===document.activeElement),true);
   if(width<1360){await page.getByRole('button',{name:width<900?'Open navigation':'Expand navigation',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Settings',exact:true}).click();}else await page.getByRole('button',{name:'Settings',exact:true}).click();
   await page.getByRole('radio',{name:'Dark',exact:true}).check();await page.keyboard.press('Escape');await page.goto('http://127.0.0.1:5214/scouting?view=Discovery');await page.getByRole('table').waitFor();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');await shot('discovery-dark');
   assert.equal(writes,0);assert.deepEqual(errors,[]);await context.close();
  }
 }finally{await browser?.close();await vite.close();}
});
