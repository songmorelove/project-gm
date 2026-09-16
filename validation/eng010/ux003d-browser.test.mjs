import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
import {openPool,closePool,plannerIds} from './planner-browser-helpers.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('UX003D six viewport compositions, touch workflows, zero gutter and same planner state',async()=>{
 const fixture={name:'ux003d',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(!['/','/squad-planner'].includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux003b-ui.tsx"></script></body></html>'));});}};
 const vite=await createServer({root,configFile:false,cacheDir:root+'/work/ux003d-cache',optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod','next-themes']},define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5208,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});mkdirSync(root+'/work/ux003d-evidence',{recursive:true});
 const context=await browser.newContext(),page=await context.newPage(),errors=[];let writes=0;
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});await page.route('**/api/**',r=>{if(r.request().method()!=='GET')writes++;return r.fulfill({status:403,json:{error:'Local fixture only'}});});
 const shot=async(name)=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' overflow');await page.screenshot({path:root+`/work/ux003d-evidence/${name}.png`,fullPage:true,animations:'disabled'});};
 const nav=async(width)=>{await page.getByRole('button',{name:width<900?'Open navigation':'Expand navigation',exact:true}).click();await page.getByRole('dialog').waitFor();assert.equal(await page.locator('.gm-mobile-drawer nav a').count(),13);};
 for(const [width,height] of [[393,852],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]]){
  await page.setViewportSize({width,height});await page.goto('http://127.0.0.1:5208/#squad');await page.getByRole('heading',{name:'Squad',exact:true}).waitFor();
  const box=await page.locator('.gm-content').boundingBox();assert.equal(Math.round(box.x),width<900?0:width<1360?64:220);
  if(width<900){assert.equal(await page.locator('.gm-sidebar').isVisible(),false);assert.equal(await page.locator('.gm-squad-mobile button').count(),30);assert.ok((await page.locator('.gm-squad-mobile button').first().boundingBox()).height>=44);assert.equal(await page.locator('.squad-table').isVisible(),false);await page.locator('.gm-squad-mobile button').first().click();await page.getByRole('region',{name:'Player profile',exact:true}).waitFor();await page.getByRole('button',{name:'← Back to Squad List',exact:true}).click();}
  else assert.equal(await page.locator('.squad-table').isVisible(),true);
  await page.getByRole('searchbox',{name:'Search players'}).fill('Chawin');assert.equal(await page.locator('.gm-squad-mobile button').count(),1);await page.getByRole('searchbox',{name:'Search players'}).fill('');
  await shot(`${width}-squad`);
  if(width<1360){await nav(width);await shot(`${width}-navigation`);await page.keyboard.press('Escape');await page.locator('.gm-mobile-drawer').waitFor({state:'detached'});assert.match(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),/navigation/);}
  await page.goto('http://127.0.0.1:5208/squad-planner');await openPool(page);await closePool(page);
  assert.equal(await page.locator('.squad-planner').getAttribute('data-planner-mode'),width<900?'mobile':width<1360?'narrow':'wide');
  for(let i=0;i<3;i++){await openPool(page);const name=await page.locator('.planner-pool .planner-player-text strong').first().innerText();await page.getByRole('button',{name:'Select '+name,exact:true}).click();await closePool(page);if(width<900)await page.getByRole('button',{name:'Add to ST',exact:true}).click();else await page.getByLabel('Move '+name,{exact:true}).selectOption('st');}
  assert.deepEqual(await page.getByRole('region',{name:'ST depth',exact:true}).locator('.planner-rank').allTextContents(),['1','2','3']);assert.equal((await plannerIds(page)).length,30);
  if(width<900){assert.equal(await page.locator('.planner-overview button').count(),11);assert.ok((await page.locator('.planner-overview').boundingBox()).height<330);assert.equal(await page.locator('.planner-slot').count(),1);}
  const cards=await page.locator('.planner-slot').evaluateAll(es=>es.map(e=>({w:e.getBoundingClientRect().width,x:e.scrollWidth>e.clientWidth+1,y:e.scrollHeight>e.clientHeight+1})));for(const c of cards){assert.ok(c.w>=145);assert.equal(c.x,false);assert.equal(c.y,false);}
  if(width===393){await page.locator('.planner-overview').screenshot({path:root+'/work/ux003d-evidence/393-formation-overview.png'});await page.locator('.planner-position-detail').screenshot({path:root+'/work/ux003d-evidence/393-position-depth.png'});}
  await shot(`${width}-planner`);await openPool(page);await shot(`${width}-players`);if(width<900){assert.equal(await page.locator('.planner-pool-columns').isVisible(),false);assert.ok((await page.locator('.planner-pool .planner-player').first().boundingBox()).height>=70);}await closePool(page);
  if(width===393||width===1440){if(width===393)await nav(width);await page.getByRole('button',{name:'Settings',exact:true}).filter({visible:true}).click();await page.getByRole('radio',{name:'Dark',exact:true}).check();await page.keyboard.press('Escape');await page.locator('.gm-appearance').waitFor({state:'detached'});if(width===393){await page.keyboard.press('Escape');await page.locator('.gm-mobile-drawer').waitFor({state:'detached'});}await shot(`${width}-dark`);if(width===393)await nav(width);await page.getByRole('button',{name:'Settings',exact:true}).filter({visible:true}).click();await page.getByRole('radio',{name:'Light',exact:true}).check();await page.keyboard.press('Escape');await page.locator('.gm-appearance').waitFor({state:'detached'});if(width===393){await page.keyboard.press('Escape');await page.locator('.gm-mobile-drawer').waitFor({state:'detached'});}}
 }
 // Exact identities/ranks and formation survive the requested resize journey.
 await page.setViewportSize({width:1440,height:900});const before=(await plannerIds(page)).sort();const ranks=await page.locator('.planner-slot[aria-label="ST depth"] .planner-player').evaluateAll(es=>es.map(e=>e.dataset.player));
 for(const width of [1024,393,1440]){await page.setViewportSize({width,height:900});await openPool(page);assert.match(await page.locator('.planner-pool footer').innerText(),/3 assigned · 27 unassigned · 30 total/);await closePool(page);assert.deepEqual((await plannerIds(page)).sort(),before);assert.equal(await page.getByLabel('Formation',{exact:true}).inputValue(),'4-3-3');assert.deepEqual(await page.locator('.planner-slot[aria-label="ST depth"] .planner-player').evaluateAll(es=>es.map(e=>e.dataset.player)),ranks);assert.deepEqual(await page.getByRole('region',{name:'ST depth',exact:true}).locator('.planner-rank').allTextContents(),['1','2','3']);}
 assert.equal(writes,0);assert.deepEqual(errors,[]);await context.close();
 }finally{await browser?.close();await vite.close();}
});
