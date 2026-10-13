import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadCorroborationSupplement,previewCorroborationSupplement} from '../scripts/preview-historical-corroboration-supplement.mjs';

const input=loadCorroborationSupplement();
const preview=previewCorroborationSupplement(input);
const mutate=fn => {const copy=structuredClone(input);fn(copy);return previewCorroborationSupplement(copy);};

test('four Matchday 32 documents partition the remaining eleven without changing 121 links',()=>{
  assert.deepEqual(preview.summary,{previousLocalMappings:121,unresolvedSelections:11,acquiredDocuments:4,
    sourceRows:175,exactPendingPairs:5,noExactPair:5,held:1,ambiguous:0,exactPendingPairsWithBirthDateCollision:0});
  const linked=new Set(input.baseline.selectionDecisions.map(d=>d.matchLocalReference));
  assert.ok(preview.entries.every(e=>!linked.has(e.matchLocalReference)));
  assert.deepEqual(preview.entries.filter(e=>e.matchingRows.length).map(e=>e.name).sort(),
    ['LESLIE ADJEI ABLORH','VORAMETH YODSANIT','ADISAK SEEBUNMEE','SUPHOT WONGHOI','PANUPONG PHUAKPHRALAP'].sort());
});
test('all exact pairs preserve date of birth, club, distinct match and original document coordinates',()=>{
  for(const e of preview.entries) for(const r of e.matchingRows) {
    assert.equal(r.name,e.name);assert.equal(r.dateOfBirth,e.dateOfBirth);assert.equal(r.providerClubId,e.providerClubId);
    assert.notEqual(r.providerMatchId,e.providerMatchId);assert.notEqual(r.documentEvidence.sha256,e.historicalEvidence.sha256);
    assert.ok(r.documentEvidence.page>=1);assert.ok(r.documentEvidence.row>=4);
  }
});
test('source matches grant no identity approval, canonical binding, appearance or publication',()=>{
  assert.equal(preview.canImport,false);assert.equal(preview.canPublish,false);
  assert.equal(preview.writesPerformed,0);assert.equal(preview.databaseReadsThisRun,0);
  assert.equal(preview.newPlayerAllocations,0);assert.deepEqual(preview.canonicalBindings,[]);
  assert.ok(preview.entries.every(e=>e.canonicalPlayerId===null&&!e.identityApproved&&!e.membershipVerified));
});
test('Patcharapol remains held and raw-prefixed Nutthawat is not silently repaired',()=>{
  assert.equal(preview.entries.find(e=>e.name==='PATCHARAPOL INTANEE').status,'RETAINED_IDENTITY_HOLD');
  const raw=preview.entries.find(e=>e.name.includes('NUTTHAWAT'));assert.ok(raw.name.startsWith('◌'));
  assert.equal(raw.status,'NO_EXACT_PAIR_IN_ACQUIRED_DOCUMENTS');
});
test('similar names or a changed birth date cannot substitute for an exact pair',()=>{
  for(const change of [r=>{r.name+='X';},r=>{r.dateOfBirth='1988-06-09';}]) {
    const p=mutate(i=>change(i.extraction.documents[0].rows.find(r=>r.name==='LESLIE ADJEI ABLORH')));
    assert.equal(p.entries.find(e=>e.name==='LESLIE ADJEI ABLORH').status,'NO_EXACT_PAIR_IN_ACQUIRED_DOCUMENTS');
  }
});
for(const [label,change,error] of [
  ['club mismatch',i=>{i.extraction.documents[0].rows[0].providerClubId=999;},/SOURCE_ROW_CONTEXT_DRIFT/],
  ['missing second page review',i=>{i.review.documents[0].pagesVisuallyReviewed=[1];},/DOCUMENT_REVIEW_DRIFT/],
  ['wrong ordered teams',i=>{i.review.documents[0].orderedTeams.reverse();},/DOCUMENT_REVIEW_DRIFT/],
  ['duplicate source shirt',i=>{i.extraction.documents[0].rows[1].shirtNumber=i.extraction.documents[0].rows[0].shirtNumber;},/DUPLICATE_SOURCE_SELECTION/],
  ['invalid coordinates',i=>{i.extraction.documents[0].rows[0].row=0;},/SOURCE_ROW_CONTEXT_DRIFT/],
  ['publication flag',i=>{i.extraction.canPublish=true;},/EXTRACTION_SCOPE_DRIFT/],
  ['changed baseline count',i=>{i.baseline.summary.proposedLocalLinks=120;},/BASELINE_SCOPE_DRIFT/],
  ['removed spelling hold',i=>{i.identity.rows.find(r=>r.name==='PATCHARAPOL INTANEE').name='Changed';},/UNRESOLVED_PARTITION_DRIFT/],
]) test(`reject supplement ${label}`,()=>assert.throws(()=>mutate(change),error));
test('supplement is deterministic, nonmutating and reproduces frozen output',()=>{
  const before=JSON.stringify(input);assert.deepEqual(previewCorroborationSupplement(input),preview);
  assert.equal(JSON.stringify(input),before);
  assert.deepEqual(preview,JSON.parse(readFileSync('data-staging/thai-league-2/2025-26/edition-208-corroboration-supplement-preview-20261012.json')));
});
