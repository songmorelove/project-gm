// Published-baseline P3 rehearsal. NO durable write mode, schema change or fetch.
import assert from 'node:assert/strict';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {loadCorrectionFixture,inRollbackScope,requireRollbackOnlyArgs,lateReportFixture} from './pipe03-correction-fixture.mjs';
import {publishCombinedMatch,reconcileCombinedMatch} from '../application/combined-match-writer.server.mjs';
import {publishCompetitionEvent} from '../application/competition-event-writer.server.mjs';
import {fingerprint} from '../application/ingestion.mjs';

requireRollbackOnlyArgs(process.argv.slice(2)); // Fail before credentials/connection.
const f=loadCorrectionFixture(),client=createValidationClient(),observer=createValidationClient();
const checks=[],failurePoints=[1,2,3,4,5,15,25,26];
const performanceSql='SELECT player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2 ORDER BY player_id';
let snapshotSql,before,syntheticReceipt;
const allState=async c=>(await c.query(snapshotSql)).rows;
async function exactBaseline(c){
 assert.deepEqual(await reconcileCombinedMatch(c,f.receipt),{status:'COMMITTED',eventPublished:true,reportPublished:true},'CURRENT_COMMITTED_BASELINE_REQUIRED');
}
async function scopedState(c){
 const params=[f.receipt.event.id,f.receipt.sourceReference];
 const result=[];
 for(const [table,where] of [
  ['project_gm_competition_events','id=$1'],['project_gm_competition_event_revisions','event_id=$1'],
  ['project_gm_public_match_revisions','source_reference=$2'],['project_gm_public_match_performances','source_reference=$2'],
  ['project_gm_event_report_links','event_id=$1 OR source_reference=$2']]){
  // Both parameters are typed/used even for a one-sided predicate.
  const r=await c.query(`SELECT count(*)::int n,md5(coalesce(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) digest FROM public.${table} t WHERE (${where}) AND $1::text IS NOT NULL AND $2::text IS NOT NULL`,params);
  result.push({table,...r.rows[0]});
 }
 return result;
}
try{
 await client.connect();await observer.connect();
 await exactBaseline(observer);
 const tables=(await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'project_gm_%' ORDER BY tablename")).rows;
 assert.ok(tables.length>=72,'INCOMPLETE_PROJECT_TABLE_INVENTORY');
 snapshotSql=tables.map(({tablename:t})=>{
  assert.match(t,/^project_gm_[a-z0-9_]+$/);
  return `SELECT '${t}' name,count(*)::text count,md5(coalesce(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) digest FROM public.${t} t`;
 }).join(' UNION ALL ')+' ORDER BY name';
 before=await allState(client);
 const oldPerformances=(await client.query(performanceSql,[f.receipt.sourceReference,1])).rows;
 assert.equal(oldPerformances.length,21);
 await inRollbackScope(client,async c=>{
  await exactBaseline(c);const initial=await scopedState(c);
  assert.equal((await publishCombinedMatch(c,f.correction)).status,'DRY_RUN');
  assert.equal((await publishCombinedMatch(c,f.original,{dryRun:false})).status,'NO_CHANGE');
  assert.deepEqual(await scopedState(c),initial);
 });
 checks.push('default correction dry-run and original replay retain the committed baseline');
 // A separate outer rollback per case bounds lock lifetime, even for fault tests.
 for(const point of failurePoints){
  await inRollbackScope(client,async c=>{
   await exactBaseline(c);const initial=await scopedState(c);let writes=0;
   const faulty={async query(sql,args){const r=await c.query(sql,args);
    if(/^(INSERT|UPDATE)\b/.test(sql)&&++writes===point)throw Error('INJECTED_P3_CORRECTION_FAILURE');return r;}};
   await assert.rejects(publishCombinedMatch(faulty,f.correction,{dryRun:false}),/INJECTED_P3_CORRECTION_FAILURE/);
   assert.equal(writes,point);assert.deepEqual(await scopedState(c),initial);await exactBaseline(c);
  });
 }
 checks.push('eight failures cover both retirements, both inserts, first/middle/last performance and final link; no partial correction');
 await inRollbackScope(client,async c=>{
  await exactBaseline(c);const initial=await scopedState(c);
  for(const part of ['eventPublication','reportPublication']){
   const stale=structuredClone(f.correction);stale[part].expectedRevision=0;stale[part].expectedHash=null;
   assert.equal((await publishCombinedMatch(c,stale,{dryRun:false})).status,'CONFLICT');
   assert.deepEqual(await scopedState(c),initial);
  }
 });
 checks.push('either stale token is rejected without changing the current publication');
 await inRollbackScope(client,async c=>{
  await exactBaseline(c);
  // Lost acknowledgement occurs after RELEASE SAVEPOINT, never a real COMMIT.
  const lostAck={async query(sql,args){const r=await c.query(sql,args);if(sql==='COMMIT')throw Error('SIMULATED_ACK_LOSS');return r;}};
  await assert.rejects(publishCombinedMatch(lostAck,f.correction,{dryRun:false}),error=>{
   assert.equal(error.code,'COMBINED_COMMIT_UNKNOWN');syntheticReceipt=error.receipt;return true;
  });
  assert.deepEqual(await reconcileCombinedMatch(c,syntheticReceipt),{status:'COMMITTED',eventPublished:true,reportPublished:true});
  // Observer sees only durable revision 1. Existing identity makes missing
  // revision 2 a CONFLICT, not proof of COMMIT and not NOT_OBSERVED.
  await exactBaseline(observer);
  assert.equal((await reconcileCombinedMatch(observer,syntheticReceipt)).status,'CONFLICT');
 });
 await exactBaseline(observer);
 checks.push('simulated lost savepoint acknowledgement yields an exact receipt; external observer never sees synthetic revision 2');
 await inRollbackScope(client,async c=>{
  await exactBaseline(c);
  const result=await publishCombinedMatch(c,f.correction,{dryRun:false});assert.equal(result.status,'PUBLISHED');
  syntheticReceipt=result.receipt;
  assert.equal(result.receipt.eventRevision,2);assert.equal(result.receipt.reportRevision,2);
  assert.equal(result.receipt.performanceCount,21);assert.equal(result.receipt.eventHash,f.receipt.eventHash);
  assert.deepEqual(await reconcileCombinedMatch(c,f.receipt),{status:'COMMITTED',eventPublished:false,reportPublished:false});
  assert.deepEqual(await reconcileCombinedMatch(c,result.receipt),{status:'COMMITTED',eventPublished:true,reportPublished:true});
  assert.deepEqual((await c.query(performanceSql,[f.receipt.sourceReference,1])).rows,oldPerformances);
  const current=(await c.query(performanceSql,[f.receipt.sourceReference,2])).rows;
  assert.deepEqual(current.map(p=>p.player_id),oldPerformances.map(p=>p.player_id));
  assert.equal(current.find(p=>p.player_id===f.oldScorer).performance.goals,0);
  assert.equal(current.find(p=>p.player_id===f.newScorer).performance.goals,1);
  assert.ok(current.every(p=>p.performance.minutes===null&&p.performance.assists===null));
  const correctedState=await scopedState(c);
  assert.equal((await publishCombinedMatch(c,f.correction,{dryRun:false})).status,'NO_CHANGE');
  assert.equal((await publishCombinedMatch(c,f.original,{dryRun:false})).status,'CONFLICT');
  assert.deepEqual(await scopedState(c),correctedState);
  await exactBaseline(observer);
  await observer.query('BEGIN');await observer.query("SET LOCAL lock_timeout='300ms'");
  try{await assert.rejects(observer.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE'),e=>e.code==='55P03');}
  finally{await observer.query('ROLLBACK');}
  checks.push('revision 2 rebuilds 21 histories; original JSON and historical receipt remain valid; duplicate and out-of-order retries cannot add/revert stats');
  const member=(await c.query("SELECT m.auth_user_id FROM public.project_gm_club_memberships m JOIN public.project_gm_users u ON u.auth_user_id=m.auth_user_id JOIN public.project_gm_role_assignments a ON a.membership_id=m.id JOIN public.project_gm_role_permissions p ON p.role_id=a.role_id WHERE m.club_id=$1 AND m.status='active' AND u.is_active AND p.permission_code='fixtures:read' LIMIT 1",[f.receipt.readerClubId])).rows[0];assert.ok(member);
  await c.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[member.auth_user_id]);await c.query('SET LOCAL ROLE authenticated');
  const visible=(await c.query('SELECT revision FROM public.project_gm_public_match_revisions WHERE source_reference=$1',[f.receipt.sourceReference])).rows;
  assert.deepEqual(visible,[{revision:2}]);
  const visiblePerformances=(await c.query('SELECT player_id,revision,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 ORDER BY player_id',[f.receipt.sourceReference])).rows;
  assert.equal(visiblePerformances.length,21);assert.ok(visiblePerformances.every(p=>p.revision===2));
  assert.equal(visiblePerformances.find(p=>p.player_id===f.newScorer).performance.goals,1);
  await c.query('RESET ROLE');await c.query("SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true)");await c.query('SET LOCAL ROLE authenticated');
  for(const table of ['project_gm_public_match_revisions','project_gm_public_match_performances']){
   assert.equal((await c.query(`SELECT count(*)::int n FROM public.${table} WHERE source_reference=$1`,[f.receipt.sourceReference])).rows[0].n,0);
  }
  await c.query('RESET ROLE');
  checks.push('existing authorized reader sees only revision 2 and 21 histories; unrelated user sees zero, with no access changes');
 });
 await exactBaseline(observer);
 assert.equal((await reconcileCombinedMatch(observer,syntheticReceipt)).status,'CONFLICT');
 const absent=(await observer.query('SELECT count(*)::int n FROM public.project_gm_public_match_revisions WHERE source_reference=$1 AND revision>1',[f.receipt.sourceReference])).rows[0].n;
 assert.equal(absent,0);
 const late=lateReportFixture(f.original);let lateReceipt;
 await inRollbackScope(client,async c=>{
  const eventId=late.eventPublication.event.id,reference=late.mapping.sourceReference;
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_competition_events WHERE id=$1 OR (provider_namespace=$2 AND provider_event_key=$3)',[eventId,late.eventPublication.event.providerNamespace,late.eventPublication.event.providerEventKey])).rows[0].n,0);
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_revisions WHERE source_reference=$1',[reference])).rows[0].n,0);
  // Keep the combined writer's table-before-event lock order even in this
  // event-first scenario. Both stages remain inside the rollback harness.
  await c.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
  const first=await publishCompetitionEvent(c,late.eventPublication,{dryRun:false});assert.equal(first.status,'PUBLISHED');
  assert.equal(first.receipt.revision,1);
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_public_match_performances WHERE source_reference=$1',[reference])).rows[0].n,0);
  Object.assign(late.eventPublication,{expectedRevision:1,expectedHash:first.receipt.contentHash});
  const baseline=await allState(c);
  // Final-link failure must remove every report/history row while retaining
  // the preexisting event, then a retry can attach the report once.
  const failLink={async query(sql,args){const r=await c.query(sql,args);
   if(sql.startsWith('INSERT INTO public.project_gm_event_report_links'))throw Error('INJECTED_LATE_REPORT_LINK_FAILURE');return r;}};
  await assert.rejects(publishCombinedMatch(failLink,late,{dryRun:false}),/INJECTED_LATE_REPORT_LINK_FAILURE/);
  assert.deepEqual(await allState(c),baseline);
  const attached=await publishCombinedMatch(c,late,{dryRun:false});assert.equal(attached.status,'PUBLISHED');lateReceipt=attached.receipt;
  assert.equal(lateReceipt.eventRevision,1);assert.equal(lateReceipt.reportRevision,1);assert.equal(lateReceipt.performanceCount,21);
  assert.equal((await c.query('SELECT count(*)::int n FROM public.project_gm_competition_event_revisions WHERE event_id=$1',[eventId])).rows[0].n,1);
  assert.deepEqual(await reconcileCombinedMatch(c,lateReceipt),{status:'COMMITTED',eventPublished:true,reportPublished:true});
  const attachedState=await allState(c);
  assert.equal((await publishCombinedMatch(c,late,{dryRun:false})).status,'NO_CHANGE');
  assert.deepEqual(await allState(c),attachedState);
  assert.equal((await reconcileCombinedMatch(observer,lateReceipt)).status,'NOT_OBSERVED');
 });
 assert.equal((await reconcileCombinedMatch(observer,lateReceipt)).status,'NOT_OBSERVED');
 checks.push('synthetic event-first/late-report flow retains one event revision; failed final link rolls back histories and retry attaches exactly once');
 const after=await allState(observer);assert.deepEqual(after,before,'PROJECT_STATE_CHANGED_DURING_REHEARSAL');
 checks.push('outer rollback restores all project table contents; original receipt is current and no synthetic revision remains');
 console.log(JSON.stringify({status:'PASSED_ROLLBACK_ONLY',observedAt:new Date().toISOString(),target:'fkfzuvuiqlvioamcnyqe',
  manifestHash:f.manifestHash,eventId:f.receipt.event.id,sourceReference:f.receipt.sourceReference,
  durableWrites:false,synthetic:true,failurePoints,checks,tablesUnchanged:before.length,
  lateReport:{eventId:lateReceipt.event.id,eventRevision:1,reportRevision:1,performanceCount:21,retained:false},
  baselinePerformanceCount:21,authorizedCurrentPerformanceCount:21,unrelatedUserPerformanceCount:0,
  baselineRevision:1,syntheticRevision:2,retainedSyntheticRevisions:absent,
  beforeFingerprint:fingerprint(before),afterFingerprint:fingerprint(after)},null,2));
}finally{
 await client.query('ROLLBACK').catch(()=>{});await observer.query('ROLLBACK').catch(()=>{});
 await client.end();await observer.end();
}
