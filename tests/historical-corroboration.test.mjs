import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadCorroboration,previewCorroboration} from '../scripts/preview-historical-corroboration.mjs';

const input=loadCorroboration();
const preview=previewCorroboration(input);
const mutate=fn => { const copy=structuredClone(input);fn(copy);return previewCorroboration(copy); };
test('five archived documents partition only the 71 unresolved selections',()=>{
  assert.deepEqual(preview.summary,{previousLocalMappings:61,unresolvedSelections:71,acquiredDocuments:5,
    sourceRows:219,exactPendingPairs:59,noExactPair:10,held:2,ambiguous:0,exactPendingPairsWithBirthDateCollision:3});
  assert.equal(preview.canImport,false);assert.equal(preview.canPublish,false);
  assert.equal(preview.writesPerformed,0);assert.equal(preview.newPlayerAllocations,0);
  assert.deepEqual(preview.canonicalBindings,[]);
  assert.ok(preview.entries.every(e=>e.canonicalPlayerId===null && !e.identityApproved && !e.membershipVerified));
  const linked=new Set(input.baseline.selectionDecisions.map(d=>d.matchLocalReference));
  assert.ok(preview.entries.every(e=>!linked.has(e.matchLocalReference)));
});
test('frozen preview reproduces exactly without rewriting it',()=>{
  assert.deepEqual(preview,JSON.parse(readFileSync('data-staging/thai-league-2/2025-26/edition-208-corroboration-preview-20261012.json')));
});
test('Yannarit remains held despite a second exact row and keeps goalkeeper collision',()=>{
  const entry=preview.entries.find(e=>e.name==='YANNARIT SUKCHAROEN');
  assert.equal(entry.status,'RETAINED_IDENTITY_HOLD');assert.equal(entry.matchingRows.length,1);
  assert.equal(entry.matchingRows[0].shirtNumber,28);
  assert.deepEqual(entry.sameClubBirthDateCollisions.map(r=>[r.name,r.shirtNumber,r.position]),
    [['YANNASIT SUKCHAROEN',45,'GK']]);
});
test('same-DOB Rasisalai rows stay separate and flagged for person review',()=>{
  for(const name of ['NATCHANON YONGSAKOOL','NATTAPON YONGSAKOOL']) {
    const e=preview.entries.find(r=>r.name===name);
    assert.equal(e.matchingRows.length,1);assert.equal(e.matchingRows[0].name,name);
    assert.equal(e.sameClubBirthDateCollisions.length,1);
    assert.notEqual(e.sameClubBirthDateCollisions[0].name,name);
    assert.equal(e.identityApproved,false);
  }
});
test('a matching shirt and DOB cannot substitute for a literal name match',()=>{
  const result=mutate(i=>{i.extraction.documents[0].rows.find(r=>r.name==='DENIS PAUL KUN DARBELLAY').name+='X';});
  assert.equal(result.entries.find(r=>r.name==='DENIS PAUL KUN DARBELLAY').status,'NO_EXACT_PAIR_IN_ACQUIRED_DOCUMENTS');
});
test('a matching name and shirt cannot substitute for exact DOB',()=>{
  const result=mutate(i=>{i.extraction.documents[0].rows.find(r=>r.name==='DENIS PAUL KUN DARBELLAY').dateOfBirth='1998-06-06';});
  assert.equal(result.summary.exactPendingPairs,58);
});
test('raw unresolved name artifacts are preserved, never normalized into guessed people',()=>{
  const entry=preview.entries.find(r=>r.name.includes('NUTTHAWAT'));
  assert.ok(entry.name.startsWith('◌'));assert.equal(entry.matchingRows.length,0);
});
for(const [label,change,error] of [
  ['club mismatch',i=>{i.extraction.documents[0].rows[0].providerClubId=999;},/SOURCE_ROW_CONTEXT_DRIFT/],
  ['missing second page review',i=>{i.review.documents[0].pagesVisuallyReviewed=[1];},/DOCUMENT_REVIEW_DRIFT/],
  ['wrong ordered teams',i=>{i.review.documents[0].orderedTeams.reverse();},/DOCUMENT_REVIEW_DRIFT/],
  ['duplicate source shirt',i=>{i.extraction.documents[0].rows[1].shirtNumber=i.extraction.documents[0].rows[0].shirtNumber;},/DUPLICATE_SOURCE_SELECTION/],
  ['invalid coordinates',i=>{i.extraction.documents[0].rows[0].row=0;},/SOURCE_ROW_CONTEXT_DRIFT/],
  ['publication flag',i=>{i.extraction.canPublish=true;},/EXTRACTION_SCOPE_DRIFT/],
  ['changed baseline count',i=>{i.baseline.summary.proposedLocalLinks=62;},/BASELINE_SCOPE_DRIFT/],
  ['removed identity hold',i=>{i.identity.rows.find(r=>r.name==='YANNARIT SUKCHAROEN').name='Changed';},/UNRESOLVED_PARTITION_DRIFT/],
]) test(`reject ${label}`,()=>assert.throws(()=>mutate(change),error));
