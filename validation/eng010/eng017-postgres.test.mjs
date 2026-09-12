import test from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
const root=new URL('../../supabase/',import.meta.url);
test('ENG017 full replay, atomic training/operations, PT409, participation isolation and guarded rollback',async()=>{
 const db=new PGlite();try{
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key,name text,bucket_id text references storage.buckets(id));create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;");
 const files=(await readdir(new URL('migrations/',root))).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();assert.equal(files.length,21);for(const f of files){const sql=await readFile(new URL('migrations/'+f,root),'utf8');assert.ok(!sql.includes('\r'));await db.exec(sql);}
 const canonical=async()=>(await db.query("select (select jsonb_agg(t order by id) from project_gm_players t) players,(select jsonb_agg(t order by id) from project_gm_player_positions t) positions,(select jsonb_agg(t order by id) from project_gm_matches t) matches,(select jsonb_agg(t order by id) from project_gm_squad_memberships t) memberships,(select content_sha256 from project_gm_fixture_import_runs) hash")).rows;
 const baseline=await canonical();assert.equal(baseline[0].players.length,30);assert.equal(baseline[0].positions.length,30);assert.equal(baseline[0].matches.length,17);assert.equal(baseline[0].hash,'9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607');
 const users=['00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003'];
 for(let i=0;i<3;i++){await db.query('insert into auth.users values($1)',[users[i]]);await db.query("insert into project_gm_users(auth_user_id,display_name) values($1,'SYNTHETIC LOCAL')",[users[i]]);if(i<2){await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values($1,$2,'CLB_POLICE_TERO','active')",['TEST17_'+i,users[i]]);for(const role of i?['ROLE_TRAINING_EDITOR_V1','ROLE_FOOTBALL_OPERATIONS_EDITOR_V1']:['ROLE_TRAINING_READER_V1','ROLE_FOOTBALL_OPERATIONS_READER_V1'])await db.query('insert into project_gm_role_assignments values($1,$2)',['TEST17_'+i,role]);}}
 const as=async(i,fn)=>{await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[users[i]]);try{return await fn();}finally{await db.exec('reset role');}};
 const state=()=>db.query("select project_gm_training_context('CLB_POLICE_TERO','SEA_2026_27') value");
 const save=(kind,content,record=null,club='CLB_POLICE_TERO')=>db.query('select project_gm_save_training_record($1,$2,$3) value',[club,'SEA_2026_27',JSON.stringify({kind,content,id:record?.id??null,expectedRevision:record?.revision??null})]);
 const content={title:'SYNTHETIC LOCAL SESSION',date:'2026-09-11',startTime:'09:00',endTime:'10:00',location:'Synthetic',notes:'Not medical data',status:'PLANNED',matchId:'MCH_ENG008_001',type:'MATCH_PREP',objective:'Synthetic',intensity:'UNKNOWN',references:[],blocks:[{title:'Synthetic block',type:'Tactical',durationMinutes:20,objective:'Synthetic',notes:'',phase:'IN_POSSESSION'},{title:'Synthetic recovery',type:'Recovery',durationMinutes:10,objective:'Synthetic',notes:'',phase:null}],participation:[{playerId:'PLY_000001',planned:'FULL',actual:'UNKNOWN',notes:''}]};
 const initial=(await as(0,state)).rows[0].value;assert.equal(initial.players.length,30);assert.equal(initial.matches.length,17);assert.equal(initial.sessions.length,0);assert.equal(initial.canWriteTraining,false);
 let session=(await as(1,()=>save('session',content))).rows[0].value;assert.deepEqual(session.content,content);assert.equal(session.revision,1);
 const changed={...content,status:'COMPLETED',blocks:[...content.blocks].reverse(),participation:[{playerId:'PLY_000001',planned:'FULL',actual:'MODIFIED',notes:'Synthetic non-medical note'}]};
 session=(await as(1,()=>save('session',changed,session))).rows[0].value;assert.deepEqual(session.content,changed);assert.equal(session.revision,2);
 assert.deepEqual((await as(0,state)).rows[0].value.sessions[0],session);
 const before=(await as(0,state)).rows[0].value;
 await assert.rejects(as(1,()=>save('session',content,{...session,revision:1})),e=>e.code==='PT409');
 for(const bad of [{...changed,participation:[...changed.participation,...changed.participation]},{...changed,participation:[{...changed.participation[0],playerId:'PLY_999999'}]},{...changed,blocks:[{...changed.blocks[0],durationMinutes:100}]},{...changed,medicalDiagnosis:'Fake'}])await assert.rejects(as(1,()=>save('session',bad,session)));
 assert.deepEqual((await as(0,state)).rows[0].value,before);
 await assert.rejects(as(0,()=>save('session',content)),e=>e.code==='42501');await assert.rejects(as(2,state),e=>e.code==='42501');await assert.rejects(as(1,()=>save('session',content,null,'CLB_ENG008_001')),e=>e.code==='42501');
 assert.equal((await as(2,()=>db.query('select * from project_gm_training_sessions_v1'))).rows.length,0);
 await as(1,()=>assert.rejects(db.exec('update project_gm_training_sessions set revision=99')));
 await db.exec('set role anon');await assert.rejects(state());await db.exec('reset role');
 const ops={title:'SYNTHETIC LOCAL TRAVEL',date:'2026-09-11',startTime:'12:00',endTime:null,location:'',notes:'Schedule only',status:'PLANNED',matchId:null,type:'TRAVEL'};
 let op=(await as(1,()=>save('operation',ops))).rows[0].value;op=(await as(1,()=>save('operation',{...ops,status:'CANCELLED'},op))).rows[0].value;await assert.rejects(as(1,()=>save('operation',ops,{...op,revision:1})),e=>e.code==='PT409');
 // Independent source title/revision snapshots. Local data only.
 await db.query("insert into project_gm_tactics(id,club_id,season_id,name,revision,is_active,is_default,created_by,updated_by) values('TAC_TEST17','CLB_POLICE_TERO','SEA_2026_27','SYNTHETIC MASTER',1,true,false,$1,$1)",[users[1]]);
 const linked={...content,references:[{kind:'MASTER_TACTIC',id:'TAC_TEST17',revision:1}]};
 await assert.rejects(as(1,()=>save('session',linked)),e=>e.code==='42501');
 await db.exec("insert into project_gm_role_assignments values('TEST17_1','ROLE_TACTICS_READER_V1')");
 let linkedSession=(await as(1,()=>save('session',linked))).rows[0].value;assert.equal(linkedSession.reference_snapshots[0].title,'SYNTHETIC MASTER');
 await db.exec("update project_gm_tactics set name='SYNTHETIC LATER',revision=2 where id='TAC_TEST17'");
 linkedSession=(await as(1,()=>save('session',{...linked,status:'COMPLETED'},linkedSession))).rows[0].value;assert.equal(linkedSession.reference_snapshots[0].title,'SYNTHETIC MASTER');
 await assert.rejects(as(1,()=>save('session',{...linked,status:'COMPLETED',references:[{...linked.references[0],revision:2}]},linkedSession)),e=>e.code==='PT409');
 await assert.rejects(as(1,()=>save('session',linked)),e=>e.code==='PT409');
 // Other reference types preserve only explicit metadata; source domains remain independent.
 await db.query("insert into project_gm_fixture_tactical_plans(id,match_id,club_id,season_id,name,created_by,updated_by) values('FPL_TEST17','MCH_ENG008_001','CLB_POLICE_TERO','SEA_2026_27','SYNTHETIC PLAN',$1,$1)",[users[1]]);
 const opponent=(await db.query("select case when home_club_id='CLB_POLICE_TERO' then away_club_id else home_club_id end id from project_gm_matches where id='MCH_ENG008_001'")).rows[0].id;
 const reportId=(await db.query("insert into project_gm_opponent_reports(owner_club_id,opponent_club_id,season_id,match_id,revision,content,updated_by) values('CLB_POLICE_TERO',$1,'SEA_2026_27','MCH_ENG008_001',1,'{\"evidence\":[],\"conclusions\":[]}', $2) returning id",[opponent,users[1]])).rows[0].id;
 const refs=[{kind:'FIXTURE_PLAN',id:'FPL_TEST17',revision:1},{kind:'OPPONENT_REPORT',id:reportId,revision:1}];
 await assert.rejects(as(1,()=>save('session',{...content,references:refs})),e=>e.code==='42501');
 await db.exec("insert into project_gm_role_assignments values('TEST17_1','ROLE_MATCH_PREP_READER_V1'),('TEST17_1','ROLE_OPPONENT_READER_V1')");
 const fixtureSession=(await as(1,()=>save('session',{...content,references:refs}))).rows[0].value;
 assert.equal(fixtureSession.reference_snapshots.length,2);
 await assert.rejects(as(1,()=>save('session',{...content,matchId:'MCH_ENG008_002',references:refs})),e=>e.code==='42501');
 await db.exec("update project_gm_fixture_tactical_plans set name='SYNTHETIC LATER PLAN',revision=2 where id='FPL_TEST17'");
 await db.query("update project_gm_opponent_reports set revision=2 where id=$1",[reportId]);
 assert.deepEqual((await as(0,state)).rows[0].value.sessions.find(s=>s.id===fixtureSession.id).reference_snapshots,fixtureSession.reference_snapshots);
 await assert.rejects(as(1,()=>save('session',{...content,references:refs})),e=>e.code==='PT409');
 const beforeSource=(await db.query("select name,revision from project_gm_fixture_tactical_plans where id='FPL_TEST17'")).rows;
 await as(1,()=>save('session',{...content,notes:'Synthetic session edit',references:refs},fixtureSession));
 assert.deepEqual((await db.query("select name,revision from project_gm_fixture_tactical_plans where id='FPL_TEST17'")).rows,beforeSource);
 assert.deepEqual(await canonical(),baseline);
 const rollback=await readFile(new URL('rollback/20260911090415_eng017_training_football_operations.rollback.sql',root),'utf8');
 await assert.rejects(db.exec(rollback),/Retained ENG017 data/);await db.exec('rollback');
 await db.exec('delete from project_gm_training_sessions;delete from project_gm_football_operations_events');
 assert.equal((await db.query('select * from project_gm_training_session_blocks')).rows.length,0);assert.equal((await db.query('select * from project_gm_training_participation')).rows.length,0);
 await assert.rejects(db.exec(rollback),/Retained ENG017 assignments/);await db.exec('rollback');
 await db.exec("delete from project_gm_role_assignments where membership_id in ('TEST17_0','TEST17_1')");
 await db.exec(rollback);assert.deepEqual(await canonical(),baseline);
 }finally{await db.close();}
});
