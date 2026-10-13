import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reconcileIdentityBatch} from '../application/identity-batch-reconcile.server.mjs';
import {createIdentityBatchReceipt,inspectIdentityBatchReceipt,identityReceiptKinds} from '../application/identity-batch-receipt.mjs';
const scope={batchId:'review-37',sourceReference:'match35',revision:1,reportHash:'a'.repeat(64)};
const rows=Object.fromEntries(identityReceiptKinds.map(k=>[k,k==='performances'?[{player_id:'PLY_000039',source_reference:'match35',revision:1,performance:{canonicalPlayerId:'PLY_000039',goals:0}}]:[{id:k+'-1',name:'reviewed'}]]));
const receipt=createIdentityBatchReceipt({...scope,rows});
const snapshot=()=>({...structuredClone(rows),reports:[{report_hash:scope.reportHash}]});
test('complete exact readback proves commit without relying on timestamps',()=>{
 const s=snapshot();s.players[0].created_at='server generated';
 assert.equal(inspectIdentityBatchReceipt(receipt,s).status,'COMMITTED');
 assert.deepEqual(receipt,createIdentityBatchReceipt({...scope,rows}));
});
test('existing report alone does not prove import; partial import requires review',()=>{
 const s=snapshot();for(const k of identityReceiptKinds)s[k]=[];
 assert.equal(inspectIdentityBatchReceipt(receipt,s).status,'NOT_OBSERVED');
 s.sources=rows.sources;assert.equal(inspectIdentityBatchReceipt(receipt,s).status,'PARTIAL_REVIEW_REQUIRED');
});
test('every changed row kind and changed report blocks replay',()=>{
 for(const k of identityReceiptKinds){const s=snapshot();if(k==='performances')s[k][0].performance.goals=1;else s[k][0].name='changed';assert.equal(inspectIdentityBatchReceipt(receipt,s).status,'CONFLICT');}
 const s=snapshot();s.reports[0].report_hash='b'.repeat(64);assert.equal(inspectIdentityBatchReceipt(receipt,s).status,'CONFLICT');
});
test('duplicate rows, missing fields and malformed receipt fail closed',()=>{
 const s=snapshot();s.players.push(s.players[0]);assert.equal(inspectIdentityBatchReceipt(receipt,s).status,'CONFLICT');
 const missing=snapshot();delete missing.players[0].name;assert.equal(inspectIdentityBatchReceipt(receipt,missing).status,'CONFLICT');
 const tampered=structuredClone(receipt);tampered.entries.players.pop();assert.throws(()=>inspectIdentityBatchReceipt(tampered,s),/INVALID_RECEIPT/);
 assert.throws(()=>createIdentityBatchReceipt({...scope,rows:{...rows,facts:[]}}),/INCOMPLETE_RECEIPT/);
 const bad=structuredClone(rows);bad.performances[0].revision=2;assert.throws(()=>createIdentityBatchReceipt({...scope,rows:bad}),/INVALID_PERFORMANCE_SCOPE/);
});

test('database reconciliation uses one parameterized read of the historical revision',async()=>{
 let calls=0;
 const client={async query(sql,args){calls++;assert.ok(sql.startsWith('SELECT '));assert.ok(!sql.includes('match35'));assert.ok(!sql.includes(' AND published'));assert.deepEqual(args.slice(0,2),['match35',1]);assert.equal(args.length,8);assert.match(sql,/player_id=ANY\(\$8::text\[\]\) AND source_reference=\$1 AND revision=\$2/);return {rows:[snapshot()]};}};
 assert.equal((await reconcileIdentityBatch(client,receipt)).status,'COMMITTED');assert.equal(calls,1);
 await assert.rejects(reconcileIdentityBatch(client,{...receipt,revision:2}),/INVALID_RECEIPT/);assert.equal(calls,1);
});
