import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildHistoricalPersonWrite, loadHistoricalPersonWriteInputs, assessPersonWriteDelta, writePaths} from '../scripts/propose-historical-person-write.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const inputs = loadHistoricalPersonWriteInputs(root);
const build = (changed = inputs) => buildHistoricalPersonWrite(structuredClone(changed));
const proposal = build();
const completeInventory = () => {
  const inventory = structuredClone(inputs.inventory);
  for (const [table, rows] of Object.entries(proposal.inserts)) inventory[table].push(...structuredClone(rows));
  return inventory;
};

test('57 concrete person decisions propose exactly 311 inserts and no write/publication authority', () => {
  assert.deepEqual(proposal.summary, {proposedPeople: 57, proposedObservations: 114, proposedNameDobFacts: 114,
    proposedSourceRecords: 13, proposedSourcePolicies: 13, totalProposedInserts: 311, proposedUpdates: 0,
    proposedDeletes: 0, heldSelections: 2, remainingWithoutReviewedPair: 69, dayPrecisionSources: 9, entryPageOnlySources: 1});
  assert.equal(proposal.decisions[0].proposedPlayerId, 'PLY_000076');
  assert.equal(proposal.decisions.at(-1).proposedPlayerId, 'PLY_000132');
  assert.ok(proposal.decisions.every(p => p.approved === false));
  assert.ok(proposal.inserts.observations.every(o => o.source_player_id === null));
  for (const key of ['canImport', 'canPublish', 'identityApproved']) assert.equal(proposal[key], false);
  for (const key of ['databaseReads', 'databaseWrites']) assert.equal(proposal[key], 0);
  for (const key of ['allocatedPlayerIds', 'reservedPlayerIds', 'canonicalBindings']) assert.deepEqual(proposal[key], []);
  assert.deepEqual(Object.keys(proposal.inserts), ['sourceRecords', 'sourcePolicies', 'people', 'observations', 'facts']);
  assert.deepEqual(proposal.heldSelections.map(p => p.name).sort(), ['PATCHARAPOL INTANEE', 'YANNARIT SUKCHAROEN']);
});

test('every conditional observation/fact has exact proposed foreign keys and a document-row review', () => {
  for (const person of proposal.decisions) {
    const observations = proposal.inserts.observations.filter(o => o.player_id === person.proposedPlayerId);
    const facts = proposal.inserts.facts.filter(f => f.player_id === person.proposedPlayerId);
    assert.equal(observations.length, 2); assert.equal(facts.length, 2);
    assert.equal(new Set(observations.map(o => o.reference)).size, 2);
    for (const observation of observations) {
      assert.ok(proposal.inserts.sourcePolicies.some(s => s.id === observation.source_id));
      assert.ok(proposal.inserts.sourceRecords.some(s => s.id === observation.source_id));
      assert.match(observation.review_reference, /SHA256 [a-f0-9]{64}; page \d+, table \d+, row \d+/);
      assert.match(observation.review_reference, /requires explicit person approval/);
    }
    for (const fact of facts) {
      assert.ok(observations.some(o => o.id === fact.observation_id && o.player_id === fact.player_id));
      assert.equal(fact.value, person.proposedCore[fact.field === 'dob' ? 'dateOfBirth' : 'fullName']);
    }
  }
});

test('acquisition precision and legacy missing PDF URL remain explicit, never guessed', () => {
  const legacy = proposal.documents.filter(d => d.urlPrecision === 'entry-page-only');
  assert.equal(legacy.length, 1); assert.ok(legacy[0].path.includes('/match-29/'));
  assert.equal(legacy[0].directDocumentUrl, null);
  assert.equal(legacy[0].proposedSource.source_url, 'https://thaileague.co.th/results/224');
  assert.match(legacy[0].proposedPolicy.reference, /direct PDF URL not retained/);
  for (const source of proposal.documents.filter(d => d.acquisition.precision === 'day')) {
    assert.equal(source.acquisition.recordedValue, '2026-09-26');
    assert.equal(source.proposedSource.retrieved_at, '2026-09-26T00:00:00Z');
    assert.match(source.proposedPolicy.reference, /NOT a known retrieval time/);
  }
  assert.equal(proposal.documents.filter(d => d.acquisition.precision === 'timestamp').length, 4);
});

