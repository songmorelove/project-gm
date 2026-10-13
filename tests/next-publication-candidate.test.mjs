import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprint} from '../application/ingestion.mjs';
import {loadNextBatchRehearsal} from '../scripts/prepare-next-batch-rehearsal.mjs';
import {prepareNextPublicationCandidate as prepare} from '../scripts/prepare-next-publication-candidate.mjs';

test('candidate allocates four stable IDs without mutating rehearsal or approving import',()=>{
  const batch=loadNextBatchRehearsal(),before=fingerprint(batch),a=prepare(batch),b=prepare(batch);
  assert.equal(fingerprint(batch),before);
  assert.equal(a.manifestHash,b.manifestHash);
  assert.equal(a.canImport,false);
  assert.deepEqual(a.manifest.delta,{events:4,eventRevisions:4,reportRevisions:4,performances:70,links:4,players:0,privateFixtures:0,coachingRecords:0,audienceChanges:0});
  assert.equal(new Set(a.manifest.events.map(e=>e.eventId)).size,4);
  assert.ok(a.inputs.every(i=>!i.eventPublication.event.id.includes('REHEARSAL')));
  assert.equal(a.manifest.inputHash,fingerprint(a.inputs));
});
test('candidate rejects wrong provider keys, duplicate reports and changed counts',()=>{
  for(const mutate of [b=>b.inputs[0].eventPublication.event.providerEventKey='6',
    b=>b.inputs[1]=b.inputs[0],b=>b.inputs.pop(),b=>b.canImport=true,
    b=>b.inputs[0].reportPublication.bindings.pop()]){
    const batch=loadNextBatchRehearsal();mutate(batch);assert.throws(()=>prepare(batch));
  }
});
test('candidate retains exact report facts, bindings and reader scope',()=>{
  const batch=loadNextBatchRehearsal(),result=prepare(batch);
  result.inputs.forEach((input,index)=>{
    const old=batch.inputs[index];
    assert.deepEqual(input.reportPublication.report,old.reportPublication.report);
    assert.deepEqual(input.reportPublication.bindings,old.reportPublication.bindings);
    assert.equal(input.reportPublication.readerClubId,old.reportPublication.readerClubId);
    assert.deepEqual(input.eventPublication.facts,old.eventPublication.facts);
    assert.equal(input.mapping.evidenceSha256,old.mapping.evidenceSha256);
  });
});
