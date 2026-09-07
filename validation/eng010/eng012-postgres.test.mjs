import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
const sql=name=>readFile(new URL('../../supabase/migrations/'+name,import.meta.url),'utf8');
test('ENG012 local PostgreSQL membership-only workspaces, revoked membership and canonical isolation',async()=>{
 const db=new PGlite();
 try{
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;");
 for(const file of ['202609040001_eng006_squad_player_schema.sql','202609040003_eng006_nullable_position_compat.sql','202609040002_eng006_squad_player_seed.sql','202609040004_eng007_club_authorization.sql','202609040005_eng008_fixtures_competition_schema.sql','202609040006_eng008_fixtures_competition_seed.sql','202609050001_eng009_squad_depth.sql','202609050002_eng010_master_tactics.sql','20260906044555_eng011_fixture_plans.sql'])await db.exec(await sql(file));
 const canonical=async()=>(await db.query("select (select jsonb_agg(t order by id) from project_gm_players t) players,(select jsonb_agg(t order by player_id) from project_gm_player_positions t) positions,(select jsonb_agg(t order by id) from project_gm_matches t) matches,(select content_sha256 from project_gm_fixture_import_runs) snapshot")).rows;
 const before=await canonical();
 await db.exec(await sql('20260906184106_eng012_club_workspaces.sql'));
 const ids=['00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003'];
 for(const id of ids){await db.query('insert into auth.users values($1)',[id]);await db.query("insert into project_gm_users(auth_user_id,display_name) values($1,'LOCAL SYNTHETIC')",[id]);}
 // LOCAL fixture only: no real club is given invented players or matches.
 await db.exec("insert into project_gm_source_records values('SRC_ENG012_DEV','Disposable DEV validation metadata','urn:project-gm:eng012:synthetic','InternalData','2026-09-07T00:00:00Z');insert into project_gm_clubs values('CLB_ENG012_DEV','Synthetic DEV workspace','SRC_ENG012_DEV');insert into project_gm_seasons values('SEA_ENG012_DEV','CLB_ENG012_DEV','Synthetic DEV season','07 Sep 2026','2026-09-07',0,'SRC_ENG012_DEV');");
 for(const [membership,user,club] of [['ONE',ids[0],'CLB_POLICE_TERO'],['MULTI_PT',ids[1],'CLB_POLICE_TERO'],['MULTI_DEV',ids[1],'CLB_ENG012_DEV']]){
 await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values($1,$2,$3,'active')",[membership,user,club]);await db.query("insert into project_gm_role_assignments values($1,'ROLE_SQUAD_READER_V1')",[membership]);}
 const asUser=async(id,fn)=>{await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);try{return await fn();}finally{await db.exec('reset role');}};
 const workspaces=()=>db.query('select * from project_gm_my_workspaces_v1 order by club_id');
 assert.equal((await asUser(ids[0],workspaces)).rows.length,1);
 assert.equal((await asUser(ids[1],workspaces)).rows.length,2);
 assert.equal((await asUser(ids[2],workspaces)).rows.length,0);
 assert.equal((await asUser(ids[1],()=>db.query("select * from project_gm_squad_player_v1 where club_id='CLB_ENG012_DEV'"))).rows.length,0);
 assert.equal((await asUser(ids[1],()=>db.query("select * from project_gm_fixture_v1 where club_id='CLB_ENG012_DEV'"))).rows.length,0);
 // Public opponents are visible as football context, but never listed as workspaces.
 assert.ok((await asUser(ids[0],()=>db.query('select * from project_gm_clubs'))).rows.length>1);
 assert.deepEqual((await asUser(ids[0],workspaces)).rows.map(r=>r.club_id),['CLB_POLICE_TERO']);
 await db.exec("update project_gm_club_memberships set status='inactive' where id='MULTI_DEV'");
 assert.equal((await asUser(ids[1],workspaces)).rows.length,1);
 await db.exec("update project_gm_users set is_active=false where auth_user_id='"+ids[0]+"'");
 assert.equal((await asUser(ids[0],workspaces)).rows.length,0);
 await db.exec('set role anon');await assert.rejects(workspaces());await db.exec('reset role');
 assert.deepEqual(await canonical(),before);
 assert.equal(before[0].players.length,30);assert.equal(before[0].positions.length,30);assert.equal(before[0].matches.length,17);
 }finally{await db.close();}
});
