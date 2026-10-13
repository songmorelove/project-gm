import test from 'node:test';
import assert from 'node:assert/strict';
import {buildVisualChecklist, loadChecklistInputs, selectReviewPages} from '../scripts/prepare-cross-season-visual-checklist.mjs';

const inputs = loadChecklistInputs();
const result = buildVisualChecklist(inputs);
const selectedFolders = ['round1-card-28', 'round3-card-17', 'round2-card-19', 'round2-card-20',
  'round3-card-16', 'round1-card-33', 'round1-card-35', 'match-29', 'round1-card-29', 'round4-card-6'];

test('agreed compact cover assigns all 52 candidates once across the same ten pages', () => {
  assert.equal(result.rows.length, 52);
  assert.equal(new Set(result.rows.map(r => r.matchLocalReference)).size, 52);
  assert.deepEqual(result.currentPages.map(p => p.folder), selectedFolders);
  assert.deepEqual(result.currentPages.map(p => p.assignedCandidateIds.length), [17, 14, 6, 5, 3, 2, 2, 1, 1, 1]);
  assert.deepEqual(result.currentPages.map(p => p.page), [1, 1, 1, 1, 1, 1, 1, 1, 1, 2]);
  assert.equal(result.currentContextPages.length, 1);
  assert.equal(result.currentContextPages[0].page, 1);
  assert.ok(result.currentContextPages[0].documentPath.includes('round4-card-6'));
  assert.ok(result.rows.every(r => r.historical.documentEvidence.row > 0 && r.historical.documentEvidence.table > 0));
});

test('page cover and assignment are stable under candidate and observation order changes', () => {
  const shuffled = structuredClone(inputs.preview.rows).reverse();
  for (const row of shuffled) row.currentNameAndDobMatches.reverse();
  assert.deepEqual(selectReviewPages(shuffled).selected, selectReviewPages(inputs.preview.rows).selected);
});

test('preparation never marks visual review, identity, membership or import approval', () => {
  assert.equal(result.canImport, false);
  assert.equal(result.visualReviewPerformed, false);
  assert.equal(result.summary.reviewedRows, 0);
  assert.deepEqual(result.canonicalBindings, []);
  assert.ok(result.rows.every(r => r.reviewStatus === 'NOT_REVIEWED' && r.visualReviewPerformed === false &&
    r.identityApproved === false && r.canonicalPlayerId === null && r.membershipVerified === false && r.transferDate === null));
  assert.equal(result.rows.filter(r => r.historical.dateOfBirth === '1996-01-13').length, 2);
});

test('coordinate aid requires a unique same-page, team, shirt, name and DOB row', () => {
  const selected = result.rows[0].selectedCurrent;
  const locator = {table: 1, row: 4, teamAsPrinted: selected.clubAsReported, shirtNumber: selected.shirtNumber,
    name: selected.documentName, rawName: selected.documentName, dateOfBirth: selected.dateOfBirth, dobRaw: 'source DOB'};
  const page = {documentPath: selected.documentPath, page: selected.page, tableCount: 2, rows: [locator]};
  const matching = buildVisualChecklist({...inputs, extractedPages: [page]}).rows[0];
  assert.equal(matching.selectedCurrent.table, 1);
  assert.equal(matching.selectedCurrent.row, 4);
  assert.equal(matching.reviewStatus, 'NOT_REVIEWED');
  const ambiguous = buildVisualChecklist({...inputs, extractedPages: [{...page, rows: [locator, locator]}]}).rows[0];
  assert.equal(ambiguous.selectedCurrent.table, null);
  const wrongDob = buildVisualChecklist({...inputs, extractedPages: [{...page, rows: [{...locator, dateOfBirth: '1900-01-01'}]}]}).rows[0];
  assert.equal(wrongDob.selectedCurrent.table, null);
});

test('different page sources and duplicate historical references fail', () => {
  const duplicate = structuredClone(inputs.preview.rows);
  duplicate.push(duplicate.find(r => r.currentNameAndDobMatches.length));
  assert.throws(() => selectReviewPages(duplicate), /DUPLICATE_CANDIDATE_REFERENCE/);
  const changed = structuredClone(inputs.preview.rows);
  const candidate = changed.find(r => r.currentNameAndDobMatches.length);
  candidate.currentNameAndDobMatches.push({...candidate.currentNameAndDobMatches[0], documentSha256: 'different'});
  assert.throws(() => selectReviewPages(changed), /PAGE_SOURCE_HASH_CONFLICT/);
});

test('invalid current or historical edition context is not presented to reviewers', () => {
  const current = structuredClone(inputs);
  current.reports[selectedFolders[0]].tournament = 208;
  assert.throws(() => buildVisualChecklist(current), /CURRENT_REPORT_CONTEXT_REQUIRED/);
  const historical = structuredClone(inputs);
  historical.historicalMatches[0].tournamentId = 226;
  assert.throws(() => buildVisualChecklist(historical), /HISTORICAL_CONTEXT_DRIFT/);
});
