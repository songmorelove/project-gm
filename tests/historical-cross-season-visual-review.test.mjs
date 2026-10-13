import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const base = 'data-staging/thai-league-2/2025-26/';
const read = path => readFileSync(new URL('../' + path, import.meta.url));
const json = path => JSON.parse(read(path).toString('utf8'));
const hash = path => createHash('sha256').update(read(path)).digest('hex');
const review = json(base + 'edition-208-cross-season-visual-review-20261011.json');
const checklist = json(base + 'edition-208-cross-season-visual-checklist-20261011.json');
const preview = json(base + 'edition-208-cross-season-candidates-preview-20261010.json');

test('manual review binds the exact unreviewed preparation and source bytes', () => {
  assert.equal(review.status, 'VISUALLY_CORROBORATED_SOURCE_PAIRS_NOT_CANONICAL_IDENTITY');
  assert.ok(Number.isFinite(Date.parse(review.reviewedAt)));
  assert.equal(review.visualReviewPerformed, true);
  assert.equal(checklist.visualReviewPerformed, false);
  assert.equal(preview.visualReviewPerformed, false);
  assert.equal(review.inputs.length, 2);
  for (const source of [...review.inputs, ...checklist.sourceFiles]) assert.equal(hash(source.path), source.sha256, source.path);
  assert.equal(review.rendering.dpi, 130);
  assert.equal(review.rendering.fullPagesInspected, true);
});

test('review covers 52 exact pairs with one visually checked current observation each, not all 158', () => {
  assert.equal(review.rows.length, 52);
  assert.equal(new Set(review.rows.map(row => row.matchLocalReference)).size, 52);
  assert.deepEqual(review.rows.map(row => row.matchLocalReference).sort(), checklist.rows.map(row => row.matchLocalReference).sort());
  assert.deepEqual(review.summary, {
    reviewedPairs: 52, reviewedHistoricalRows: 52, reviewedCurrentRows: 52,
    otherCurrentMatchingObservationsNotReviewed: 106,
    nameOrDobDiscrepancies: 0, unknownCanonicalCandidates: 51, heldCanonicalCandidates: 1,
    historicalPdfFiles: 3, currentPdfFiles: 10, historicalPages: 6, currentPages: 11,
    approvedCanonicalIdentities: 0, unresolvedSelectionsStillQueued: 128,
  });
  for (const row of review.rows) {
    const prepared = checklist.rows.find(item => item.matchLocalReference === row.matchLocalReference);
    assert.deepEqual(row.historical, prepared.historical);
    for (const key of ['documentPath', 'documentSha256', 'page', 'table', 'row', 'side', 'shirtNumber', 'documentName', 'dateOfBirth', 'clubAsReported', 'date', 'sourceReference']) {
      assert.deepEqual(row.selectedCurrent[key], prepared.selectedCurrent[key], `${row.matchLocalReference}: ${key}`);
    }
    assert.equal(row.historical.nameAsPrinted, row.selectedCurrent.documentName);
    assert.equal(row.historical.dateOfBirth, row.selectedCurrent.dateOfBirth);
    assert.equal(row.outcome, 'SOURCE_NAME_DOB_AND_SELECTION_CONTEXT_CORROBORATED');
    assert.deepEqual(row.fieldsVisuallyChecked, ['fullName', 'dateOfBirth', 'shirtNumber', 'teamSide', 'club', 'matchHeader']);
  }
});

test('all 17 reviewed pages are pinned, including continuation and header context', () => {
  assert.equal(review.documents.length, 13);
  assert.equal(new Set(review.documents.map(doc => doc.path)).size, 13);
  assert.equal(review.documents.reduce((total, doc) => total + doc.pagesVisuallyReviewed.length, 0), 17);
  for (const doc of review.documents) {
    assert.equal(hash(doc.path), doc.sha256);
    assert.equal(new Set(doc.pagesVisuallyReviewed).size, doc.pagesVisuallyReviewed.length);
    assert.ok(doc.pagesVisuallyReviewed.includes(1));
  }
  for (const row of review.rows) {
    const historical = review.documents.find(doc => doc.path === row.historical.documentPath);
    const current = review.documents.find(doc => doc.path === row.selectedCurrent.documentPath);
    assert.ok(historical.pagesVisuallyReviewed.includes(row.historical.documentEvidence.page));
    assert.ok(current.pagesVisuallyReviewed.includes(row.selectedCurrent.page));
    assert.equal(historical.sha256, row.historical.documentEvidence.sha256);
    assert.equal(current.sha256, row.selectedCurrent.documentSha256);
  }
  const continuation = review.rows.find(row => row.historical.nameAsPrinted === 'chonnaphat wongkham');
  assert.equal(continuation.historical.documentEvidence.page, 2);
  assert.equal(continuation.selectedCurrent.page, 2);
});

test('cross-club and same-DOB observations preserve separate selections without membership inference', () => {
  const ata = review.rows.find(row => row.historical.nameAsPrinted === 'ATA JESSE INIA');
  assert.equal(ata.historical.clubAsPrinted, 'BANGKOK FC');
  assert.equal(ata.selectedCurrent.clubAsReported, 'Kasetsart FC');
  assert.deepEqual([ata.historical.shirtNumber, ata.selectedCurrent.shirtNumber], [67, 7]);
  const sameDob = review.rows.filter(row => row.historical.dateOfBirth === '1996-01-13');
  assert.deepEqual(sameDob.map(row => row.historical.nameAsPrinted).sort(), ['JAKKRAWUT SONGMA', 'JAKKRIT SONGMA']);
  for (const row of review.rows) {
    assert.equal(row.canonicalPlayerId, null);
    assert.equal(row.identityApproved, false);
    assert.equal(row.membershipVerified, false);
    assert.equal(row.transferDate, null);
  }
});

test('Patcharapol remains held and neither the queue nor publication scope is changed', () => {
  const row = review.rows.find(item => item.historical.nameAsPrinted === 'PATCHARAPOL INTANEE');
  assert.equal(row.historical.disposition, 'HELD_CANONICAL_CANDIDATE');
  assert.equal(row.nextStep, 'REQUIRES_CANONICAL_SPELLING_BRIDGE');
  assert.equal(review.rows.filter(item => item.nextStep === 'REQUIRES_FRESH_CANONICAL_INVENTORY_REVIEW').length, 51);
  assert.equal(review.canImport, false);
  assert.equal(review.canPublish, false);
  assert.deepEqual(review.canonicalBindings, []);
  assert.deepEqual([review.databaseReads, review.databaseWrites, review.newPlayerAllocations], [0, 0, 0]);
  const queue = json(base + 'edition-208-unresolved-selection-queue-20261010.json');
  assert.equal(queue.summary.queuedSelections, 128);
  assert.equal(queue.summary.canonicalLinkedSelections, 0);
});
