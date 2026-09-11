import test from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
const root=new URL('../../supabase/',import.meta.url);
test('ENG016 canonical discovery, workflow, evidence snapshots, PT409, RLS and no signing',async()=>{
 const db=new PGlite();try{
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key,name text,bucket_id text references storage.buckets(id));create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;");
 const files=(await readdir(new URL('migrations/',root))).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();for(const f of files){const sql=await readFile(new URL('migrations/'+f,root),'utf8');assert.ok(!sql.includes('\r'));await db.exec(sql);}
 assert.equal(files.length,18);assert.equal(files.filter(f=>f.includes('eng016')).length,1);
 const canonical=async()=>(await db.query("select (select jsonb_agg(t order by id) from project_gm_players t) players,(select jsonb_agg(t order by id) from project_gm_player_positions t) positions,(select jsonb_agg(t order by id) from project_gm_matches t) matches,(select jsonb_agg(t order by id) from project_gm_squad_memberships t) memberships,(select content_sha256 from project_gm_fixture_import_runs) hash")).rows;
 const baseline=await canonical();const users=['00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003'];
 for(let i=0;i<3;i++){await db.query('insert into auth.users values($1)',[users[i]]);await db.query("insert into project_gm_users(auth_user_id,display_name) values($1,'SYNTHETIC LOCAL')",[users[i]]);if(i<2){await db.query("insert into project_gm_club_memberships(id,auth_user_id,club_id,status) values($1,$2,'CLB_POLICE_TERO','active')",['TEST16_'+i,users[i]]);for(const role of i?['ROLE_SCOUTING_EDITOR_V1','ROLE_RECRUITMENT_EDITOR_V1']:['ROLE_SCOUTING_READER_V1','ROLE_RECRUITMENT_READER_V1'])await db.query('insert into project_gm_role_assignments values($1,$2)',['TEST16_'+i,role]);}}
 const as=async(i,fn)=>{await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[users[i]]);try{return await fn();}finally{await db.exec('reset role');}};
 const save=(kind,content,record=null,playerId='PLY_000001',club='CLB_POLICE_TERO')=>db.query('select project_gm_save_scouting_record($1,$2,$3) value',[club,'SEA_2026_27',JSON.stringify({kind,content,id:record?.id??null,expectedRevision:record?.revision??null,playerId})]);
 const state=()=>db.query("select project_gm_scouting_context('CLB_POLICE_TERO','SEA_2026_27') value");
 const initial=(await as(0,state)).rows[0].value;assert.equal(initial.players.length,30);assert.equal(initial.records.report.length,0);assert.ok(initial.players.some(p=>p.positions.some(x=>x.code===null)));
 const w={priority:'MEDIUM',status:'WATCHING',reason:'SYNTHETIC LOCAL',nextDate:null};let watch=(await as(1,()=>save('watchlist',w))).rows[0].value;assert.equal(watch.updated_by,users[1]);assert.ok(watch.updated_at);
 await assert.rejects(as(0,()=>save('watchlist',w)),e=>e.code==='42501');await assert.rejects(as(2,state),e=>e.code==='42501');await assert.rejects(as(1,()=>save('watchlist',w,null,'PLY_000001','CLB_ENG008_001')),e=>e.code==='42501');
 watch=(await as(1,()=>save('watchlist',{...w,priority:'HIGH',status:'SHORTLISTED'},watch))).rows[0].value;watch=(await as(1,()=>save('watchlist',{...w,status:'CLOSED'},watch))).rows[0].value;
 const o={type:'Video',observedAt:'2026-09-10',notes:'SYNTHETIC LOCAL ONLY',reference:'https://example.com/approved-reference',confidence:'Unknown'};let obs=(await as(1,()=>save('observation',o))).rows[0].value;
 const c={recommendation:'SHORTLIST',confidence:'Low',strengths:'SYNTHETIC LOCAL ONLY',evidence:[{id:obs.id,revision:1}],ratings:[{domain:'Technical',aspect:'Passing',value:3,evidenceIds:[obs.id]},{domain:'Fit',aspect:'Readiness',value:null,evidenceIds:[]}]};let report=(await as(1,()=>save('report',c))).rows[0].value;assert.deepEqual(report.provenance[0].content,o);
 obs=(await as(1,()=>save('observation',{...o,notes:'SYNTHETIC UPDATED'},obs))).rows[0].value;
 assert.deepEqual((await db.query('select provenance from project_gm_scouting_reports')).rows[0].provenance[0].content,o);
 await assert.rejects(as(1,()=>save('report',c,report)),e=>e.code==='PT409');
 const updated={...c,evidence:[{id:obs.id,revision:2}]};report=(await as(1,()=>save('report',updated,report))).rows[0].value;
 const rows=async()=>(await as(1,state)).rows[0].value.records;const before=await rows();await assert.rejects(as(1,()=>save('report',updated,{...report,revision:1})),e=>e.code==='PT409');
 await assert.rejects(as(1,()=>save('watchlist',w)),e=>e.code==='PT409');
 await assert.rejects(as(1,()=>save('watchlist',w,{...watch,revision:1})),e=>e.code==='PT409');
 await assert.rejects(as(1,()=>save('observation',o,{...obs,revision:1})),e=>e.code==='PT409');
 for(const ratings of [[null],[{domain:'Technical',aspect:'Passing',value:3,evidenceIds:[null]}],[{domain:'Technical',aspect:'Passing',value:3,evidenceIds:[obs.id],fakeOverall:99}]]){
  await assert.rejects(as(1,()=>save('report',{...updated,ratings},report)));
 }
 await assert.rejects(as(1,()=>save('report',{...updated,ratings:[{domain:'Technical',aspect:'Passing',value:9,evidenceIds:[obs.id]}]},report)));await assert.rejects(as(1,()=>save('report',updated,null,'PLY_000002')));assert.deepEqual(await rows(),before);
 let content={priority:'HIGH',stage:'IDENTIFIED',reason:'SYNTHETIC LOCAL',nextAction:'Review',decision:'',reports:[{id:report.id,revision:report.revision}]};let rc=(await as(1,()=>save('case',content))).rows[0].value;
 await assert.rejects(as(1,()=>save('case',{...content,stage:'AGREED',decision:'Synthetic'},rc)));
 for(const stage of ['MONITORING','SCOUTING','SHORTLISTED','PRIORITY','CONTACT','NEGOTIATION','AGREED','CLOSED']){content={...content,stage,decision:'SYNTHETIC HANDOFF ONLY'};rc=(await as(1,()=>save('case',content,rc))).rows[0].value;}
 assert.equal(rc.history.length,9);await assert.rejects(as(1,()=>save('case',{...content,stage:'IDENTIFIED'},rc)));
 const caseSnapshot=structuredClone(rc.provenance);
 await assert.rejects(as(1,()=>save('case',content,{...rc,revision:1})),e=>e.code==='PT409');
 report=(await as(1,()=>save('report',{...updated,strengths:'SYNTHETIC LATER REPORT'},report))).rows[0].value;
 assert.deepEqual((await db.query('select provenance from project_gm_recruitment_cases where id=$1',[rc.id])).rows[0].provenance,caseSnapshot);
 await as(1,()=>assert.rejects(db.exec('update project_gm_recruitment_cases set revision=99')));assert.equal((await as(2,()=>db.query('select * from project_gm_scouting_reports'))).rows.length,0);
 await db.exec('set role anon');await assert.rejects(state());await db.exec('reset role');assert.deepEqual(await canonical(),baseline);assert.equal(baseline[0].players.length,30);assert.equal(baseline[0].positions.length,30);assert.equal(baseline[0].matches.length,17);
 const rollback=await readFile(new URL('rollback/20260910151204_eng016_scouting_recruitment.rollback.sql',root),'utf8');await assert.rejects(db.exec(rollback),/Retained ENG016/);await db.exec('rollback');
 // Destructive fixtures only inside this disposable local database, never hosted.
 await db.exec('delete from project_gm_recruitment_cases;delete from project_gm_scouting_reports;delete from project_gm_scouting_observations;delete from project_gm_scouting_watchlist;');
 await assert.rejects(db.exec(rollback),/Retained ENG016 assignments/);await db.exec('rollback');
 await db.exec("delete from project_gm_role_assignments where membership_id in ('TEST16_0','TEST16_1');");await db.exec(rollback);assert.deepEqual(await canonical(),baseline);
 }finally{await db.close();}
});
