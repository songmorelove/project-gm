import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
import {plannerIds} from './planner-browser-helpers.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('UX002 central IA, all routes, mobile drawer, dark surfaces and honest placeholders',async()=>{
const paths=['/home','/','/squad-planner','/tactics','/staff','/training','/medical','/scouting','/finances','/development','/schedule/match-reports','/matches/local'];
const fixture={name:'ux002',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(!paths.includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux002-ui.tsx"></script></body></html>'));});}};
const vite=await createServer({root,configFile:false,cacheDir:root+'/work/ux002-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5204,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
try{await vite.listen();const {productModules,activeProductModule}=await vite.ssrLoadModule('/app/product-navigation.ts');assert.equal(productModules.length,13);assert.deepEqual(productModules.filter(m=>m.dev).map(m=>m.id),['home','staff','medical','finances','development']);
assert.equal(activeProductModule('/#squad/PLY_000001'),'squad');assert.equal(activeProductModule('/squad-planner#squad/PLY_000001'),'planner');assert.equal(activeProductModule('/opponents?match=x'),'schedule');assert.equal(activeProductModule('/scouting?view=Pipeline'),'recruitment');
const {StaticDataAdapter}=await vite.ssrLoadModule('/application/adapters/static-data-adapter.ts');const {ProjectGmQueryService}=await vite.ssrLoadModule('/application/query-service.ts');const q=new ProjectGmQueryService(new StaticDataAdapter()),squad=q.getSquad();
browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});
mkdirSync(root+'/work/ux002-evidence',{recursive:true});
for(const width of [1440,390]){const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];let writes=0;
page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
await page.route('**/api/**',route=>{if(route.request().method()!=='GET'){writes++;return route.fulfill({status:403,json:{error:'Read-only test'}});}const path=new URL(route.request().url()).pathname;
if(path==='/api/scouting')return route.fulfill({json:{total:squad.length,players:squad.map(p=>({id:p.id,name:p.name,nationality:p.nationality,date_of_birth:p.dateOfBirth,preferred_foot:p.preferredFoot,positions:[{code:p.positionCode,status:p.positionStatus}]})),records:{watchlist:[],observation:[],report:[],case:[]},canScoutingRead:true,canRecruitmentRead:true,canScoutingWrite:false,canRecruitmentWrite:false}});
if(path==='/api/tactics')return route.fulfill({json:{tactics:[],canWrite:false}});
if(path==='/api/match-plan')return route.fulfill({json:{plan:null,canWrite:false}});
return route.fulfill({json:{sessions:[],operations:[]}});
});
const cases=[['home','/home','home'],['squad','/#squad','squad'],['planner','/squad-planner','planner'],['tactics','/tactics','tactics'],['staff','/staff','staff'],['training','/training','training'],['medical','/medical','medical'],['calendar','/#calendar','schedule'],['fixtures','/#fixtures','schedule'],['match-centre','/matches/local','schedule'],['competitions','/#competitions','competitions'],['scouting','/scouting','scouting'],['recruitment','/scouting?view=Pipeline','recruitment'],['finances','/finances','finances'],['development','/development','development'],['match-reports','/schedule/match-reports','schedule']];
for(const [name,path,active] of cases){await page.goto('http://127.0.0.1:5204'+path);try{await page.locator('h1:visible').waitFor();}catch(cause){throw Error(JSON.stringify({path,errors,body:await page.locator('body').innerText()}),{cause});}await page.waitForFunction(expected=>document.querySelector('.gm-sidebar a[aria-current=page]')?.getAttribute('href')===expected,productModules.find(m=>m.id===active).href);
assert.equal(await page.locator('h1:visible').count(),1,name+' H1');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' overflow');assert.equal(await page.locator('.gm-sidebar nav a').count(),13);
assert.doesNotMatch(await page.locator('.gm-sidebar nav').innerText(),/Inbox|Dynamics|Transfers|Club Info|LIVE/);
await page.screenshot({path:root+'/work/ux002-evidence/'+width+'-'+name+'.png',fullPage:true,animations:'disabled'});
if(width===390&&name==='home'){await page.getByRole('button',{name:'Open navigation',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.waitFor();assert.equal(await dialog.getByRole('link').count(),13);await page.screenshot({path:root+'/work/ux002-evidence/390-drawer.png',fullPage:true,animations:'disabled'});await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});assert.equal(await dialog.count(),0);assert.equal(await page.getByRole('button',{name:'Open navigation'}).evaluate(e=>e===document.activeElement),true);}
if(name==='squad'){assert.equal(await page.locator('.player-row').count(),30);assert.equal(await page.locator('td').first().evaluate(e=>getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)'),false);}
if(name==='planner')assert.equal((await plannerIds(page)).length,30);
}
assert.equal(writes,0);assert.deepEqual(errors,[]);await context.close();
}
}finally{await browser?.close();await vite.close();}
});
