import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildSupplementPersonWrite,loadSupplementPersonWrite,resolveSupplementSources,
  supplementWritePaths,supplementWriteOutput} from '../scripts/propose-supplement-person-write.mjs';
import {assessPersonWriteDelta} from '../scripts/propose-historical-person-write.mjs';

const root = fileURLToPath(new URL('..',import.meta.url));
const inputs = loadSupplementPersonWrite(root);
const build = (input=inputs) => buildSupplementPersonWrite(structuredClone(input));
const proposal = build();
const clone = () => structuredClone(inputs);
const replay = () => {
  const inv = structuredClone(inputs.inventory);
  for (const [key,rows] of Object.entries(proposal.inserts)) inv[key].push(...structuredClone(rows));
  return inv;
};

test('five people / 31 conditional rows; original sources reused without updates or authority', () => {
  assert.deepEqual(proposal.summary,{proposedPeople:5,proposedObservations:10,proposedNameDobFacts:10,
    proposedSourceRecords:3,proposedSourcePolicies:3,reusedSourceRecords:3,reusedSourcePolicies:3,
    totalProposedInserts:31,proposedUpdates:0,proposedDeletes:0,manualClassifiedPeople:0,
    heldSelections:1,remainingWithoutReviewedPair:5});
  assert.equal(proposal.decisions[0].proposedPlayerId,'PLY_000193');
  assert.equal(proposal.decisions.at(-1).proposedPlayerId,'PLY_000197');
  assert.ok(proposal.decisions.every(p => p.approved === false));
  for (const key of ['canImport','canPublish','identityApproved']) assert.equal(proposal[key],false);
  for (const key of ['databaseReads','databaseWrites']) assert.equal(proposal[key],0);
  for (const key of ['allocatedPlayerIds','reservedPlayerIds','canonicalBindings','commands']) assert.deepEqual(proposal[key],[]);
  assert.deepEqual(Object.keys(proposal.inserts),['sourceRecords','sourcePolicies','people','observations','facts']);
  for (const d of proposal.documents.filter(d => d.action === 'REUSE_UNCHANGED')) {
    assert.ok(!proposal.inserts.sourceRecords.some(s => s.id === d.existingSource.id));
    assert.ok(!proposal.inserts.sourcePolicies.some(p => p.id === d.existingPolicy.id));
  }
});

test('two row-addressed observations and name/DOB facts for each person, not performance or membership', () => {
  for (const p of proposal.decisions) {
    const observations = proposal.inserts.observations.filter(o => o.player_id === p.proposedPlayerId);
    const facts = proposal.inserts.facts.filter(f => f.player_id === p.proposedPlayerId);
    assert.equal(observations.length,2); assert.equal(facts.length,2);
    assert.equal(new Set(observations.map(o => o.reference)).size,2);
    for (const o of observations) {
      assert.equal(o.source_player_id,null);
      assert.ok(proposal.documents.some(d => d.proposedSource.id === o.source_id));
      assert.match(o.review_reference,/SHA256 [a-f0-9]{64}; page \d+, table \d+, row \d+/);
      assert.match(o.review_reference,/from one publisher, not provider-ID proof; requires explicit person approval/);
    }
    for (const f of facts) {
      assert.equal(f.observation_id,p.observationIds.historical);
      assert.equal(f.value,p.proposedCore[f.field === 'dob' ? 'dateOfBirth' : 'fullName']);
    }
  }
  assert.equal(proposal.retainedQueue.length,6);
  assert.ok(proposal.retainedQueue.some(p => p.name === 'PATCHARAPOL INTANEE'));
  assert.ok(proposal.inserts.people.every(p => p.height_cm === null && p.nationality === null && p.photo_url === null));
});

test('fresh canonical, DOB, alias, observed name and alias-evidence collisions fail closed', () => {
  for (const kind of ['core','dob','alias','observation','aliasEvidence']) {
    const x = clone(), p = x.batch.proposedPeople[0].proposedCore, inv = x.inventory;
    if (kind === 'core') inv.people[0].full_name = p.fullName;
    if (kind === 'dob') inv.people[0].date_of_birth = p.dateOfBirth;
    if (kind === 'alias') inv.aliases.push({player_id:inv.people[0].id,ordinal:99,alias:p.name});
    if (kind === 'observation') inv.observations.push({id:'QC',player_id:inv.people[0].id,observed_name:p.name});
    if (kind === 'aliasEvidence') inv.aliasEvidence.push({id:'QC',player_id:inv.people[0].id,name:p.name});
    assert.throws(() => build(x),/FRESH_PERSON_COLLISION/,kind);
  }
});

