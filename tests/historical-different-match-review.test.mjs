import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const base = 'data-staging/thai-league-2/2025-26/';
const bytes = path => readFileSync(new URL('../' + path, import.meta.url));
const json = path => JSON.parse(bytes(path));
const hash = path => createHash('sha256').update(bytes(path)).digest('hex');
const review = json(base + 'edition-208-different-match-visual-review-20261011.json');
const original = json(base + 'edition-208-extraction-candidate.json');
const batch = json(base + 'edition-208-extraction-candidate-batch02.json');
const preview = json(base + 'edition-208-cross-season-candidates-preview-20261010.json');
const isoDob = value => value.split('-').reverse().join('-');

test('the additional review pins retained evidence and all three inspected pages', () => {
  assert.equal(review.status, 'HISTORICAL_DIFFERENT_MATCH_VISUAL_CORROBORATION_NOT_IDENTITY');
  assert.equal(review.visualReviewPerformed, true);
  assert.ok(Number.isFinite(Date.parse(review.reviewedAt)));
  for (const source of [...review.inputs, ...review.documents]) assert.equal(hash(source.path), source.sha256, source.path);
  assert.deepEqual(review.documents.map(doc => [doc.providerMatchId, doc.pagesVisuallyReviewed]), [[37037, [1]], [37385, [1, 2]]]);
  assert.deepEqual(review.rendering, {tool: 'pdftoppm', dpi: 130, fullPagesInspected: true});
});

test('seven complete name and DOB pairs are from different matches, with explicit side and shirt context', () => {
  const first = batch.matches.find(match => match.providerMatchId === 37037);
  const second = original.matches.find(match => match.providerMatchId === 37385);
  assert.notEqual(first.providerMatchId, second.providerMatchId);
  assert.notEqual(first.header.date, second.header.date);
  assert.equal(review.rows.length, 7);
  assert.deepEqual(review.rows.map(row => row.historical.shirtNumber).sort((a, b) => a - b), [3, 13, 14, 41, 69, 83, 99]);
  for (const row of review.rows) {
    assert.equal(row.historical.side, 'home');
    const a = first.lineups.home.find(item => item.number === row.historical.shirtNumber);
    const b = second.lineups.away.find(item => item.number === row.corroboratingObservation.shirtNumber);
    assert.equal(row.historical.clubAsPrinted, 'NONGBUA PITCHAYA FC');
    assert.equal(row.corroboratingObservation.side, 'away');
    assert.equal(row.corroboratingObservation.clubAsPrinted, 'NONGBUA PITCHAYA FC');
    assert.equal(a.name, row.historical.nameAsPrinted);
    assert.equal(a.name, b.name);
    assert.equal(a.dobRaw, b.dobRaw);
    assert.equal(isoDob(a.dobRaw), row.historical.dateOfBirth);
    assert.equal(isoDob(b.dobRaw), row.corroboratingObservation.dateOfBirth);
    assert.equal(b.name, row.corroboratingObservation.nameAsPrinted);
    for (const field of ['page', 'table', 'row', 'rawName']) {
      assert.equal(a[field], row.historical.documentEvidence[field]);
      assert.equal(b[field], row.corroboratingObservation[field]);
    }
    assert.equal(row.corroboratingObservation.sourceReference, JSON.stringify(['thaileague', '2025/26', 208, second.header.sourceMatchNumber]));
    assert.equal(row.corroboratingObservation.date, second.header.date);
    const document = second.documents.find(item => item.kind === 'starting_list');
    assert.equal(row.corroboratingObservation.documentPath, base + document.filename);
    assert.equal(row.corroboratingObservation.documentSha256, document.sha256);
    assert.equal(row.outcome, 'DIFFERENT_MATCH_SOURCE_PAIR_VISUALLY_CORROBORATED');
    assert.deepEqual(row.fieldsVisuallyChecked, ['fullName', 'dateOfBirth', 'shirtNumber', 'teamSide', 'club', 'matchHeader']);
  }
});

test('seven reviews add evidence outside the 52, without changing the frozen queue or approving the final report', () => {
  const crossSeason = json(base + 'edition-208-cross-season-visual-review-20261011.json');
  const queue = json(base + 'edition-208-unresolved-selection-queue-20261010.json');
  assert.equal(new Set(review.rows.map(row => row.matchLocalReference)).size, 7);
  assert.equal(crossSeason.rows.length, 52);
  for (const row of review.rows) {
    assert.ok(!crossSeason.rows.some(item => item.matchLocalReference === row.matchLocalReference));
    const candidate = preview.rows.find(item => item.matchLocalReference === row.matchLocalReference);
    assert.deepEqual(row.historical, candidate.historical);
    assert.equal(row.sourceGroupId, candidate.sourceGroupId);
    assert.equal(candidate.currentNameAndDobMatches.length, 0);
    assert.equal(row.canonicalPlayerId, null);
    assert.equal(row.identityApproved, false);
    assert.equal(row.membershipVerified, false);
    assert.equal(row.transferDate, null);
    assert.equal(row.nextStep, 'REQUIRES_FRESH_CANONICAL_AND_BATCH_COLLISION_REVIEW');
  }
  const final = original.matches.find(match => match.providerMatchId === 37385);
  assert.equal(final.canImport, false);
  assert.ok(final.unresolvedObservations.length > 0);
  assert.ok(final.shootoutObservations.length > 0);
  assert.equal(review.canImport, false);
  assert.equal(review.canPublish, false);
  assert.deepEqual(review.canonicalBindings, []);
  assert.deepEqual([review.databaseReads, review.databaseWrites, review.newPlayerAllocations], [0, 0, 0]);
  assert.equal(queue.summary.queuedSelections, 128);
  assert.equal(review.summary.unresolvedSelectionsStillQueued, 128);
  assert.equal(review.summary.newPairsOutsideCrossSeason52, 7);
});

test('the fresh inventory SQL is complete for collision relations and structurally read-only', () => {
  const inventory = json(base + 'edition-208-cross-season-canonical-inventory-20261011.json');
  const sql = bytes(inventory.query.path).toString('utf8');
  assert.equal(hash(inventory.query.path), inventory.query.sha256);
  assert.equal(inventory.projectId, 'fkfzuvuiqlvioamcnyqe');
  assert.equal(inventory.projectName, 'project-gm-validation');
  assert.equal(inventory.transactionReadOnly, 'on');
  assert.equal(inventory.transactionIsolation, 'repeatable read');
  assert.equal(inventory.databaseWrites, 0);
  assert.match(sql, /BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;/);
  assert.match(sql, /SET LOCAL statement_timeout = '10s';/);
  assert.match(sql, /ROLLBACK;\s*$/);
  const body = sql.replace(/--[^\n]*/g, '');
  assert.doesNotMatch(body, /\b(?:insert|update|delete|create|alter|drop|truncate|commit|grant|revoke|where|limit)\b/i);
  assert.equal(inventory.people.length, 75);
  assert.equal(inventory.aliases.length, 17);
  assert.equal(inventory.observations.length, 82);
  assert.equal(inventory.sourceIdentities.length, 0);
  assert.equal(inventory.aliasEvidence.length, 0);
  assert.equal(new Set(inventory.people.map(person => person.id)).size, 75);
});
