import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('Founder position-first picker, removal, factual profile and reader protection',async()=>{
 const fixture={name:'founder-planner',configureServer(s){s.middlewares.use(async(req,res,next)=>{if(!['/','/squad-planner'].includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux003b-ui.tsx"></script></body></html>'));});}};
 const vite=await createServer({root,configFile:false,cacheDir:root+'/work/planner-founder-cache',optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod','next-themes']},plugins:[react(),fixture],define:{'process.env':'{}'},resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5210,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**','**/work/**']}}});let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});const page=await browser.newPage();const errors=[];let writes=0;page.on('pageerror',e=>errors.push(e.message));await page.route('**/api/**',r=>{if(r.request().method()!=='GET')writes++;return r.fulfill({status:403,json:{error:'Presentation test'}});});
 for(const width of [1440,1024,390]){await page.setViewportSize({width,height:900});await page.goto('http://127.0.0.1:5210/squad-planner',{waitUntil:'domcontentloaded',timeout:60000});await page.getByRole('button',{name:'Choose player for ST',exact:true}).click();await page.getByRole('searchbox',{name:'Find player for position'}).fill('Chawin');await page.locator('.planner-picker li button').click();const slot=page.getByRole('region',{name:'ST depth',exact:true});await slot.locator('.planner-player').waitFor();assert.equal(await slot.locator('.planner-player').count(),1);await slot.getByRole('button',{name:'Select Chawin Chumthong',exact:true}).click();await page.getByRole('button',{name:'Remove from plan',exact:true}).click();await slot.locator('.planner-player').waitFor({state:'detached'});assert.equal(await slot.locator('.planner-player').count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:root+'/work/planner-founder-'+width+'.png',fullPage:true});
 await page.getByRole('button',{name:'Choose player for ST',exact:true}).click();await page.getByRole('searchbox',{name:'Find player for position'}).fill('Chawin');await page.locator('.planner-picker li button').click();await slot.getByRole('button',{name:'Open Chawin Chumthong profile',exact:true}).click();await page.getByRole('heading',{name:'Playing positions',exact:true}).waitFor();assert.match(await page.locator('.dossier-positions').innerText(),/GK/);assert.doesNotMatch(await page.locator('.dossier-positions').innerText(),/STPrimary/);
 }
 for(const width of [1440,1024,390]){
  await page.setViewportSize({width,height:768});await page.goto('http://127.0.0.1:5210/squad-planner',{waitUntil:'domcontentloaded'});
  await page.locator('.planner-approved').waitFor();
  const board=page.locator('.planner-pitch');await board.waitFor();
  assert.equal(await board.locator('.planner-slot:visible').count(),11);
  for(const name of ['Chawin','Anipong','Suriya']){
   await page.getByRole('button',{name:'Choose player for ST',exact:true}).click();
   await page.getByRole('searchbox',{name:'Find player for position'}).fill(name);
   await page.locator('.planner-picker li button').click();
   await page.getByRole('region',{name:'ST depth',exact:true}).getByRole('button',{name:new RegExp('Select '+name)}).waitFor();
   await page.locator('.planner-picker').waitFor({state:'hidden'});
  }
  const depthList=page.getByRole('region',{name:'ST depth',exact:true}).locator('ol');
  assert.equal(await depthList.locator('.planner-player').count(),3);
  assert.equal(await depthList.evaluate(el=>el.scrollHeight>el.clientHeight+1),false,'All depth rows visible without inner scrolling');
  await page.screenshot({path:root+'/work/planner-depth-readable-'+width+'.png',fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 await page.goto('http://127.0.0.1:5210/squad-planner?reader',{waitUntil:'domcontentloaded'});assert.equal(await page.getByRole('button',{name:'Choose player for ST',exact:true}).isDisabled(),true);assert.equal(await page.locator('.planner-choose').count(),0);assert.equal(writes,0);assert.deepEqual(errors,[]);
 }finally{await browser?.close();await vite.close();}
});