test('existing source and policy must both match exactly; no ID-only or URL-only reuse', () => {
  const sourceId = 'SRC_PIPE03_E208_M304_SL_EN';
  for (const [key,value] of [['source_name','Changed'],['source_url','https://thaileague.co.th/other'],
    ['data_category','Restricted'],['retrieved_at','2026-10-09T16:21:18.852001+00:00']]) {
    const x = clone(); x.inventory.sourceRecords.find(s => s.id === sourceId)[key] = value;
    assert.throws(() => build(x),/REUSED_SOURCE_DRIFT/,key);
  }
  for (const [key,value] of [['rights','Unverified'],['reference','Changed'],['namespace','other']]) {
    const x = clone(); x.inventory.sourcePolicies.find(s => s.id === sourceId)[key] = value;
    assert.throws(() => build(x),/REUSED_POLICY_DRIFT/,key);
  }
  for (const table of ['sourceRecords','sourcePolicies']) {
    const x = clone(); x.inventory[table] = x.inventory[table].filter(s => s.id !== sourceId);
    assert.throws(() => build(x),/EXACT_EXISTING_(SOURCE|POLICY)_REQUIRED/,table);
  }
});

test('duplicate source URL or policy namespace cannot bypass unique exact reuse', () => {
  for (const table of ['sourceRecords','sourcePolicies']) {
    const x = clone(), row = x.inventory[table].find(s => s.id === 'SRC_PIPE03_E208_M304_SL_EN');
    x.inventory[table].push({...row,id:'QC_OTHER_ID'});
    assert.throws(() => build(x),/EXACT_EXISTING_(SOURCE|POLICY)_REQUIRED/);
  }
});

test('new sources and policy IDs / natural keys must be absent', () => {
  for (const [table,key] of [['sourceRecords','id'],['sourceRecords','source_url'],
    ['sourcePolicies','id'],['sourcePolicies','namespace']]) {
    const x = clone(), row = {...proposal.inserts[table][0]};
    if (key !== 'id') row.id = 'QC_OTHER_ID';
    x.inventory[table].push(row);
    assert.throws(() => build(x),/NEW_(SOURCE|POLICY)_COLLISION/,table + ':' + key);
  }
});

test('full dated read-only inventory required; stale/future/foreign/incomplete reads rejected', () => {
  for (const [key,value] of [['status','UNKNOWN'],['projectId','production'],['projectName','production'],
    ['transactionReadOnly','off'],['transactionIsolation','read committed'],['databaseWrites',1],['canImport',true],
    ['observedAt',inputs.batch.inventorySnapshot.observedAt],['observedAt','2099-01-01T00:00:00Z'],
    ['facts',undefined],['sourcePolicies',undefined]]) {
    const x = clone(); x.inventory[key] = value;
    assert.throws(() => build(x),/INVENTORY_REQUIRED/,key);
  }
});

test('new acquisition metadata cannot diverge from reviewed extraction', () => {
  for (const [key,value] of [['documentUrl','https://thaileague.co.th/replaced.pdf'],['date','2026-04-01'],
    ['archivedAt','2026-10-11T19:16:20Z'],['sha256','a'.repeat(64)],['sourceMatchNumber',999]]) {
    const x = clone(); x.acquisition.documents[0][key] = value;
    assert.throws(() => build(x),/REVIEWED_ACQUISITION_METADATA_DRIFT/,key);
  }
  const x = clone(); x.acquisition.entryUrl = 'https://untrusted.example';
  assert.throws(() => build(x),/ACQUISITION_SCOPE_DRIFT/);
});

test('old source acquisition context and prior proposal are independently checked', () => {
  const x = clone(); x.priorProposal.documents.find(d => d.proposedSource.id === 'SRC_PIPE03_E208_M304_SL_EN')
    .proposedPolicy.reference = 'Changed';
  assert.throws(() => build(x),/PREVIOUS_SOURCE_METADATA_DRIFT/);
  const y = clone(); y.batchInputs.candidate.matches.find(m => m.providerMatchId === 37039).header.date = '2026-04-01';
  assert.throws(() => resolveSupplementSources(y),/SOURCE_CONTEXT_OR_ARCHIVE_TIME_DRIFT/);
});

