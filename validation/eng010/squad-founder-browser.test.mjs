import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('Approved Squad stays uncluttered, sorts and exposes all columns without page overflow',async()=>{
 const fixture={name:'squad-founder',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(req.url.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux003b-ui.tsx"></script></body></html>'));});}};
 const vite=await createServer({root,configFile:false,cacheDir:root+'/work/squad-founder-cache',optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod','next-themes']},plugins:[react(),fixture],define:{'process.env':'{}'},resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5209,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**','**/work/**']}}});let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const width of [1440,1024,393]){await page.setViewportSize({width,height:900});await page.goto('http://127.0.0.1:5209/',{waitUntil:'domcontentloaded',timeout:60000});await page.getByRole('heading',{name:'Squad',exact:true}).waitFor();const rows=page.locator(width<800?'.gm-squad-mobile li':'.player-row');assert.equal(await rows.count(),30);
 assert.equal(await page.getByRole('searchbox').count(),0);assert.equal(await page.getByRole('button',{name:/Filters/}).count(),0);
 if(width<800)await page.getByRole('button',{name:'Show all columns',exact:true}).click();await page.getByRole('button',{name:'PLAYER',exact:true}).click();assert.equal(await page.locator('th[aria-sort="ascending"]').count(),1);await page.getByRole('button',{name:'PLAYER',exact:true}).click();assert.equal(await page.locator('th[aria-sort="descending"]').count(),1);
 assert.equal(await page.getByRole('button',{name:'APPS',exact:true}).count(),1);assert.equal(await page.locator('.player-row').count(),30);const scroller=page.locator('.table-scroll [data-slot=table-container]');if(await scroller.evaluate(e=>e.scrollWidth>e.clientWidth)){await scroller.evaluate(e=>{e.scrollLeft=1000;});assert.ok(await scroller.evaluate(e=>e.scrollLeft>0));}assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:root+'/work/squad-founder-'+width+'.png',fullPage:true});
 if(width<800)await page.getByRole('button',{name:'Show player list',exact:true}).click();assert.equal(await rows.count(),30);
 }assert.deepEqual(errors,[]);
 }finally{await browser?.close();await vite.close();}
});
