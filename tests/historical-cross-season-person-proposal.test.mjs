import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {buildPersonProposal, loadPersonProposalInputs, screenCrossSeasonRows, songmaDisposition, paths} from '../scripts/propose-historical-cross-season-people.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const inputs = loadPersonProposalInputs(root);
const build = change => buildPersonProposal({...structuredClone(inputs), ...change});
const candidate = inputs.review.rows.find(r => r.historical.nameAsPrinted === 'ATA JESSE INIA');
const proposalPath = 'data-staging/thai-league-2/2025-26/edition-208-cross-season-person-proposal-20261011.json';

test('actual packet yields 48 uncolliding and two explicitly distinct shared-DOB proposals; two candidates held', () => {
  const result = build();
  assert.deepEqual(result.summary, {
    screenedSelections: 52, queuedSelectionsInCollisionScope: 128, proposedPeople: 50, proposalsWithoutExactInventoryOrBatchHit: 48,
    manuallyClassifiedSharedDobProposals: 2, heldSelections: 2, selectionsWithExistingInventoryHits: 1,
    selectionsWithBatchCollisions: 3, proposedObservations: 100, proposedNameDobFacts: 100,
    approvedCanonicalIdentities: 0, allocatedPlayerIds: 0, proposedMemberships: 0, proposedSourceIdentities: 0,
  });
  assert.deepEqual(result.inventorySnapshot.counts, {people: 75, aliases: 17, observations: 82, aliasEvidence: 0, sourceIdentities: 0});
  const held = result.heldSelections.find(r => r.evidence.historical.nameAsPrinted === 'PATCHARAPOL INTANEE');
  assert.equal(held.evidence.historical.nameAsPrinted, 'PATCHARAPOL INTANEE');
  assert.equal(held.status, 'HELD_CANONICAL_SPELLING_BRIDGE');
  assert.equal(held.proposedPerson, null);
  assert.deepEqual(held.screening.canonicalCoreMatches.map(r => [r.playerId, r.sameName, r.sameBirthDate]), [['PLY_000013', false, true]]);
  assert.equal(result.proposedPeople.filter(r => r.screening.existingInventoryHit).length, 0);
});

test('proposal never allocates, links, approves, infers a membership, or fabricates unknown core facts', () => {
  const result = build();
  assert.equal(result.status, 'OFFLINE_CROSS_SEASON_PERSON_PROPOSAL_NOT_APPROVED');
  for (const key of ['canImport', 'canPublish', 'identityApproved']) assert.equal(result[key], false);
  for (const key of ['canonicalBindings', 'reservedPlayerIds', 'membershipProposals', 'sourceIdentityProposals', 'aliasProposals', 'performanceProposals']) assert.deepEqual(result[key], []);
  assert.deepEqual([result.databaseReads, result.databaseWrites, result.newPlayerAllocations], [0, 0, 0]);
  assert.equal(new Set(result.proposedPeople.map(r => r.provisionalPersonKey)).size, 50);
  for (const row of [...result.proposedPeople, ...result.heldSelections]) {
    assert.equal(row.canonicalPlayerId, null);
    assert.equal(row.identityApproved, false);
  }
  for (const row of result.proposedPeople) {
    assert.match(row.provisionalPersonKey, /^PROPOSED_E208_PERSON_[a-f0-9]{20}$/);
    assert.deepEqual(Object.keys(row.proposedCore), ['name', 'fullName', 'dateOfBirth']);
    assert.equal(row.proposedCore.name, row.evidence.historical.nameAsPrinted);
    assert.equal(row.proposedObservations.length, 2);
    assert.ok(row.proposedObservations.every(o => o.sourcePlayerId === null && o.identityState === 'PENDING_CANONICAL_REVIEW'));
    assert.deepEqual(row.proposedFacts.map(f => f.field), ['officialName', 'dob']);
  }
  assert.ok(result.proposedPeople.some(r => r.proposedCore.name === 'Teeradon Poonsawat'));
  const ata = result.proposedPeople.find(r => r.proposedCore.name === 'ATA JESSE INIA');
  assert.deepEqual([ata.evidence.historical.clubAsPrinted, ata.evidence.selectedCurrent.clubAsReported], ['BANGKOK FC', 'Kasetsart FC']);
});

