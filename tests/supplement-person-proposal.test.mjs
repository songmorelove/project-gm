import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildSupplementPeople,loadSupplementPeople,supplementPersonPaths} from '../scripts/propose-supplement-historical-people.mjs';

const input=loadSupplementPeople();
const result=buildSupplementPeople(input);
const change=fn=>{const x=structuredClone(input);fn(x);return buildSupplementPeople(x);};
test('five reviewed pairs produce provisional people, not identities or writes',()=>{
  assert.deepEqual(result.summary,{reviewedPairs:5,proposedPeople:5,newlyHeldSelections:0,withoutSecondPair:5,
    retainedSpellingHolds:1,priorLocalMappingsUnchanged:121,canonicalBindingsAdded:0});
  assert.deepEqual(result.proposedPeople.map(p=>p.proposedCore.name).sort(),[
    'ADISAK SEEBUNMEE','LESLIE ADJEI ABLORH','PANUPONG PHUAKPHRALAP','SUPHOT WONGHOI','VORAMETH YODSANIT']);
  assert.deepEqual(result.inventorySnapshot.counts,{people:192,aliases:17,observations:316,aliasEvidence:0,sourceIdentities:0});
  assert.equal(result.proposedPeople.reduce((n,p)=>n+p.proposedObservations.length,0),10);
  assert.equal(new Set(result.proposedPeople.map(p=>p.provisionalPersonKey)).size,5);
  for(const key of ['canImport','canPublish','identityApproved','inventoryReadDuringRegeneration'])assert.equal(result[key],false);
  for(const key of ['databaseWrites','newPlayerAllocations'])assert.equal(result[key],0);
  for(const key of ['canonicalBindings','reservedPlayerIds','commands'])assert.deepEqual(result[key],[]);
  assert.ok(result.proposedPeople.every(p=>p.canonicalPlayerId===null&&!p.identityApproved&&!p.membershipVerified&&p.sourcePlayerId===null));
});
test('five missing pairs and Patcharapol spelling hold remain unchanged',()=>{
  assert.equal(result.retainedQueue.filter(r=>r.status==='NO_EXACT_PAIR_IN_ACQUIRED_DOCUMENTS').length,5);
  assert.equal(result.retainedQueue.find(r=>r.status==='RETAINED_IDENTITY_HOLD').name,'PATCHARAPOL INTANEE');
  assert.ok(result.retainedQueue.find(r=>r.name.includes('NUTTHAWAT')).name.startsWith('◌'));
  assert.ok(result.retainedQueue.every(r=>r.canonicalPlayerId===null&&!r.identityApproved));
});
test('saved output regenerates deterministically without input mutations',()=>{
  const copy=structuredClone(input);assert.deepEqual(buildSupplementPeople(copy),result);assert.deepEqual(copy,input);
  assert.deepEqual(result,JSON.parse(readFileSync(supplementPersonPaths.proposal)));
});
for(const field of ['name','full_name','date_of_birth'])test(`canonical ${field} collision holds without guessing reuse`,()=>{
  const p=result.proposedPeople[0].proposedCore;
  const out=change(x=>x.inventory.people.push({id:'PLY_999999',name:'Unrelated',full_name:'Unrelated',date_of_birth:'1900-01-01',
    [field]:field==='date_of_birth'?p.dateOfBirth:p.name.toLowerCase()}));
  assert.equal(out.summary.proposedPeople,4);assert.equal(out.summary.newlyHeldSelections,1);
  assert.equal(out.heldSelections[0].canonicalPlayerId,null);
});
for(const key of ['aliases','observations','aliasEvidence'])test(`${key} collision is held even with different canonical name`,()=>{
  const name=result.proposedPeople[0].proposedCore.name;
  const out=change(x=>x.inventory[key].push({id:'synthetic',player_id:'PLY_000001',alias:name,
    observed_name:name,name,ordinal:99,state:'PENDING',reference:'synthetic',observation_id:null}));
  assert.equal(out.summary.newlyHeldSelections,1);assert.equal(out.summary.proposedPeople,4);
});
test('full 132-selection scope detects a same-DOB collision outside the five candidates',()=>{
  const key=input.supplement.baseline.selectionDecisions[0].matchLocalReference;
  const out=change(x=>{x.supplement.identity.rows.find(r=>r.matchLocalReference===key).dateOfBirth=result.proposedPeople[0].proposedCore.dateOfBirth;});
  assert.equal(out.summary.newlyHeldSelections,1);
  assert.equal(out.heldSelections[0].screening.batchConflicts[0].matchLocalReference,key);
});
for(const [label,fn,error] of [
  ['wrong project',x=>{x.inventory.projectId='production';},/READ_ONLY_INVENTORY_REQUIRED/],
  ['not read-only',x=>{x.inventory.transactionReadOnly='off';},/READ_ONLY_INVENTORY_REQUIRED/],
  ['missing inventory collection',x=>{delete x.inventory.aliases;},/COMPLETE_INVENTORY_ARRAYS_REQUIRED/],
  ['dangling alias',x=>{x.inventory.aliases.push({player_id:'missing',alias:'synthetic'});},/DANGLING_INVENTORY_PERSON_REFERENCE/],
  ['pre-evidence snapshot',x=>{x.inventory.observedAt='2026-10-11T20:30:00Z';},/POST_EVIDENCE_INVENTORY_REQUIRED/],
  ['future snapshot',x=>{x.inventory.observedAt='2099-01-01T00:00:00Z';},/POST_EVIDENCE_INVENTORY_REQUIRED/],
  ['query hash drift',x=>{x.inventory.query.sha256='0'.repeat(64);},/INVENTORY_INPUT_PINS_REQUIRED/],
  ['inventory hash drift',x=>{x.inventory.fileSha256='0'.repeat(64);},/INVENTORY_INPUT_PINS_REQUIRED/],
  ['changed frozen preview',x=>{x.frozenPreview.entries[0].name='Changed';},/REVIEWED_SUPPLEMENT_PREVIEW_DRIFT/],
  ['historical source row changed',x=>{x.candidate.matches.find(m=>m.providerMatchId===37039).lineups.home.find(r=>r.number===14).name='Changed';},/HISTORICAL_EXTRACTED_ROW_DRIFT/],
  ['original page omitted',x=>{x.originalReview.originalPagesReviewed[0].pages=[1];},/REVIEWED_PAIR_CONTEXT_DRIFT/],
  ['original review approval leakage',x=>{x.originalReview.identityApproved=true;},/ORIGINAL_REVIEW_BOUNDARY_DRIFT/],
  ['PDF pin omitted',x=>{x.sourceFiles=x.sourceFiles.filter(s=>!s.path.endsWith('37025-starting-list-en.pdf'));},/PAIR_DOCUMENT_PIN_REQUIRED/],
  ['duplicate input pin',x=>{x.sourceFiles.push(x.sourceFiles[0]);},/INVENTORY_INPUT_PINS_REQUIRED/],
])test(`reject ${label}`,()=>assert.throws(()=>change(fn),error));
