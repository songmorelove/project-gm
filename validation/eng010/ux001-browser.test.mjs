import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('UX001 dense squad, dossier, accessible local planning and hidden-scroll navigation',async()=>{
 const fixture={name:'ux001',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(req.url.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux001-ui.tsx"></script></body></html>'));});}};
const vite=await createServer({root,configFile:false,optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod']},cacheDir:root+'/work/ux001-test-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5202,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});mkdirSync(root+'/work/ux001-evidence',{recursive:true});
 for(const width of [1440,390]){const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();const errors=[];let writes=0;
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});await page.route('**/api/**',r=>{if(r.request().method()!=='GET')writes++;return r.fulfill({status:403,json:{error:'Local preview only'}});});
 await page.goto('http://127.0.0.1:5202/');await page.locator('.player-row').first().waitFor();
 const capture=async name=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' overflow');await page.screenshot({path:root+`/work/ux001-evidence/${width}-${name}.png`,fullPage:true,animations:'disabled'});};
 assert.equal(await page.locator('.player-row').count(),30);assert.ok(await page.locator('.player-row').first().evaluate(e=>e.getBoundingClientRect().height)<=38);
 assert.doesNotMatch(await page.locator('body').innerText(),/PLY_\d+/);assert.equal(await page.locator('.gm-sidebar nav').evaluate(e=>getComputedStyle(e).scrollbarWidth),'none');
 assert.equal(await page.locator('.gm-content>.gm-context').count(),0);await capture('squad');
 if(width===390){const nav=page.locator('.gm-sidebar nav'),box=await nav.boundingBox(),url=page.url();await page.mouse.move(box.x+180,box.y+16);await page.mouse.down();await page.mouse.move(box.x+100,box.y+16,{steps:10});await page.mouse.up();assert.ok(await nav.evaluate(e=>e.scrollLeft)>0);assert.equal(page.url(),url,'pan must not activate a link');}
 const scroll=page.locator('.table-scroll');await scroll.focus();await page.keyboard.press('ArrowRight');assert.ok(await page.locator('.table-scroll [data-slot=table-container]').evaluate(e=>e.scrollLeft)>0);
 const tableBox=await scroll.boundingBox(),beforePan=await page.locator('.table-scroll [data-slot=table-container]').evaluate(e=>e.scrollLeft);await page.mouse.move(tableBox.x+200,tableBox.y+70);await page.mouse.down();await page.mouse.move(tableBox.x+140,tableBox.y+70,{steps:10});await page.mouse.up();assert.ok(await page.locator('.table-scroll [data-slot=table-container]').evaluate(e=>e.scrollLeft)>beforePan);assert.equal(await page.locator('.player-dossier').count(),0);
 await page.locator('.player-row').first().press('Enter');await page.getByRole('region',{name:'Player profile',exact:true}).waitFor();assert.doesNotMatch(await page.locator('body').innerText(),/PLY_\d+|VERIFIED PHOTO PENDING|Career history/);await capture('profile');await page.getByRole('button',{name:'← Back to Squad List',exact:true}).click();
 await page.getByRole('button',{name:'Squad planner',exact:true}).click();await capture('planner-empty');
 const count=()=>page.locator('.planner-workspace li').count();assert.equal(await count(),30);
 const first=await page.locator('.planner-pool li>button:first-child').first().innerText();await page.locator('.planner-pool li>button:first-child').first().click();await page.getByLabel('Move '+first,{exact:true}).selectOption('st');assert.equal(await count(),30);
 for(let i=0;i<3;i++){await page.locator('.planner-pool li>button:first-child').first().click();await page.locator('.planner-pool select').selectOption(i===2?'lcm':'gk');}
 assert.equal(await count(),30);await capture('planner-arranged');
 const second=await page.locator('[aria-label="GK depth"] li').nth(1).locator('button').first().innerText();await page.locator('[aria-label="GK depth"] li').nth(1).locator('button').first().click();await page.getByRole('button',{name:/^Move .* up$/}).click();assert.ok((await page.locator('[aria-label="GK depth"] li').first().innerText()).includes(second.replace(/^2\s*/,'')));assert.equal(await count(),30);
 if(width===1440){await page.locator('.planner-pool li').first().dragTo(page.locator('[aria-label="RB depth"]'));assert.equal(await page.locator('[aria-label="RB depth"] li').count(),1);assert.equal(await count(),30);
 await page.locator('[aria-label="RB depth"] li').dragTo(page.locator('[aria-label="LB depth"]'));assert.equal(await page.locator('[aria-label="LB depth"] li').count(),1);assert.equal(await count(),30);
 await page.locator('[aria-label="LB depth"] li').dragTo(page.locator('.planner-pool'));assert.equal(await count(),30);}
 await page.getByLabel('Formation',{exact:true}).selectOption('4-2-3-1');assert.equal(await count(),30);assert.equal(await page.locator('[aria-label="LCM depth"]').count(),0);await capture('planner-alternate');
 await page.locator('[aria-label="ST depth"] li>button:first-child').click();await page.getByLabel('Move '+first,{exact:true}).selectOption('pool');assert.equal(await count(),30);
 for(const formation of ['4-4-2','3-4-3','3-5-2','4-1-4-1','4-3-3']){await page.getByLabel('Formation',{exact:true}).selectOption(formation);assert.equal(await count(),30);}
 assert.equal(await page.getByRole('button',{name:'Save Planner',exact:true}).count(),0);assert.equal(writes,0);assert.deepEqual(errors,[]);
 await page.goto('http://127.0.0.1:5202/?reader');await page.getByRole('button',{name:'Squad planner',exact:true}).click();assert.equal(await page.getByLabel('Formation',{exact:true}).isDisabled(),true);assert.equal(await page.locator('.planner-workspace [draggable=true]').count(),0);await context.close();
 }
 }finally{await browser?.close();await vite.close();}
});