test('shared DOB remains a conflict; only the explicit pinned manual classification releases two provisional proposals', () => {
  const noManual = build({manualDisposition: null});
  assert.equal(noManual.proposedPeople.length, 48);
  assert.equal(noManual.heldSelections.filter(r => r.status === 'HELD_BATCH_COLLISION_REQUIRES_MANUAL_CLASSIFICATION').length, 3);
  const result = build();
  const pair = result.proposedPeople.filter(r => r.manualDisposition !== null);
  assert.equal(pair.length, 2);
  assert.ok(pair.every(r => r.screening.batchConflicts.length === 1 && !r.screening.batchConflicts[0].sameName));
  assert.deepEqual(result.manualDispositions, [songmaDisposition]);
  assert.throws(() => build({manualDisposition: {...songmaDisposition, canonicalIdentityApproved: true}}), /UNRECOGNIZED_MANUAL_DISPOSITION/);
  assert.throws(() => build({sourceFiles: inputs.sourceFiles.filter(s => !s.path.includes('37385-starting-list-en.pdf'))}), /MANUAL_DISPOSITION_SOURCE_NOT_PINNED/);
});

test('a third same-DOB selection disables the narrow two-person manual exception', () => {
  const altered = structuredClone(inputs);
  for (const source of [altered.review, altered.checklist, altered.preview]) {
    const row = source.rows.find(r => r.matchLocalReference === candidate.matchLocalReference);
    row.historical.dateOfBirth = '1996-01-13';
    if (row.selectedCurrent) row.selectedCurrent.dateOfBirth = '1996-01-13';
    if (row.currentNameAndDobMatches) row.currentNameAndDobMatches.forEach(m => { m.dateOfBirth = '1996-01-13'; });
  }
  const result = buildPersonProposal(altered);
  assert.equal(result.summary.manuallyClassifiedSharedDobProposals, 0);
  assert.equal(result.summary.proposedPeople, 47);
  assert.equal(result.heldSelections.filter(r => r.status === 'HELD_BATCH_COLLISION_REQUIRES_MANUAL_CLASSIFICATION').length, 4);
});

test('canonical name, DOB, alias, observed-name and alias-evidence hits are independent holds, never automatic matches', () => {
  for (const kind of ['name', 'dob', 'alias', 'observed', 'aliasEvidence']) {
    const inventory = structuredClone(inputs.inventory);
    if (kind === 'name') inventory.people[0].full_name = '  ata  jesse inia  ';
    if (kind === 'dob') inventory.people[0].date_of_birth = candidate.historical.dateOfBirth;
    if (kind === 'alias') inventory.aliases.push({player_id: inventory.people[0].id, alias: 'ATA JESSE INIA', ordinal: 1});
    if (kind === 'observed') inventory.observations.push({id: 'OBS_TEST', player_id: null, observed_name: 'ATA JESSE INIA', state: 'Unknown', reference: 'test'});
    if (kind === 'aliasEvidence') inventory.aliasEvidence.push({id: 'ALIAS_TEST', player_id: inventory.people[0].id, name: 'ATA JESSE INIA', observation_id: 'OBS_TEST'});
    const result = build({inventory});
    const held = result.heldSelections.find(r => r.matchLocalReference === candidate.matchLocalReference);
    assert.equal(held.status, 'HELD_EXISTING_INVENTORY_CANDIDATE', kind);
    assert.equal(held.canonicalPlayerId, null);
    assert.equal(result.proposedPeople.length, 49);
  }
});

test('Yannarit is held against Yannasit outside the 52 reviewed pairs, with full historical collision context', () => {
  const result = build();
  const held = result.heldSelections.find(r => r.evidence.historical.nameAsPrinted === 'YANNARIT SUKCHAROEN');
  assert.equal(held.status, 'HELD_BATCH_COLLISION_REQUIRES_MANUAL_CLASSIFICATION');
  assert.equal(held.screening.existingInventoryHit, false);
  assert.equal(held.screening.batchConflicts.length, 1);
  const conflict = held.screening.batchConflicts[0];
  assert.equal(conflict.name, 'YANNASIT SUKCHAROEN');
  assert.equal(conflict.dateOfBirth, '1998-01-20');
  assert.equal(conflict.includedIn52PairVisualReview, false);
  assert.equal(conflict.clubAsPrinted, 'BANGKOK FC');
  assert.equal(conflict.shirtNumber, 45);
  assert.equal(conflict.documentEvidence.page, 1);
  assert.ok(conflict.sourceGroupId && conflict.matchLocalReference && conflict.sourceReference);
  assert.equal(result.proposedPeople.some(r => r.proposedCore.name.startsWith('YANNA')), false);
  const preview = structuredClone(inputs.preview); preview.rows = preview.rows.slice(0, 52);
  assert.throws(() => build({preview}), /FULL_128_UNAPPROVED_QUEUE_REQUIRED/);
});

