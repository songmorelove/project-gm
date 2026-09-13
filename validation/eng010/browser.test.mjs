import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright-core";
const root = fileURLToPath(new URL("../..", import.meta.url));
test("ENG-010 desktop/mobile Tactics interactions, reload, cancel and prior surfaces", async () => {
  const fixturePlugin = { name: "eng010-fixture", configureServer(server) {
    server.middlewares.use(async (req,res,next) => {
      if(!["/validation/eng010/ui","/squad-planner"].includes(req.url)) return next();
      res.setHeader("Content-Type","text/html");
      res.end(await server.transformIndexHtml("/validation/eng010/ui", await readFile(new URL("ui.template",import.meta.url),"utf8")));
    });
  } };
  const vite = await createServer({ root, cacheDir:root+"/work/eng010-browser-cache", configFile:false, define:{"process.env": "{}"}, plugins:[react(),fixturePlugin], resolve:{alias:{"@":root,"next/image":root+"/validation/eng010/image.tsx"}}, server:{host:"127.0.0.1",port:5197,strictPort:true,watch:{ignored:["**/.next/**","**/dist/**"]}} });
  let browser;
  try {
    await vite.listen();
    const { emptyTactic, boardsForTactic, validateMasterTactic } = await vite.ssrLoadModule("/application/master-tactics.ts");
    const executablePath = process.env.ENG010_BROWSER_PATH ?? (existsSync("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe") ? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" : undefined);
    browser = await chromium.launch({headless:true,...(executablePath?{executablePath}:{})});
    for (const width of [1440,390]) {
      const ctx = await browser.newContext({viewport:{width,height:900}});
      const page = await ctx.newPage();
      const errors=[]; page.on("pageerror",e=>errors.push(e.message)); page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
      let saved=[]; let writes=0;
      await page.route("**/api/tactics",async route=>{
        if(route.request().method()==="GET") return route.fulfill({json:{tactics:saved,canWrite:true}});
        const c=validateMasterTactic(route.request().postDataJSON());
        const row={...emptyTactic(),...c.tactic,id:c.id??"TAC_00000000-0000-0000-0000-000000000001",clubId:"CLB_POLICE_TERO",seasonId:"SEA_2026_27",isActive:c.isActive,isDefault:c.isDefault,revision:(c.expectedRevision??0)+1,dataCategory:"InternalData",createdBy:"synthetic",updatedBy:"synthetic",createdAt:"2026-09-05T00:00:00Z",lastEdited:"2026-09-05T00:00:00Z",boards:boardsForTactic(c.tactic)};
        saved=[row]; writes++;
        return route.fulfill({json:{tactic:row}});
      });
      const address=vite.httpServer.address();
      const url="http://127.0.0.1:"+address.port+"/validation/eng010/ui";
      await page.goto(url+"#tactics");
      await page.getByRole("button",{name:"New tactic",exact:true}).waitFor();
      await page.getByRole("button",{name:"New tactic",exact:true}).click();
      await page.getByLabel("Tactic name",{exact:true}).fill("SYNTHETIC LOCAL TEST");
      await page.getByLabel("Formation",{exact:true}).selectOption("4-4-2");
      const player=page.locator("[data-tactic-player-id]").first();
      const playerId=await player.getAttribute("data-tactic-player-id");
      await player.click();
      await page.getByRole("button",{name:"Place player at GK",exact:true}).click();
      await page.getByRole("button",{name:/SAVE TACTIC/}).click();
      await page.getByRole("button",{name:"SAVED",exact:true}).waitFor();
      assert.equal(saved[0].placements.formation.gk,playerId);
      for(const phase of ["In Possession","Out of Possession","Possession Won","Possession Lost"]) {
        await page.getByRole("button",{name:new RegExp(phase)}).click();
        await page.getByLabel("Formation",{exact:true}).selectOption("3-5-2");
      }
      await page.getByRole("button",{name:"SAVE TACTIC",exact:true}).click();
      await page.getByRole("button",{name:"SAVED",exact:true}).waitFor();
      await page.waitForFunction(()=>document.querySelector('[aria-label="Tactic name"]').value==="SYNTHETIC LOCAL TEST");
      await page.reload();
      await page.getByLabel("Tactic name",{exact:true}).waitFor();
      await page.waitForFunction(()=>document.querySelector('[aria-label="Tactic name"]').value==="SYNTHETIC LOCAL TEST");
      assert.equal(await page.getByLabel("Formation",{exact:true}).inputValue(),"4-4-2");
      await page.getByRole("button",{name:/In Possession/}).click();
      assert.equal(await page.getByLabel("Formation",{exact:true}).inputValue(),"3-5-2");
      const before=writes;
      await page.getByLabel("Tactic name",{exact:true}).fill("Discard me");
      await page.getByRole("button",{name:"Cancel changes",exact:true}).click();
      assert.equal(await page.getByLabel("Tactic name",{exact:true}).inputValue(),"SYNTHETIC LOCAL TEST");
      assert.equal(writes,before);
      const overflow=()=>page.evaluate(()=>document.body.scrollWidth>window.innerWidth);
      assert.equal(await overflow(),false,"Tactics overflow at "+width);
      await page.screenshot({path:root+"/work/eng010-tactics-"+width+".png",fullPage:true});
      const nav=width<700?page.getByRole("navigation",{name:"Mobile navigation"}):page.getByRole("navigation",{name:"Primary navigation"});
      for(const name of ["Squad","Fixtures","Calendar","Competitions"]) {
        await nav.getByRole("button",{name:new RegExp(name,"i")}).click();
        assert.equal(await overflow(),false,name+" overflow at "+width);
      }
      await nav.getByRole("button",{name:/Squad/i}).click();
      assert.equal(await page.locator(".player-row").count(),30);
      await page.locator(".player-row").first().click();
      await page.getByRole("region",{name:"Player profile",exact:true}).waitFor();
      assert.equal(await overflow(),false,"Player Profile overflow");
      await page.getByRole("button",{name:"← Back to Squad List",exact:true}).click();
      await page.getByRole("region",{name:"Player profile",exact:true}).waitFor({state:"hidden"});
      await page.getByRole("link",{name:"Open Squad Planner →",exact:true}).click();await page.getByText("Saved factual depth ordering",{exact:true}).waitFor();
      await page.getByText("Saved factual depth ordering",{exact:true}).click();
      await page.getByText("UNRANKED FACTUAL GROUP").first().waitFor();
      assert.equal(await overflow(),false);
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  } finally { if(browser)await browser.close(); await vite.close(); }
});
