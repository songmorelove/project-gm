import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publishPublicMatch,reconcilePublicMatchCommit} from '../application/public-match-writer.server.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
import {fingerprint} from '../application/ingestion.mjs';
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url)));
const input={report,bindings:match35Identities,expectedRevision:0,readerClubId:'CLB_POLICE_TERO',reviewReference:'TEST_ONLY'};
function fake(fail=false){const calls=[];return {calls,async query(sql,args){calls.push({sql,args});if(sql.startsWith('SELECT EXISTS'))return {rows:[{linked:false}]};if(sql.startsWith('SELECT id'))return {rows:match35Identities.map(b=>({id:b.canonicalPlayerId}))};if(fail&&sql.startsWith('INSERT INTO public.project_gm_public_match_performances'))throw Error('SIMULATED FAILURE');return {rows:[]};}};}
test('defaults to rollback, executes parameterized inserts under lock',async()=>{
 const c=fake(),v=await publishPublicMatch(c,input);assert.equal(v.status,'DRY_RUN');assert.equal(v.performances,8);
 assert.equal(c.calls.at(-1).sql,'ROLLBACK');assert.equal(c.calls.filter(q=>q.sql.startsWith('INSERT')).length,9);
 assert.ok(c.calls.findIndex(q=>q.sql.startsWith('LOCK'))<c.calls.findIndex(q=>q.sql.startsWith('INSERT')));
 assert.ok(c.calls.filter(q=>q.sql.startsWith('INSERT')).every(q=>q.args&&!q.sql.includes('PATTAYA')));
});
test('commit is explicit and only after all performances',async()=>{
 const c=fake(),v=await publishPublicMatch(c,input,{dryRun:false});assert.equal(v.status,'PUBLISHED');assert.equal(c.calls.at(-1).sql,'COMMIT');
});
test('non-boolean report commit mode fails before opening a transaction',async()=>{
 for(const dryRun of [null,0,1,'false',[],{}]){
  const c=fake();await assert.rejects(publishPublicMatch(c,input,{dryRun}),/EXPLICIT_BOOLEAN/);assert.equal(c.calls.length,0);
 }
});

test('linked event or uncertain link state blocks isolated report correction before any writes',async()=>{
 for(const linked of [true,undefined,null,'false']){
  const c=existing(),query=c.query.bind(c);
  c.query=async(sql,args)=>{const result=await query(sql,args);return sql.startsWith('SELECT EXISTS')?{rows:[{linked}]}:result;};
  const result=await publishPublicMatch(c,{...input,report:{...report,venue:'SYNTHETIC TEST VENUE'},expectedRevision:1},{dryRun:false});
  assert.equal(result.status,'BLOCKED');assert.ok(!c.calls.some(q=>/^(INSERT|UPDATE|COMMIT)/.test(q.sql)));
  assert.equal(c.calls.at(-1).sql,'ROLLBACK');
 }
});
test('failure after report insertion rolls back whole transaction',async()=>{
 const c=fake(true);await assert.rejects(publishPublicMatch(c,input,{dryRun:false}),/SIMULATED/);assert.equal(c.calls.at(-1).sql,'ROLLBACK');assert.ok(!c.calls.some(q=>q.sql==='COMMIT'));
});
test('stale expected revision cannot write',async()=>{
 const c=fake();const v=await publishPublicMatch(c,{...input,expectedRevision:5},{dryRun:false});assert.equal(v.status,'CONFLICT');assert.ok(!c.calls.some(q=>q.sql.startsWith('INSERT')));
});

function existing(){
 const c=fake(),query=c.query.bind(c);
 c.query=async(sql,args)=>{
  const result=await query(sql,args);
  if(sql.startsWith('SELECT source_reference'))return {rows:[{source_reference:JSON.stringify(['thaileague',report.season,report.tournament,report.sourceMatchNumber]),revision:1,reader_club_id:input.readerClubId,report_hash:fingerprint(report),report,review_reference:'PREVIOUS_REVIEW'}]};
  if(sql.startsWith('SELECT player_id'))return {rows:match35Identities.map(b=>({player_id:b.canonicalPlayerId}))};
  return result;
 };
 return c;
}
test('replaying an already published report writes nothing',async()=>{
 const c=existing(),v=await publishPublicMatch(c,input,{dryRun:false});
 assert.equal(v.status,'NO_CHANGE');
 assert.ok(!c.calls.some(q=>/^(INSERT|UPDATE)/.test(q.sql)));
 assert.equal(c.calls.at(-1).sql,'ROLLBACK');
});
test('correction publishes revision two after retiring revision one',async()=>{
 const c=existing(),changed={...report,venue:'SYNTHETIC TEST VENUE'};
 const v=await publishPublicMatch(c,{...input,report:changed,expectedRevision:1},{dryRun:false});
 assert.equal(v.status,'PUBLISHED');assert.equal(v.revision,2);
 const update=c.calls.findIndex(q=>q.sql.startsWith('UPDATE'));
 const insert=c.calls.findIndex(q=>q.sql.startsWith('INSERT'));
 assert.ok(update>=0&&update<insert);
 assert.equal(c.calls[insert].args[1],2);
 assert.equal(c.calls.filter(q=>q.sql.startsWith('INSERT INTO public.project_gm_public_match_performances')).length,8);
});
test('stale correction keeps the current revision published',async()=>{
 const c=existing();
 const v=await publishPublicMatch(c,{...input,report:{...report,venue:'SYNTHETIC TEST VENUE'}},{dryRun:false});
 assert.equal(v.status,'CONFLICT');assert.ok(!c.calls.some(q=>/^(INSERT|UPDATE)/.test(q.sql)));
});
test('lost commit acknowledgement is explicitly uncertain, not reported as rollback',async()=>{
 const c=fake(),query=c.query.bind(c);
 c.query=async(sql,args)=>{const result=await query(sql,args);if(sql==='COMMIT')throw Error('CONNECTION LOST');return result;};
 await assert.rejects(publishPublicMatch(c,input,{dryRun:false}),error=>{
  assert.equal(error.code,'PUBLICATION_COMMIT_UNKNOWN');
  assert.equal(error.revision,1);assert.equal(error.reportHash,fingerprint(report));
  assert.equal(error.cause.message,'CONNECTION LOST');return true;
 });
 assert.equal(c.calls.at(-1).sql,'COMMIT');
});
test('commit reconciliation recognizes retained history, conflicts and unobserved writes',async()=>{
 const command={sourceReference:'TEST_SCOPE',revision:2,reportHash:'expected'};
 for(const [rows,status] of [
  [[{revision:2,report_hash:'expected',published:true}],'COMMITTED'],
  [[{revision:2,report_hash:'expected',published:false},{revision:3,report_hash:'newer',published:true}],'COMMITTED'],
  [[{revision:2,report_hash:'different',published:true}],'CONFLICT'],
  [[{revision:3,report_hash:'newer',published:true}],'CONFLICT'],
  [[{revision:1,report_hash:'older',published:true}],'NOT_OBSERVED'],
  [[],'NOT_OBSERVED'],
 ]){
  const c={async query(sql,args){assert.ok(sql.startsWith('SELECT'));assert.deepEqual(args,['TEST_SCOPE']);return {rows};}};
  assert.equal((await reconcilePublicMatchCommit(c,command)).status,status);
 }
});
