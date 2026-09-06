import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test,{after} from "node:test";
import {fileURLToPath} from "node:url";
import {createServer} from "vite";
const root=fileURLToPath(new URL("..",import.meta.url));
const vite=await createServer({configFile:false,appType:"custom",root,resolve:{alias:{"@":root}},server:{hmr:false,middlewareMode:true}});
after(()=>vite.close());
const d=await vite.ssrLoadModule("/application/fixture-plans.ts");
const m=await vite.ssrLoadModule("/application/master-tactics.ts");
const scope={clubId:"CLB_POLICE_TERO",seasonId:"SEA_2026_27"};
const context={userId:"synthetic",activeClubId:scope.clubId,clubMembershipIds:["member"],roleAssignments:[],grantedActions:["squad:read","fixtures:read","match_plan:read","match_plan:write","tactics:read"],authenticationTime:"",sessionId:null};
const id="FPL_00000000-0000-0000-0000-000000000001";
const match="MCH_ENG008_001";
test("ENG-011 blank identity, zero subjective selection and revision rules",()=>{
 const c=d.blankFixturePlan();assert.deepEqual(c.plannedXi,[]);assert.deepEqual(c.plannedBench,[]);assert.equal(c.sourceMasterTacticId,null);assert.equal(d.validateFixturePlan(c).id,null);
 for(const patch of [{id:"TAC_bad"},{expectedRevision:1},{id,expectedRevision:0},{sourceMasterTacticRevision:1}])assert.throws(()=>d.validateFixturePlan({...c,...patch}));
});
test("ENG-011 snapshot is independent in both directions and never selects planned XI",()=>{
 const master={...m.emptyTactic(),id:"TAC_00000000-0000-0000-0000-000000000001",revision:3,isActive:true,isDefault:false};
 master.xiPlayerIds=["PLY_000001"];for(const p of Object.keys(master.placements))master.placements[p].gk="PLY_000001";
 const c=d.snapshotFixturePlan(master);assert.equal(c.sourceMasterTacticRevision,3);assert.equal(c.sourceMasterTacticId,master.id);assert.deepEqual(c.tactic.placements,master.placements);assert.deepEqual(c.plannedXi,[]);assert.deepEqual(c.plannedBench,[]);
 c.tactic.placements.formation.gk=null;assert.equal(master.placements.formation.gk,"PLY_000001");
 master.phaseFormations.formation="4-4-2";assert.equal(c.tactic.phaseFormations.formation,"4-3-3");
});
test("ENG-011 planned XI max11, duplicate and XI/bench exclusion; no invented bench limit",()=>{
 const c=d.blankFixturePlan();
 for(const patch of [{plannedXi:["PLY_000001","PLY_000001"]},{plannedXi:["PLY_000001"],plannedBench:["PLY_000001"]},{plannedXi:Array.from({length:12},(_,i)=>"PLY_"+String(i+1).padStart(6,"0"))}])assert.throws(()=>d.validateFixturePlan({...c,...patch}));
 assert.equal(d.validateFixturePlan({...c,plannedBench:Array.from({length:31},(_,i)=>"PLY_"+String(i+1).padStart(6,"0"))}).plannedBench.length,31);
});
test("ENG-011 shared five phases/boards require consistent nonduplicate tactical placements",()=>{
 const c=d.blankFixturePlan();c.tactic.xiPlayerIds=["PLY_000001"];for(const p of Object.keys(c.tactic.placements))c.tactic.placements[p].gk="PLY_000001";
 assert.equal(Object.keys(m.boardsForTactic(d.validateFixturePlan(c).tactic)).length,5);
 c.tactic.placements.formation.lb="PLY_000001";assert.throws(()=>d.validateFixturePlan(c));
});
test("ENG-011 service enforces reader/editor, canonical Match scope, active club-season members",async()=>{
 let writes=0;let stored=null;
 const repo={matchExists:async()=>true,read:async()=>stored,members:async()=>[{...scope,playerId:"PLY_000001",active:true}],save:async(_c,_s,mid,c)=>{writes++;stored={...structuredClone(c),id,matchId:mid,revision:1};return stored;}};
 const service=new d.FixturePlansService(repo);
 assert.equal(await service.read(context,scope,match),null);
 await assert.rejects(service.save({...context,grantedActions:["squad:read","fixtures:read","match_plan:read"]},scope,match,d.blankFixturePlan()));assert.equal(writes,0);
 await assert.rejects(service.read({...context,grantedActions:[]},scope,match));
 await assert.rejects(service.read(context,{...scope,clubId:"OTHER"},match));
 repo.matchExists=async()=>false;await assert.rejects(service.save(context,scope,match,d.blankFixturePlan()));repo.matchExists=async()=>true;
 const c=d.blankFixturePlan();c.plannedXi=["PLY_000001"];await service.save(context,scope,match,c);assert.equal(writes,1);
 for(const member of [{...scope,playerId:"PLY_000001",active:false},{...scope,clubId:"OTHER",playerId:"PLY_000001",active:true},{...scope,seasonId:"OTHER",playerId:"PLY_000001",active:true}]){repo.members=async()=>[member];await assert.rejects(service.save(context,scope,match,c));}assert.equal(writes,1);
});
test("ENG-011 application session fails closed before provider access",async()=>{
 const {fixturePlanApplication}=await vite.ssrLoadModule("/application/server-application.ts");
 await assert.rejects(fixturePlanApplication(undefined,match));
 await assert.rejects(fixturePlanApplication("synthetic",{},{accessBoundary:{verifyAccessToken:async()=>null}}));
 await assert.rejects(fixturePlanApplication("synthetic",match,{accessBoundary:{verifyAccessToken:async()=>({userId:"synthetic"}),readAuthorizationContext:async()=>null}}));
});
test("ENG-011 adapter uses public key/user JWT, scopes rows and suppresses provider errors",async()=>{
 const {FixturePlansDatabaseAdapter}=await vite.ssrLoadModule("/application/adapters/fixture-plans.server.ts");
 const previous=globalThis.fetch;let request;
 try{
 globalThis.fetch=async(url,options)=>{request={url,options};return {ok:true,json:async()=>[]};};
 const adapter=new FixturePlansDatabaseAdapter("synthetic-session","https://validation.invalid","synthetic-public");
 assert.equal(await adapter.read(context,scope,match),null);
 assert.equal(request.options.headers.apikey,"synthetic-public");assert.equal(request.options.headers.Authorization,"Bearer synthetic-session");assert.match(request.url,/club_id=eq.CLB_POLICE_TERO/);assert.match(request.url,/match_id=eq.MCH_ENG008_001/);
 const c=d.blankFixturePlan();const payload={...c,...scope,id,matchId:match,revision:1,dataCategory:"InternalData",tactic:{...c.tactic,boards:m.boardsForTactic(c.tactic)}};
 globalThis.fetch=async()=>({ok:true,json:async()=>[{payload}]});assert.deepEqual(await adapter.read(context,scope,match),payload);
 payload.tactic.boards.formation.frames[0].objects[0].x=0;await assert.rejects(adapter.read(context,scope,match),/marker/);
 globalThis.fetch=async()=>({ok:false,status:409});await assert.rejects(adapter.save(context,scope,match,d.blankFixturePlan()),/Reload/);
 }finally{globalThis.fetch=previous;}
});
test("ENG-011 migration and UI preserve the application and shared-board boundaries",async()=>{
 const sql=await readFile(new URL("../supabase/migrations/20260906044555_eng011_fixture_plans.sql",import.meta.url),"utf8");
 assert.match(sql,/security_invoker=true/);assert.match(sql,/unique\(club_id,match_id\)/);assert.match(sql,/eng011_board_plan_fk/);assert.match(sql,/pg_advisory_xact_lock/);
 assert.doesNotMatch(sql,/update public\.project_gm_(players|player_positions|squad_memberships|matches|tactics) set/i);
 assert.doesNotMatch(sql,/ROLE_MATCH_PREP_EDITOR_V1','tactics:write/);
 const ui=await readFile(new URL("../app/match-centre.tsx",import.meta.url),"utf8");
 assert.match(ui,/<TacticsView/);assert.match(ui,/Planned Match Squad/);assert.doesNotMatch(ui,/SUPABASE_|service_role|localStorage/);
 const nav=await readFile(new URL("../app/project-gm-client.tsx",import.meta.url),"utf8");assert.match(nav,/Open Match Centre/);
});
