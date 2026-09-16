import assert from 'node:assert/strict';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('ENG012 desktop/mobile club context, empty module surfaces and rendered scope headers',async()=>{
 const fixture={name:'eng012-local',configureServer(server){server.middlewares.use(async(req,res,next)=>{
 if(!req.url.startsWith('/validation/eng012/ui')&&req.url.split('?')[0]!=='/')return next();
 res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/eng012-ui.tsx"></script></body></html>'));
 });}};
 const vite=await createServer({root,configFile:false,cacheDir:root+'/work/eng012-browser-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5196,strictPort:true,watch:{ignored:['**/.next/**','**/dist/**']}}});
 let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 for(const width of [1440,390]){
 const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage(),errors=[],headers=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/api/tactics',route=>{headers.push(route.request().headers()['x-project-gm-workspace']);return route.fulfill({json:{tactics:[],canWrite:false}});});
 const base='http://127.0.0.1:5196/';
 let switched=null;
 await page.route('**/api/club-context',route=>{switched=route.request().postDataJSON().workspace;return route.fulfill({headers:{'Set-Cookie':'eng012_fixture=B; Path=/; SameSite=Strict'},json:{ok:true}});});
 await page.goto(base);assert.equal(await page.getByLabel('Active club').inputValue(),'');
 await Promise.all([page.waitForResponse(r=>r.request().isNavigationRequest()),page.getByLabel('Active club').filter({visible:true}).selectOption('CLB_ENG012_DEV:SEA_ENG012_DEV')]);await page.waitForLoadState('networkidle');
 await page.waitForURL('**/#squad');assert.equal(switched,'CLB_ENG012_DEV:SEA_ENG012_DEV');
 await page.reload();assert.equal(await page.getByLabel('Active club').inputValue(),switched);
 // Regression: root -> root hash change alone must not leave Club A mounted.
 await ctx.addCookies([{name:'eng012_fixture',value:'A',url:base}]);
 await page.goto(base+'#competitions');await page.reload();
 if(width===390)await page.getByRole('button',{name:'Open navigation',exact:true}).click();
 page.once('dialog',d=>d.accept());await Promise.all([page.waitForResponse(r=>r.request().isNavigationRequest()),page.getByLabel('Active club').filter({visible:true}).selectOption('CLB_ENG012_DEV:SEA_ENG012_DEV')]);await page.waitForLoadState('networkidle');
 await page.waitForFunction(()=>document.querySelector('[aria-label="Active club"]')?.value==='CLB_ENG012_DEV:SEA_ENG012_DEV');
 await page.goto(base+'?club=B');await page.getByLabel('Active club').waitFor({state:'attached'});
 for(const view of ['squad','fixtures','calendar','competitions','tactics']){
 await page.goto(base+'?club=B#'+view);
 await page.waitForTimeout(150);
 assert.equal(await page.evaluate(()=>document.body.scrollWidth>innerWidth),false,'overflow '+width+' '+view);
 assert.equal(await page.getByText('Anipong Kijkam',{exact:true}).count(),0);
 assert.equal(await page.getByText('Police Tero FC',{exact:true}).filter({visible:true}).count(),0);
 }
 assert.ok(headers.includes('CLB_ENG012_DEV:SEA_ENG012_DEV'));
 await page.goto(base+'?club=A#squad');await page.getByText('Anipong Kijkam',{exact:true}).filter({visible:true}).waitFor();
 await page.getByText('Anipong Kijkam',{exact:true}).filter({visible:true}).click();await page.getByRole('region',{name:'Player profile',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.body.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);await ctx.close();
 }
 }finally{if(browser)await browser.close();await vite.close();}
});
