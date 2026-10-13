// Hosted VALIDATION only, single transaction, unconditional ROLLBACK.
// Synthetic cases never become published football facts outside this session.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {publishCompetitionEvent,reconcileCompetitionEvent} from '../application/competition-event-writer.server.mjs';
import {publishPublicMatch} from '../application/public-match-writer.server.mjs';
import {committedMatch35Identities} from '../application/committed-match35-identities.mjs';

const migration=readFileSync(new URL('../supabase/migrations/20260929160721_pipe03_competition_event_boundary.sql',import.meta.url),'utf8');
const rollback=readFileSync(new URL('../supabase/rollback/20260929160721_pipe03_competition_event_boundary.rollback.sql',import.meta.url),'utf8');
const c=createValidationClient();
const contender=createValidationClient();
const checks=[];
let snapshotSql;
async function denied(sql,args,code='42501') {
  await c.query('SAVEPOINT rejected_case');
  let failure;
  try {await c.query(sql,args);} catch(e) {failure=e;}
  await c.query('ROLLBACK TO SAVEPOINT rejected_case');
  await c.query('RELEASE SAVEPOINT rejected_case');
  assert.equal(failure?.code,code,`Expected SQLSTATE ${code}`);
}
async function count(table) {return Number((await c.query(`select count(*) n from public.${table}`)).rows[0].n);}
async function asUser(id) {
  await c.query('RESET ROLE');
  await c.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);
  await c.query('SET LOCAL ROLE authenticated');
}
async function state() {return (await c.query(snapshotSql)).rows;}

