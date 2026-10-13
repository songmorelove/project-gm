import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildHistoricalPersonBatch, loadHistoricalPersonBatchInputs} from '../scripts/propose-historical-person-batch.mjs';
import {buildPersonProposal} from '../scripts/propose-historical-cross-season-people.mjs';

const inputs = loadHistoricalPersonBatchInputs(fileURLToPath(new URL('..', import.meta.url)));
const build = change => buildHistoricalPersonBatch({...structuredClone(inputs), ...change});
const artifact = 'data-staging/thai-league-2/2025-26/edition-208-person-batch-proposal-20261011.json';

test('retained inventory and full queue yield 57 proposals, two held, and 69 without reviewed pairs', () => {
  const result = build();
  assert.deepEqual(result.summary, {queuedSelections: 128, reviewedSelections: 59, priorProposals: 50,
    additionalReviewedPairs: 7, additionalProposals: 7, proposedPeople: 57, heldSelections: 2,
    remainingWithoutReviewedPair: 69, proposedObservations: 114, proposedNameDobFacts: 114,
    approvedCanonicalIdentities: 0, allocatedPlayerIds: 0, historicalDatabaseBindingsAdded: 0});
  assert.deepEqual(result.heldSelections.map(r => r.evidence.historical.nameAsPrinted).sort(), ['PATCHARAPOL INTANEE', 'YANNARIT SUKCHAROEN']);
  const refs = [...result.proposedPeople, ...result.heldSelections].map(p => p.matchLocalReference).concat(result.pendingSelectionReferences);
  assert.equal(new Set(refs).size, 128);
  assert.deepEqual(refs.sort(), inputs.cross.preview.rows.map(r => r.matchLocalReference).sort());
});

test('prior 50, manual dispositions and holds survive byte-equivalent object comparison without new approvals', () => {
  const result = build();
  for (const row of inputs.prior.proposedPeople) assert.deepEqual(result.proposedPeople.find(r => r.matchLocalReference === row.matchLocalReference), row);
  for (const row of inputs.prior.heldSelections) assert.deepEqual(result.heldSelections.find(r => r.matchLocalReference === row.matchLocalReference), row);
  assert.deepEqual(result.manualDispositions, inputs.prior.manualDispositions);
  assert.equal(result.inventoryReadThisRun, false);
  assert.deepEqual(result.inventorySnapshot, inputs.prior.inventorySnapshot);
  for (const key of ['canImport', 'canPublish', 'identityApproved']) assert.equal(result[key], false);
  for (const key of ['databaseReads', 'databaseWrites', 'newPlayerAllocations']) assert.equal(result[key], 0);
  for (const key of ['canonicalBindings', 'reservedPlayerIds', 'membershipProposals', 'sourceIdentityProposals', 'aliasProposals', 'performanceProposals']) assert.deepEqual(result[key], []);
});

test('new observations describe two historical matches, never a current roster or a provider player ID', () => {
  const result = build();
  const added = result.proposedPeople.filter(p => p.evidence.corroboratingHistorical);
  assert.equal(added.length, 7);
  for (const person of added) {
    assert.equal(person.canonicalPlayerId, null);
    assert.equal(person.identityApproved, false);
    assert.equal(person.evidence.selectedCurrent, undefined);
    assert.equal(person.evidence.historical.providerMatchId, 37037);
    assert.equal(person.evidence.corroboratingHistorical.providerMatchId, 37385);
    assert.equal(person.evidence.corroboratingHistorical.season, '2025/26');
    assert.deepEqual(Object.keys(person.proposedCore), ['name', 'fullName', 'dateOfBirth']);
    assert.deepEqual(person.proposedFacts.map(f => f.field), ['officialName', 'dob']);
    assert.deepEqual(person.proposedObservations.map(o => o.evidenceRole), ['historical', 'corroboratingHistorical']);
    assert.ok(person.proposedObservations.every(o => o.sourcePlayerId === null && o.identityState === 'PENDING_CANONICAL_REVIEW'));
    assert.notEqual(person.proposedObservations[0].reference, person.proposedObservations[1].reference);
  }
  assert.equal(inputs.second.matches.find(m => m.providerMatchId === 37385).canImport, false);
});

