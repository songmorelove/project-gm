import {openPool,closePool,plannerIds} from './planner-browser-helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../..',import.meta.url));
test('UX001A depth ranks, player accounting, desktop drag and mobile position fallback',async()=>{
 const fixture={name:'ux001',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(!['/','/squad-planner'].includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux001-ui.tsx"></script></body></html>'));});}};
const vite=await createServer({root,configFile:false,optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod']},cacheDir:root+'/work/ux001a-test-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5203,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});let browser;
 try{await vite.listen();browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??(existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});mkdirSync(root+'/work/ux001a-evidence',{recursive:true});

 for(const width of [1440,390]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();const errors=[];let writes=0;
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/api/**',r=>{if(r.request().method()!=='GET')writes++;return r.fulfill({status:403,json:{error:'Local preview only'}});});
 await page.goto('http://127.0.0.1:5203/');await page.goto(new URL('/squad-planner',page.url()).href);await openPool(page);await closePool(page);

 const accounting=async()=>{const ids=await plannerIds(page);assert.equal(ids.length,30);assert.equal(new Set(ids).size,30);};
 const shot=async(name,locator=page)=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' body overflow');await locator.screenshot({path:root+'/work/ux001a-evidence/'+width+'-'+name+'.png',animations:'disabled',...(locator===page?{fullPage:true}:{})});};
 const pool=page.locator('.planner-pool'),st=page.getByRole('region',{name:'ST depth',exact:true});
 const nextName=async()=>{await openPool(page);return pool.locator('.planner-player-text strong').first().innerText();};
 const selectMove=async(name,slot)=>{await page.getByRole('button',{name:'Select '+name,exact:true}).click();await page.getByLabel('Move '+name,{exact:true}).selectOption(slot);await accounting();};
 await accounting();assert.equal(await page.locator('.planner-slot').count(),width===390?1:11);
 assert.doesNotMatch(await page.locator('.squad-planner').innerText(),/PLY_|★|Current Ability|Potential Ability/);
 if(width===1440){const pitch=await page.locator('.planner-pitch').boundingBox(),poolBox=await pool.boundingBox();assert.ok(pitch.x<poolBox.x);assert.ok(pitch.width/(pitch.width+poolBox.width)>.69);assert.ok(pitch.y<250);assert.ok(pitch.y+pitch.height<=900);await shot('default');}
 else await shot('planner');
 const first=await nextName();await page.getByLabel('Search Players').fill(first);assert.equal(await pool.locator('.planner-player').count(),1);await page.getByLabel('Search Players').fill('');
 await page.getByRole('button',{name:'GK',exact:true}).click();assert.ok(await pool.locator('.planner-player').count()>0);assert.ok(await pool.locator('.planner-player').count()<30);await page.getByRole('button',{name:'ALL',exact:true}).click();await accounting();await openPool(page);
 if(width===1440){await pool.locator('.planner-player').first().dragTo(st);await accounting();assert.equal(await st.locator('.planner-player').count(),1);}
 else {await openPool(page);await selectMove(first,'st');}
 const second=await nextName();await selectMove(second,'st');const third=await nextName();await selectMove(third,'st');
 assert.deepEqual(await st.locator('.planner-rank').allTextContents(),['1','2','3']);
 assert.match(await st.innerText(),/First choice/);assert.match(await st.innerText(),/Backup/);assert.match(await st.innerText(),/Cover/);
 assert.ok(await st.getByLabel('Off-position',{exact:true}).count()>0);
 if(width===1440){await shot('depth-ranks',st);await shot('off-position',st);
 await st.locator('.planner-player').nth(2).dragTo(st.locator('.planner-player').nth(0),{targetPosition:{x:40,y:2}});
 assert.equal(await st.locator('.planner-player-text strong').first().innerText(),third,'drag third to first');await accounting();
 // Pointer drag: insertion feedback displaces the list before drop, then #1 becomes #2.
 const source=st.locator('.planner-player').first(),target=st.locator('.planner-player').nth(1);const a=await source.boundingBox(),b=await target.boundingBox();
 await page.mouse.move(a.x+25,a.y+10);await page.mouse.down();await page.mouse.move(b.x+25,b.y+b.height-3,{steps:12});await page.mouse.move(b.x+26,b.y+b.height-3);
 assert.ok(await page.locator('.insert-before,.insert-end').count()>0);await page.mouse.up();await accounting();assert.equal(await st.locator('.planner-player-text strong').nth(1).innerText(),third);
 const moved=await st.locator('.planner-player-text strong').first().innerText();
 await st.locator('.planner-player').first().dragTo(page.getByRole('region',{name:'RB depth',exact:true}));await accounting();
 assert.equal(await page.getByRole('region',{name:'RB depth',exact:true}).locator('.planner-player-text strong').innerText(),moved);
 await page.getByRole('region',{name:'RB depth',exact:true}).locator('.planner-player').dragTo(pool.getByRole('heading'));await accounting();
 assert.ok((await pool.innerText()).includes(moved));
 }else{await page.getByRole('button',{name:'Select '+third,exact:true}).click();await page.getByLabel('Rank '+third,{exact:true}).selectOption('0');assert.equal(await st.locator('.planner-player-text strong').first().innerText(),third);await accounting();await shot('position-interaction');}
 // Populate another position and prove profile round trip retains the draft.
 const fourth=await nextName();await selectMove(fourth,'lcm');
 if(width===390)await page.getByRole('button',{name:'View LCM depth',exact:true}).click();
 await page.getByRole('button',{name:'Open '+fourth+' profile',exact:true}).click();await page.getByRole('region',{name:'Player profile',exact:true}).waitFor();
 await page.getByRole('button',{name:'← Back to Squad Planner',exact:true}).click();await accounting();
 if(width===1440){await shot('populated');await openPool(page);await shot('available-players',pool);await closePool(page);}
 else {await openPool(page);await shot('available-players',pool);await closePool(page);}
 await page.getByLabel('Formation',{exact:true}).selectOption('4-2-3-1');await accounting();
 await openPool(page);assert.ok((await pool.innerText()).includes(fourth),'removed LCM returns safely to pool');await closePool(page);
 if(width===1440)await shot('alternate-formation');
 for(const formation of ['4-4-2','3-4-3','3-5-2','4-1-4-1','4-3-3']){await page.getByLabel('Formation',{exact:true}).selectOption(formation);await accounting();}
 assert.equal(await page.getByRole('button',{name:'Save Planner',exact:true}).count(),0);assert.equal(writes,0);
 await selectMove(await nextName(),'st');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Clear local plan',exact:true}).click();await accounting();await openPool(page);assert.equal(await pool.locator('.planner-player').count(),30);await closePool(page);
 if(width===1440){await page.getByLabel('Formation',{exact:true}).selectOption('4-2-3-1');
 for(const slot of ['st','lam','am','ram','ldm','rdm','lb','lcb','rcb','gk'])for(let n=0;n<3;n++)await selectMove(await nextName(),slot);
 const boxes=await page.locator('.planner-slot').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};}));
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert.ok(a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y,'fully populated cards must not overlap');}
 await accounting();assert.equal(await pool.locator('.planner-player').count(),0);
 }
 await page.goto('http://127.0.0.1:5203/squad-planner?reader');await openPool(page);await closePool(page);
 assert.equal(await page.getByLabel('Formation',{exact:true}).isDisabled(),true);assert.equal(await page.locator('.planner-workspace [draggable=true]').count(),0);assert.deepEqual(errors,[]);
 await context.close();
 }
 }finally{await browser?.close();await vite.close();}
});
