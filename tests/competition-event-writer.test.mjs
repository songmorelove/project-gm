import test from 'node:test';
import assert from 'node:assert/strict';
import {publishCompetitionEvent as publish,reconcileCompetitionEvent as reconcile} from '../application/competition-event-writer.server.mjs';
import {fingerprint} from '../application/ingestion.mjs';
const input=()=>({event:{id:'EVT_TEST_1',editionId:'CPS_TEST_1',providerNamespace:'synthetic',providerEventKey:'event-1',homeClubId:'CLB_TEST_A',awayClubId:'CLB_TEST_B',reviewReference:'SYNTHETIC TEST',evidenceSha256:'a'.repeat(64)},facts:{localDate:'2026-09-20',kickoffAt:null,venueName:null,status:'SCHEDULED',homeScore:null,awayScore:null},reviewReference:'SYNTHETIC TEST',expectedRevision:0,expectedHash:null});
function fake({events=[],revisions=[],linked=false,failAt=null}={}){
  const calls=[];
  return {calls,async query(sql,args){
    calls.push({sql,args});if(failAt&&sql.startsWith(failAt))throw Error('SYNTHETIC_FAILURE');
    if(sql.startsWith('SELECT * FROM public.project_gm_competition_events'))return {rows:events};
    if(sql.startsWith('SELECT revision'))return {rows:revisions};
    if(sql.startsWith('SELECT EXISTS'))return {rows:[{linked}]};
    return {rows:[]};
  }};
}
const eventRow=e=>({id:e.id,edition_id:e.editionId,provider_namespace:e.providerNamespace,provider_event_key:e.providerEventKey,home_club_id:e.homeClubId,away_club_id:e.awayClubId,review_reference:e.reviewReference,evidence_sha256:e.evidenceSha256,published:true});
const revisionRow=(f,revision=1)=>({revision,published:true,local_date:f.localDate,kickoff_at:f.kickoffAt,venue_name:f.venueName,status:f.status,home_score:f.homeScore,away_score:f.awayScore,content_sha256:fingerprint(f)});

test('event writer defaults to rollback and locks both identities before parameterized writes',async()=>{
  const c=fake(),r=await publish(c,input());assert.equal(r.status,'DRY_RUN');assert.equal(c.calls.at(-1).sql,'ROLLBACK');
  const locks=c.calls.filter(q=>q.sql.includes('pg_advisory_xact_lock'));
  assert.equal(locks.length,2);assert.deepEqual(locks.map(q=>q.args[0]),locks.map(q=>q.args[0]).sort());
  assert.ok(c.calls.findIndex(q=>q.sql.includes('pg_advisory_xact_lock'))<c.calls.findIndex(q=>q.sql.startsWith('INSERT')));
  assert.equal(c.calls.filter(q=>q.sql.startsWith('INSERT')).length,2);
  assert.ok(c.calls.filter(q=>q.sql.startsWith('INSERT')).every(q=>q.args&&!q.sql.includes('EVT_TEST')));
});
test('non-boolean commit mode cannot accidentally turn a dry-run into a write',async()=>{
  for(const dryRun of [0,1,null,'false','true']){
    const c=fake();await assert.rejects(publish(c,input(),{dryRun}),/EXPLICIT_BOOLEAN/);assert.equal(c.calls.length,0);
  }
});
test('stale command, provider collision and identical retry do not write',async()=>{
  const i=input(),row=eventRow(i.event),rev=revisionRow(i.facts);
  for(const [options,command,status] of [
    [{events:[row],revisions:[rev]},i,'NO_CHANGE'],
    [{events:[{...row,id:'EVT_OTHER'}]},i,'CONFLICT'],
    [{events:[row],revisions:[rev]},{...i,facts:{...i.facts,status:'POSTPONED'}},'CONFLICT'],
  ]){
    const c=fake(options);assert.equal((await publish(c,command,{dryRun:false})).status,status);
    assert.ok(!c.calls.some(q=>/^(INSERT|UPDATE|COMMIT)/.test(q.sql)));
  }
});
test('correction retires old revision and explicit commit happens last',async()=>{
  const i=input(),c=fake({events:[eventRow(i.event)],revisions:[revisionRow(i.facts)]});
  const r=await publish(c,{...i,expectedRevision:1,expectedHash:fingerprint(i.facts),facts:{...i.facts,status:'POSTPONED'}},{dryRun:false});
  assert.equal(r.status,'PUBLISHED');assert.equal(r.receipt.revision,2);assert.equal(c.calls.at(-1).sql,'COMMIT');
  assert.ok(c.calls.findIndex(q=>q.sql.startsWith('UPDATE'))<c.calls.findIndex(q=>q.sql.startsWith('INSERT')));
});
test('insert and lock failures roll back, with no automatic retries',async()=>{
  for(const failAt of ['INSERT INTO public.project_gm_competition_events','INSERT INTO public.project_gm_competition_event_revisions','SELECT pg_advisory_xact_lock']){
    const c=fake({failAt});await assert.rejects(publish(c,input(),{dryRun:false}),/SYNTHETIC_FAILURE/);
    assert.equal(c.calls.at(-1).sql,'ROLLBACK');assert.equal(c.calls.filter(q=>q.sql.startsWith(failAt)).length,1);
  }
});
test('uncertain COMMIT returns a reconciliation receipt, never claims rollback',async()=>{
  const c=fake({failAt:'COMMIT'});
  await assert.rejects(publish(c,input(),{dryRun:false}),e=>e.code==='EVENT_COMMIT_UNKNOWN'&&e.receipt.revision===1&&e.receipt.contentHash===fingerprint(input().facts));
  assert.equal(c.calls.at(-1).sql,'COMMIT');
});
test('reconciliation verifies retained identity and actual historical facts, not hash alone',async()=>{
  const i=input(),receipt={event:i.event,revision:1,contentHash:fingerprint(i.facts),facts:i.facts};
  for(const [events,revisions,status] of [
    [[],[],'NOT_OBSERVED'],
    [[eventRow(i.event)],[],'NOT_OBSERVED'],
    [[eventRow(i.event)],[revisionRow(i.facts)],'COMMITTED'],
    [[eventRow(i.event)],[{...revisionRow(i.facts),published:false}],'COMMITTED'],
    [[eventRow(i.event)],[{...revisionRow(i.facts),venue_name:'ALTERED'}],'CONFLICT'],
    [[{...eventRow(i.event),away_club_id:'CLB_OTHER'}],[revisionRow(i.facts)],'CONFLICT'],
    [[eventRow(i.event)],[revisionRow(i.facts,2)],'CONFLICT'],
  ])assert.equal((await reconcile(fake({events,revisions}),receipt)).status,status);
});
