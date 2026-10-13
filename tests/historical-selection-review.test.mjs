import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, isAbsolute, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {loadHistoricalSelectionReview, prepareHistoricalSelectionReview}
  from '../scripts/prepare-historical-selection-review.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = 'data-staging/thai-league-2/2025-26/';
const decisionPath = base + 'edition-208-selection-identity-review-20261010.json';
const personReviewPath = base + 'edition-208-person-visual-review-20261010.json';
const personEvidencePath = base + 'edition-208-person-evidence-review-20261010.json';
const retained = loadHistoricalSelectionReview(root);
const input = () => structuredClone(retained);
const build = data => prepareHistoricalSelectionReview(data);
const reject = (change, pattern) => {
  const data = input();
  change(data);
  assert.throws(() => build(data), pattern);
};
const match = data => data.candidate.matches.find(m => m.providerMatchId === 37039);
const starting = data => data.ledger.entries.find(e => e.providerMatchId === 37039 &&
  e.kind === 'starting_list' && e.language === 'en');
// Refresh only the outer decision hash so mutations exercise the source/context guard too.
const rebind = (data, key) => { data.decision.inputFingerprints[key] = fingerprint(data[key]); };

test('historical selection review is deterministic, nonmutating and offline with exactly four local links', () => {
  const data = input(), before = structuredClone(data), result = build(data);
  assert.deepEqual(data, before);
  assert.deepEqual(result, build(data));
  assert.equal(result.status, 'REVIEWED_SELECTIONS_OFFLINE_ONLY');
  assert.equal(result.canImport, false);
  assert.equal(result.canPublish, false);
  assert.equal(result.databaseWritesAuthorized, false);
  assert.equal(result.writesPerformed, 0);
  assert.equal(result.canonicalDatabaseBindingsAdded, 0);
  assert.equal(result.newPlayerAllocations, 0);
  assert.deepEqual(result.commands, []);
  assert.deepEqual(result.summary, {matches: 3, selections: 132, reviewedLocalLinks: 4,
    unresolvedSelections: 128, uniqueReviewedPlayers: 4, publishableReports: 0, draftPerformances: 4});
  assert.deepEqual(data.personInputs.observation.people, before.personInputs.observation.people);
  assert.deepEqual(data.personInputs.identity.canonicalBindings, []);
  assert.ok(data.personInputs.identity.rows.every(r => r.canonicalPlayerId === null));
});

test('only the four reviewed historical match, side, shirt and canonical player pairs are linked', () => {
  const result = build(input());
  assert.deepEqual(result.reviewedBindings.map(b => [JSON.parse(b.fixtureReference), b.side,
    b.shirtNumber, b.reportedName, b.canonicalPlayerId, b.club]), [
    [['thaileague', '2025/26', 208, 304], 'home', 8, 'THEERAPAT KAEWPHUNG', 'PLY_000018', 'KASETSART FC'],
    [['thaileague', '2025/26', 208, 304], 'home', 89, 'KARN JORATES', 'PLY_000041', 'KASETSART FC'],
    [['thaileague', '2025/26', 208, 305], 'home', 2, 'SUPRAVEE MIPRATHANG', 'PLY_000046', 'BANGKOK FC'],
    [['thaileague', '2025/26', 208, 306], 'home', 10, 'KENTO NAGASAKI', 'PLY_000035', 'NONGBUA PITCHAYA FC'],
  ]);
  assert.deepEqual(result.matches.map(m => [m.providerMatchId, m.selectionCount,
    m.reviewedSelectionCount, m.unresolvedSelectionCount]), [
    [37039, 45, 2, 43], [37038, 43, 1, 42], [37037, 44, 1, 43],
  ]);
});

test('all 132 selection references remain in one exact partition and the held spelling variant stays unresolved', () => {
  const result = build(input());
  const drafts = result.matches.flatMap(m => m.draftPerformances);
  const unresolved = result.matches.flatMap(m => m.unresolved);
  const references = [...drafts, ...unresolved].map(p => p.matchLocalReference);
  assert.equal(references.length, 132);
  assert.equal(new Set(references).size, 132);
  assert.deepEqual(references.sort(), retained.personInputs.identity.rows.map(r => r.matchLocalReference).sort());
  const held = retained.personEvidence.rows.find(r => r.candidatePlayerId === 'PLY_000013');
  assert.equal(held.outcome, 'HOLD_CANONICAL_NAME_VARIANT');
  assert.ok(unresolved.some(r => r.matchLocalReference === held.matchLocalReference && r.name === 'PATCHARAPOL INTANEE'));
  assert.ok(drafts.every(p => p.canonicalPlayerId !== 'PLY_000013'));
});

