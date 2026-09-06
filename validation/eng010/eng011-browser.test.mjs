import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import {chromium} from "playwright-core";
const root=fileURLToPath(new URL("../..",import.meta.url));
test("ENG-011 desktop/mobile Match Centre, manual planned squad, shared board and snapshot UI",async()=>{
 const fixture={name:"eng011-fixture",configureServer(server){server.middlewares.use(async(req,res,next)=>{
 if(!req.url.startsWith("/matches/")&&req.url!=="/validation/eng011/ui")return next();
 res.setHeader("Content-Type","text/html");res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/eng011-ui.tsx"></script></body></html>'));
 });}};
 const vite=await createServer({root,configFile:false,cacheDir:root+"/work/eng011-browser-cache",define:{"process.env":"{}"},plugins:[react(),fixture],resolve:{alias:{"@":root,"next/image":root+"/validation/eng010/image.tsx"}},server:{host:"127.0.0.1",port:5198,strictPort:true,watch:{ignored:["**/.next/**","**/dist/**"]}}});
 let browser;
 try{
 await vite.listen();
 const d=await vite.ssrLoadModule("/application/fixture-plans.ts");
 const m=await vite.ssrLoadModule("/application/master-tactics.ts");
 const master={...m.emptyTactic(),id:"TAC_00000000-0000-0000-0000-000000000001",revision:2,isActive:true,isDefault:false,name:"SYNTHETIC LOCAL MASTER"};
 const executablePath=process.env.ENG010_BROWSER_PATH??(existsSync("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe")?"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe":undefined);
 browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{})});
 for(const width of [1440,390]){
 const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage(),errors=[];
 page.on("pageerror",e=>errors.push(e.message));page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text());});
 let saved=null;let canWrite=true;
 await page.route("**/api/tactics",route=>route.fulfill({json:{tactics:[master],canWrite:false}}));
 await page.route("**/api/match-plan?*",async route=>{
 if(route.request().method()==="GET")return route.fulfill({json:{plan:saved,canWrite}});
 const c=d.validateFixturePlan(route.request().postDataJSON());
 if(c.expectedRevision!==(saved?.revision??null))return route.fulfill({status:409,json:{ok:false}});
 saved={...c,id:saved?.id??"FPL_00000000-0000-0000-0000-000000000001",revision:(saved?.revision??0)+1,tactic:{...c.tactic,lastEdited:"2026-09-06T00:00:00Z"}};
 return route.fulfill({json:{plan:saved}});
 });
 const base="http://127.0.0.1:5198";
 await page.goto(base+"/validation/eng011/ui#fixtures");
 await page.getByRole("link",{name:"Open Match Centre",exact:true}).click();
 await page.getByRole("heading",{name:"Planned Match Squad",exact:true}).waitFor();
 assert.match(page.url(),/\/matches\//);
 const selects=page.locator(".planned-squad select");
 await page.getByText("Edit / view planned squad",{exact:true}).click();
 assert.equal(await selects.count(),30);
 await selects.nth(0).selectOption("XI");await selects.nth(1).selectOption("BENCH");
 await page.getByLabel("Formation",{exact:true}).selectOption("4-4-2");
 await page.locator("[data-tactic-player-id]").first().click();
 await page.getByRole("button",{name:"Place player at GK",exact:true}).click();
 await page.getByRole("button",{name:"SAVE TACTIC",exact:true}).click();await page.getByRole("button",{name:"SAVED",exact:true}).waitFor();
 assert.equal(saved.revision,1);assert.equal(saved.plannedXi.length,1);assert.equal(saved.plannedBench.length,1);
 await page.reload();await page.getByRole("heading",{name:"Planned Match Squad",exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[aria-label="Formation"]').value==="4-4-2");
 await page.getByText("Edit / view planned squad",{exact:true}).click();
 assert.equal(await selects.nth(0).inputValue(),"XI");assert.equal(await selects.nth(1).inputValue(),"BENCH");
 await selects.nth(2).selectOption("XI");await page.getByRole("button",{name:"Cancel changes",exact:true}).click();assert.equal(await selects.nth(2).inputValue(),"");
 for(const phase of ["In Possession","Out of Possession","Possession Won","Possession Lost"]){await page.getByRole("button",{name:new RegExp(phase)}).click();await page.getByLabel("Formation",{exact:true}).selectOption("3-5-2");}
 await page.getByRole("button",{name:"SAVE TACTIC",exact:true}).click();await page.getByRole("button",{name:"SAVED",exact:true}).waitFor();assert.equal(saved.revision,2);
 assert.equal(await page.evaluate(()=>document.body.scrollWidth>innerWidth),false,"body overflow "+width);
 await page.getByText("Edit / view planned squad",{exact:true}).click();
 await page.screenshot({path:root+"/work/eng011-match-centre-"+width+".png",fullPage:true});
 canWrite=false;await page.reload();await page.getByRole("heading",{name:"Planned Match Squad",exact:true}).waitFor();
 assert.equal(await selects.nth(0).isDisabled(),true);assert.equal(await page.getByRole("button",{name:"SAVE TACTIC",exact:true}).isDisabled(),true);
 saved=null;canWrite=true;
 await page.goto(base+"/validation/eng011/ui#calendar");await page.getByRole("link",{name:"Open Match Centre",exact:true}).click();
 await page.getByRole("button",{name:"Create from Master Tactic",exact:true}).click();
 await page.getByRole("button",{name:/SYNTHETIC LOCAL MASTER/}).click();
 await page.getByText("Snapshot created. Planned match squad remains unselected.").waitFor();
 assert.equal(saved.sourceMasterTacticRevision,2);assert.deepEqual(saved.plannedXi,[]);assert.deepEqual(saved.plannedBench,[]);
 assert.deepEqual(errors,[]);
 await ctx.close();
 }
 }finally{if(browser)await browser.close();await vite.close();}
});