test('global collision keys retain source match, even when side and shirt are identical', () => {
  const other = structuredClone(candidate);
  other.historical.sourceReference = JSON.stringify(['thaileague', '2025/26', 208, 999]);
  other.matchLocalReference = JSON.stringify([other.historical.sourceReference, other.historical.side, other.historical.shirtNumber]);
  other.historical.nameAsPrinted = 'Different Source Name';
  const result = screenCrossSeasonRows([candidate, other], inputs.inventory);
  assert.ok(result.every(row => row.batchConflicts.length === 1 && row.batchConflicts[0].sameBirthDate && !row.batchConflicts[0].sameName));
  assert.ok(result.every(row => row.reportLocalScreenState === 'NO_EXACT_INVENTORY_COLLISION'));
  assert.throws(() => screenCrossSeasonRows([candidate, candidate], inputs.inventory), /DUPLICATE_MATCH_LOCAL_REFERENCE/);
});

test('review safety flags, exact selected rows, scope and full-page context fail closed', () => {
  for (const mutate of [
    v => { v.canImport = true; },
    v => { v.canonicalBindings = [{playerId: 'PLY_000076'}]; },
    v => { v.rows[0].identityApproved = true; },
    v => { v.rows[0].selectedCurrent.row += 1; },
    v => { v.documents[0].context.date = '2025-04-25'; },
    v => { v.rows[0].historical.dateOfBirth = '2000-02-30'; },
  ]) {
    const review = structuredClone(inputs.review); mutate(review);
    assert.throws(() => build({review}));
  }
  const altered = structuredClone(inputs);
  altered.review.rows[0].selectedCurrent.sourceReference[2] = 208;
  altered.checklist.rows[0].selectedCurrent.sourceReference[2] = 208;
  assert.throws(() => buildPersonProposal(altered), /EDITION_SCOPE_DRIFT/);
});

test('fresh inventory boundary, references and required source pins fail closed', () => {
  for (const mutate of [
    i => { i.transactionReadOnly = 'off'; }, i => { i.projectId = 'different'; },
    i => { i.observedAt = '2026-10-09T00:00:00Z'; }, i => { delete i.aliasEvidence; },
    i => { i.people.push(i.people[0]); }, i => { i.aliases[0].player_id = 'PLY_999999'; },
  ]) {
    const inventory = structuredClone(inputs.inventory); mutate(inventory);
    assert.throws(() => build({inventory}));
  }
  assert.throws(() => build({sourceFiles: []}), /PROPOSAL_INPUT_NOT_PINNED/);
  assert.throws(() => build({sourceFiles: [...inputs.sourceFiles, inputs.sourceFiles[0]]}), /DUPLICATE_PINNED_SOURCE/);
});

test('loader rejects changed pinned bytes and unsafe referenced paths before proposing anything', () => {
  const directory = mkdtempSync(join(tmpdir(), 'gm-cross-season-proposal-test-'));
  const put = (path, contents) => { const target = join(directory, path); mkdirSync(dirname(target), {recursive: true}); writeFileSync(target, contents); };
  try {
    put(paths.review, JSON.stringify(inputs.review)); put(paths.inventory, JSON.stringify(inputs.inventory));
    put(paths.checklist, JSON.stringify(inputs.checklist) + '\n'); put(paths.preview, JSON.stringify(inputs.preview));
    put('application/player-identity-review.mjs', '// fixture');
    assert.throws(() => loadPersonProposalInputs(directory), /PINNED_SOURCE_CHANGED/);
    const review = structuredClone(inputs.review);
    review.inputs[0].path = '../outside.json'; put(paths.review, JSON.stringify(review));
    assert.throws(() => loadPersonProposalInputs(directory), /EXACT_REVIEW_INPUTS_REQUIRED/);
    put(paths.review, JSON.stringify(inputs.review));
    const inventory = structuredClone(inputs.inventory); inventory.query.path = '../outside.sql';
    put(paths.inventory, JSON.stringify(inventory));
    assert.throws(() => loadPersonProposalInputs(directory), /EXPECTED_INVENTORY_QUERY_REQUIRED/);
  } finally {
    // Delete only this exact, newly created test-owned temporary directory.
    rmSync(directory, {recursive: true, force: true});
  }
});

test('all source bytes stay pinned and saved artifact regenerates exactly', () => {
  const result = build();
  for (const source of result.sourceFiles) {
    const bytes = readFileSync(new URL('../' + source.path, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), source.sha256, source.path);
  }
  assert.deepEqual(result, JSON.parse(readFileSync(new URL('../' + proposalPath, import.meta.url))));
  assert.deepEqual(build(), result);
});
