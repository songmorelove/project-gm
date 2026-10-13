import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {normalizeSourceName} from '../scripts/preview-historical-cross-season-candidates.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const read = path => readFileSync(new URL('../' + path, import.meta.url));
const json = path => JSON.parse(read(path).toString('utf8'));
const original = json(base + 'edition-208-current-season-dob-extraction-20261010.json');
const supplement = json(base + 'edition-208-current-season-dob-supplement-20261011.json');
const preview = json(base + 'edition-208-cross-season-candidates-preview-20261010.json');

test('supplement pins every source and fills only the five previously failed documents', () => {
  assert.equal(supplement.status, 'ADDITIVE_REVIEWED_FAILURE_DOB_SUPPLEMENT_NOT_IDENTITY');
  assert.equal(supplement.sourceSeason, '2026/27');
  assert.equal(supplement.tournamentId, 226);
  assert.equal(supplement.sourceFiles.length, 15);
  for (const source of supplement.sourceFiles) {
    assert.equal(createHash('sha256').update(read(source.path)).digest('hex'), source.sha256, source.path);
  }
  const failed = original.entries.filter(entry => entry.status === 'STRICT_EXTRACTION_FAILED');
  assert.deepEqual(supplement.entries.map(entry => entry.folder).sort(), failed.map(entry => entry.folder).sort());
  for (const entry of supplement.entries) {
    const previous = failed.find(item => item.folder === entry.folder);
    assert.deepEqual(previous.rows, []);
    for (const key of ['sourceReference', 'date', 'clubs', 'reportPath', 'reportSha256', 'documentPath', 'documentSha256', 'reportSelectionCount']) {
      assert.deepEqual(entry[key], previous[key], `${entry.folder}: ${key}`);
    }
    const report = json(entry.reportPath);
    const expected = ['home', 'away'].flatMap(side => report.lineups[side].map(row => [side, row.number, row.name]));
    assert.deepEqual(entry.rows.map(row => [row.side, row.shirtNumber, row.reportName]), expected);
  }
});

test('original successful rows plus additive rows cover exactly 35 reports and 1525 selections', () => {
  const successful = original.entries.filter(entry => entry.status === 'EXTRACTION_ONLY_REQUIRES_VISUAL_REVIEW');
  const folders = [...successful, ...supplement.entries].map(entry => entry.folder);
  assert.equal(folders.length, 35);
  assert.equal(new Set(folders).size, 35);
  const references = [
    ...successful.flatMap(entry => entry.rows.map(row => JSON.stringify([entry.sourceReference, row[0], row[1]]))),
    ...supplement.entries.flatMap(entry => entry.rows.map(row => JSON.stringify([entry.sourceReference, row.side, row.shirtNumber]))),
  ];
  assert.equal(references.length, 1525);
  assert.equal(new Set(references).size, 1525);
  assert.equal(supplement.entries.reduce((count, entry) => count + entry.rows.length, 0), 218);
});

test('218 recovered rows corroborate 23 existing candidates and do not add identities to the remaining 76', () => {
  const currentRows = supplement.entries.flatMap(entry => entry.rows);
  const matches = preview.rows.map(row => ({row, matches: currentRows.filter(current =>
    normalizeSourceName(current.documentName) === normalizeSourceName(row.historical.nameAsPrinted) &&
    current.dateOfBirth === row.historical.dateOfBirth)})).filter(item => item.matches.length);
  assert.equal(matches.length, 23);
  assert.equal(matches.reduce((count, item) => count + item.matches.length, 0), 23);
  assert.ok(matches.every(item => item.row.currentNameAndDobMatches.length > 0));
  assert.equal(preview.rows.filter(row => row.currentNameAndDobMatches.length).length, 52);
  assert.equal(preview.rows.filter(row => !row.currentNameAndDobMatches.length).length, 76);
});

test('text recovery never claims all-row visual review, canonical approval or a global spelling alias', () => {
  assert.equal(supplement.allRowsVisuallyReviewed, false);
  assert.equal(supplement.originalArtifactsChanged, false);
  assert.deepEqual(supplement.canonicalBindings, []);
  assert.deepEqual([supplement.canImport, supplement.canPublish, supplement.databaseReads, supplement.databaseWrites], [false, false, 0, 0]);
  const rows = supplement.entries.flatMap(entry => entry.rows);
  assert.equal(rows.filter(row => row.visualReviewPerformed).length, 6);
  assert.equal(rows.filter(row => !row.visualReviewPerformed).length, 212);
  assert.equal(rows.filter(row => row.reportName !== row.documentName).length, 2);
  assert.ok(rows.every(row => row.canonicalPlayerId === null && row.identityApproved === false && row.membershipVerified === false));
});
