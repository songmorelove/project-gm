import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCorroboratedPeople,loadCorroboratedPeople} from '../scripts/propose-corroborated-historical-people.mjs';

const input=loadCorroboratedPeople();
const result=buildCorroboratedPeople(input);
const change=fn=>{const copy=structuredClone(input);fn(copy);return buildCorroboratedPeople(copy);};
test('60 source-reviewed proposals preserve 61 prior mappings and all 11 remaining entries',()=>{
  assert.deepEqual(result.summary,{reviewedPairs:60,proposedPeople:60,manualClassifiedPeople:4,
    newlyHeldSelections:0,retainedSpellingHolds:1,withoutSecondPair:10,priorLocalMappingsUnchanged:61,canonicalBindingsAdded:0});
  assert.equal(result.proposedPeople.reduce((n,p)=>n+p.proposedObservations.length,0),120);
  assert.equal(result.canImport,false);assert.equal(result.canPublish,false);assert.equal(result.identityApproved,false);
  assert.equal(result.databaseWrites,0);assert.equal(result.newPlayerAllocations,0);
  assert.deepEqual(result.commands,[]);assert.deepEqual(result.canonicalBindings,[]);assert.deepEqual(result.reservedPlayerIds,[]);
  assert.equal(new Set(result.proposedPeople.map(p=>p.provisionalPersonKey)).size,60);
  assert.ok(result.proposedPeople.every(p=>p.canonicalPlayerId===null&&!p.identityApproved&&!p.membershipVerified));
});
test('two simultaneous source-row groups stay four separate provisional people, never aliases',()=>{
  const rows=result.proposedPeople.filter(p=>p.manualDisposition);
  assert.deepEqual(rows.map(p=>p.proposedCore.name).sort(),[
    'NATCHANON YONGSAKOOL','NATTAPON YONGSAKOOL','YANNARIT SUKCHAROEN','YANNASIT SUKCHAROEN']);
  assert.equal(new Set(rows.map(p=>p.provisionalPersonKey)).size,4);
  assert.ok(rows.every(p=>p.screening.batchConflicts.length===1 && p.screening.batchConflicts[0].sameBirthDate));
});
test('Yannarit source hold reconsideration is additive; original snapshot remains held',()=>{
  assert.ok(result.proposedPeople.some(p=>p.proposedCore.name==='YANNARIT SUKCHAROEN'));
  const old=JSON.parse(readFileSync('data-staging/thai-league-2/2025-26/edition-208-corroboration-preview-20261012.json'));
  assert.equal(old.entries.find(e=>e.name==='YANNARIT SUKCHAROEN').status,'RETAINED_IDENTITY_HOLD');
  assert.equal(result.retainedQueue.filter(e=>e.status==='RETAINED_IDENTITY_HOLD')[0].name,'PATCHARAPOL INTANEE');
});
test('saved proposal regenerates exactly from pinned evidence without mutating inputs',()=>{
  const copy=structuredClone(input);assert.deepEqual(buildCorroboratedPeople(copy),result);assert.deepEqual(copy,input);
  assert.deepEqual(result,JSON.parse(readFileSync('data-staging/thai-league-2/2025-26/edition-208-corroborated-person-proposal-20261012.json')));
  assert.equal(result.inventorySnapshot.counts.people,132);assert.equal(result.inventoryReadDuringRegeneration,false);
});
test('new canonical name collision holds instead of allocating or reusing a person',()=>{
  const p=result.proposedPeople.find(p=>!p.manualDisposition);
  const changed=change(i=>i.inventory.people.push({id:'PLY_999999',name:p.proposedCore.name,
    full_name:p.proposedCore.name,date_of_birth:'1900-01-01'}));
  assert.equal(changed.summary.proposedPeople,59);assert.equal(changed.summary.newlyHeldSelections,1);
  assert.equal(changed.heldSelections[0].canonicalPlayerId,null);
});
test('new same-DOB canonical hit overrides the explicit distinct-source disposition',()=>{
  const changed=change(i=>i.inventory.people.push({id:'PLY_999999',name:'Synthetic collision',
    full_name:'Synthetic collision',date_of_birth:'1998-01-20'}));
  assert.equal(changed.summary.proposedPeople,58);assert.equal(changed.summary.newlyHeldSelections,2);
});
test('alias and observed-name collisions are not missed when core name differs',()=>{
  const name=result.proposedPeople.find(p=>!p.manualDisposition).proposedCore.name;
  for(const key of ['aliases','observations','aliasEvidence']) {
    const changed=change(i=>i.inventory[key].push({id:'synthetic',player_id:'PLY_000001',
      alias:name,observed_name:name,name,ordinal:99,state:'PENDING',reference:'synthetic',observation_id:null}));
    assert.equal(changed.summary.newlyHeldSelections,1,key);
  }
});
for(const [label,fn,error] of [
  ['query hash drift',i=>{i.inventory.query.sha256='0'.repeat(64);},/INVENTORY_QUERY_PIN_REQUIRED/],
  ['inventory predates review',i=>{i.inventory.observedAt='2026-10-10T00:00:00Z';},/POST_REVIEW_INVENTORY_REQUIRED/],
  ['future inventory time',i=>{i.inventory.observedAt='2099-01-01T00:00:00Z';},/POST_REVIEW_INVENTORY_REQUIRED/],
  ['non-read-only inventory',i=>{i.inventory.transactionReadOnly='off';},/READ_ONLY_INVENTORY_REQUIRED/],
  ['wrong project',i=>{i.inventory.projectId='production';},/READ_ONLY_INVENTORY_REQUIRED/],
  ['person approval leakage',i=>{i.review.identityApproved=true;},/PERSON_REVIEW_BOUNDARY_DRIFT/],
  ['unreviewed omitted row',i=>{i.review.rows.pop();},/EXACT_SIXTY_REVIEWS_REQUIRED/],
  ['duplicate review row',i=>{i.review.rows[1]=i.review.rows[0];},/EXACT_SIXTY_REVIEWS_REQUIRED/],
  ['pair hash drift',i=>{i.review.rows[0].historicalRowSha256='0'.repeat(64);},/REVIEWED_PAIR_BYTES_DRIFT/],
  ['incomplete original-page review',i=>{i.review.originalPagesReviewed[0].pages=[1];},/ORIGINAL_VISUAL_REVIEW_REQUIRED|SOURCE_PAIR_CONTEXT_DRIFT/],
  ['manual classification omitted',i=>{i.review.manualDispositions.pop();},/MANUAL_GROUP_SCOPE_DRIFT/],
  ['manual shirt collision',i=>{i.review.manualDispositions[0].shirts=[45,45];},/MANUAL_DISPOSITION_DRIFT/],
  ['historical position conflict',i=>{i.candidate.matches.find(m=>m.providerMatchId===37038).lineups.home.find(r=>r.number===28).position='GK';},/MANUAL_PAIR_SOURCE_DRIFT/],
]) test(`reject ${label}`,()=>assert.throws(()=>change(fn),error));