test('fresh collision through core, DOB, alias, observation and alias evidence blocks whole batch', () => {
  for (const kind of ['core', 'dob', 'alias', 'observation', 'aliasEvidence']) {
    const changed = structuredClone(inputs), person = changed.batch.proposedPeople[0], inv = changed.inventory;
    if (kind === 'core') inv.people[0].full_name = person.proposedCore.fullName;
    if (kind === 'dob') inv.people[0].date_of_birth = person.proposedCore.dateOfBirth;
    if (kind === 'alias') inv.aliases.push({player_id: inv.people[0].id, ordinal: 99, alias: person.proposedCore.name});
    if (kind === 'observation') inv.observations.push({id: 'TEST_OBS', player_id: inv.people[0].id, observed_name: person.proposedCore.name});
    if (kind === 'aliasEvidence') inv.aliasEvidence.push({id: 'TEST_ALIAS', player_id: inv.people[0].id, name: person.proposedCore.name});
    assert.throws(() => build(changed), /FRESH_PERSON_COLLISION/, kind);
  }
});

test('dated inventory cannot masquerade as a new complete validation snapshot', () => {
  for (const [key, value] of [['projectId', 'production'], ['transactionReadOnly', 'off'], ['databaseWrites', 1],
    ['observedAt', inputs.batch.inventorySnapshot.observedAt], ['sourcePolicies', undefined], ['facts', undefined]]) {
    const changed = structuredClone(inputs); changed.inventory[key] = value;
    assert.throws(() => build(changed), /INVENTORY_REQUIRED/, key);
  }
});

test('source ID, URL and namespace conflicts require explicit reuse review', () => {
  for (const kind of ['id', 'url', 'namespace']) {
    const changed = structuredClone(inputs), source = proposal.documents[0];
    if (kind === 'id') changed.inventory.sourceRecords.push({...source.proposedSource, source_url: 'https://thaileague.co.th/other'});
    if (kind === 'url') changed.inventory.sourceRecords.push({...source.proposedSource, id: 'OTHER', source_name: 'Other name'});
    if (kind === 'namespace') changed.inventory.sourcePolicies.push({...source.proposedPolicy, id: 'OTHER'});
    assert.throws(() => build(changed), /SOURCE_ALREADY_REGISTERED|SOURCE_POLICY_COLLISION/, kind);
  }
});

test('metadata rejects missing direct URL without its legacy reason, wrong match, wrong hash and impossible date', () => {
  for (const kind of ['urlReason', 'match', 'hash', 'date']) {
    const changed = structuredClone(inputs);
    const report = changed.reports['data-staging/thai-league-2/2026-27/match-29/report.json'];
    if (kind === 'urlReason') delete report.lineage.documents[0].urlStatus;
    if (kind === 'match') report.sourceMatchNumber = 30;
    if (kind === 'hash') report.lineage.documents[0].sha256 = '0'.repeat(64);
    if (kind === 'date') report.lineage.observedOn = '2026-02-30';
    assert.throws(() => build(changed), /UNEXPLAINED_MISSING_DIRECT_URL|CURRENT_REPORT_CONTEXT_DRIFT|CURRENT_SOURCE_HASH_OR_DATE_REQUIRED/, kind);
  }
});

test('historical source must match recorded archive bytes, match context, official URL and timestamp', () => {
  for (const kind of ['hash', 'match', 'url', 'time']) {
    const changed = structuredClone(inputs);
    const attempt = changed.availability.entries.find(e => e.providerMatchId === 37037 && e.kind === 'starting_list').attempts[0];
    if (kind === 'hash') attempt.archive.sha256 = '0'.repeat(64);
    if (kind === 'match') attempt.contextReview.sourceMatchNumber = 9999;
    if (kind === 'url') attempt.documentUrl = 'https://example.com/guess.pdf';
    if (kind === 'time') attempt.archive.archivedAt = '2026-10-09';
    assert.throws(() => build(changed), /EXACT_ARCHIVED_SOURCE_REQUIRED|SOURCE_CONTEXT_OR_ARCHIVE_TIME_DRIFT|RECORDED_OFFICIAL_SOURCE_URL_REQUIRED/, kind);
  }
});

