import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publishCombinedMatch as publish,reconcileCombinedMatch as reconcile} from '../application/combined-match-writer.server.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {committedMatch35Identities as bindings} from '../application/committed-match35-identities.mjs';
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url)));
function input(){
  const event={id:'EVT_TEST',editionId:'CPS_TEST',providerNamespace:'synthetic',providerEventKey:'35',homeClubId:'CLB_HOME',awayClubId:'CLB_AWAY',reviewReference:'TEST',evidenceSha256:'a'.repeat(64)};
  return {eventPublication:{event,facts:{localDate:report.date,kickoffAt:report.date+'T11:30:00.000Z',venueName:report.venue,status:'FINISHED',homeScore:0,awayScore:3},expectedRevision:0,expectedHash:null,reviewReference:'TEST'},
    reportPublication:{report,bindings,readerClubId:'CLB_POLICE_TERO',reviewReference:'TEST',expectedRevision:0,expectedHash:null},
    mapping:{sourceReference:JSON.stringify(['thaileague',report.season,report.tournament,35]),eventId:event.id,editionId:event.editionId,homeClubId:event.homeClubId,awayClubId:event.awayClubId,reportHome:report.home,reportAway:report.away,reviewReference:'TEST',evidenceSha256:'b'.repeat(64)}};
}
function fake({events=[],revisions=[],reports=[],performances=[],links=[],edition='2026/27',failAt}={}){
  const calls=[];return {calls,async query(sql,args){
    calls.push({sql,args});if(failAt&&sql.startsWith(failAt))throw Error('TEST_FAILURE');
    if(sql.startsWith('SELECT s.label'))return {rows:[{label:edition}]};
    if(sql.startsWith('SELECT * FROM public.project_gm_competition_events'))return {rows:events};
    if(sql.startsWith('SELECT revision'))return {rows:revisions};
    if(sql.startsWith('SELECT * FROM public.project_gm_public_match_revisions'))return {rows:reports};
    if(sql.startsWith('SELECT player_id'))return {rows:performances};
    if(sql.startsWith('SELECT * FROM public.project_gm_event_report_links'))return {rows:links};
    if(sql.startsWith('SELECT id FROM'))return {rows:bindings.map(v=>({id:v.canonicalPlayerId}))};
    return {rows:[]};
  }};
}
function persisted(){
  const c=prepareCombinedMatchPublication(input(),undefined,bindings.map(v=>v.canonicalPlayerId)).command,e=c.event,f=c.facts;
  return {events:[{id:e.id,edition_id:e.editionId,provider_namespace:e.providerNamespace,provider_event_key:e.providerEventKey,home_club_id:e.homeClubId,away_club_id:e.awayClubId,published:true,review_reference:e.reviewReference,evidence_sha256:e.evidenceSha256}],
    revisions:[{revision:1,published:true,local_date:f.localDate,kickoff_at:f.kickoffAt,venue_name:f.venueName,status:f.status,home_score:f.homeScore,away_score:f.awayScore,content_sha256:c.eventHash}],
    reports:[{source_reference:c.sourceReference,revision:1,published:true,reader_club_id:c.readerClubId,report_hash:c.reportHash,report:c.report}],
    performances:c.performances.map(p=>({player_id:p.canonicalPlayerId,performance:p})),links:[{source_reference:c.sourceReference,report_revision:1,event_id:e.id,event_revision:1,review_reference:'TEST'}]};
}
test('combined writer uses one transaction, ordered locks, 45 rows and final link; defaults to rollback',async()=>{
  const c=fake(),r=await publish(c,input());assert.equal(r.status,'DRY_RUN');assert.equal(r.receipt.performanceCount,45);
  assert.equal(c.calls.filter(v=>v.sql==='BEGIN').length,1);assert.equal(c.calls.at(-1).sql,'ROLLBACK');
  assert.ok(c.calls.findIndex(v=>v.sql.startsWith('LOCK TABLE'))<c.calls.findIndex(v=>v.sql.includes('pg_advisory_xact_lock')));
  const inserts=c.calls.filter(v=>v.sql.startsWith('INSERT'));assert.equal(inserts.length,49);assert.ok(inserts.at(-1).sql.includes('event_report_links'));
  assert.ok(inserts.every(v=>v.args&&!v.sql.includes('EVT_TEST')));
});
test('boolean mode required before any query; invalid identity blocked before BEGIN',async()=>{
  for(const dryRun of [0,null,'false']){const c=fake();await assert.rejects(publish(c,input(),{dryRun}),/EXPLICIT_BOOLEAN/);assert.equal(c.calls.length,0);}
  const c=fake();assert.equal((await publish(c,{})).status,'BLOCKED');assert.equal(c.calls.length,0);
});
test('every kind of write failure rolls back and never retries',async()=>{
  for(const table of ['competition_events','competition_event_revisions','public_match_revisions','public_match_performances','event_report_links']){
    const failAt='INSERT INTO public.project_gm_'+table,c=fake({failAt});await assert.rejects(publish(c,input(),{dryRun:false}),/TEST_FAILURE/);
    assert.equal(c.calls.at(-1).sql,'ROLLBACK');assert.equal(c.calls.filter(v=>v.sql.startsWith(failAt)).length,1);
  }
});
test('lost COMMIT response returns complete receipt without claiming rollback',async()=>{
  const c=fake({failAt:'COMMIT'});await assert.rejects(publish(c,input(),{dryRun:false}),e=>e.code==='COMBINED_COMMIT_UNKNOWN'&&e.receipt.performanceCount===45&&e.receipt.eventHash&&e.receipt.reportHash&&Boolean(e.receipt.performanceHash));
  assert.equal(c.calls.at(-1).sql,'COMMIT');
});
test('wrong edition, withdrawn report, draft and provider collision cannot write',async()=>{
  for(const options of [{edition:'2025/26'},{reports:[{...persisted().reports[0],published:false}]},{reports:[...persisted().reports,{...persisted().reports[0],revision:2,published:false}]},{events:[{...persisted().events[0],id:'EVT_OTHER'}]}]){
    const c=fake(options);assert.equal((await publish(c,input())).status,'BLOCKED');assert.ok(!c.calls.some(v=>/^(INSERT|UPDATE|COMMIT)/.test(v.sql)));
  }
});
test('fully linked replay emits zero writes',async()=>{
  const c=fake(persisted());assert.equal((await publish(c,input(),{dryRun:false})).status,'NO_CHANGE');assert.ok(!c.calls.some(v=>/^(INSERT|UPDATE|COMMIT)/.test(v.sql)));
});
test('reconciliation verifies every component in one read-only consistent snapshot',async()=>{
  const receipt=(await publish(fake(),input())).receipt;
  for(const mutate of [()=>{},s=>s.revisions[0].published=false,s=>s.reports[0].published=false]){
    const s=persisted();mutate(s);const c=fake(s);assert.equal((await reconcile(c,receipt)).status,'COMMITTED');
    assert.equal(c.calls[0].sql,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');assert.equal(c.calls.at(-1).sql,'ROLLBACK');
  }
  for(const mutate of [s=>s.performances.pop(),s=>s.performances[0].performance.goals=99,s=>s.links=[],s=>s.reports[0].reader_club_id='CLB_OTHER',s=>s.revisions[0].home_score=99,s=>s.reports[0].report={...report,venue:'OTHER'},s=>s.events=[]]){
    const s=structuredClone(persisted());mutate(s);assert.equal((await reconcile(fake(s),receipt)).status,'CONFLICT');
  }
  assert.equal((await reconcile(fake(),receipt)).status,'NOT_OBSERVED');
});
test('malformed receipt makes no query; failed read rolls back read snapshot',async()=>{
  const c=fake();await assert.rejects(reconcile(c,{}));assert.equal(c.calls.length,0);
  const receipt=(await publish(fake(),input())).receipt,broken=fake({failAt:'SELECT revision'});
  await assert.rejects(reconcile(broken,receipt),/TEST_FAILURE/);assert.equal(broken.calls.at(-1).sql,'ROLLBACK');
});

test('caller mutation while waiting for a lock cannot alter publication input',async()=>{
  const i=structuredClone(input()),c=fake(),query=c.query.bind(c);
  c.query=async(sql,args)=>{if(sql==='BEGIN')i.reportPublication.report.homeScore=999;return query(sql,args);};
  const result=await publish(c,i);assert.equal(result.status,'DRY_RUN');
  const insert=c.calls.find(v=>v.sql.startsWith('INSERT INTO public.project_gm_public_match_revisions'));
  assert.equal(JSON.parse(insert.args[4]).homeScore,0);
});
