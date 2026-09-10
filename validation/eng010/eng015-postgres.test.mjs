import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const root=new URL('../../supabase/',import.meta.url);
test('ENG015 PostgreSQL owner isolation, snapshots, atomic save, revisions, evidence and canonical preservation',async()=>{
 const db=new PGlite();try{
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key,name text,bucket_id text references storage.buckets(id));create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;");
 const files=(await readdir(new URL('migrations/',root))).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();assert.equal(files.length,17);
 for(const f of files){
  const signature=async()=>(await db.query("select p.proname,p.prosrc,p.prosecdef,p.proconfig,p.proacl,p.proowner,p.proargtypes::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by p.proname,p.oid")).rows;
  const corrective=f.includes('eng015_opponent_conflict_pt409');const before=corrective?await signature():null;
  const sql=await readFile(new URL('migrations/'+f,root),'utf8');
  assert.ok(!sql.includes('\r'),'forward CLI SQL must be LF before replay');
  if(corrective){
   const original=await readFile(new URL('migrations/20260909152338_eng015_opponent_intelligence.sql',root),'utf8');
   const rpc=original.match(/create function public\.project_gm_save_opponent_document[\s\S]*?\$\$;/)[0].replace('create function','create or replace function');
   await db.exec(rpc.replace('as $$',()=> 'as $$\n-- unexpected starting body'));
   await assert.rejects(db.exec(sql),/differs from reviewed definition/);
   await db.exec('rollback');await db.exec(rpc);
   assert.deepEqual(await signature(),before,'guard rejection must preserve the reviewed start after local fixture restoration');
  }
  await db.exec(sql);
  if(corrective){const after=await signature();assert.deepEqual(after.map(p=>({...p,prosrc:p.proname==='project_gm_save_opponent_document'?p.prosrc.replaceAll("errcode='PT409'","errcode='40001'"):p.prosrc})),before);}
 }
 const canonical=async()=>(await db.query("select (select jsonb_agg(t order by id) from project_gm_players t) players,(select jsonb_agg(t order by id) from project_gm_player_positions t) positions,(select jsonb_agg(t order by id) from project_gm_matches t) matches,(select content_sha256 from project_gm_fixture_import_runs) hash")).rows;
 const baseline=await canonical();
 const users=['00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003'];
 for(const id of users){await db.query('insert into auth.users values($1)',[id]);await db.query("insert into project_gm_users(auth_user_id,display_name) values($1,'SYNTHETIC LOCAL')",[id]);}
 for(let i=0;i<2;i++){await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values($1,$2,'CLB_POLICE_TERO','active')",['LOCAL_'+i,users[i]]);await db.query('insert into project_gm_role_assignments values($1,$2)',['LOCAL_'+i,i?'ROLE_OPPONENT_EDITOR_V1':'ROLE_OPPONENT_READER_V1']);}
 const match=(await db.query("select id,case when home_club_id='CLB_POLICE_TERO' then away_club_id else home_club_id end opponent from project_gm_matches order by id limit 1")).rows[0];
 const as=async(user,fn)=>{await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);try{return await fn();}finally{await db.exec('reset role');}};
 const blank={evidence:[],conclusions:[]};
 const save=(id,revision,content=blank,snapshot=null,club='CLB_POLICE_TERO')=>db.query('select project_gm_save_opponent_document($1,$2,$3,$4,$5) value',[club,'SEA_2026_27',match.opponent,id,JSON.stringify({expectedRevision:revision,content,snapshotKnowledgeRevision:snapshot})]);
 let knowledge=(await as(users[1],()=>save(null,null))).rows[0].value;assert.equal(knowledge.revision,1);
 const content={evidence:[{id:'E1',source:'SYNTHETIC LOCAL ONLY',observedAt:'2026-09-09',subjectType:'Club',subjectId:match.opponent,kind:'ManualObservation',classification:'INTERNAL STAFF ASSESSMENT',verification:'Unverified',confidence:'Unknown',note:'Disposable test only, no public fact.',reference:null}],conclusions:[{id:'A1',section:'Weaknesses',category:'other',classification:'ANALYSIS',text:'Disposable synthetic assessment.',evidenceIds:['E1'],playerId:null,keyRole:null}]};
 knowledge=(await as(users[1],()=>save(null,1,content))).rows[0].value;
 // Changed source is a business conflict; it must not be a serialization retry signal.
 await assert.rejects(as(users[1],()=>save(match.id,null,content,1)),e=>e.code==='PT409');
 assert.equal((await db.query('select count(*)::int n from project_gm_opponent_reports')).rows[0].n,0);
 const report=(await as(users[1],()=>save(match.id,null,content,2))).rows[0].value;assert.deepEqual(report.source_snapshot,content);
 await as(users[1],()=>save(null,2));assert.deepEqual((await db.query('select source_snapshot from project_gm_opponent_reports')).rows[0].source_snapshot,content);
 await as(users[1],()=>save(match.id,1));assert.deepEqual((await db.query('select content from project_gm_opponent_knowledge')).rows[0].content,blank);
 const documents=async()=>(await db.query('select (select jsonb_agg(t) from project_gm_opponent_knowledge t) knowledge,(select jsonb_agg(t) from project_gm_opponent_reports t) reports')).rows;
 const beforeConflicts=await documents();
 await assert.rejects(as(users[1],()=>save(null,2)),e=>e.code==='PT409');
 await assert.rejects(as(users[1],()=>save(match.id,1)),e=>e.code==='PT409');
 await assert.rejects(as(users[1],()=>save(match.id,2,content,3)),e=>e.code==='PT409');
 assert.deepEqual(await documents(),beforeConflicts);
 await assert.rejects(as(users[0],()=>save(null,3)));assert.equal((await as(users[0],()=>db.query('select * from project_gm_opponent_knowledge'))).rows.length,1);
 assert.equal((await as(users[2],()=>db.query('select * from project_gm_opponent_knowledge'))).rows.length,0);
 await assert.rejects(as(users[2],()=>save(null,null)));await assert.rejects(as(users[1],()=>save(null,null,blank,null,match.opponent)));
 const before=(await db.query('select to_jsonb(t) value from project_gm_opponent_knowledge t')).rows;
 const keyContent=structuredClone(content);keyContent.evidence[0].subjectId='CLB_POLICE_TERO';keyContent.conclusions[0]={...keyContent.conclusions[0],section:'Key Players',category:'key-threat',playerId:'PLY_000001',keyRole:'Key Threat'};
 await db.query('select project_gm_validate_opponent_content($1,$2)',[JSON.stringify(keyContent),'CLB_POLICE_TERO']); // Existing verified membership; internal synthetic classification only.
 for(const bad of [{...content,conclusions:[{...content.conclusions[0],evidenceIds:['missing']}]},{...content,evidence:[...content.evidence,...content.evidence]},{...content,conclusions:[{...content.conclusions[0],section:'Key Players',keyRole:'Key Threat',playerId:'PLY_999999'}]}])await assert.rejects(as(users[1],()=>save(null,3,bad)));
 assert.deepEqual((await db.query('select to_jsonb(t) value from project_gm_opponent_knowledge t')).rows,before);
 await as(users[1],async()=>{await assert.rejects(db.exec("update project_gm_opponent_knowledge set revision=9"));const overview=(await db.query('select project_gm_opponent_context($1,$2,$3,$4) value',['CLB_POLICE_TERO','SEA_2026_27',null,match.id])).rows[0].value;assert.equal(overview.opponentId,match.opponent);assert.deepEqual(overview.players,[]);});
 await db.exec('set role anon');await assert.rejects(db.query('select * from project_gm_opponent_reports'));await db.exec('reset role');
 assert.deepEqual(await canonical(),baseline);assert.equal(baseline[0].players.length,30);assert.equal(baseline[0].matches.length,17);
 const rollback=await readFile(new URL('rollback/20260909152338_eng015_opponent_intelligence.rollback.sql',root),'utf8');await assert.rejects(db.exec(rollback));await db.exec('rollback');
 // Cleanup is exclusively inside this disposable in-memory database, never hosted.
 await db.exec("delete from project_gm_opponent_reports;delete from project_gm_opponent_knowledge;delete from project_gm_role_assignments where membership_id in ('LOCAL_0','LOCAL_1');");
 await db.exec(rollback);assert.equal((await db.query("select to_regclass('public.project_gm_opponent_knowledge') as relation")).rows[0].relation,null);assert.deepEqual(await canonical(),baseline);
 }finally{await db.close();}
});
