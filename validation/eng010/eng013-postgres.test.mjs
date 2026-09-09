import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
const sql=name=>readFile(new URL('../../supabase/'+(name.endsWith('.rollback.sql')?'rollback/':'migrations/')+name,import.meta.url),'utf8');
test('ENG013 exact partial seed publishes 102 reviewed mappings, truthful 18/17/1, and preserves all old rows',async()=>{
 const db=new PGlite();
 try{
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;");
 for(const f of ['202609040001_eng006_squad_player_schema.sql','202609040003_eng006_nullable_position_compat.sql','202609040002_eng006_squad_player_seed.sql','202609040004_eng007_club_authorization.sql','202609040005_eng008_fixtures_competition_schema.sql','202609040006_eng008_fixtures_competition_seed.sql','202609050001_eng009_squad_depth.sql','202609050002_eng010_master_tactics.sql','20260906044555_eng011_fixture_plans.sql','20260906184106_eng012_club_workspaces.sql'])await db.exec(await sql(f));
 const protectedTables=['players','player_positions','matches','clubs','source_records','competitions','competition_seasons','competition_participants','seasons','fixture_import_runs'];
 const baseline={};for(const t of protectedTables)baseline[t]=(await db.query('select to_jsonb(t) row from project_gm_'+t+' t')).rows.map(r=>r.row);
 await db.exec(await sql('20260907150519_eng013_competition_foundation.sql'));
 await db.exec(await sql('20260907174233_eng013_partial_verified_seed.sql'));
 for(const t of protectedTables){
  const after=(await db.query('select to_jsonb(t) row from project_gm_'+t+' t')).rows.map(r=>JSON.stringify(r.row));
  for(const row of baseline[t])assert.ok(after.includes(JSON.stringify(row)),'Historical row changed: '+t);
 }
 const coverage=async()=>(await db.query('select tier,official_participant_count,canonical_resolved_count,unresolved_count,reconciliation_status from project_gm_competition_foundation_v1 order by tier')).rows;
 assert.deepEqual(await coverage(),[
  {tier:1,official_participant_count:16,canonical_resolved_count:16,unresolved_count:0,reconciliation_status:'Complete'},
  {tier:2,official_participant_count:18,canonical_resolved_count:17,unresolved_count:1,reconciliation_status:'Partial'},
  {tier:3,official_participant_count:69,canonical_resolved_count:69,unresolved_count:0,reconciliation_status:'Complete'}]);
 assert.equal((await db.query('select * from project_gm_participant_evidence')).rows.length,102);
 assert.equal((await db.query("select * from project_gm_participant_evidence where club_id='CLB_ENG008_014'")).rows.length,0);
 assert.equal((await db.query("select * from project_gm_club_aliases where club_id='CLB_ENG008_014'")).rows.length,0);
 assert.equal((await db.query("select * from project_gm_competition_participants where competition_season_id='CPS_ENG008_001'")).rows.length,18,'Frozen reference list unchanged');
 assert.equal((await db.query("select * from project_gm_group_memberships where stage_id='STG_ENG013_CHAMPIONSHIP'")).rows.length,0);
 const user='00000000-0000-0000-0000-000000000013';
 await db.query('insert into auth.users values($1)',[user]);await db.query("insert into project_gm_users(auth_user_id,display_name) values($1,'LOCAL ONLY')",[user]);
 await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values('LOCAL13',$1,'CLB_POLICE_TERO','active')",[user]);
 await db.exec("insert into project_gm_role_assignments values('LOCAL13','ROLE_SQUAD_READER_V1')");
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await db.exec('set role authenticated');
 assert.equal((await coverage()).length,3);
 assert.equal((await db.query('select * from project_gm_clubs')).rows.length,103,'Public Clubs include old unresolved-reference Club but not a new CC Club');
 assert.deepEqual((await db.query('select club_id from project_gm_my_workspaces_v1')).rows.map(r=>r.club_id),['CLB_POLICE_TERO']);
 await assert.rejects(db.exec("update project_gm_competition_edition_details set unresolved_count=0"));
 await assert.rejects(db.exec("delete from project_gm_participant_evidence"));await db.exec('reset role');
 await db.exec("update project_gm_club_memberships set status='inactive' where id='LOCAL13';set role authenticated");
 assert.equal((await coverage()).length,0);await db.exec('reset role;set role anon');await assert.rejects(coverage());await db.exec('reset role');
 // Seed is insert-only: a rerun fails atomically rather than overwriting lineage.
 await assert.rejects(db.exec(await sql('20260907174233_eng013_partial_verified_seed.sql')));await db.exec('rollback');
 assert.equal((await db.query('select * from project_gm_participant_evidence')).rows.length,102);
 await assert.rejects(db.exec(await sql('20260907150519_eng013_competition_foundation.rollback.sql')),/Rollback blocked/);await db.exec('rollback');
 assert.equal((await db.query('select * from project_gm_matches')).rows.length,17);
 // An unexpected membership is an ON DELETE CASCADE dependency. Rollback must abort.
 await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values('ROLLBACK_BLOCK',$1,'CLB_ENG013_001','active')",[user]);
 await assert.rejects(db.exec(await sql('20260907174233_eng013_partial_verified_seed.rollback.sql')),/dependency/);await db.exec('rollback');
 assert.equal((await db.query('select * from project_gm_participant_evidence')).rows.length,102);
 await db.exec("delete from project_gm_club_memberships where id='ROLLBACK_BLOCK'");
 await db.exec(await sql('20260907174233_eng013_partial_verified_seed.rollback.sql'));
 assert.equal((await db.query('select * from project_gm_participant_evidence')).rows.length,0);
 for(const t of protectedTables)assert.deepEqual((await db.query('select to_jsonb(t) row from project_gm_'+t+' t')).rows.map(r=>r.row),baseline[t]);
 await db.exec(await sql('20260907150519_eng013_competition_foundation.rollback.sql'));
 }finally{await db.close();}
});
test('ENG013 additive schema, lineage, scope, RLS, guarded rollback and canonical preservation',async()=>{
 const db=new PGlite();
 try{
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;");
 for(const f of ['202609040001_eng006_squad_player_schema.sql','202609040003_eng006_nullable_position_compat.sql','202609040002_eng006_squad_player_seed.sql','202609040004_eng007_club_authorization.sql','202609040005_eng008_fixtures_competition_schema.sql','202609040006_eng008_fixtures_competition_seed.sql','202609050001_eng009_squad_depth.sql','202609050002_eng010_master_tactics.sql','20260906044555_eng011_fixture_plans.sql','20260906184106_eng012_club_workspaces.sql'])await db.exec(await sql(f));
 const canonical=async()=>(await db.query("select (select jsonb_agg(t order by id) from project_gm_players t) players,(select jsonb_agg(t order by player_id) from project_gm_player_positions t) positions,(select jsonb_agg(t order by id) from project_gm_matches t) matches,(select content_sha256 from project_gm_fixture_import_runs) snapshot")).rows;
 const before=await canonical();
 await db.exec(await sql('20260907150519_eng013_competition_foundation.sql'));
 assert.deepEqual(await canonical(),before);
 assert.equal(before[0].players.length,30);assert.equal(before[0].positions.length,30);assert.equal(before[0].matches.length,17);
 assert.equal(before[0].snapshot,'9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607');
 // Isolated local fixture transaction is rolled back. Never sent to a provider.
 await db.exec('begin');
 await db.exec("insert into project_gm_foundation_evidence values('E','SRC_ENG008_001',null,'urn:local-fixture','2026-09-07',null,'PublicFact','Unverified');insert into project_gm_countries values('COUNTRY','LOCAL','E');insert into project_gm_football_seasons values('FSE','LOCAL',2026,2027,'E');insert into project_gm_competition_details values('CMP_ENG008_001','COUNTRY',2,'E');insert into project_gm_competition_edition_details values('CPS_ENG008_001','CMP_ENG008_001','FSE',null,18,17,'E');insert into project_gm_competition_stages values('R','CPS_ENG008_001',null,'Regional',0,18,'E');insert into project_gm_competition_groups values('G','CPS_ENG008_001','R',null,1,18,'E');insert into project_gm_participant_evidence values('CPS_ENG008_001','CLB_POLICE_TERO','E');insert into project_gm_group_memberships values('CPS_ENG008_001','R','G','CLB_POLICE_TERO','E');");
 const reject=async statement=>{await db.exec('savepoint invalid_case');await assert.rejects(db.exec(statement));await db.exec('rollback to invalid_case');};
 await db.exec('set constraints all immediate');
 await reject("update project_gm_competition_edition_details set unresolved_count=0");
 // Hypothetical future resolution in this LOCAL fixture only, not Mahasarakham.
 await db.exec("set constraints all deferred;insert into project_gm_participant_evidence values('CPS_ENG008_001','CLB_ENG008_001','E');update project_gm_competition_edition_details set unresolved_count=16;set constraints all immediate;");
 await reject("insert into project_gm_participant_evidence values('CPS_ENG008_001','CLB_POLICE_TERO','E')");
 await reject("insert into project_gm_group_memberships values('CPS_ENG008_001','R','G','MISSING','E')");
 await reject("update project_gm_competition_stages set parent_id='R' where id='R'");
 await reject("insert into project_gm_club_aliases values('A','MISSING','LOCAL','en',null,null,'E')");
 const user='00000000-0000-0000-0000-000000000013';
 await db.query('insert into auth.users values($1)',[user]);
 await db.query("insert into project_gm_users(auth_user_id,display_name) values($1,'LOCAL ONLY')",[user]);
 await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values('LOCAL13',$1,'CLB_POLICE_TERO','active')",[user]);
 await db.exec("insert into project_gm_role_assignments values('LOCAL13','ROLE_SQUAD_READER_V1')");
 await db.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
 await db.exec('set local role authenticated');
 assert.equal((await db.query('select * from project_gm_countries')).rows.length,1);
 assert.equal((await db.query('select * from project_gm_competition_foundation_v1')).rows.length,1);
 assert.deepEqual((await db.query('select club_id from project_gm_my_workspaces_v1')).rows.map(r=>r.club_id),['CLB_POLICE_TERO']);
 await reject("insert into project_gm_countries values('OTHER','LOCAL','E')");
 await db.exec('reset role');
 await db.exec("update project_gm_club_memberships set status='inactive' where id='LOCAL13'");
 await db.exec('set local role authenticated');assert.equal((await db.query('select * from project_gm_countries')).rows.length,0);
 await db.exec('reset role; set local role anon');await reject('select * from project_gm_countries');await db.exec('reset role');
 await assert.rejects(db.exec(await sql('20260907150519_eng013_competition_foundation.rollback.sql')),/Rollback blocked/);
 await db.exec('rollback');
 await db.exec(await sql('20260907150519_eng013_competition_foundation.rollback.sql'));
 assert.deepEqual(await canonical(),before);
 }finally{await db.close();}
});