test('draft performances use committed shared events and preserve historical clubs and shirt numbers', () => {
  const result = build(input());
  assert.deepEqual(result.matches.map(m => m.eventId),
    ['EVT_PIPE03_TL208_37039', 'EVT_PIPE03_TL208_37038', 'EVT_PIPE03_TL208_37037']);
  for (const m of result.matches) {
    assert.equal(m.privateFixtureId, null);
    for (const p of m.draftPerformances) {
      const decision = retained.decision.entries.find(d => d.matchLocalReference === p.matchLocalReference);
      assert.equal(p.eventId, m.eventId);
      assert.equal(p.privateFixtureId, null);
      assert.equal(p.fixtureReference, m.sourceReference);
      assert.equal(p.clubId, decision.clubId);
      assert.equal(p.club, decision.club);
      assert.equal(p.shirtNumber, decision.shirtNumber);
      assert.equal(p.minutes, null);
      assert.equal(p.assists, null);
    }
  }
});

test('local report revisions never assert a database report or publication baseline', () => {
  const result = build(input());
  for (const m of result.matches) {
    assert.equal(m.status, 'BLOCKED_UNRESOLVED_SELECTION_IDENTITIES');
    assert.equal(m.canPublish, false);
    assert.equal(m.reportDatabaseRevision, null);
    assert.equal(m.localProjectionRevision, 1);
    assert.equal(m.eventRevisionAsObserved, 1);
    assert.ok(m.unresolvedSelectionCount > 0);
    for (const p of m.draftPerformances) {
      assert.equal(p.localProjectionRevision, 1);
      assert.equal(Object.hasOwn(p, 'revision'), false);
    }
  }
  assert.deepEqual(result.sourceEvidenceAt, retained.personEvidence.databaseObservations);
  assert.equal(result.sourceEvidenceAt.atomicTogether, false);
});

test('source goals and unused substitutes retain their actual meaning without invented minutes or assists', () => {
  const drafts = build(input()).matches.flatMap(m => m.draftPerformances);
  assert.deepEqual(drafts.map(p => [p.canonicalPlayerId, p.starter, p.appeared, p.goals, p.ownGoals]), [
    ['PLY_000018', true, true, 0, 0], ['PLY_000041', true, true, 1, 0],
    ['PLY_000046', false, false, 0, 0], ['PLY_000035', true, true, 0, 0],
  ]);
  assert.ok(drafts.every(p => p.minutes === null && p.assists === null));
});

test('saved preview reproduces every field from the verified retained input packet', () => {
  const saved = JSON.parse(readFileSync(resolve(root, base + 'edition-208-selection-review-preview-20261010.json'), 'utf8'));
  assert.deepEqual(build(input()), saved);
});

test('document, source report and committed result hashes survive into each local draft', () => {
  const result = build(input());
  assert.match(result.evidenceSha256, /^[a-f0-9]{64}$/);
  for (const m of result.matches) {
    const original = retained.personInputs.identity.matches.find(r => r.providerMatchId === m.providerMatchId);
    const revision = retained.personInputs.receipt.insertedRows.eventRevisions.find(r => r.event_id === m.eventId);
    const candidate = retained.candidate.matches.find(r => r.providerMatchId === m.providerMatchId);
    assert.equal(m.reportFingerprint, original.reportFingerprint);
    assert.equal(m.eventHashAsObserved, revision.content_sha256);
    assert.equal(m.sourceEventCount, candidate.inPlayCandidateEvents.length);
    for (const p of m.draftPerformances) {
      const d = retained.decision.entries.find(d => d.matchLocalReference === p.matchLocalReference);
      const binding = result.reviewedBindings.find(b => b.canonicalPlayerId === p.canonicalPlayerId);
      assert.equal(p.identityReview.evidenceSha256, d.documentSha256);
      assert.equal(binding.evidenceSha256, d.documentSha256);
      assert.equal(p.identityReview.reference, retained.decision.reviewReference);
    }
  }
});

test('missing decisions and broader scopes or write/publication authority fail closed', () => {
  reject(data => { delete data.decision; }, /EXPLICIT_SCOPED_SELECTION_REVIEW_REQUIRED/);
  for (const [key, value] of Object.entries({schemaVersion: 2, status: 'APPROVED',
    scope: 'ALL_HISTORICAL_PLAYERS', reviewReference: 'OTHER_REVIEW', canImport: true,
    canPublish: true, databaseWritesAuthorized: true})) {
    reject(data => { data.decision[key] = value; }, /EXPLICIT_SCOPED_SELECTION_REVIEW_REQUIRED/);
  }
});

