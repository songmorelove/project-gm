// Fixed validation project only. No scheduler, API endpoint, audience or schema changes.
// Default is rollback. Only the exact reviewed manifest permits a durable commit.
import assert from 'node:assert/strict';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {readNextCanonicalReferences} from './pipe03-next-canonical-reference-audit.mjs';
import {prepareNextPublicationCandidate} from '../scripts/prepare-next-publication-candidate.mjs';
import {publishCombinedMatch,reconcileCombinedMatch} from '../application/combined-match-writer.server.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {prepareExpansionCandidate} from '../scripts/prepare-expansion-candidate.mjs';
import {auditExpansionReferences,readExpansionReferenceRows} from './pipe03-expansion-reference-audit.mjs';
import {checkExpansionPreflight} from './pipe03-expansion-preflight.mjs';

const args=process.argv.slice(2);
const expansion=args[0]==='--expansion-candidate';
const modeArgs=expansion?args.slice(1):args;
const reviewedHash=expansion?'1102c98bc4b9aca1bbf1ba43f3cae0addcfd9b61572ced9f30731b60fbb5a5bf':'0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a';
assert.ok(modeArgs.length===0||(modeArgs.length===1&&modeArgs[0]===`--commit-reviewed-manifest=${reviewedHash}`),'EXACT_REVIEWED_MANIFEST_REQUIRED');
const candidate=expansion?prepareExpansionCandidate():prepareNextPublicationCandidate();
assert.equal(candidate.manifestHash,reviewedHash,'REVIEWED_MANIFEST_DRIFT');
const commit=modeArgs.length===1,c=createValidationClient(),receipts=[];
const performanceCount=expansion?80:70;
let commitAttempted=false,committed=false;
const nested={async query(sql,values){
 if(sql==='BEGIN'||sql==='BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')return c.query('SAVEPOINT controlled_match');
 if(sql==='COMMIT')return c.query('RELEASE SAVEPOINT controlled_match');
 if(sql==='ROLLBACK'){
  await c.query('ROLLBACK TO SAVEPOINT controlled_match');
  return c.query('RELEASE SAVEPOINT controlled_match');
 }
 return c.query(sql,values);
}};
try{
 await c.connect();
 if(expansion)checkExpansionPreflight(candidate,await auditExpansionReferences(c,candidate.manifest.events.map(e=>e.eventId)));
 await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
 await c.query("SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'; SET LOCAL idle_in_transaction_session_timeout='60s'");
 await c.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
 if(expansion){
  const references=await readExpansionReferenceRows(c,candidate.manifest.events.map(e=>e.eventId));
  assert.equal(references.fingerprint,candidate.manifest.canonicalSnapshotHash,'CANONICAL_OR_PLAYER_REFERENCE_DRIFT');
 }else{
 const references=await readNextCanonicalReferences(c);
 assert.equal(references.fingerprint,candidate.manifest.canonicalSnapshotHash,'CANONICAL_REFERENCE_DRIFT');
 const players=(await c.query('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players ORDER BY id')).rows;
 assert.equal(fingerprint(players),candidate.manifest.playerSnapshotHash,'PLAYER_REFERENCE_DRIFT');
 }
 const tables=(await c.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'project_gm_%' ORDER BY tablename")).rows;
 const snapshotSql=tables.map(({tablename:t})=>{
  assert.match(t,/^project_gm_[a-z0-9_]+$/);
  return `SELECT '${t}' name,count(*)::text count,md5(coalesce(string_agg(to_jsonb(t)::text,'|' ORDER BY to_jsonb(t)::text),'')) digest FROM public.${t} t`;
 }).join(' UNION ALL ')+' ORDER BY name';
 const before=(await c.query(snapshotSql)).rows;
 for(const input of candidate.inputs){
  const result=await publishCombinedMatch(nested,input,{dryRun:false});
  // A completed retry is reconciled separately, never mixed with a new batch.
  assert.equal(result.status,'PUBLISHED',`EXPECTED_NEW_PUBLICATION: ${result.status}`);
  assert.equal((await reconcileCombinedMatch(nested,result.receipt)).status,'COMMITTED');
  receipts.push(result.receipt);
  assert.equal((await publishCombinedMatch(nested,input,{dryRun:false})).status,'NO_CHANGE');
 }
 const after=(await c.query(snapshotSql)).rows;
 const expected={project_gm_competition_events:4,project_gm_competition_event_revisions:4,
  project_gm_public_match_revisions:4,project_gm_public_match_performances:performanceCount,project_gm_event_report_links:4};
 for(const row of before){
  const next=after.find(v=>v.name===row.name);
  if(Object.hasOwn(expected,row.name))assert.equal(Number(next.count)-Number(row.count),expected[row.name],'DELTA_MISMATCH');
  else assert.deepEqual(next,row,'UNRELATED_TABLE_CHANGED: '+row.name);
 }
 assert.equal(receipts.reduce((n,r)=>n+r.performanceCount,0),performanceCount);
 if(commit){
  commitAttempted=true;
  await c.query('COMMIT');
  committed=true;
 }else await c.query('ROLLBACK');
 // Fresh independent connection; never equate an in-transaction read with durability.
 const observer=createValidationClient();
 try{
  await observer.connect();
  for(const receipt of receipts)assert.equal((await reconcileCombinedMatch(observer,receipt)).status,commit?'COMMITTED':'NOT_OBSERVED');
  if(!commit)assert.deepEqual((await observer.query(snapshotSql)).rows,before,'ROLLBACK_STATE_MISMATCH');
 }finally{await observer.end();}
 console.log(JSON.stringify({status:commit?'COMMITTED_AND_RECONCILED':'PASSED_CONTROLLED_DRY_RUN',
  observedAt:new Date().toISOString(),target:'fkfzuvuiqlvioamcnyqe',manifestHash:reviewedHash,durableWrites:commit,delta:expected,
  beforeFingerprint:fingerprint(before),afterFingerprint:fingerprint(after),unrelatedTablesPreserved:before.length-5,receipts},null,2));
}catch(error){
 if(commitAttempted)console.error(JSON.stringify({status:committed?'COMMITTED_READBACK_REQUIRES_INVESTIGATION':'COMMIT_OUTCOME_UNKNOWN',manifestHash:reviewedHash,receipts}));
 throw error;
}finally{
 if(!commitAttempted)await c.query('ROLLBACK').catch(()=>{});
 await c.end();
}
