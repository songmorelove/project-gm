import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const root=new URL('../../',import.meta.url);
const read=p=>readFile(new URL(p,root),'utf8');
const name='20260909130310_eng014_player_position_integrity_reconcile';
const constraint='project_gm_player_positions_player_id_position_code_key';
test('ENG014 additive correction: full ordered chain, missing integrity, guarded repeat and rollback',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key,name text,bucket_id text references storage.buckets(id));
 create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;`);
 const files=(await readdir(new URL('supabase/migrations/',root))).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();
 assert.equal(files.length,19);assert.ok(files.every(f=>!f.includes('rollback')));
 for(const f of files)await db.exec(await read('supabase/migrations/'+f));
 const snapshot=async()=>(await db.query(await read('validation/eng010/migration-data-signature.sql'))).rows;
 const before=await snapshot();
 const forward=await read('supabase/migrations/'+name+'.sql'),rollback=await read('supabase/rollback/'+name+'.rollback.sql');
 const count=async()=>(await db.query(`select count(*)::int n from pg_constraint where conrelid='public.project_gm_player_positions'::regclass and conname='${constraint}'`)).rows[0].n;
 assert.equal(await count(),1);
 await db.exec(forward);assert.equal(await count(),1);assert.deepEqual(await snapshot(),before);
 await assert.rejects(db.exec(rollback),/not introduced/);await db.exec('rollback');assert.equal(await count(),1);
 // Simulate only the known hosted schema gap, in this isolated local database.
 await db.exec(`alter table project_gm_player_positions drop constraint ${constraint}`);
 await db.exec('begin');
 await db.exec("insert into project_gm_player_positions(id,player_id,position_code,source_position,data_status,is_primary) select 'PPO_LOCAL_DUPLICATE',player_id,position_code,source_position,data_status,false from project_gm_player_positions where position_code is not null limit 1");
 await assert.rejects(db.exec(forward),/duplicate player-position pairs/);await db.exec('rollback');
 assert.equal(await count(),0);assert.deepEqual(await snapshot(),before);
 await db.exec(forward);await db.exec(forward);assert.equal(await count(),1);
 assert.deepEqual(await snapshot(),before);
 await db.exec('begin');
 await assert.rejects(db.exec("insert into project_gm_player_positions(id,player_id,position_code,source_position,data_status,is_primary) select 'PPO_LOCAL_DUPLICATE',player_id,position_code,source_position,data_status,false from project_gm_player_positions where position_code is not null limit 1"),new RegExp(constraint));
 await db.exec('rollback');assert.deepEqual(await snapshot(),before);
 await db.exec('create table local_dependency(player_id text,position_code text,foreign key(player_id,position_code) references project_gm_player_positions(player_id,position_code))');
 await assert.rejects(db.exec(rollback),/depend/);await db.exec('rollback');assert.equal(await count(),1);
 await db.exec('drop table local_dependency');
 await db.exec(rollback);assert.equal(await count(),0);await db.exec(rollback);assert.deepEqual(await snapshot(),before);
 await db.exec(`alter table project_gm_player_positions add constraint ${constraint} unique(player_id)`);
 await assert.rejects(db.exec(forward),/definition conflicts/);await db.exec('rollback');
 await db.exec(`alter table project_gm_player_positions drop constraint ${constraint}`);
 await db.exec(forward);assert.equal(await count(),1);
 assert.deepEqual(await snapshot(),before);
 const baseline=JSON.parse(await read('validation/migration-ledger-canonical.json'))[0];
 assert.equal(before.find(r=>r.table_name==='project_gm_players').row_count,baseline.players);
 assert.equal(before.find(r=>r.table_name==='project_gm_player_positions').row_count,baseline.positions);
 assert.equal(before.find(r=>r.table_name==='project_gm_matches').row_count,baseline.matches);
 assert.equal((await db.query('select content_sha256 from project_gm_fixture_import_runs')).rows[0].content_sha256,baseline.fixture_hash);
 // Both audit states are intentionally allowed and do not alter snapshot-guard selection.
 for(const table of ['project_gm_import_runs','project_gm_fixture_import_runs']){
  for(const status of ['applied','matched'])await db.query(`update ${table} set result=$1`,[status]);
  await assert.rejects(db.query(`update ${table} set result='failure'`),/check constraint/);
 }
 }finally{await db.close();}
});
