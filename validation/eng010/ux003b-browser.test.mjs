import {openPool,closePool,plannerIds} from './planner-browser-helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('UX003B readable depth, truthful pool stats, clean header and responsive themes',async()=>{
 const fixture={name:'ux003b',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(!['/','/squad-planner'].includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux003b-ui.tsx"></script></body></html>'));});}};
 const vite=await createServer({root,configFile:false,optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod','next-themes']},cacheDir:root+'/work/ux003b-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5206,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});mkdirSync(root+'/work/ux003b-evidence',{recursive:true});
 for(const width of [1440,1200,390]){const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];let writes=0;
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/api/**',r=>{if(r.request().method()!=='GET')writes++;return r.fulfill({status:403,json:{error:'Local presentation only'}});});
 const capture=async(name,locator=page)=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' body overflow');await locator.screenshot({path:root+`/work/ux003b-evidence/${width}-${name}.png`,animations:'disabled',...(locator===page?{fullPage:true}:{})});};
 await page.goto('http://127.0.0.1:5206/squad-planner');await openPool(page);await closePool(page);
 const pool=page.locator('.planner-pool');assert.equal(await page.getByRole('link',{name:'← Squad list',exact:true}).count(),0);assert.equal(await page.getByRole('heading',{level:1,name:'Squad Planner'}).count(),1);await openPool(page);
 assert.match(await page.locator('.planner-state').innerText(),/Changes not saved/);if(width!==390)assert.equal(await page.locator('.planner-pool-columns').innerText(),'Player\nPos\nAge\nFoot\nApps\nG\nA');
 for(const key of ['Appearances','Goals','Assists'])assert.deepEqual(await pool.locator(`[title="${key}"]`).evaluateAll(es=>es.map(e=>e.innerText)),Array(30).fill(width===390?({Appearances:'Apps —',Goals:'G —',Assists:'A —'}[key]):'—'));
 if(width>=1200)assert.equal(await page.locator('.planner-pool-scroll').evaluate(e=>e.scrollWidth>e.clientWidth),false,'all stats visible on desktop');
 await closePool(page);await capture('planner-light');
 const assign=async(slot)=>{await openPool(page);const name=await pool.locator('.planner-player-text strong').first().innerText();await page.getByRole('button',{name:'Select '+name,exact:true}).click();await page.getByLabel('Move '+name,{exact:true}).selectOption(slot);return name;};
 await assign('lw');await assign('lw');await assign('st');await assign('st');await assign('gk');
 const ids=await plannerIds(page);await openPool(page);assert.equal(ids.length,30);assert.equal(new Set(ids).size,30);assert.match(await pool.locator('footer').innerText(),/5 assigned · 25 unassigned · 30 total/);
 await closePool(page);if(width===390)await page.getByRole('button',{name:'View LW depth',exact:true}).click();
 const lw=page.getByRole('region',{name:'LW depth',exact:true});assert.deepEqual(await lw.locator('.planner-rank').allTextContents(),['1','2']);assert.match(await lw.innerText(),/No third choice/);
 assert.ok(await lw.locator('strong').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=12);assert.match(await lw.locator('.planner-player-text small').first().innerText(),/Age \d+ · R/);
 await capture('populated');await capture('assigned-row',lw.locator('.planner-player').first());await capture('off-position',lw);await openPool(page);await capture('available-players',pool);
 await page.getByLabel('Search Players').fill('No such player');assert.match(await pool.innerText(),/No players match/);assert.match(await pool.locator('footer').innerText(),/0 shown/);await capture('filter');await page.getByLabel('Search Players').fill('');assert.doesNotMatch(await pool.locator('footer').innerText(),/others filtered/);
 await pool.getByRole('button',{name:'Select',exact:false}).first().focus();assert.notEqual(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none');await page.keyboard.press('Enter');await capture('assignment-fallback');await page.getByRole('button',{name:'Cancel selection'}).click();await closePool(page);
 if(width<1360)await page.getByRole('button',{name:width<900?'Open navigation':'Expand navigation'}).click();await page.getByRole('button',{name:'Settings',exact:true}).filter({visible:true}).click();await page.getByRole('radio',{name:'Dark',exact:true}).check();await page.keyboard.press('Escape');if(width<1360)await page.keyboard.press('Escape');await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');await capture('planner-dark');
 await page.goto('http://127.0.0.1:5206/squad-planner?synthetic-stats');await openPool(page);assert.equal(await pool.locator('[title="Appearances"]').first().innerText(),width===390?'Apps 7':'7');assert.equal(await pool.locator('[title="Goals"]').first().innerText(),width===390?'G 0':'0');assert.equal(await pool.locator('[title="Assists"]').first().innerText(),width===390?'A 2':'2');assert.equal(await pool.locator('[title="Appearances"]').nth(1).innerText(),width===390?'Apps —':'—');
 assert.equal(writes,0);assert.deepEqual(errors,[]);await context.close();
 }
 }finally{await browser?.close();await vite.close();}
});
