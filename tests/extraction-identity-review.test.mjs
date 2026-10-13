import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {basename, join, relative, resolve, isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {
  adaptExtractionReport, buildExtractionIdentityReview, loadExtractionIdentityReview,
  parsePrintedBirthDate, summarizeExtractionIdentityReview,
} from '../scripts/preview-extraction-identities.mjs';

const source = new URL('../data-staging/thai-league-2/2025-26/', import.meta.url);
const paths = {
  candidatePath: fileURLToPath(new URL('edition-208-extraction-candidate-batch02.json', source)),
  ledgerPath: fileURLToPath(new URL('edition-208-report-availability-batch02.json', source)),
  inventoryPath: fileURLToPath(new URL('edition-208-inventory-observation.json', source)),
  reviewPath: fileURLToPath(new URL('edition-208-extraction-review-batch02.json', source)),
  canonicalPath: fileURLToPath(new URL('../2026-27/next-player-inventory-observation.json', source)),
};
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const matchIds = [37039, 37038, 37037];
const original = {
  candidate: read(paths.candidatePath), ledger: read(paths.ledgerPath),
  inventory: read(paths.inventoryPath), canonicalObservation: read(paths.canonicalPath), matchIds,
};
const evidence = () => structuredClone(original);
const selected = input => input.candidate.matches.find(m => m.providerMatchId === 37039);
const attempt = (input, kind = 'match_report') => input.ledger.entries
  .find(e => e.providerMatchId === 37039 && e.kind === kind).attempts.at(-1);
const reject = (change, code) => {
  const input = evidence();
  change(input);
  assert.throws(() => buildExtractionIdentityReview(input), {message: code});
};

test('real three-match review retains 132 selections and only blocked offline import plans', () => {
  const input = evidence(), before = structuredClone(input), result = buildExtractionIdentityReview(input);
  assert.deepEqual(input, before);
  assert.deepEqual(result.summary, {
    matches: 3, selections: 132, starters: 66, bench: 66, candidateEvents: 51, substitutions: 29,
    selectionsWithPersonCandidates: 5, selectionsWithoutPersonCandidates: 127, unknownBirthDates: 0,
    canonicalLinkedSelections: 0, unresolvedSelections: 132, importRows: 0,
  });
  assert.equal(result.canImport, false);
  assert.equal(result.allScopeComplete, false);
  assert.equal(result.writesPerformed, 0);
  assert.equal(result.newPlayerAllocations, 0);
  assert.deepEqual(result.canonicalBindings, []);
  assert.deepEqual(result.matches.map(m => m.selectionCount), [45, 43, 44]);
  assert.deepEqual(result.matches.map(m => m.candidateEventCount), [19, 14, 18]);
  assert.deepEqual(result.matches.map(m => m.substitutions), [9, 10, 10]);
  for (const m of result.matches) {
    assert.equal(m.canonicalEditionId, null);
    assert.equal(m.canonicalEventId, null);
    assert.equal(m.canImport, false);
    assert.deepEqual(m.fixtureReview.issues, ['REVIEWED_EDITION_REQUIRED']);
    assert.equal(m.fixtureReview.fixture, null);
    assert.equal(m.importPreview.status, 'BLOCKED');
    assert.deepEqual(m.importPreview.issues, ['REVIEWED_FIXTURE_CROSSWALK_REQUIRED']);
    assert.deepEqual(m.importPreview.rows, []);
    assert.equal(m.importPreview.unresolved.length, m.selectionCount);
    assert.equal(m.importPreview.writesPerformed, 0);
  }
  assert.ok(result.rows.every(r => r.canonicalPlayerId === null && !r.membershipVerified && !r.canImport));
  assert.equal(new Set(result.rows.map(r => r.matchLocalReference)).size, 132);
});

test('provider match IDs, tournament-team IDs and club IDs stay distinct from report references', () => {
  const result = buildExtractionIdentityReview(evidence());
  assert.deepEqual(result.matches.map(m => [m.providerMatchId, m.sourceMatchNumber, m.sourceReference,
    m.clubs.home.tournamentTeamId, m.clubs.home.providerClubId,
    m.clubs.away.tournamentTeamId, m.clubs.away.providerClubId]), [
    [37039, 304, '["thaileague","2025/26",208,304]', 6434, 126, 6439, 127],
    [37038, 305, '["thaileague","2025/26",208,305]', 6436, 27, 6443, 116],
    [37037, 306, '["thaileague","2025/26",208,306]', 6429, 119, 6444, 196],
  ]);
  for (const m of result.matches) {
    assert.equal(m.tournamentId, 208);
    assert.equal(m.season, '2025/26');
    assert.equal(m.stageId, 1054);
    assert.equal(m.matchDayId, 7326);
    assert.equal(m.date, '2026-04-25');
    assert.equal(m.clubs.home.canonicalClubId, null);
    assert.equal(m.clubs.away.canonicalClubId, null);
  }
  assert.equal(result.matches[0].clubs.home.providerName, 'Kasetsart FC');
  assert.equal(result.matches[0].clubs.home.printedName, 'KASETSART FC');
});

test('all seven extraction records remain untouched and all four held reports retain their issues', () => {
  const input = evidence(), before = structuredClone(input.candidate.matches);
  const result = buildExtractionIdentityReview(input);
  assert.equal(before.length, 7);
  assert.deepEqual(input.candidate.matches, before);
  assert.deepEqual(result.heldExtractionMatches.map(m => m.providerMatchId), [37045, 37041, 37032, 37031]);
  assert.deepEqual(result.heldExtractionMatches, before.filter(m => !m.extractionChecksPassed)
    .map(m => ({providerMatchId: m.providerMatchId, issues: m.issues})));
  assert.ok(result.heldExtractionMatches.find(m => m.providerMatchId === 37031)
    .issues.some(i => i.code === 'RUNTIME_UNSUPPORTED_DIRECT_RED'));
});

test('dated 75-person snapshot supplies candidates without confirming identity or membership', () => {
  const result = buildExtractionIdentityReview(evidence());
  assert.equal(result.referenceInventory.rows, 75);
  assert.equal(result.referenceInventory.observedOn, '2026-09-30');
  assert.equal(result.referenceInventory.freshDatabaseRead, false);
  assert.equal(result.referenceInventory.exhaustivePersonInventory, false);
  assert.equal(result.referenceInventory.historicalMembershipCoverage, null);
  const candidates = result.rows.filter(r => r.candidates.length);
  assert.equal(candidates.length, 5);
  assert.equal(candidates.filter(r => r.candidates.some(c => c.sameName && c.sameBirthDate)).length, 4);
  assert.equal(candidates.filter(r => r.candidates.some(c => !c.sameName && c.sameBirthDate)).length, 1);
  assert.ok(candidates.every(r => r.canonicalPlayerId === null && r.membershipVerified === false));
});

test('adapter preserves every event and substitution source row including nonchronological printed minutes', () => {
  const input = evidence(), before = structuredClone(input);
  for (const id of matchIds) {
    const m = input.candidate.matches.find(row => row.providerMatchId === id);
    const context = input.ledger.entries.find(e => e.providerMatchId === id && e.kind === 'match_report')
      .attempts.at(-1).contextReview;
    const report = adaptExtractionReport(m, context);
    assert.deepEqual(report.lineups, m.lineups);
    assert.deepEqual(report.events, m.inPlayCandidateEvents.map(e => e.type === 'substitution'
      ? {...e, player: e.playerIn, out: e.playerOut} : e));
    for (const e of report.events.filter(e => e.type === 'substitution')) {
      assert.deepEqual(e.sourceRows.map(row => row.order), e.sourceOrders);
      assert.equal(e.player, e.playerIn);
      assert.equal(e.out, e.playerOut);
    }
    if (id === 37039) {
      const rawRows = report.events.flatMap(e => e.sourceRows ?? [e]);
      assert.deepEqual(rawRows.map(e => e.order), m.rawEventRows.map(e => e.order));
      assert.deepEqual(rawRows.map(e => e.minuteRaw), m.rawEventRows.map(e => e.minuteRaw));
      assert.deepEqual(rawRows.slice(2, 7).map(e => e.minuteRaw), ['46', '46', '48', '49', '45+6']);
    }
    assert.equal(Object.hasOwn(report, 'minutesPlayed'), false);
    assert.equal(Object.hasOwn(report, 'assists'), false);
    assert.equal(Object.hasOwn(report, 'formation'), false);
  }
  assert.deepEqual(input, before);
});

test('synthetic missing or invalid printed DOB stays unknown with original text and evidence', () => {
  for (const dobRaw of [null, '', 'unknown', '31-02-2000']) {
    const input = evidence(), player = selected(input).lineups.home[0];
    player.dobRaw = dobRaw;
    const result = buildExtractionIdentityReview(input), row = result.rows[0];
    assert.equal(row.dateOfBirth, null);
    assert.equal(row.dobRaw, dobRaw);
    assert.equal(row.dobStatus, 'UNREADABLE_OR_MISSING');
    assert.equal(result.summary.unknownBirthDates, 1);
    assert.equal(row.canonicalPlayerId, null);
    assert.equal(row.documentEvidence.rawName, player.rawName);
    assert.equal(row.documentEvidence.page, player.page);
    assert.equal(row.documentEvidence.row, player.row);
  }
  assert.equal(parsePrintedBirthDate('29-02-2000'), '2000-02-29');
  for (const raw of ['29-02-1900', '2020-01-02', '1-01-2000', '32-01-2000', undefined]) {
    assert.equal(parsePrintedBirthDate(raw), null);
  }
});

test('held extraction IDs cannot be selected by the identity-review adapter', () => {
  for (const id of [37045, 37041, 37032, 37031]) {
    reject(input => { input.matchIds = [id]; }, 'EXTRACTION_NOT_READY_FOR_IDENTITY_REVIEW');
  }
});

test('duplicate, missing and foreign match IDs are rejected', () => {
  for (const ids of [[], [37039, 37039], [0], ['37039']]) {
    reject(input => { input.matchIds = ids; }, 'INVALID_OR_DUPLICATE_MATCH_SCOPE');
  }
  reject(input => { input.candidate.matches.push(structuredClone(selected(input))); },
    'INVALID_OR_DUPLICATE_MATCH_SCOPE');
  reject(input => { input.matchIds = [37655]; }, 'MATCH_NOT_IN_EXTRACTION_EDITION');
  reject(input => { selected(input).tournamentId = 226; }, 'MATCH_NOT_IN_EXTRACTION_EDITION');
  reject(input => { selected(input).seasonLabel = '2026/27'; }, 'MATCH_NOT_IN_EXTRACTION_EDITION');
});

test('ledger context must retain exact edition, ordered participants, date and printed number', () => {
  for (const change of [
    c => { c.tournamentId = 226; }, c => { c.seasonLabel = '2026/27'; },
    c => { c.homeTournamentTeamId = 6439; }, c => { c.awayTournamentTeamId = 6434; },
    c => { c.date = '2026-04-26'; }, c => { c.sourceMatchNumber = 305; },
  ]) reject(input => change(attempt(input).contextReview), 'PROVIDER_MATCH_CONTEXT_DRIFT');
  reject(input => { attempt(input).contextReview.printedHomeTeam = 'OTHER TEAM'; }, 'PAIR_TEAM_LABEL_DRIFT');
  reject(input => { selected(input).header.date = '2026-04-26'; }, 'EXTRACTION_CONTEXT_MISMATCH');
  reject(input => { input.ledger.seasonLabel = '2026/27'; }, 'INVALID_SOURCE_INVENTORY');
});

test('a missing PDF pair or changed candidate document is rejected', () => {
  reject(input => { input.ledger.entries = input.ledger.entries.filter(e =>
    !(e.providerMatchId === 37039 && e.kind === 'starting_list')); }, 'ARCHIVED_PAIR_REQUIRED');
  reject(input => { selected(input).documents[0].sha256 = 'f'.repeat(64); }, 'CANDIDATE_DOCUMENT_DRIFT');
});

test('canonical reference fingerprints, dates and duplicate IDs are checked before screening', () => {
  reject(input => { input.canonicalObservation.rows[0].name = 'CHANGED'; }, 'CANONICAL_OBSERVATION_DRIFT');
  reject(input => { input.canonicalObservation.observedOn = '2026-13-01'; }, 'CANONICAL_OBSERVATION_DRIFT');
  reject(input => {
    input.canonicalObservation.rows.push(structuredClone(input.canonicalObservation.rows[0]));
    input.canonicalObservation.fingerprint = fingerprint(input.canonicalObservation.rows);
  }, 'INVALID_PERSON_REFERENCE');
  reject(input => {
    input.canonicalObservation.rows[0].id = 'CLB_FOREIGN';
    input.canonicalObservation.fingerprint = fingerprint(input.canonicalObservation.rows);
  }, 'INVALID_PERSON_REFERENCE');
});

test('synthetic score conflict and event players outside the selected lineup fail adaptation', () => {
  reject(input => { selected(input).header.score.home++; }, 'ADAPTED_REPORT_REJECTED');
  reject(input => { selected(input).inPlayCandidateEvents[0].player = 999; }, 'ADAPTED_REPORT_REJECTED');
  reject(input => {
    selected(input).inPlayCandidateEvents.find(e => e.type === 'substitution').playerOut = 999;
  }, 'ADAPTED_REPORT_REJECTED');
});

test('summary omits player rows while retaining blocked counts and held-report reasons', () => {
  const result = buildExtractionIdentityReview(evidence()), summary = summarizeExtractionIdentityReview(result);
  assert.equal(summary.rows, undefined);
  assert.deepEqual(summary.summary, result.summary);
  assert.deepEqual(summary.heldExtractionMatches, result.heldExtractionMatches);
  assert.deepEqual(summary.matches.map(m => m.importPreview.unresolvedCount), [45, 43, 44]);
  assert.ok(summary.matches.every(m => m.importPreview.unresolved === undefined && m.importPreview.status === 'BLOCKED'));
  assert.equal(result.rows.length, 132);
});

// Loader tests use an injected process double; they do not run Python or prove
// fresh PDF extraction. The real CLI extraction is verified separately.
const loaderOptions = () => ({...paths, matchIds: [...matchIds], python: 'synthetic-python-process-double'});
const success = () => ({status: 0, stdout: JSON.stringify(original.candidate)});
function temporaryInputs(t) {
  const dir = mkdtempSync(join(tmpdir(), 'gm-extraction-identity-test-'));
  t.after(() => {
    const target = resolve(dir), within = relative(resolve(tmpdir()), target);
    assert.ok(within && !isAbsolute(within) && !within.startsWith('..') &&
      /^gm-extraction-identity-test-[a-z0-9]+$/i.test(basename(target)), 'validated test-only temporary directory');
    rmSync(target, {recursive: true, force: true});
  });
  const options = loaderOptions();
  for (const [key, path] of Object.entries(paths)) {
    options[key] = join(dir, basename(path));
    copyFileSync(path, options[key]);
  }
  return options;
}

test('synthetic loader process gets explicit arguments, bounded timeout and no shell', () => {
  let calls = 0;
  const options = loaderOptions();
  const result = loadExtractionIdentityReview(options, (python, args, processOptions) => {
    calls++;
    assert.equal(python, options.python);
    assert.equal(args[0], '-B');
    assert.equal(basename(args[1]), 'extract-report-compatibility.py');
    assert.deepEqual(args.slice(2), ['--ledger', options.ledgerPath, '--inventory', options.inventoryPath,
      '--review', options.reviewPath]);
    assert.deepEqual(processOptions, {encoding: 'utf8', timeout: 120000, maxBuffer: 32 * 1024 * 1024,
      windowsHide: true, shell: false});
    return success();
  });
  assert.equal(calls, 1);
  assert.equal(result.summary.selections, 132);
  for (const [key, path] of Object.entries(paths)) {
    assert.deepEqual(result.inputFiles[key.replace(/Path$/, '')], {
      filename: basename(path), sha256: createHash('sha256').update(readFileSync(path)).digest('hex'),
    });
  }
});

test('persisted dry-run packet equals the loader result over its bound evidence', () => {
  const packet = read(new URL('edition-208-identity-dry-run-batch02.json', source));
  // Process is a double here; the real Python regeneration is exercised in the CLI QC.
  assert.deepEqual(loadExtractionIdentityReview(loaderOptions(), success), packet);
});

test('synthetic loader refuses unbound source bytes before invoking its process double', t => {
  const options = temporaryInputs(t);
  writeFileSync(options.reviewPath, readFileSync(options.reviewPath, 'utf8') + '\n');
  let called = false;
  assert.throws(() => loadExtractionIdentityReview(options, () => { called = true; return success(); }),
    {message: 'EXTRACTION_SOURCE_BYTES_MISMATCH'});
  assert.equal(called, false);
});

test('synthetic loader rejects a different regenerated candidate', () => {
  const changed = structuredClone(original.candidate);
  changed.matches.find(m => m.providerMatchId === 37039).header.score.home++;
  assert.throws(() => loadExtractionIdentityReview(loaderOptions(), () => ({status: 0, stdout: JSON.stringify(changed)})),
    {message: 'CANDIDATE_REGENERATION_MISMATCH'});
});

test('synthetic loader detects source bytes changed while its process double runs', t => {
  const options = temporaryInputs(t);
  assert.throws(() => loadExtractionIdentityReview(options, () => {
    writeFileSync(options.canonicalPath, readFileSync(options.canonicalPath, 'utf8') + '\n');
    return success();
  }), {message: 'REVIEW_INPUT_CHANGED_DURING_EXTRACTION'});
});

test('synthetic loader rejects process failures and requires an explicit Python executable', () => {
  for (const result of [{status: 1, stdout: ''}, {status: null, error: new Error('synthetic timeout')}]) {
    assert.throws(() => loadExtractionIdentityReview(loaderOptions(), () => result),
      {message: 'FRESH_EXTRACTION_FAILED'});
  }
  assert.throws(() => loadExtractionIdentityReview({...loaderOptions(), python: ''}, success),
    {message: 'EXPLICIT_PYTHON_EXECUTABLE_REQUIRED'});
});
