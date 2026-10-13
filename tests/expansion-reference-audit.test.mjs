import test from 'node:test';
import assert from 'node:assert/strict';
import {auditExpansionReferences,readExpansionReferenceRows} from '../validation/pipe03-expansion-reference-audit.mjs';
import {spawnSync} from 'node:child_process';
test('audit uses one read-only snapshot, bounded parameters, and rollback without DML',async()=>{
 const calls=[];const client={query:async(sql,args)=>{calls.push({sql,args});return {rows:sql.startsWith('SELECT current_timestamp')?[{observed_at:'2026-10-05T00:00:00Z',read_only:'on'}]:[]};}};
 const result=await auditExpansionReferences(client);
 assert.equal(calls[0].sql,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');assert.equal(calls.at(-1).sql,'ROLLBACK');
 assert.ok(calls.every(c=>/^(BEGIN|SET LOCAL|SELECT|ROLLBACK)/.test(c.sql)));
 assert.ok(calls.every(c=>!/\b(INSERT|UPDATE|DELETE|GRANT|ALTER|CREATE|COMMIT)\b/i.test(c.sql)));
 assert.equal(result.scope.playerIds.length,42);assert.equal(result.scope.clubIds.length,5);
 assert.deepEqual(result.scope.providerKeys,['37658','37654','37661','37674']);
 assert.equal(result.canImport,false);assert.equal(result.writesPerformed,0);
 assert.ok(!calls.some(c=>/auth\.|coaching|memberships|project_gm_matches\b/.test(c.sql)));
});
test('read-only guard refuses wrong connection mode and still rolls back',async()=>{
 const calls=[];const client={query:async sql=>{calls.push(sql);return {rows:sql.startsWith('SELECT current_timestamp')?[{read_only:'off'}]:[]};}};
 await assert.rejects(()=>auditExpansionReferences(client),/READ_ONLY_TRANSACTION_REQUIRED/);assert.equal(calls.at(-1),'ROLLBACK');
 assert.ok(!calls.some(s=>s.includes('FROM public')));
});
test('query failure cannot become an empty successful snapshot',async()=>{
 const calls=[];const client={query:async sql=>{calls.push(sql);if(sql.includes('FROM public'))throw Error('injected read failure');return {rows:sql.startsWith('SELECT current_timestamp')?[{read_only:'on'}]:[]};}};
 await assert.rejects(()=>auditExpansionReferences(client),/injected read failure/);assert.equal(calls.at(-1),'ROLLBACK');
});
test('invalid or duplicated proposed ID scope is rejected before contacting the database',async()=>{
 let queried=false;const client={query:async()=>{queried=true;return {rows:[]};}};
 for(const ids of [['OTHER'],Array(4).fill('EVT_PIPE03_20261005_0001')])await assert.rejects(()=>auditExpansionReferences(client,ids),/PROPOSED_EVENT_SCOPE/);
 assert.equal(queried,false);
});
test('hosted rehearsal rejects commit and mixed modes before database connection',()=>{
 for(const args of [['--commit'],['--candidate','--expansion-candidate']]){
  const run=spawnSync(process.execPath,['validation/pipe03-next-batch-rehearsal.mjs',...args],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:10000,windowsHide:true});
  assert.notEqual(run.status,0);assert.match(run.stderr,/Unknown option; this runner never commits/);
 }
});
test('transaction-owned reference reader issues SELECT only without ending the caller transaction',async()=>{
 const calls=[];const client={query:async(sql,args)=>{calls.push({sql,args});return {rows:[]};}};
 const result=await readExpansionReferenceRows(client);
 assert.ok(calls.length>10);assert.ok(calls.every(c=>c.sql.startsWith('SELECT')));
 assert.equal(result.scope.playerIds.length,42);assert.equal(result.readOnly,undefined);assert.equal(result.canImport,undefined);
});
test('controlled publication refuses generic commit, wrong batch hash and extra flags before connection',()=>{
 const oldHash='0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a';
 for(const args of [['--commit'],['--expansion-candidate','--commit'],['--expansion-candidate',`--commit-reviewed-manifest=${oldHash}`],['--expansion-candidate','--expansion-candidate']]){
  const run=spawnSync(process.execPath,['validation/pipe03-next-controlled-publication.mjs',...args],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:10000,windowsHide:true});
  assert.notEqual(run.status,0);assert.match(run.stderr,/EXACT_REVIEWED_MANIFEST_REQUIRED/);
 }
});
test('readback refuses commit options before connecting',()=>{
 const run=spawnSync(process.execPath,['validation/pipe03-next-publication-readback.mjs','--commit'],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:10000,windowsHide:true});
 assert.notEqual(run.status,0);assert.match(run.stderr,/UNKNOWN_READBACK_OPTION/);
});
