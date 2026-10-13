import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compareHistoricalSelections, loadCrossSeasonInputs, normalizeSourceName} from '../scripts/preview-historical-cross-season-candidates.mjs';

const inputs = loadCrossSeasonInputs();
const result = compareHistoricalSelections(inputs);

test('saved candidate preview reproduces exactly without changing the retained inputs', () => {
  const before = structuredClone(inputs);
  const saved = JSON.parse(readFileSync('data-staging/thai-league-2/2025-26/edition-208-cross-season-candidates-preview-20261010.json', 'utf8'));
  assert.deepEqual(compareHistoricalSelections(inputs), saved);
  assert.deepEqual(compareHistoricalSelections(inputs), result);
  assert.deepEqual(inputs, before);
  assert.equal(result.sourceFiles.length, 91);
  assert.equal(new Set(result.sourceFiles.map(source => source.path)).size, 91);
});

test('retained batch covers all 128 queued observations while five strict failures stay excluded', () => {
  assert.deepEqual(result.summary, {
    queuedSelections: 128, currentReportFolders: 35, successfulExtractionFolders: 30, failedExtractionFolders: 5,
    currentReportSelections: 1525, currentExtractedSelections: 1307, currentUnextractedSelections: 218,
    currentRosterDatasets: 18, currentRosterRows: 666, nameAndDobCandidateSelections: 52,
    canonicalUnknownCandidateSelections: 51, heldCanonicalCandidateSelections: 1,
    literalNameAndDobCandidateSelections: 52, matchingCurrentObservations: 158,
    noNameAndDobCorroborationSelections: 76, sameNameDifferentDobSelections: 0,
    nameOnlyUnextractedSelections: 23, rosterNameOnlyCandidateSelections: 6,
  });
  assert.equal(result.rows.filter(r => r.identityApproved || r.canonicalPlayerId || r.membershipVerified || r.transferDate).length, 0);
  assert.deepEqual(result.canonicalBindings, []);
  assert.equal(result.canImport, false);
});

test('cross-club name and DOB evidence remains a candidate without transfer inference', () => {
  const row = result.rows.find(r => r.historical.nameAsPrinted === 'ATA JESSE INIA');
  assert.equal(row.historical.clubAsPrinted, 'BANGKOK FC');
  assert.equal(row.currentNameAndDobMatches.length, 4);
  assert.ok(row.currentNameAndDobMatches.every(m => m.clubAsReported === 'Kasetsart FC' && m.dateOfBirth === '2000-04-25'));
  assert.equal(row.rosterNameOnlyMatches[0].rowKey, 'tl226-club126-row-4');
  assert.equal(row.rosterNameOnlyMatches[0].dateOfBirth, null);
  assert.equal(row.rosterNameOnlyMatches[0].providerPlayerId, null);
  assert.equal(row.transferDate, null);
});

test('same-DOB distinct names remain distinct observations', () => {
  const rows = result.rows.filter(r => r.historical.dateOfBirth === '1996-01-13');
  assert.deepEqual(rows.map(r => r.historical.nameAsPrinted).sort(), ['JAKKRAWUT SONGMA', 'JAKKRIT SONGMA']);
  assert.ok(rows.every(r => r.currentNameAndDobMatches.every(m => m.documentName === r.historical.nameAsPrinted)));
});

test('normalization only changes case, Unicode composition and whitespace', () => {
  assert.equal(normalizeSourceName('  Name\tHere '), 'NAME HERE');
  assert.notEqual(normalizeSourceName('PATCHARAPOL INTANEE'), normalizeSourceName('Patcharapol Inthanee'));
  assert.notEqual(normalizeSourceName('A-B'), normalizeSourceName('A B'));
});

test('name-only failed extraction leads add no new name-and-DOB candidates', () => {
  const leads = result.rows.filter(row => row.currentNameOnlyUnextractedMatches.length);
  assert.equal(leads.length, 23);
  assert.ok(leads.every(row => row.currentNameAndDobMatches.length > 0));
  assert.ok(leads.every(row => row.currentNameOnlyUnextractedMatches.every(match => match.dateOfBirth === null)));
});

test('comparison rejects another season or an identity-approved extraction', () => {
  const cases = [
    [input => { input.queue.scope.tournamentId = 226; }, /UNBOUND_SOURCE_QUEUE_REQUIRED/],
    [input => { input.queue.scope.season = '2026/27'; }, /UNBOUND_SOURCE_QUEUE_REQUIRED/],
    [input => { input.observation.tournamentId = 208; }, /EXTRACTION_ONLY_OBSERVATION_REQUIRED/],
    [input => { input.observation.sourceSeason = '2025/26'; }, /EXTRACTION_ONLY_OBSERVATION_REQUIRED/],
    [input => { input.observation.canonicalBindings.push({canonicalPlayerId: 'UNREVIEWED'}); }, /EXTRACTION_ONLY_OBSERVATION_REQUIRED/],
    [input => { Object.values(input.reports)[0].season = '2025/26'; }, /REPORT_CONTEXT_DRIFT/],
  ];
  for (const [change, message] of cases) {
    const changed = structuredClone(inputs);
    change(changed);
    assert.throws(() => compareHistoricalSelections(changed), message);
  }
});

test('different DOB cannot corroborate a same-name observation', () => {
  const changed = structuredClone(inputs);
  const group = changed.queue.groups.find(g => g.nameAsPrinted === 'ATA JESSE INIA');
  group.observations[0].dateOfBirth = '2000-04-26';
  const row = compareHistoricalSelections(changed).rows.find(r => r.historical.nameAsPrinted === 'ATA JESSE INIA');
  assert.equal(row.currentNameAndDobMatches.length, 0);
  assert.equal(row.currentSameNameDifferentDob.length, 4);
  assert.equal(row.rosterNameOnlyMatches.length, 1);
});

test('failed strict extraction cannot be populated with partial or guessed DOB rows', () => {
  const changed = structuredClone(inputs);
  changed.observation.entries.find(e => e.status === 'STRICT_EXTRACTION_FAILED').rows.push(['home', 26, 'Name', '2000-01-01', 1]);
  assert.throws(() => compareHistoricalSelections(changed), /FAILED_EXTRACTION_CANNOT_SUPPLY_DOB_ROWS/);
});

test('successful rows must match exact archived report name, side, shirt and valid page', () => {
  for (const [index, value] of [[0, 'other'], [1, 999], [2, 'different name'], [3, '2000-02-30'], [4, 99]]) {
    const changed = structuredClone(inputs);
    changed.observation.entries.find(e => e.status !== 'STRICT_EXTRACTION_FAILED').rows[0][index] = value;
    assert.throws(() => compareHistoricalSelections(changed), /EXTRACTION_ROW_DRIFT/);
  }
});

test('folder context, summary counts and duplicate selections fail instead of silently dropping evidence', () => {
  const changed = structuredClone(inputs);
  changed.observation.entries[0].clubs.home = 'Different club';
  assert.throws(() => compareHistoricalSelections(changed), /REPORT_CONTEXT_DRIFT/);
  const counts = structuredClone(inputs);
  counts.observation.summary.extractedSelections -= 1;
  assert.throws(() => compareHistoricalSelections(counts), /OBSERVATION_SUMMARY_DRIFT/);
  const duplicate = structuredClone(inputs);
  const entry = duplicate.observation.entries.find(e => e.status !== 'STRICT_EXTRACTION_FAILED');
  entry.rows[1] = entry.rows[0];
  assert.throws(() => compareHistoricalSelections(duplicate), /EXTRACTION_ROW_DRIFT/);
});