test('review timestamps must be real UTC instants after source review and cannot be future or coerced values', () => {
  const original = retained.decision.reviewedAt;
  for (const value of [undefined, null, '', 'not-a-date', '2026-02-30T10:05:22.486Z',
    '2099-01-01T00:00:00.000Z', new Date(Date.parse(retained.personInputs.review.reviewedAt) - 1).toISOString(),
    new Date(original).toUTCString(), [original], '2026-10-10']) {
    reject(data => { data.decision.reviewedAt = value; }, /SELECTION_REVIEW_TIME_INVALID/);
  }
});

test('every decision must bind all seven reviewed inputs without missing, extra or stale hashes', () => {
  reject(data => { delete data.decision.inputFingerprints; }, /SCOPED_REVIEW_INPUT_DRIFT/);
  for (const key of Object.keys(retained.decision.inputFingerprints)) {
    reject(data => { delete data.decision.inputFingerprints[key]; }, /SCOPED_REVIEW_INPUT_DRIFT/);
    reject(data => { data.decision.inputFingerprints[key] = '0'.repeat(64); }, /SCOPED_REVIEW_INPUT_DRIFT/);
  }
  reject(data => { data.decision.inputFingerprints.unreviewedSource = '0'.repeat(64); }, /SCOPED_REVIEW_INPUT_DRIFT/);
});

test('decisions cannot omit, duplicate, add or replace reviewed selections with held candidates', () => {
  reject(data => { data.decision.entries.pop(); }, /EXPLICIT_SCOPED_SELECTION_REVIEW_REQUIRED/);
  reject(data => { data.decision.entries.push(structuredClone(data.decision.entries[0])); }, /EXPLICIT_SCOPED_SELECTION_REVIEW_REQUIRED/);
  reject(data => { data.decision.entries[1] = structuredClone(data.decision.entries[0]); }, /DUPLICATE_SELECTION_REVIEW/);
  reject(data => {
    data.decision.entries[0].matchLocalReference = data.personEvidence.rows.find(r => r.candidatePlayerId === 'PLY_000013').matchLocalReference;
  }, /SELECTION_SCOPE_CHANGED/);
});

test('exact selection context and the evidence basis cannot drift inside a reviewed entry', () => {
  for (const [key, value] of Object.entries({canonicalPlayerId: 'PLY_000013', personEvidenceRowSha256: '0'.repeat(64),
    canonicalRecordSha256: '0'.repeat(64), sourceReference: '["thaileague","2026/27",226,6]',
    eventId: 'FIXTURE_37039', providerMatchId: 37038, side: 'away', shirtNumber: 7,
    reportedName: 'ANOTHER PERSON', dateOfBirth: '2000-12-25', club: 'POLICE TERO FC',
    clubId: 'CLB_000001', documentSha256: '0'.repeat(64), reviewBasis: 'NAME_AND_SHIRT_ONLY'})) {
    reject(data => { data.decision.entries[0][key] = value; }, /SCOPED_SELECTION_DECISION_DRIFT/);
  }
});

test('retained person evidence must regenerate exactly and the canonical inventory cannot change', () => {
  reject(data => { data.personEvidence.summary.corroboratedCandidates = 5; }, /PERSON_EVIDENCE_REGENERATION_DRIFT/);
  reject(data => { data.personEvidence.rows[0].canonicalPlayerId = 'PLY_000018'; }, /PERSON_EVIDENCE_REGENERATION_DRIFT/);
  reject(data => { data.personInputs.observation.people.find(p => p.id === 'PLY_000018').name = 'ALTERED PERSON'; });
  reject(data => { data.personInputs.observation.people.find(p => p.id === 'PLY_000018').date_of_birth = '2000-02-30'; });
});

test('candidate and ledger drift invalidate their reviewed input hashes', () => {
  reject(data => { match(data).header.score.home++; }, /SCOPED_REVIEW_INPUT_DRIFT/);
  reject(data => { starting(data).attempts.at(-1).archive.sha256 = '0'.repeat(64); }, /SCOPED_REVIEW_INPUT_DRIFT/);
});

test('rehashed candidate cannot remove or duplicate a scoped match', () => {
  reject(data => {
    data.candidate.matches = data.candidate.matches.filter(m => m.providerMatchId !== 37039);
    rebind(data, 'candidate');
  }, /EXTRACTED_MATCH_REQUIRED/);
  reject(data => {
    data.candidate.matches.push(structuredClone(match(data)));
    rebind(data, 'candidate');
  }, /EXTRACTED_MATCH_REQUIRED/);
});

