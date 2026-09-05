import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
const sql = name => readFile(new URL("../../supabase/migrations/" + name, import.meta.url), "utf8");
const editor = "00000000-0000-0000-0000-000000000001";
const reader = "00000000-0000-0000-0000-000000000002";
const outsider = "00000000-0000-0000-0000-000000000003";
test("ENG-010 actual PostgreSQL migration, RLS, atomic persistence, revision and canonical integrity", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;");
    for (const name of [
      "202609040001_eng006_squad_player_schema.sql",
      "202609040003_eng006_nullable_position_compat.sql",
      "202609040002_eng006_squad_player_seed.sql",
      "202609040004_eng007_club_authorization.sql",
      "202609040005_eng008_fixtures_competition_schema.sql",
      "202609040006_eng008_fixtures_competition_seed.sql",
      "202609050001_eng009_squad_depth.sql",
    ]) await db.exec(await sql(name));
    const canonical = async () => (await db.query("select (select jsonb_agg(t order by id) from project_gm_players t) players, (select jsonb_agg(t order by player_id) from project_gm_player_positions t) positions, (select jsonb_agg(t order by id) from project_gm_squad_memberships t) memberships, (select jsonb_agg(t order by id) from project_gm_matches t) matches, (select count(*) from project_gm_squad_depth_entries) depth")).rows;
    const before = await canonical();
    await db.exec(await sql("202609050002_eng010_master_tactics.sql"));
    assert.equal((await db.query("select count(*)::int n from project_gm_tactics")).rows[0].n, 0);
    for (const [id, role] of [[editor,"ROLE_TACTICS_EDITOR_V1"],[reader,"ROLE_TACTICS_READER_V1"],[outsider,null]]) {
      await db.query("insert into auth.users values($1)",[id]);
      await db.query("insert into project_gm_users(auth_user_id,display_name) values($1,'Synthetic local test')",[id]);
      if (role) {
        await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values($1,$2,'CLB_POLICE_TERO','active')",[id,id]);
        await db.query("insert into project_gm_role_assignments values($1,$2)",[id,role]);
      }
    }
    async function asUser(id, fn) {
      await db.exec("set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
      try { return await fn(); } finally { await db.exec("reset role"); }
    }
    const slots = (await db.query("select * from project_gm_tactic_slot_templates where formation='4-3-3' order by sort_order")).rows;
    const phases = ["formation","in-possession","out-of-possession","possession-won","possession-lost"];
    const command = { id:null,expectedRevision:null,isActive:true,isDefault:true,tactic:{version:1,name:"SYNTHETIC LOCAL — not a club tactic",baseFormation:"4-3-3",xiPlayerIds:["PLY_000001"],benchPlayerIds:["PLY_000002"],phaseFormations:Object.fromEntries(phases.map(p=>[p,"4-3-3"])),placements:Object.fromEntries(phases.map(p=>[p,Object.fromEntries(slots.map(s=>[s.slot_id,s.slot_id==="gk"?"PLY_000001":null]))]))}};
    const save = (c, club="CLB_POLICE_TERO") => db.query("select project_gm_save_master_tactic($1,'SEA_2026_27',$2::jsonb) id",[club,JSON.stringify(c)]);
    const read = () => db.query("select payload from project_gm_master_tactics_v1");
    await assert.rejects(asUser(reader,()=>save(command)));
    await assert.rejects(asUser(outsider,()=>save(command)));
    await assert.rejects(asUser(editor,()=>save(command,"OTHER")));
    const id = (await asUser(editor,()=>save(command))).rows[0].id;
    const saved = (await asUser(reader,read)).rows[0].payload;
    assert.equal(saved.id,id);
    assert.equal(saved.revision,1);
    assert.deepEqual(saved.placements,command.tactic.placements);
    assert.deepEqual(saved.phaseFormations,command.tactic.phaseFormations);
    assert.equal(Object.keys(saved.boards).length,5);
    assert.equal(saved.boards.formation.frames[0].objects.length,11);
    assert.equal((await asUser(outsider,read)).rows.length,0);
    await assert.rejects(asUser(reader,()=>db.query("update project_gm_tactics set name='unauthorized'")));
    const changed=structuredClone(command); changed.id=id; changed.expectedRevision=1; changed.tactic.name="Changed synthetic";
    changed.tactic.placements.formation.gk=null; changed.tactic.placements.formation.lb="PLY_000001";
    await asUser(editor,()=>save(changed));
    const updated=(await asUser(reader,read)).rows[0].payload;
    assert.equal(updated.revision,2); assert.deepEqual(updated.placements,changed.tactic.placements);
    await assert.rejects(asUser(editor,()=>save(changed)));
    const bad=structuredClone(changed); bad.expectedRevision=2; bad.tactic.placements.formation.gk="PLY_000001";
    await assert.rejects(asUser(editor,()=>save(bad)));
    assert.equal((await asUser(reader,read)).rows[0].payload.revision,2);
    const foreign=structuredClone(command); foreign.tactic.xiPlayerIds=["PLY_999999"];
    await assert.rejects(asUser(editor,()=>save(foreign)));
    const second=structuredClone(command); second.tactic.name="Second default";
    await asUser(editor,()=>save(second));
    const all=(await asUser(reader,read)).rows.map(r=>r.payload);
    assert.equal(all.filter(t=>t.isDefault).length,1);
    assert.equal(all.find(t=>t.id===id).revision,3);
    await db.exec("set role anon");
    await assert.rejects(read());
    await assert.rejects(save(command));
    await db.exec("reset role");
    assert.deepEqual(await canonical(),before);
  } finally { await db.close(); }
});
