import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
import {openPool,closePool,plannerIds} from './planner-browser-helpers.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('UX003C populated depth never scrolls/wraps vertically; content-width modes preserve all players',async()=>{
 const fixture={name:'ux003c',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(!['/','/squad-planner'].includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux003b-ui.tsx"></script></body></html>'));});}};
 const vite=await createServer({root,configFile:false,cacheDir:root+'/work/ux003c-cache',optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod','next-themes']},define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5207,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});mkdirSync(root+'/work/ux003c-evidence',{recursive:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];let writes=0;
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});await page.route('**/api/**',r=>{if(r.request().method()!=='GET')writes++;return r.fulfill({status:403,json:{error:'Local fixture'}});});
 await page.goto('http://127.0.0.1:5207/squad-planner');await page.waitForFunction(()=>document.querySelector('[data-planner-mode]')?.getAttribute('data-planner-mode')==='wide');
 const screenshot=async(name,locator=page)=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' body overflow');await locator.screenshot({path:root+`/work/ux003c-evidence/${name}.png`,animations:'disabled',...(locator===page?{fullPage:true}:{})});};
 const assign=async(slot)=>{await openPool(page);const name=await page.locator('.planner-pool .planner-player-text strong').first().innerText();await page.getByRole('button',{name:'Select '+name,exact:true}).click();await page.getByLabel('Move '+name,{exact:true}).selectOption(slot);await closePool(page);};
 await screenshot('1440-players-full',page.locator('.planner-pool'));
 for(const slot of ['lw','st','rw','lcm','dm','rcm','gk'])for(let i=0;i<3;i++)await assign(slot);
 for(const slot of ['lb','lcb','rcb','rb'])for(let i=0;i<2;i++)await assign(slot);
 const baseline=(await plannerIds(page)).sort();assert.equal(baseline.length,30);assert.equal(new Set(baseline).size,30);
 const geometry=async()=>{
 const cards=await page.locator('.planner-slot').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().width).map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,scrollX:e.scrollWidth>e.clientWidth+1,scrollY:e.scrollHeight>e.clientHeight+1,overflow:getComputedStyle(e).overflow};}));
 for(const c of cards){assert.ok(c.width>=145,'readable card minimum');assert.equal(c.scrollX,false);assert.equal(c.scrollY,false);assert.equal(c.overflow,'visible');}
 for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){const a=cards[i],b=cards[j];assert.ok(a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y,'cards overlap');}
 const rows=await page.locator('.planner-slot ol').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().width).map(e=>({overflow:getComputedStyle(e).overflow,clips:e.scrollHeight>e.clientHeight+1})));for(const row of rows){assert.equal(row.overflow,'visible');assert.equal(row.clips,false);}
 const names=await page.locator('.planner-slot strong').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().width).map(e=>{const s=getComputedStyle(e);return {wrap:s.whiteSpace,word:s.wordBreak,writing:s.writingMode,size:parseFloat(s.fontSize),height:e.getBoundingClientRect().height,line:parseFloat(s.lineHeight)};}));for(const n of names){assert.equal(n.wrap,'nowrap');assert.equal(n.word,'normal');assert.equal(n.writing,'horizontal-tb');assert.ok(n.size>=12);assert.ok(n.height<=n.line+1);}
 };
 for(const width of [1440,1200,1009,390]){
 await page.setViewportSize({width,height:1000});const mode=width===1440?'wide':width===390?'mobile':'narrow';await page.waitForFunction(expected=>document.querySelector('[data-planner-mode]')?.getAttribute('data-planner-mode')===expected,mode);
 if(mode==='mobile')await page.getByRole('button',{name:'View ST depth',exact:true}).click();await geometry();assert.deepEqual((await plannerIds(page)).sort(),baseline);
 assert.deepEqual(await page.getByRole('region',{name:'ST depth',exact:true}).locator('.planner-rank').allTextContents(),['1','2','3']);
 if(mode==='wide'){const pitch=await page.locator('.planner-pitch').boundingBox();const pool=await page.locator('.planner-pool').boundingBox();assert.ok(pitch.width/(pitch.width+pool.width)>=.69);assert.ok(Math.abs(pitch.y-pool.y)<2);assert.ok(pitch.y+pitch.height<1000);}
 else assert.equal(await page.locator('.planner-pool').count(),0,'pool is not compressed beside pitch');
 await screenshot(`${width}-planner`);if(width===1440){await screenshot('1440-st-three',page.getByRole('region',{name:'ST depth',exact:true}));await screenshot('1440-front-three',page.locator('.planner-band').first());}
 await openPool(page);await screenshot(`${width}-players`);assert.equal(await page.locator('.planner-pool [title=Appearances]').innerText(),width===390?'Apps —':'—');await closePool(page);
 if(width===390){await assign('st');assert.equal(await page.getByRole('region',{name:'ST depth',exact:true}).locator('.planner-player').count(),4);await geometry();await screenshot('390-assigned');}
 }
 await page.setViewportSize({width:1440,height:1000});await page.waitForFunction(()=>document.querySelector('[data-planner-mode]')?.getAttribute('data-planner-mode')==='wide');await page.getByRole('button',{name:'Settings',exact:true}).filter({visible:true}).click();await page.getByRole('radio',{name:'Dark',exact:true}).check();await page.keyboard.press('Escape');await page.locator('.gm-appearance').waitFor({state:'detached'});await geometry();await screenshot('1440-dark');assert.equal(writes,0);assert.deepEqual(errors,[]);await context.close();
 }finally{await browser?.close();await vite.close();}
});
