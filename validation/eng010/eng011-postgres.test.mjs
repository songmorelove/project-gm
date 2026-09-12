import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {PGlite} from "@electric-sql/pglite";
const sql=name=>readFile(new URL("../../supabase/migrations/"+name,import.meta.url),"utf8");
test("ENG-011 PostgreSQL atomic plans, shared boards, snapshot isolation, least privilege and canonical integrity",async()=>{
 const db=new PGlite();
 try {
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;");
 for(const name of ["202609040001_eng006_squad_player_schema.sql","202609040003_eng006_nullable_position_compat.sql","202609040002_eng006_squad_player_seed.sql","202609040004_eng007_club_authorization.sql","202609040005_eng008_fixtures_competition_schema.sql","202609040006_eng008_fixtures_competition_seed.sql","202609050001_eng009_squad_depth.sql","202609050002_eng010_master_tactics.sql"])await db.exec(await sql(name));
 const canonical=async()=>(await db.query("select (select jsonb_agg(t order by id) from project_gm_players t) players,(select jsonb_agg(t order by id) from project_gm_player_positions t) positions,(select jsonb_agg(t order by id) from project_gm_squad_memberships t) memberships,(select jsonb_agg(t order by id) from project_gm_matches t) matches,(select count(*) from project_gm_squad_depth_entries) depth,(select content_sha256 from project_gm_fixture_import_runs) snapshot")).rows;
 const before=await canonical();
 assert.equal(before[0].players.length,30);assert.equal(before[0].positions.length,30);assert.equal(before[0].positions.filter(p=>p.position_code===null||p.position_code==="UNMAPPED").length,2);
 assert.equal(before[0].matches.length,17);assert.equal(Number(before[0].depth),0);
 assert.equal(before[0].snapshot,"9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607");
 await db.exec(await sql("20260906044555_eng011_fixture_plans.sql"));
 await db.exec(await sql("20260912075038_eng019_business_conflict_pt409.sql"));
 assert.deepEqual(await canonical(),before);
 const ids=["00000000-0000-0000-0000-000000000001","00000000-0000-0000-0000-000000000002","00000000-0000-0000-0000-000000000003","00000000-0000-0000-0000-000000000004"];
 for(let i=0;i<4;i++){
 await db.query("insert into auth.users values($1)",[ids[i]]);
 await db.query("insert into project_gm_users(auth_user_id,display_name) values($1,'Synthetic LOCAL only')",[ids[i]]);
 if(i!==2){await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values($1::text,$2::uuid,'CLB_POLICE_TERO','active')",[ids[i],ids[i]]);await db.query("insert into project_gm_role_assignments values($1,$2)",[ids[i],["ROLE_MATCH_PREP_EDITOR_V1","ROLE_MATCH_PREP_READER_V1",null,"ROLE_TACTICS_EDITOR_V1"][i]]);}
 }
 const asUser=async(i,fn)=>{await db.exec("set role authenticated");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[i]]);try{return await fn();}finally{await db.exec("reset role");}};
 const slots=(await db.query("select * from project_gm_tactic_slot_templates where formation='4-3-3' order by sort_order")).rows;
 const phases=["formation","in-possession","out-of-possession","possession-won","possession-lost"];
 const tactic={version:1,name:"SYNTHETIC LOCAL ONLY",baseFormation:"4-3-3",xiPlayerIds:[],benchPlayerIds:[],phaseFormations:Object.fromEntries(phases.map(p=>[p,"4-3-3"])),placements:Object.fromEntries(phases.map(p=>[p,Object.fromEntries(slots.map(s=>[s.slot_id,null]))]))};
 const blank={id:null,expectedRevision:null,sourceMasterTacticId:null,sourceMasterTacticRevision:null,tactic,plannedXi:[],plannedBench:[]};
 const save=(c,match="MCH_ENG008_001",club="CLB_POLICE_TERO")=>db.query("select project_gm_save_fixture_plan($1,'SEA_2026_27',$2,$3::jsonb) id",[club,match,JSON.stringify(c)]);
 const read=()=>db.query("select payload from project_gm_fixture_plans_v1 order by match_id");
 assert.equal((await read()).rows.length,0);
 await assert.rejects(asUser(1,()=>save(blank)));
 await assert.rejects(asUser(2,()=>save(blank)));
 await assert.rejects(asUser(3,()=>save(blank)));
 await assert.rejects(asUser(0,()=>save(blank,"MCH_ENG008_001","OTHER")));
 await assert.rejects(asUser(0,()=>save(blank,"MCH_UNKNOWN")));
 const id=(await asUser(0,()=>save(blank))).rows[0].id;
 const first=(await asUser(1,read)).rows[0].payload;
 assert.equal(first.id,id);assert.equal(first.revision,1);assert.equal(Object.keys(first.tactic.boards).length,5);
 assert.deepEqual(first.plannedXi,[]);assert.deepEqual(first.tactic.placements,tactic.placements);
 await assert.rejects(asUser(0,()=>save(blank)));
 const edit=structuredClone(blank);edit.id=id;edit.expectedRevision=1;edit.plannedXi=["PLY_000002"];edit.plannedBench=["PLY_000003"];edit.tactic.xiPlayerIds=["PLY_000001"];
 for(const p of phases)edit.tactic.placements[p].gk="PLY_000001";
 await asUser(0,()=>save(edit));
 const second=(await asUser(1,read)).rows[0].payload;
 assert.equal(second.revision,2);assert.deepEqual(second.plannedXi,edit.plannedXi);assert.deepEqual(second.plannedBench,edit.plannedBench);assert.deepEqual(second.tactic.placements,edit.tactic.placements);
 await assert.rejects(asUser(0,()=>save(edit)),e=>e.code==='PT409');
 for(const mutate of [
 c=>c.plannedXi.push("PLY_000002"),c=>c.plannedBench.push("PLY_000002"),
 c=>{c.plannedXi=Array.from({length:12},(_,i)=>"PLY_"+String(i+1).padStart(6,"0"));c.plannedBench=[];},
 c=>c.plannedBench.push("PLY_999999"),c=>{c.tactic.placements.formation.lb="PLY_000001";},
 c=>{c.tactic.placements["possession-lost"].gk="PLY_000003";}
 ]) {const bad=structuredClone(edit);bad.expectedRevision=2;mutate(bad);await assert.rejects(asUser(0,()=>save(bad)));assert.deepEqual((await asUser(1,read)).rows[0].payload,second);}
 assert.equal((await asUser(2,read)).rows.length,0);
 assert.equal((await asUser(3,()=>db.query("select * from project_gm_tactical_boards where fixture_plan_id is not null"))).rows.length,0);
 assert.equal((await asUser(3,()=>db.query("select * from project_gm_tactical_board_objects"))).rows.length,0);
 await assert.rejects(asUser(0,()=>db.exec("update project_gm_fixture_tactical_plans set name='direct'")));
 const masterCommand={id:null,expectedRevision:null,isActive:true,isDefault:false,tactic:edit.tactic};
 const saveMaster=c=>db.query("select project_gm_save_master_tactic('CLB_POLICE_TERO','SEA_2026_27',$1::jsonb) id",[JSON.stringify(c)]);
 await assert.rejects(asUser(0,()=>saveMaster(masterCommand)));
 const mid=(await asUser(3,()=>saveMaster(masterCommand))).rows[0].id;
 await assert.rejects(asUser(3,()=>saveMaster({...masterCommand,id:mid,expectedRevision:99})),e=>e.code==='PT409');
 const masterBefore=(await db.query("select payload from project_gm_master_tactics_v1 where id=$1",[mid])).rows[0].payload;
 const copy={...structuredClone(blank),sourceMasterTacticId:mid,sourceMasterTacticRevision:1,tactic:structuredClone(edit.tactic)};
 await assert.rejects(asUser(0,()=>save({...copy,sourceMasterTacticRevision:99},"MCH_ENG008_002")),e=>e.code==='PT409');
 await assert.rejects(asUser(0,()=>save({...copy,tactic:blank.tactic},"MCH_ENG008_002")));
 const copyId=(await asUser(0,()=>save(copy,"MCH_ENG008_002"))).rows[0].id;
 const copyRead=() => db.query("select payload from project_gm_fixture_plans_v1 where id=$1",[copyId]);
 const copied=(await asUser(1,copyRead)).rows[0].payload;
 assert.equal(copied.sourceMasterTacticId,mid);assert.equal(copied.sourceMasterTacticRevision,1);
 assert.deepEqual(copied.tactic.placements,masterBefore.placements);assert.deepEqual(copied.plannedXi,[]);
 copy.id=copyId;copy.expectedRevision=1;copy.tactic.name="Independent fixture edit";
 await asUser(0,()=>save(copy,"MCH_ENG008_002"));
 assert.deepEqual((await db.query("select payload from project_gm_master_tactics_v1 where id=$1",[mid])).rows[0].payload,masterBefore);
 const fixtureBefore=(await asUser(1,copyRead)).rows[0].payload;
 masterCommand.id=mid;masterCommand.expectedRevision=1;masterCommand.tactic=structuredClone(masterCommand.tactic);masterCommand.tactic.name="Independent master edit";
 await asUser(3,()=>saveMaster(masterCommand));
 assert.deepEqual((await asUser(1,copyRead)).rows[0].payload,fixtureBefore);
 await db.exec("set role anon");await assert.rejects(read());await assert.rejects(save(blank));await db.exec("reset role");
 assert.deepEqual(await canonical(),before);
 assert.equal((await db.query("select count(*)::int n from project_gm_tactic_slot_templates")).rows[0].n,66);
 const mastersBeforeRollback=(await db.query("select payload from project_gm_master_tactics_v1")).rows;
 const functionsBefore=(await db.query("select oid::regprocedure::text signature,pg_get_functiondef(oid) body from pg_proc where proname in ('project_gm_save_master_tactic','project_gm_save_fixture_plan') order by 1")).rows;
 await db.exec(await readFile(new URL("../../supabase/rollback/20260912075038_eng019_business_conflict_pt409.rollback.sql",import.meta.url),"utf8"));
 await db.exec(await sql('20260912075038_eng019_business_conflict_pt409.sql'));
 assert.deepEqual((await db.query("select oid::regprocedure::text signature,pg_get_functiondef(oid) body from pg_proc where proname in ('project_gm_save_master_tactic','project_gm_save_fixture_plan') order by 1")).rows,functionsBefore);
 assert.deepEqual(await canonical(),before);
 await db.exec(await readFile(new URL("../../supabase/rollback/20260906044555_eng011_fixture_plans.rollback.sql",import.meta.url),"utf8"));
 assert.deepEqual((await db.query("select payload from project_gm_master_tactics_v1")).rows,mastersBeforeRollback);
 assert.deepEqual(await canonical(),before);
 }finally{await db.close();}
});
