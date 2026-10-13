import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadIdentityPublicationEvidence} from '../validation/pipe03-identity-publication-evidence.mjs';
import {prepareBilingualIdentityPublication} from '../application/bilingual-identity-publication.mjs';
import {inspectIdentityBatchReceipt} from '../application/identity-batch-receipt.mjs';
const evidence=loadIdentityPublicationEvidence();
test('reviewed batch produces exact bounded identity and performance payload',()=>{
 const before=JSON.stringify(evidence),p=prepareBilingualIdentityPublication(evidence);
 assert.equal(p.rows.players.length,37);assert.equal(p.rows.observations.length,74);assert.equal(p.rows.facts.length,74);assert.equal(p.rows.performances.length,37);
 assert.equal(p.bindings.length,45);assert.equal(JSON.stringify(evidence),before);
 assert.equal(inspectIdentityBatchReceipt(p.receipt,{...p.rows,reports:[{report_hash:p.receipt.reportHash}]}).status,'COMMITTED');
 assert.ok(p.rows.observations.every(o=>!o.review_reference.includes('ROLLBACK')));
 assert.ok(p.rows.performances.every(p=>p.performance.minutes===null&&p.performance.assists===null));
 assert.deepEqual(prepareBilingualIdentityPublication(evidence),p);
});
test('changed document, scope or frozen facts blocks payload construction',()=>{
 for(const mutate of [e=>e.local.sha256='a'.repeat(64),e=>e.manifest.batchId='other',e=>e.manifest.proposed[0].dateOfBirth='2000-01-01',e=>e.manifest.reviewedOn='2026-09-30']){
  const e=structuredClone(evidence);mutate(e);assert.throws(()=>prepareBilingualIdentityPublication(e));
 }
});
