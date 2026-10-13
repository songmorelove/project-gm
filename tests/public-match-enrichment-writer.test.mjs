import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {enrichPublicMatch,reconcilePublicMatchEnrichment} from '../application/public-match-enrichment-writer.server.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {projectPostMatch,reportScope} from '../application/post-match-revisions.mjs';
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url)));
const source=reportScope(report),hash=fingerprint(report);
const projection=projectPostMatch({[source]:{report,hash,revision:1}},match35Identities).appearances.filter(p=>p.canonicalPlayerId);
const input={sourceReference:source,expectedRevision:1,expectedHash:hash,readerClubId:'CLB_POLICE_TERO',bindings:match35Identities,reviewReference:'TEST_ONLY'};
function fake(existing=projection.slice(0,4),linked=false){
 const calls=[];
 return {calls,async query(sql,args){
  calls.push({sql,args});
  if(sql.startsWith('SELECT EXISTS'))return {rows:[{linked}]};
  if(sql.startsWith('SELECT source_reference'))return {rows:[{source_reference:source,revision:1,reader_club_id:input.readerClubId,report_hash:hash,report,review_reference:'TEST'}]};
  if(sql.startsWith('SELECT player_id'))return {rows:existing.map(p=>({player_id:p.canonicalPlayerId,performance:p}))};
  if(sql.startsWith('SELECT id'))return {rows:match35Identities.map(b=>({id:b.canonicalPlayerId}))};
  return {rows:[]};
 }};
}
test('enrichment defaults to rollback and inserts only missing rows, never changes report',async()=>{
 const c=fake(),r=await enrichPublicMatch(c,input);
 assert.deepEqual(r,{status:'DRY_RUN',revision:1,inserted:4});
 assert.equal(c.calls.at(-1).sql,'ROLLBACK');
 const writes=c.calls.filter(q=>/^(INSERT|UPDATE|DELETE)/.test(q.sql));
 assert.equal(writes.length,4);assert.ok(writes.every(q=>q.sql.startsWith('INSERT INTO public.project_gm_public_match_performances')&&q.args.length===4));
 assert.ok(c.calls.findIndex(q=>q.sql.startsWith('LOCK'))<c.calls.findIndex(q=>q.sql.startsWith('SELECT')));
});

test('linked report enrichment is blocked; exact replay stays no-change',async()=>{
 for(const linked of [true,null]){
  const c=fake(projection.slice(0,4),linked);assert.equal((await enrichPublicMatch(c,input,{dryRun:false})).status,'BLOCKED');
  assert.ok(!c.calls.some(q=>q.sql.startsWith('INSERT')||q.sql==='COMMIT'));
 }
 assert.equal((await enrichPublicMatch(fake(projection,true),input)).status,'NO_CHANGE');
 for(const dryRun of [null,0,'false']){const c=fake();await assert.rejects(enrichPublicMatch(c,input,{dryRun}),/EXPLICIT_BOOLEAN/);assert.equal(c.calls.length,0);}
});
test('explicit commit succeeds; complete replay makes no writes',async()=>{
 const c=fake();assert.equal((await enrichPublicMatch(c,input,{dryRun:false})).status,'ENRICHED');assert.equal(c.calls.at(-1).sql,'COMMIT');
 const replay=fake(projection);assert.equal((await enrichPublicMatch(replay,input,{dryRun:false})).status,'NO_CHANGE');assert.ok(!replay.calls.some(q=>q.sql.startsWith('INSERT')));
});
test('fresh DB state overrides caller supplied inventory and performances',async()=>{
 const c=fake();const r=await enrichPublicMatch(c,{...input,current:{},existingPerformances:projection,knownPlayerIds:[]});assert.equal(r.inserted,4);
 const stale=fake();assert.equal((await enrichPublicMatch(stale,{...input,expectedRevision:2})).status,'BLOCKED');assert.ok(!stale.calls.some(q=>q.sql.startsWith('INSERT')));
});
test('insert failure rolls back; lost commit response provides exact row receipt',async()=>{
 for(const point of ['INSERT','COMMIT']){
  const c=fake(),query=c.query.bind(c);c.query=async(sql,args)=>{const result=await query(sql,args);if(sql.startsWith(point))throw Error('INJECTED');return result;};
  await assert.rejects(enrichPublicMatch(c,input,{dryRun:false}),e=>{
   if(point==='COMMIT'){assert.equal(e.code,'ENRICHMENT_COMMIT_UNKNOWN');assert.equal(e.receipt.performances.length,4);assert.equal(e.receipt.reportHash,hash);}
   else assert.equal(e.message,'INJECTED');return true;
  });
  assert.equal(c.calls.at(-1).sql,point==='COMMIT'?'COMMIT':'ROLLBACK');
 }
});
test('reconciliation checks performance payloads, not merely preexisting report',async()=>{
 const expected=projection.slice(0,2),receipt={sourceReference:source,revision:1,reportHash:hash,performances:expected.map(p=>({playerId:p.canonicalPlayerId,hash:fingerprint(p)}))};
 for(const [performances,status] of [[[], 'NOT_OBSERVED'],[expected.slice(0,1),'PARTIAL_REVIEW_REQUIRED'],[expected,'COMMITTED'],[[{...expected[0],goals:999}],'CONFLICT']]){
  const rows=performances.length?performances.map(p=>({report_hash:hash,player_id:p.canonicalPlayerId,performance:p})):[{report_hash:hash,player_id:null,performance:null}];
  const c={async query(sql,args){assert.deepEqual(args,[source,1]);return {rows};}};
  assert.equal((await reconcilePublicMatchEnrichment(c,receipt)).status,status);
 }
 await assert.rejects(reconcilePublicMatchEnrichment({}, {...receipt,performances:[]}),/Nonempty/);
 for(const [rows,status] of [[[],'NOT_OBSERVED'],[[{report_hash:'different'}],'CONFLICT']])assert.equal((await reconcilePublicMatchEnrichment({async query(){return {rows};}},receipt)).status,status);
});

test('missing report, ambiguous current report and stored key mismatch fail without insertion',async()=>{
 for(const variant of ['missing','ambiguous','identity']){
  const c=fake(),query=c.query.bind(c);
  c.query=async(sql,args)=>{
   const result=await query(sql,args);
   if(sql.startsWith('SELECT source_reference')&&variant==='missing')return {rows:[]};
   if(sql.startsWith('SELECT source_reference')&&variant==='ambiguous')return {rows:[...result.rows,...result.rows]};
   if(sql.startsWith('SELECT player_id')&&variant==='identity')return {rows:[{...result.rows[0],player_id:'PLY_999999'}]};
   return result;
  };
  if(variant==='identity')await assert.rejects(enrichPublicMatch(c,input),/identity mismatch/);
  else assert.equal((await enrichPublicMatch(c,input)).status,'BLOCKED');
  assert.equal(c.calls.at(-1).sql,'ROLLBACK');assert.ok(!c.calls.some(q=>q.sql.startsWith('INSERT')));
 }
});

test('lock error rolls back and does not query inventory or write',async()=>{
 const c=fake(),query=c.query.bind(c);
 c.query=async(sql,args)=>{const result=await query(sql,args);if(sql.startsWith('LOCK'))throw Object.assign(Error('LOCK_TIMEOUT'),{code:'55P03'});return result;};
 await assert.rejects(enrichPublicMatch(c,input),e=>e.code==='55P03');assert.equal(c.calls.at(-1).sql,'ROLLBACK');assert.ok(!c.calls.some(q=>q.sql.startsWith('SELECT')||q.sql.startsWith('INSERT')));
});