test('canonical core, alias, observation and alias-evidence hits independently hold a new candidate', () => {
  for (const kind of ['name', 'dob', 'alias', 'observation', 'aliasEvidence']) {
    const changed = structuredClone(inputs), row = changed.review.rows[0], inv = changed.cross.inventory;
    if (kind === 'name') inv.people[0].full_name = row.historical.nameAsPrinted;
    if (kind === 'dob') inv.people[0].date_of_birth = row.historical.dateOfBirth;
    if (kind === 'alias') inv.aliases.push({player_id: inv.people[0].id, ordinal: 2, alias: row.historical.nameAsPrinted});
    if (kind === 'observation') inv.observations.push({id: 'TEST_OBS', player_id: null, observed_name: row.historical.nameAsPrinted});
    if (kind === 'aliasEvidence') inv.aliasEvidence.push({id: 'TEST_ALIAS', player_id: inv.people[0].id, name: row.historical.nameAsPrinted});
    changed.prior = buildPersonProposal(changed.cross);
    const result = buildHistoricalPersonBatch(changed);
    assert.equal(result.summary.additionalProposals, 6, kind);
    assert.equal(result.heldSelections.find(r => r.matchLocalReference === row.matchLocalReference).status, 'HELD_EXISTING_INVENTORY_CANDIDATE');
  }
});

test('a collision outside all 59 reviewed rows still blocks a new proposal', () => {
  const changed = structuredClone(inputs), row = changed.review.rows[0];
  const outside = changed.cross.preview.rows.find(q =>
    !changed.cross.review.rows.some(v => v.matchLocalReference === q.matchLocalReference) &&
    !changed.review.rows.some(v => v.matchLocalReference === q.matchLocalReference));
  outside.historical.dateOfBirth = row.historical.dateOfBirth;
  changed.prior = buildPersonProposal(changed.cross);
  const result = buildHistoricalPersonBatch(changed);
  const held = result.heldSelections.find(r => r.matchLocalReference === row.matchLocalReference);
  assert.equal(result.summary.additionalProposals, 6);
  assert.equal(held.status, 'HELD_BATCH_COLLISION_REQUIRES_MANUAL_CLASSIFICATION');
  assert.equal(held.screening.batchConflicts[0].matchLocalReference, outside.matchLocalReference);
  assert.equal(held.screening.batchConflicts[0].includedInReviewedBatch, false);
  assert.equal(held.screening.batchConflicts[0].includedIn52PairVisualReview, undefined);
});

test('same shirt never overrides the exact document name, DOB, side, coordinates or separate match', () => {
  for (const [field, value] of [['nameAsPrinted', 'ANOTHER PERSON'], ['dateOfBirth', '2000-01-01'],
    ['side', 'home'], ['providerMatchId', 37037], ['row', 99], ['home', 'OTHER CLUB'], ['season', '2026/27']]) {
    const review = structuredClone(inputs.review);
    review.rows[0].corroboratingObservation[field] = value;
    assert.throws(() => build({review}), undefined, field);
  }
  const second = structuredClone(inputs.second);
  // Duplicate a reviewed shirt specifically, not an unrelated retained player.
  second.matches.find(m => m.providerMatchId === 37385).lineups.away.push(
    second.matches.find(m => m.providerMatchId === 37385).lineups.away.find(r => r.number === 13));
  assert.throws(() => build({second}), /SOURCE_ROW_NOT_UNIQUE/);
});

test('scope, approval flags and prior proposal changes fail closed', () => {
  for (const mutate of [r => { r.canImport = true; }, r => { r.rows.pop(); },
    r => { r.rows[1] = r.rows[0]; }, r => { r.rows[0].identityApproved = true; },
    r => { r.rows[0].historical.side = 'away'; }, r => { r.documents[1].pagesVisuallyReviewed = [1]; }]) {
    const review = structuredClone(inputs.review); mutate(review);
    assert.throws(() => build({review}));
  }
  const prior = structuredClone(inputs.prior); prior.heldSelections = [];
  assert.throws(() => build({prior}), /PRIOR_PROPOSAL_NO_LONGER_REPRODUCES/);
  const first = structuredClone(inputs.first); first.canImport = true;
  assert.throws(() => build({first}), /HISTORICAL_MATCH_SCOPE_DRIFT/);
});

test('missing or conflicting input hashes cannot produce a combined batch', () => {
  assert.throws(() => build({sourceFiles: inputs.sourceFiles.slice(1)}), /SOURCE_NOT_PINNED|INPUT_NOT_PINNED/);
  const files = structuredClone(inputs.sourceFiles);
  files.find(f => f.path.endsWith('37385-starting-list-en.pdf')).sha256 = '0'.repeat(64);
  assert.throws(() => build({sourceFiles: files}), /SOURCE_NOT_PINNED/);
  assert.throws(() => build({sourceFiles: [...files, files[0]]}), /UNIQUE_PINNED_SOURCES_REQUIRED/);
});

test('all source hashes match; saved batch is reproducible and inputs are not mutated', () => {
  const before = structuredClone(inputs), result = buildHistoricalPersonBatch(inputs);
  assert.deepEqual(inputs, before);
  for (const source of result.sourceFiles) {
    const bytes = readFileSync(new URL('../' + source.path, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), source.sha256, source.path);
  }
  assert.deepEqual(result, JSON.parse(readFileSync(new URL('../' + artifact, import.meta.url))));
  assert.deepEqual(build(), result);
});