try {
  await c.connect();
  const tables=(await c.query("select tablename from pg_tables where schemaname='public' and tablename like 'project_gm_%' order by tablename")).rows;
  const deployed=tables.some(t=>t.tablename==='project_gm_competition_events');
  if(deployed){
    const recorded=(await c.query("select md5(rtrim(replace(array_to_string(statements,E'\n'),chr(13),''),chr(10))||chr(10)) digest from supabase_migrations.schema_migrations where name='pipe03_competition_event_boundary'")).rows;
    assert.equal(recorded.length,1);
    assert.equal(recorded[0].digest,createHash('md5').update(migration).digest('hex'),'Rehearsal must match installed migration');
    for(const t of ['project_gm_edition_audiences','project_gm_competition_events','project_gm_competition_event_revisions','project_gm_event_report_links','project_gm_club_event_links'])assert.equal(await count(t),0,'This rehearsal is for the empty foundation only');
  }
  snapshotSql=tables.map(({tablename:t})=>{
    assert.match(t,/^project_gm_[a-z0-9_]+$/);
    return `select '${t}' as name,count(*)::text as count,md5(coalesce(string_agg(to_jsonb(t)::text,'|' order by to_jsonb(t)::text),'')) as digest from public.${t} t`;
  }).join(' union all ')+' order by name';
  const before=await state();
  await c.query('BEGIN');
  await c.query("SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='12s'; SET LOCAL idle_in_transaction_session_timeout='60s'");
  if(!deployed){
    await c.query(migration);
    checks.push('migration executes');
    // Empty rollback and recreation prove dependencies/rollback ordering.
    await c.query(rollback);
    await c.query(migration);
    checks.push('empty rollback and recreation');
  }else checks.push('installed empty foundation matches reviewed migration');
  const fixture=(await c.query("select * from public.project_gm_matches where club_scope_id='CLB_POLICE_TERO' order by id limit 1")).rows[0];
  assert.ok(fixture);
  const membership=(await c.query("select m.id,m.auth_user_id,m.club_id from public.project_gm_club_memberships m join public.project_gm_users u on u.auth_user_id=m.auth_user_id join public.project_gm_role_assignments a on a.membership_id=m.id join public.project_gm_role_permissions p on p.role_id=a.role_id where m.club_id=$1 and m.status='active' and u.is_active and p.permission_code='fixtures:read' and exists(select 1 from public.project_gm_role_assignments ca join public.project_gm_role_permissions cp on cp.role_id=ca.role_id where ca.membership_id=m.id and cp.permission_code='tactics:read') order by m.id limit 1",[fixture.club_scope_id])).rows[0];
  assert.ok(membership);
  const other=fixture.home_club_id===fixture.club_scope_id?fixture.away_club_id:fixture.home_club_id;
  const eventArgs=['EVT_SYNTHETIC_QC_1',fixture.competition_season_id,fixture.home_club_id,fixture.away_club_id];
  const insertEvent=`insert into public.project_gm_competition_events(id,edition_id,home_club_id,away_club_id,provider_namespace,provider_event_key,published,review_reference,evidence_sha256) values($1,$2,$3,$4,'synthetic-qc',$5,$6,'SYNTHETIC ROLLBACK ONLY',repeat('a',64))`;
  const insertRevision=`insert into public.project_gm_competition_event_revisions(event_id,revision,published,local_date,status,home_score,away_score,content_sha256,review_reference) values($1,$2,$3,'2026-09-20','FINISHED',0,3,$4,'SYNTHETIC ROLLBACK ONLY')`;
  await c.query('insert into public.project_gm_edition_audiences values($1,$2,true,$3)',[fixture.competition_season_id,fixture.club_scope_id,'SYNTHETIC ROLLBACK ONLY']);
  await c.query(insertEvent,[...eventArgs,'provider-event-1',true]);
  await c.query(insertEvent,['EVT_SYNTHETIC_QC_2',...eventArgs.slice(1),'provider-event-2',true]);
  await c.query(insertEvent,['EVT_SYNTHETIC_QC_DRAFT',...eventArgs.slice(1),'provider-draft',false]);
  await c.query(insertRevision,[eventArgs[0],1,true,'a'.repeat(64)]);
  await c.query(insertRevision,[eventArgs[0],2,false,'b'.repeat(64)]);
  await c.query(insertRevision,['EVT_SYNTHETIC_QC_DRAFT',1,true,'c'.repeat(64)]);
  const otherEdition=(await c.query('select competition_season_id,array_agg(club_id order by club_id) clubs from public.project_gm_competition_participants where competition_season_id<>$1 group by competition_season_id order by competition_season_id limit 1',[fixture.competition_season_id])).rows[0];
  assert.ok(otherEdition?.clubs.length>=2);
  await c.query(insertEvent,['EVT_SYNTHETIC_OTHER_EDITION',otherEdition.competition_season_id,otherEdition.clubs[0],otherEdition.clubs[1],'other-edition',true]);
  await c.query(`insert into public.project_gm_club_event_links values($1,$2,$3,$4,$5,$6,'SYNTHETIC ROLLBACK ONLY')`,[fixture.id,fixture.club_scope_id,...eventArgs]);
  const reportRef=JSON.stringify(['synthetic-qc','2026/27',2,99999]);
  await c.query(`insert into public.project_gm_public_match_revisions(source_reference,revision,reader_club_id,published,report_hash,report,review_reference) values($1,1,$2,true,repeat('f',64),$3::jsonb,'SYNTHETIC ROLLBACK ONLY')`,[reportRef,fixture.club_scope_id,JSON.stringify({date:'2026-09-20',home:'SYNTHETIC HOME',away:'SYNTHETIC AWAY',homeScore:0,awayScore:3})]);
  await c.query(`insert into public.project_gm_event_report_links values($1,1,$2,1,'SYNTHETIC ROLLBACK ONLY')`,[reportRef,eventArgs[0]]);
  checks.push('same pair supports separate provider events');
  await denied(insertEvent,['EVT_SYNTHETIC_QC_DUP',...eventArgs.slice(1),'provider-event-1',true],'23505');
  await denied(insertEvent,['EVT_SYNTHETIC_QC_BAD',fixture.competition_season_id,fixture.home_club_id,fixture.home_club_id,'bad',true],'23514');
  await denied(insertEvent,['EVT_SYNTHETIC_QC_BAD',fixture.competition_season_id,fixture.home_club_id,'CLB_UNKNOWN_QC','bad',true],'23503');
  await denied('update public.project_gm_competition_events set provider_event_key=$1 where id=$2',['reassigned-key',eventArgs[0]],'23514');
  await denied(insertRevision,[eventArgs[0],3,true,'d'.repeat(64)],'23505');
  await denied("update public.project_gm_competition_event_revisions set home_score=99 where event_id=$1 and revision=1",[eventArgs[0]],'23514');
  await denied("insert into public.project_gm_competition_event_revisions(event_id,revision,status,home_score,away_score,content_sha256,review_reference) values($1,4,'FINISHED',null,null,repeat('e',64),'QC')",[eventArgs[0]],'23514');
  await denied("insert into public.project_gm_competition_event_revisions(event_id,revision,status,local_date,kickoff_at,content_sha256,review_reference) values($1,4,'SCHEDULED','2026-09-20','2026-09-21T14:00:00Z',repeat('e',64),'QC')",[eventArgs[0]],'23514');
  await denied("update public.project_gm_club_event_links set club_id=$1 where match_id=$2",[other,fixture.id],'23503');
  await denied("update public.project_gm_club_event_links set home_club_id=away_club_id,away_club_id=home_club_id where match_id=$1",[fixture.id],'23503');
  await denied(rollback,[],'23514');
  checks.push('identity, participant, revision, score, date and private-link constraints; populated rollback refused');

  const protectedTables=['project_gm_edition_audiences','project_gm_competition_events','project_gm_competition_event_revisions','project_gm_event_report_links','project_gm_club_event_links'];
  for(const table of protectedTables) {
    const p=(await c.query("select relrowsecurity,has_table_privilege('anon',oid,'SELECT') anon_read,has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') client_write from pg_class where oid=$1::regclass",['public.'+table])).rows[0];
    assert.ok(p.relrowsecurity&&!p.anon_read&&!p.client_write);
  }
  await c.query('SET LOCAL ROLE anon');
  for(const table of protectedTables) await denied(`select * from public.${table}`);
  checks.push('RLS/grants audited on five tables; anonymous denied');
  await asUser('00000000-0000-4000-8000-000000000000');
  for(const table of protectedTables) assert.equal(await count(table),0);
  checks.push('authenticated non-member sees zero');
  await asUser(membership.auth_user_id);
  assert.equal(await count('project_gm_competition_events'),2);
  assert.equal(await count('project_gm_competition_event_revisions'),1);
  assert.equal(await count('project_gm_club_event_links'),1);
  assert.ok(await count('project_gm_matches')>0,'owner read must be non-vacuous before testing foreign denial');
  assert.ok(await count('project_gm_coaching_documents')>0,'owner must see actual saved coaching plans before foreign denial');
  assert.equal(await count('project_gm_event_report_links'),1);
  for(const table of protectedTables) {
    await denied(`delete from public.${table}`);
    await denied(`insert into public.${table} default values`);
  }
  await denied("update public.project_gm_edition_audiences set active=true");
  checks.push('authorized reads; draft and obsolete revisions hidden; client writes denied');
  await c.query('RESET ROLE');
  await c.query('update public.project_gm_users set is_active=false where auth_user_id=$1',[membership.auth_user_id]);
  await asUser(membership.auth_user_id);
  for(const table of protectedTables)assert.equal(await count(table),0);
  await c.query('RESET ROLE');
  await c.query('update public.project_gm_users set is_active=true where auth_user_id=$1',[membership.auth_user_id]);
  checks.push('inactive user denied even with active membership and edition grant');
  await c.query('update public.project_gm_competition_event_revisions set published=false where event_id=$1 and revision=1',[eventArgs[0]]);
  await c.query('update public.project_gm_competition_event_revisions set published=true where event_id=$1 and revision=2',[eventArgs[0]]);
  await asUser(membership.auth_user_id);
  assert.deepEqual((await c.query('select revision from public.project_gm_competition_event_revisions')).rows,[{revision:2}]);
  assert.equal(await count('project_gm_event_report_links'),0,'old event revision cannot expose a current report link');
  checks.push('correction exposes one current revision');
  await c.query('RESET ROLE');
  await c.query('update public.project_gm_edition_audiences set active=false');
  await asUser(membership.auth_user_id);
  assert.equal(await count('project_gm_competition_events'),0);
  assert.equal(await count('project_gm_competition_event_revisions'),0);
  checks.push('revoked edition audience hides facts immediately');
  await c.query('RESET ROLE');
  await c.query('update public.project_gm_edition_audiences set active=true');
  await c.query("update public.project_gm_club_memberships set status='inactive' where auth_user_id=$1",[membership.auth_user_id]);
  await asUser(membership.auth_user_id);
  for(const table of protectedTables) assert.equal(await count(table),0);
  checks.push('revoked membership hides facts and private link');
  await c.query('RESET ROLE');
  // Reuse a validation membership only inside this transaction; no Auth writes.
  await c.query("update public.project_gm_club_memberships set status='active',club_id=$1 where id=$2",[other,membership.id]);
  await c.query('insert into public.project_gm_edition_audiences values($1,$2,true,$3)',[fixture.competition_season_id,other,'SYNTHETIC ROLLBACK ONLY']);
  await asUser(membership.auth_user_id);
  assert.equal(await count('project_gm_competition_events'),2);
  assert.equal(await count('project_gm_competition_event_revisions'),1);
  assert.equal(await count('project_gm_club_event_links'),0);
  assert.equal(await count('project_gm_matches'),0);
  assert.equal(await count('project_gm_fixture_tactical_plans'),0);
  assert.equal(await count('project_gm_coaching_documents'),0);
  assert.equal(await count('project_gm_event_report_links'),0);
  assert.equal(await count('project_gm_public_match_revisions'),0,'edition grant does not widen pilot report audience');
  assert.equal(Number((await c.query('select count(*) n from public.project_gm_competition_events e join public.project_gm_club_event_links l on l.event_id=e.id')).rows[0].n),0);
  checks.push('workspace B shares event without private fixtures/plans/links from A, including join');
  await c.query('RESET ROLE');

  // Exercise the real writer while retaining the single outer rollback.
  const nested={async query(sql,args){
    if(sql==='BEGIN')return c.query('SAVEPOINT event_writer');
    if(sql==='COMMIT')return c.query('RELEASE SAVEPOINT event_writer');
    if(sql==='ROLLBACK'){await c.query('ROLLBACK TO SAVEPOINT event_writer');return c.query('RELEASE SAVEPOINT event_writer');}
    return c.query(sql,args);
  }};
  const input={event:{id:'EVT_SYNTHETIC_WRITER',editionId:fixture.competition_season_id,providerNamespace:'synthetic-qc',providerEventKey:'writer-only',homeClubId:fixture.home_club_id,awayClubId:fixture.away_club_id,reviewReference:'SYNTHETIC ROLLBACK ONLY',evidenceSha256:'d'.repeat(64)},facts:{localDate:'2026-09-20',kickoffAt:'2026-09-20T19:00:00+07:00',venueName:null,status:'SCHEDULED',homeScore:null,awayScore:null},reviewReference:'SYNTHETIC ROLLBACK ONLY',expectedRevision:0,expectedHash:null};
  for(const failAt of [1,2]){
    let inserts=0;
    const injected={async query(sql,args){const result=await nested.query(sql,args);if(sql.startsWith('INSERT INTO')&&++inserts===failAt)throw Error('SYNTHETIC_FAILURE');return result;}};
    await assert.rejects(publishCompetitionEvent(injected,input,{dryRun:false}),/SYNTHETIC_FAILURE/);
    assert.equal((await c.query('select count(*) n from public.project_gm_competition_events where id=$1',[input.event.id])).rows[0].n,'0');
  }
  const dry=await publishCompetitionEvent(nested,input);
  assert.equal(dry.status,'DRY_RUN');assert.equal((await reconcileCompetitionEvent(c,dry.receipt)).status,'NOT_OBSERVED');
  const first=await publishCompetitionEvent(nested,input,{dryRun:false});
  assert.equal(first.status,'PUBLISHED');assert.equal((await reconcileCompetitionEvent(c,first.receipt)).status,'COMMITTED');
  assert.equal((await publishCompetitionEvent(nested,input,{dryRun:false})).status,'NO_CHANGE');
  await contender.connect();
  await contender.query('BEGIN');
  const lockKey='event-id:'+input.event.id;
  assert.equal((await contender.query('SELECT pg_try_advisory_xact_lock(hashtextextended($1,0)) acquired',[lockKey])).rows[0].acquired,false);
  await contender.query('ROLLBACK');
  checks.push('second database connection cannot acquire active event publication lock');
  const correction={...input,expectedRevision:1,expectedHash:first.receipt.contentHash,facts:{...input.facts,status:'POSTPONED',localDate:null,kickoffAt:null}};
  const second=await publishCompetitionEvent(nested,correction,{dryRun:false});
  assert.equal(second.status,'PUBLISHED');assert.equal(second.receipt.revision,2);
  assert.equal((await publishCompetitionEvent(nested,{...input,facts:{...input.facts,venueName:'SYNTHETIC STALE'}},{dryRun:false})).status,'CONFLICT');
  const third=await publishCompetitionEvent(nested,{...input,expectedRevision:2,expectedHash:second.receipt.contentHash},{dryRun:false});
  assert.equal(third.status,'PUBLISHED');assert.equal(third.receipt.revision,3);
  assert.equal(third.receipt.contentHash,first.receipt.contentHash);
  assert.deepEqual((await reconcileCompetitionEvent(c,first.receipt)),{status:'COMMITTED',published:false});
  checks.push('real writer: failure at both inserts rolls back, dry-run, replay zero, correction, stale conflict, return to older facts as revision 3, historical reconciliation');
  // Deliberately synthetic link, visible only inside this rollback transaction.
  // Prove both standalone writers reject corrections once a report is linked.
  const pilotReference=JSON.stringify(['thaileague','2026/27',226,35]);
  const pilot=(await c.query('select * from public.project_gm_public_match_revisions where source_reference=$1 and published',[pilotReference])).rows[0];
  assert.ok(pilot);
  await c.query("insert into public.project_gm_event_report_links values($1,$2,$3,3,'SYNTHETIC ROLLBACK ONLY')",[pilotReference,pilot.revision,input.event.id]);
  const pilotInput={report:pilot.report,bindings:committedMatch35Identities,expectedRevision:pilot.revision,readerClubId:pilot.reader_club_id,reviewReference:'SYNTHETIC ROLLBACK ONLY'};
  assert.equal((await publishPublicMatch(nested,pilotInput)).status,'NO_CHANGE');
  const reportBlocked=await publishPublicMatch(nested,{...pilotInput,report:{...pilot.report,venue:'SYNTHETIC CORRECTION MUST NOT WRITE'}},{dryRun:false});
  assert.deepEqual(reportBlocked.issues,['LINKED_EVENT_REQUIRES_ATOMIC_REPORT_WORKFLOW']);
  const eventBlocked=await publishCompetitionEvent(nested,{...input,expectedRevision:3,expectedHash:third.receipt.contentHash,facts:{...input.facts,venueName:'SYNTHETIC CORRECTION MUST NOT WRITE'}},{dryRun:false});
  assert.deepEqual(eventBlocked.issues,['LINKED_REPORT_REQUIRES_ATOMIC_REPORT_WORKFLOW']);
  checks.push('linked report/event corrections blocked in both standalone writers; identical report replay stays no-change');
  const uncertain={async query(sql,args){if(sql==='COMMIT'){await nested.query('ROLLBACK');throw Error('SYNTHETIC_ACK_LOSS');}return nested.query(sql,args);}};
  let receipt;
  await assert.rejects(publishCompetitionEvent(uncertain,{...input,event:{...input.event,id:'EVT_SYNTHETIC_ACK',providerEventKey:'ack-only'}},{dryRun:false}),e=>{receipt=e.receipt;return e.code==='EVENT_COMMIT_UNKNOWN';});
  assert.equal((await reconcileCompetitionEvent(c,receipt)).status,'NOT_OBSERVED');
  checks.push('uncertain commit has receipt; simulated lost acknowledgement does not claim rollback');
  await c.query('ROLLBACK');
  await contender.query('BEGIN');
  assert.equal((await contender.query('SELECT pg_try_advisory_xact_lock(hashtextextended($1,0)) acquired',[lockKey])).rows[0].acquired,true);
  await contender.query('ROLLBACK');
  assert.deepEqual(await state(),before);
  assert.equal((await c.query("select to_regclass('public.project_gm_competition_events') as t")).rows[0].t,deployed?'project_gm_competition_events':null);
  console.log(JSON.stringify({status:'ROLLBACK_REHEARSAL_PASSED',checks,checksPassed:checks.length,baselineTablesUnchanged:before.length,committed:false,syntheticRowsRetained:0},null,2));
} finally {await c.query('ROLLBACK').catch(()=>{});await contender.query('ROLLBACK').catch(()=>{});await Promise.allSettled([c.end(),contender.end()]);}