test('rehashed candidate cannot bypass readiness, change lineups or change source event facts', () => {
  reject(data => { match(data).canImport = true; rebind(data, 'candidate'); }, /EXTRACTION_NOT_READY_FOR_IDENTITY_REVIEW/);
  reject(data => { match(data).lineups.home[0].name = 'ALTERED PERSON'; rebind(data, 'candidate'); }, /HISTORICAL_REPORT_FINGERPRINT_DRIFT/);
  reject(data => {
    match(data).inPlayCandidateEvents[0].minuteRaw = '1';
    rebind(data, 'candidate');
  }, /HISTORICAL_REPORT_FINGERPRINT_DRIFT/);
});

test('rehashed ledger requires one archived English starting list with a positive page count', () => {
  reject(data => { data.ledger.entries.push(structuredClone(starting(data))); rebind(data, 'ledger'); }, /STARTING_LIST_LEDGER_REQUIRED/);
  for (const change of [e => { e.status = 'not_checked'; }, e => { e.attempts.at(-1).outcome = 'unavailable'; },
    e => { e.attempts.at(-1).pageCount = 0; }, e => { e.attempts.at(-1).pageCount = 1.5; }]) {
    reject(data => { change(starting(data)); rebind(data, 'ledger'); }, /ARCHIVED_STARTING_LIST_REQUIRED/);
  }
});

test('rehashed ledger cannot swap source context or archived document lineage', () => {
  reject(data => {
    starting(data).attempts.at(-1).contextReview.date = '2026-04-26';
    rebind(data, 'ledger');
  }, /EXTRACTION_CONTEXT_MISMATCH/);
  reject(data => {
    starting(data).attempts.at(-1).archive.sha256 = '0'.repeat(64);
    rebind(data, 'ledger');
  }, /STARTING_LIST_LINEAGE_DRIFT/);
});

test('workspace loader verifies candidate, ledger and all historical report PDF bytes', t => {
  const directory = mkdtempSync(join(tmpdir(), 'gm-historical-selection-test-'));
  t.after(() => {
    const scoped = relative(tmpdir(), directory);
    assert.ok(!isAbsolute(scoped) && scoped.startsWith('gm-historical-selection-test-') && !scoped.includes('..'));
    rmSync(directory, {recursive: true, force: true});
  });
  const person = retained.personInputs;
  const files = new Set([personReviewPath, personEvidencePath, decisionPath,
    ...Object.values(person.review.inputs).map(s => s.path),
    ...person.review.referenceDocuments.map(d => d.path),
    ...person.identity.matches.flatMap(m => m.documents.map(d => base + d.filename)),
    ...['candidate', 'ledger'].map(key => base + person.identity.inputFiles[key].filename)]);
  for (const file of files) {
    const target = resolve(directory, file);
    mkdirSync(dirname(target), {recursive: true});
    copyFileSync(resolve(root, file), target);
  }
  assert.deepEqual(build(loadHistoricalSelectionReview(directory)), build(retained));
  const corruptThenRestore = (file, pattern, run = loadHistoricalSelectionReview) => {
    const path = resolve(directory, file), bytes = readFileSync(path);
    try {
      writeFileSync(path, Buffer.concat([bytes, Buffer.from('\n')]));
      assert.throws(() => run(directory), pattern);
    } finally {
      writeFileSync(path, bytes);
    }
  };
  for (const key of ['candidate', 'ledger']) {
    corruptThenRestore(base + person.identity.inputFiles[key].filename, /SOURCE_FILE_BYTES_DRIFT/);
  }
  for (const m of person.identity.matches) {
    corruptThenRestore(base + m.documents.find(d => d.kind === 'match_report').filename, /HISTORICAL_DOCUMENT_BYTES_DRIFT/);
    corruptThenRestore(base + m.documents.find(d => d.kind === 'starting_list').filename, /HISTORICAL_PDF_BYTES_DRIFT/);
  }
  const path = resolve(directory, decisionPath), bytes = readFileSync(path);
  try {
    const changed = JSON.parse(bytes);
    changed.entries[0].documentSha256 = '0'.repeat(64);
    writeFileSync(path, JSON.stringify(changed));
    assert.throws(() => build(loadHistoricalSelectionReview(directory)), /SCOPED_SELECTION_DECISION_DRIFT/);
  } finally {
    writeFileSync(path, bytes);
  }
  assert.deepEqual(build(loadHistoricalSelectionReview(directory)), build(retained));
});
