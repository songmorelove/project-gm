import {openPool,closePool,plannerIds} from './planner-browser-helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('UX001 dense squad, dossier, accessible local planning and hidden-scroll navigation',async()=>{
 const fixture={name:'ux001',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(!['/','/squad-planner'].includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux001-ui.tsx"></script></body></html>'));});}};
const vite=await createServer({root,configFile:false,optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod']},cacheDir:root+'/work/ux001-test-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5202,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});mkdirSync(root+'/work/ux001-evidence',{recursive:true});
 for(const width of [1440,390]){const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();const errors=[];let writes=0;
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});await page.route('**/api/**',r=>{if(r.request().method()!=='GET')writes++;return r.fulfill({status:403,json:{error:'Local preview only'}});});
 await page.goto('http://127.0.0.1:5202/');await page.locator(width===390?'.gm-squad-mobile button':'.player-row').first().waitFor();
 const capture=async name=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' overflow');await page.screenshot({path:root+`/work/ux001-evidence/${width}-${name}.png`,fullPage:true,animations:'disabled'});};
 assert.equal(await page.locator('.player-row').count(),30);assert.ok(await page.locator(width===390?'.gm-squad-mobile button':'.player-row').first().evaluate(e=>e.getBoundingClientRect().height)<= (width===390?60:38));
 assert.doesNotMatch(await page.locator('body').innerText(),/PLY_\d+/);assert.equal(await page.locator('.gm-sidebar nav a').count(),13);
 assert.equal(await page.locator('.gm-content>.gm-context').count(),0);await capture('squad');
 if(width===390){await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.getByRole('dialog').waitFor();assert.equal(await page.getByRole('dialog').getByRole('navigation',{name:'Primary navigation'}).getByRole('link').count(),13);await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'detached'});assert.equal(await page.getByRole('dialog').count(),0);}
 if(width===1440&&await page.locator('.table-scroll').evaluate(e=>e.scrollWidth>e.clientWidth)){const scroll=page.locator('.table-scroll');await scroll.focus();await page.keyboard.press('ArrowRight');assert.ok(await page.locator('.table-scroll [data-slot=table-container]').evaluate(e=>e.scrollLeft)>0);
 await page.locator('.table-scroll [data-slot=table-container]').evaluate(e=>{e.scrollLeft=0;});const tableBox=await scroll.boundingBox(),beforePan=await page.locator('.table-scroll [data-slot=table-container]').evaluate(e=>e.scrollLeft);const panY=Math.max(tableBox.y+70,width===390?125:0);await page.mouse.move(tableBox.x+200,panY);await page.mouse.down();await page.mouse.move(tableBox.x+140,panY,{steps:10});await page.mouse.up();assert.ok(await page.locator('.table-scroll [data-slot=table-container]').evaluate(e=>e.scrollLeft)>beforePan,JSON.stringify({width,tableBox,beforePan,after:await page.locator('.table-scroll [data-slot=table-container]').evaluate(e=>({left:e.scrollLeft,width:e.clientWidth,total:e.scrollWidth})),target:await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.outerHTML.slice(0,160),{x:tableBox.x+200,y:panY})}));assert.equal(await page.locator('.player-dossier').count(),0);}
 await page.locator(width===390?'.gm-squad-mobile button':'.player-row').first().press('Enter');await page.getByRole('region',{name:'Player profile',exact:true}).waitFor();assert.doesNotMatch(await page.locator('body').innerText(),/PLY_\d+|VERIFIED PHOTO PENDING|Career history/);await capture('profile');await page.getByRole('button',{name:'← Back to Squad List',exact:true}).click();
 await page.goto(new URL('/squad-planner',page.url()).href);await openPool(page);await closePool(page);await capture('planner-empty');
 const count=async()=>(await plannerIds(page)).length;assert.equal(await count(),30);
 await openPool(page);const first=await page.locator('.planner-pool .planner-player-text strong').first().innerText();
 await page.getByRole('button',{name:'Select '+first,exact:true}).click();await page.getByLabel('Move '+first,{exact:true}).selectOption('st');assert.equal(await count(),30);await capture('planner-arranged');
 await page.getByLabel('Formation',{exact:true}).selectOption('4-2-3-1');assert.equal(await count(),30);await capture('planner-alternate');
 if(width===390)await page.getByRole('button',{name:'View ST depth',exact:true}).click();
 await page.getByRole('button',{name:'Select '+first,exact:true}).click();await page.getByLabel('Move '+first,{exact:true}).selectOption('pool');assert.equal(await count(),30);
 for(const formation of ['4-4-2','3-4-3','3-5-2','4-1-4-1','4-3-3']){await page.getByLabel('Formation',{exact:true}).selectOption(formation);assert.equal(await count(),30);}
 assert.equal(await page.getByRole('button',{name:'Save Planner',exact:true}).count(),0);assert.equal(writes,0);assert.deepEqual(errors,[]);
 await page.goto('http://127.0.0.1:5202/squad-planner?reader');await openPool(page);await closePool(page);assert.equal(await page.getByLabel('Formation',{exact:true}).isDisabled(),true);assert.equal(await page.locator('.planner-workspace [draggable=true]').count(),0);await context.close();
 }
 }finally{await browser?.close();await vite.close();}
});
