// Validation only. Every writer COMMIT is a savepoint release inside an outer
// unconditional rollback. Synthetic event identifiers are never retained.
import assert from 'node:assert/strict';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {publishCombinedMatch,reconcileCombinedMatch} from '../application/combined-match-writer.server.mjs';
import {committedMatch35Identities as bindings} from '../application/committed-match35-identities.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {enrichPublicMatch} from '../application/public-match-enrichment-writer.server.mjs';
const c=createValidationClient(),observer=createValidationClient(),checks=[];
let snapshotSql,before;
const state=async()=> (await c.query(snapshotSql)).rows;
const nested={async query(sql,args){
  if(sql==='BEGIN'||sql==='BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')return c.query('SAVEPOINT combined_writer');
  if(sql==='COMMIT')return c.query('RELEASE SAVEPOINT combined_writer');
  if(sql==='ROLLBACK'){await c.query('ROLLBACK TO SAVEPOINT combined_writer');return c.query('RELEASE SAVEPOINT combined_writer');}
  return c.query(sql,args);
}};
try{
  await c.connect();await observer.connect();
  const tables=(await c.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'project_gm_%' ORDER BY tablename")).rows;
  snapshotSql=tables.map(({tablename:t})=>{assert.match(t,/^project_gm_[a-z0-9_]+$/);return `SELECT '${t}' name,count(*)::text count,md5(coalesce(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) digest FROM public.${t} t`;}).join(' UNION ALL ')+' ORDER BY name';
  before=await state();
  for(const table of ['project_gm_competition_events','project_gm_competition_event_revisions','project_gm_event_report_links','project_gm_edition_audiences','project_gm_club_event_links'])assert.equal(before.find(v=>v.name===table)?.count,'0','Empty-foundation rehearsal only');
  const reference=JSON.stringify(['thaileague','2026/27',226,35]);
  const row=(await c.query('SELECT * FROM public.project_gm_public_match_revisions WHERE source_reference=$1 AND published',[reference])).rows[0];assert.ok(row);
  const oldPerformances=(await c.query('SELECT player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2 ORDER BY player_id',[reference,row.revision])).rows;
  assert.equal(oldPerformances.length,45);
  // Test-only selection of known participants; not a production name resolver.
  const clubs=(await c.query('SELECT id,name FROM public.project_gm_clubs WHERE name=ANY($1::text[])',[['Pattaya United','Phrae United']])).rows;
  assert.equal(clubs.length,2);
  const home=clubs.find(v=>v.name==='Pattaya United').id,away=clubs.find(v=>v.name==='Phrae United').id;
  const editions=(await c.query('SELECT a.competition_season_id FROM public.project_gm_competition_participants a JOIN public.project_gm_competition_participants b USING(competition_season_id) JOIN public.project_gm_competition_edition_details d ON d.edition_id=a.competition_season_id JOIN public.project_gm_football_seasons s ON s.id=d.football_season_id WHERE a.club_id=$1 AND b.club_id=$2 AND s.label=$3',[home,away,row.report.season])).rows;
  assert.equal(editions.length,1);
  const event={id:'EVT_SYNTHETIC_COMBINED_35',editionId:editions[0].competition_season_id,providerNamespace:'synthetic-rollback-only',providerEventKey:'combined-test-35',homeClubId:home,awayClubId:away,reviewReference:'SYNTHETIC ROLLBACK ONLY',evidenceSha256:'a'.repeat(64)};
  const input={eventPublication:{event,facts:{localDate:row.report.date,kickoffAt:new Date(`${row.report.date}T${row.report.kickoff}:00+07:00`).toISOString(),venueName:row.report.venue,status:'FINISHED',homeScore:row.report.homeScore,awayScore:row.report.awayScore},reviewReference:'SYNTHETIC ROLLBACK ONLY',expectedRevision:0,expectedHash:null},
    reportPublication:{report:row.report,bindings,readerClubId:row.reader_club_id,reviewReference:'SYNTHETIC ROLLBACK ONLY',expectedRevision:row.revision,expectedHash:row.report_hash},
    mapping:{sourceReference:reference,eventId:event.id,editionId:event.editionId,homeClubId:home,awayClubId:away,reportHome:row.report.home,reportAway:row.report.away,reviewReference:'SYNTHETIC ROLLBACK ONLY',evidenceSha256:'b'.repeat(64)}};
  await c.query('BEGIN');await c.query("SET LOCAL idle_in_transaction_session_timeout='60s'");
  const initial=await state();
  const dry=await publishCombinedMatch(nested,input);assert.equal(dry.status,'DRY_RUN',JSON.stringify(dry));assert.deepEqual(await state(),initial);
  checks.push('default dry-run leaves all tables unchanged');
  for(const n of [1,2,3]){
    let writes=0;const fail={async query(sql,args){const result=await nested.query(sql,args);if(/^(INSERT|UPDATE)/.test(sql)&&++writes===n)throw Error('INJECTED_WRITE_FAILURE');return result;}};
    await assert.rejects(publishCombinedMatch(fail,input,{dryRun:false}),/INJECTED_WRITE_FAILURE/);assert.deepEqual(await state(),initial);
  }
  checks.push('failure after each attachment write rolls back all components');
  await c.query('SAVEPOINT uncertain_ack');
  let receipt;
  const uncertain={async query(sql,args){const result=await nested.query(sql,args);if(sql==='COMMIT')throw Error('INJECTED_ACK_LOSS');return result;}};
  await assert.rejects(publishCombinedMatch(uncertain,input,{dryRun:false}),e=>{receipt=e.receipt;return e.code==='COMBINED_COMMIT_UNKNOWN';});
  assert.equal((await reconcileCombinedMatch(nested,receipt)).status,'COMMITTED');
  await c.query('ROLLBACK TO SAVEPOINT uncertain_ack');await c.query('RELEASE SAVEPOINT uncertain_ack');
  assert.deepEqual(await state(),initial);
  checks.push('simulated lost acknowledgement retains a complete verifiable receipt');
  const attached=await publishCombinedMatch(nested,input,{dryRun:false});assert.equal(attached.status,'PUBLISHED',JSON.stringify(attached));
  assert.equal(attached.receipt.performanceCount,45);
  assert.deepEqual((await c.query('SELECT player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2 ORDER BY player_id',[reference,row.revision])).rows,oldPerformances);
  assert.equal((await reconcileCombinedMatch(nested,attached.receipt)).status,'COMMITTED');
  const attachedState=await state();assert.equal((await publishCombinedMatch(nested,input,{dryRun:false})).status,'NO_CHANGE');assert.deepEqual(await state(),attachedState);
  checks.push('attach preserves all 45 exact JSON rows; identical replay writes nothing');
  assert.equal((await observer.query('SELECT count(*)::int n FROM public.project_gm_competition_events WHERE id=$1',[event.id])).rows[0].n,0);
  await observer.query('BEGIN');await observer.query("SET LOCAL lock_timeout='300ms'");
  await assert.rejects(observer.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE'),e=>e.code==='55P03');await observer.query('ROLLBACK');
  checks.push('second connection cannot see uncommitted event or acquire writer lock');
  const corrected=structuredClone(input);corrected.reportPublication.report.events.find(e=>e.type==='goal').player=7;
  corrected.eventPublication.expectedRevision=attached.receipt.eventRevision;corrected.eventPublication.expectedHash=attached.receipt.eventHash;
  for(const part of ['eventPublication','reportPublication']){
    const stale=structuredClone(corrected);stale[part].expectedRevision=0;stale[part].expectedHash=null;
    assert.equal((await publishCombinedMatch(nested,stale,{dryRun:false})).status,'CONFLICT');assert.deepEqual(await state(),attachedState);
  }
  for(const n of [1,2,3,4,5,27,49,50]){
    let writes=0;const fail={async query(sql,args){const result=await nested.query(sql,args);if(/^(INSERT|UPDATE)/.test(sql)&&++writes===n)throw Error('INJECTED_CORRECTION_FAILURE');return result;}};
    await assert.rejects(publishCombinedMatch(fail,corrected,{dryRun:false}),/INJECTED_CORRECTION_FAILURE/);assert.deepEqual(await state(),attachedState);
  }
  checks.push('one-sided stale tokens and failures through final correction link leave no partial revision');
  const result=await publishCombinedMatch(nested,corrected,{dryRun:false});assert.equal(result.status,'PUBLISHED');
  assert.equal(result.receipt.eventRevision,2);assert.equal(result.receipt.reportRevision,row.revision+1);assert.equal(result.receipt.performanceCount,45);
  assert.equal((await reconcileCombinedMatch(nested,result.receipt)).status,'COMMITTED');
  assert.equal((await reconcileCombinedMatch(nested,attached.receipt)).status,'COMMITTED');
  checks.push('report-only correction advances both sides; old and new exact receipts reconcile');
  await c.query('SAVEPOINT permission_check');
  const member=(await c.query("SELECT m.auth_user_id FROM public.project_gm_club_memberships m JOIN public.project_gm_users u ON u.auth_user_id=m.auth_user_id JOIN public.project_gm_role_assignments a ON a.membership_id=m.id JOIN public.project_gm_role_permissions p ON p.role_id=a.role_id WHERE m.club_id=$1 AND m.status='active' AND u.is_active AND p.permission_code='fixtures:read' LIMIT 1",[row.reader_club_id])).rows[0];assert.ok(member);
  await c.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[member.auth_user_id]);await c.query('SET LOCAL ROLE authenticated');
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_revisions WHERE source_reference=$1 AND published',[reference])).rows[0].n,1);
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_competition_events WHERE id=$1',[event.id])).rows[0].n,0);
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_event_report_links WHERE event_id=$1',[event.id])).rows[0].n,0);
  await c.query('RESET ROLE');await c.query("SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true)");await c.query('SET LOCAL ROLE authenticated');
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_revisions WHERE source_reference=$1',[reference])).rows[0].n,0);
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_performances WHERE source_reference=$1',[reference])).rows[0].n,0);
  await c.query('ROLLBACK TO SAVEPOINT permission_check');await c.query('RELEASE SAVEPOINT permission_check');
  checks.push('existing reader still sees report; event/link need separate entitlement; unrelated user sees no report or histories');
  await c.query('SAVEPOINT corrupt');
  await c.query('DELETE FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2 AND player_id=$3',[reference,result.receipt.reportRevision,oldPerformances[0].player_id]);
  assert.equal((await reconcileCombinedMatch(nested,result.receipt)).status,'CONFLICT');
  const enrichment=await enrichPublicMatch(nested,{sourceReference:reference,expectedRevision:result.receipt.reportRevision,expectedHash:result.receipt.reportHash,
    readerClubId:row.reader_club_id,bindings,reviewReference:'SYNTHETIC GUARD TEST'},{dryRun:false});
  assert.deepEqual(enrichment.issues,['LINKED_EVENT_REQUIRES_VERSIONED_ENRICHMENT']);
  await c.query('ROLLBACK TO SAVEPOINT corrupt');await c.query('RELEASE SAVEPOINT corrupt');
  checks.push('receipt rejects a missing performance instead of trusting report hash; legacy enrichment cannot fill a linked revision');
  await c.query('ROLLBACK');assert.deepEqual(await state(),before);
  assert.equal((await reconcileCombinedMatch(observer,attached.receipt)).status,'NOT_OBSERVED');
  console.log(JSON.stringify({status:'PASSED_ROLLBACK_ONLY',checks,tablesUnchanged:before.length,performancesPreserved:45,stateFingerprint:fingerprint(before)},null,2));
}finally{
  await c.query('ROLLBACK').catch(()=>{});await observer.query('ROLLBACK').catch(()=>{});
  await c.end();await observer.end();
}