test('exact whole-batch replay is a no-op; partial and conflicting batches never upsert', () => {
  assert.deepEqual(proposal.offlineDelta, {status: 'EXACT_INSERT_PROPOSAL', proposedInserts: 311, noOps: 0});
  assert.deepEqual(assessPersonWriteDelta(proposal, completeInventory()), {status: 'EXACT_REPLAY_NO_OP', proposedInserts: 0, noOps: 311});
  const partial = completeInventory(); partial.facts.pop();
  assert.equal(assessPersonWriteDelta(proposal, partial).status, 'PARTIAL_BATCH_BLOCKED');
  const conflicting = completeInventory(); conflicting.people.at(-1).name = 'Different person';
  assert.equal(assessPersonWriteDelta(proposal, conflicting).status, 'CONFLICT');
});

test('unrelated baseline changes also block clean inserts and full replay', () => {
  for (const starting of [inputs.inventory, completeInventory()]) {
    const changed = structuredClone(starting); changed.people[0].name += ' changed';
    assert.equal(assessPersonWriteDelta(proposal, changed).status, 'BASELINE_DRIFT');
    const added = structuredClone(starting); added.sourcePolicies.push({id: 'ANOTHER_POLICY'});
    assert.equal(assessPersonWriteDelta(proposal, added).status, 'BASELINE_DRIFT');
  }
});

test('Postgres UTC formatting is equivalent but nonzero microsecond drift is a conflict', () => {
  const inventory = completeInventory();
  inventory.people.at(-1).last_updated_at = inventory.people.at(-1).last_updated_at.replace('Z', '.000000+00:00');
  assert.equal(assessPersonWriteDelta(proposal, inventory).status, 'EXACT_REPLAY_NO_OP');
  inventory.people.at(-1).last_updated_at = inventory.people.at(-1).last_updated_at.replace('.000000', '.000001');
  assert.equal(assessPersonWriteDelta(proposal, inventory).status, 'CONFLICT');
});

test('original person proposal, input pins and query hash cannot drift', () => {
  const changed = structuredClone(inputs); changed.batch.proposedPeople[0].identityApproved = true;
  assert.throws(() => build(changed), /COMBINED_PROPOSAL_DRIFT/);
  const unpinned = structuredClone(inputs); unpinned.sourceFiles = unpinned.sourceFiles.filter(s => s.path !== writePaths.query);
  assert.throws(() => build(unpinned), /MISSING_WRITE_INPUT_PIN/);
  const badQuery = structuredClone(inputs); badQuery.inventory.query.sha256 = '0'.repeat(64);
  assert.throws(() => build(badQuery), /INVENTORY_QUERY_HASH_DRIFT/);
});

test('saved write proposal deterministically reproduces and all retained hashes still match bytes', () => {
  const saved = JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2025-26/edition-208-person-write-proposal-20261011.json', import.meta.url)));
  assert.deepEqual(saved, proposal);
  for (const source of proposal.sourceFiles) assert.equal(
    createHash('sha256').update(readFileSync(new URL('../' + source.path, import.meta.url))).digest('hex'), source.sha256, source.path);
});

test('captured inventory SQL has a short read-only transaction and no auth or write statements', () => {
  const sql = readFileSync(new URL('../' + writePaths.query, import.meta.url), 'utf8');
  assert.match(sql, /^BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;/);
  assert.match(sql, /SET LOCAL statement_timeout = '10s';/);
  assert.match(sql, /ROLLBACK;\s*$/);
  assert.doesNotMatch(sql, /\b(?:INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP|GRANT|COMMIT|COPY|auth)\b/i);
  assert.equal([...sql.matchAll(/FROM public\.project_gm_/g)].length, 8);
});