test('reviewed person proposal including retained holds cannot be rewritten implicitly', () => {
  for (const change of [x => { x.batch.proposedPeople[0].proposedCore.name = 'Other'; },
    x => { x.batch.retainedQueue.pop(); },
    x => { x.batch.proposedPeople.pop(); }]) {
    const x = clone(); change(x); assert.throws(() => build(x),/REVIEWED_FIVE_PERSON_BATCH_DRIFT/);
  }
});

test('query, reviewed document and required inputs remain pinned', () => {
  const x = clone(); x.inventory.query.sha256 = '0'.repeat(64);
  assert.throws(() => build(x),/INVENTORY_QUERY_HASH_DRIFT/);
  for (const path of [supplementWritePaths.inventory,supplementWritePaths.priorProposal,
    inputs.batch.sourceFiles.find(s => s.path.endsWith('.pdf')).path]) {
    const y = clone(); y.sourceFiles = y.sourceFiles.filter(s => s.path !== path);
    assert.throws(() => build(y),/MISSING_(WRITE_INPUT|REVIEWED_SOURCE)_PIN/);
  }
});

test('observation natural key is checked even when a different ID has an unresolved name', () => {
  const x = clone(), row = proposal.inserts.observations[0];
  x.inventory.observations.push({...row,id:'QC_DIFFERENT_ID',player_id:null,observed_name:'Different name'});
  assert.throws(() => build(x),/OBSERVATION_REFERENCE_COLLISION/);
});

test('unchanged baseline proposes 31 rows, exact replay is all no-op, partial writes stop', () => {
  assert.deepEqual(assessPersonWriteDelta(proposal,inputs.inventory),{status:'EXACT_INSERT_PROPOSAL',proposedInserts:31,noOps:0});
  assert.deepEqual(assessPersonWriteDelta(proposal,replay()),{status:'EXACT_REPLAY_NO_OP',proposedInserts:0,noOps:31});
  const inv = structuredClone(inputs.inventory); inv.people.push(proposal.inserts.people[0]);
  assert.equal(assessPersonWriteDelta(proposal,inv).status,'PARTIAL_BATCH_BLOCKED');
});

test('replay detects row conflict and any reused or non-target baseline drift', () => {
  const inv = replay(); inv.people.at(-1).name = 'Changed';
  assert.equal(assessPersonWriteDelta(proposal,inv).status,'CONFLICT');
  for (const table of ['sourceRecords','sourcePolicies','people','observations','facts','aliases','aliasEvidence','sourceIdentities']) {
    const changed = replay();
    if (changed[table].length) changed[table][0].qcUnexpected = true;
    else changed[table].push({id:'QC_EXTRA'});
    assert.equal(assessPersonWriteDelta(proposal,changed).status,'BASELINE_DRIFT',table);
  }
});

test('deterministic build does not mutate inputs and frozen result regenerates exactly', () => {
  const x = clone(), before = structuredClone(x); const result = buildSupplementPersonWrite(x);
  assert.deepEqual(x,before); assert.deepEqual(result,proposal);
  assert.deepEqual(JSON.parse(readFileSync(new URL('../'+supplementWriteOutput,import.meta.url))),proposal);
  for (const s of proposal.sourceFiles) assert.equal(createHash('sha256').update(
    readFileSync(new URL('../'+s.path,import.meta.url))).digest('hex'),s.sha256,s.path);
});

test('only used supplementary documents are proposed; name facts use the schema field',()=>{
  assert.equal(proposal.documents.length,6);
  assert.deepEqual(proposal.documents.filter(d=>d.action==='PROPOSE_INSERT').map(d=>d.matchReference[3]).sort(),[282,285,286]);
  assert.ok(!proposal.documents.some(d=>d.matchReference[3]===284));
  assert.equal(inputs.acquisition.documents.length,4);
  assert.deepEqual([...new Set(proposal.inserts.facts.map(f=>f.field))].sort(),['dob','officialName']);
  assert.ok(proposal.inserts.observations.every(o=>o.observed_at===inputs.batch.inventorySnapshot.observedAt));
  assert.match(proposal.observationTimeBasis,/not a visual-review instant/);
});

test('unused acquired document still must match retained reviewed metadata',()=>{
  const x=clone();x.acquisition.documents.find(d=>d.providerMatchId===37023).sha256='0'.repeat(64);
  assert.throws(()=>build(x),/REVIEWED_ACQUISITION_METADATA_DRIFT/);
});
