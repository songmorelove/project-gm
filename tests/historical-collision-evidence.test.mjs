import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../application/ingestion.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const read = path => readFileSync(new URL('../' + path, import.meta.url));
const json = path => JSON.parse(read(path).toString('utf8'));
const byteHash = path => createHash('sha256').update(read(path)).digest('hex');
const review = json(base + 'edition-208-collision-visual-review-20261010.json');
const queue = json(review.input.path);
const extraction = json(base + 'edition-208-extraction-candidate-batch02.json');
const spotcheck = json(base + 'edition-208-bangkok-roster-spotcheck-20261010.json');

test('collision review pins the unresolved queue and exactly two reviewed PDF first pages', () => {
  assert.equal(review.status, 'DISTINCT_SELECTION_VISUAL_REVIEW_NOT_PERSON_IDENTITY');
  assert.equal(review.canImport, false);
  assert.equal(review.canPublish, false);
  assert.equal(review.writesPerformed, 0);
  assert.deepEqual(review.canonicalBindings, []);
  assert.equal(byteHash(review.input.path), review.input.sha256);
  assert.equal(fingerprint(queue), review.input.semanticFingerprint);
  assert.deepEqual(review.documents.map(doc => doc.path).sort(), [37037, 37038].map(id =>
    base + `report-batch02-20261009/${id}-starting-list-en.pdf`));
  for (const doc of review.documents) {
    assert.equal(byteHash(doc.path), doc.sha256);
    assert.deepEqual(doc.pagesVisuallyReviewed, [1]);
  }
});

test('three DOB pairs retain all six exact source selections without approving identities', () => {
  assert.deepEqual(review.pairs.map(pair => [pair.dateOfBirth, pair.providerMatchId, pair.side]), [
    ['1996-01-13', 37037, 'home'], ['1998-01-20', 37038, 'home'], ['2001-02-14', 37037, 'away'],
  ]);
  const rows = review.pairs.flatMap(pair => pair.observations);
  assert.equal(rows.length, 6);
  assert.equal(new Set(rows.map(row => row.matchLocalReference)).size, 6);
  assert.deepEqual(rows.map(row => [row.shirtNumber, row.starter]), [
    [16, false], [17, false], [45, true], [28, false], [8, true], [77, true],
  ]);
  const queued = new Map(queue.groups.flatMap(group => group.observations)
    .map(row => [row.matchLocalReference, row]));
  for (const pair of review.pairs) {
    assert.equal(pair.observations.length, 2);
    assert.equal(pair.outcome, 'DISTINCT_SOURCE_SELECTIONS_DO_NOT_MERGE');
    assert.equal(pair.canonicalIdentityApproved, false);
    assert.equal(pair.biologicalRelationshipClaimed, false);
    const collision = queue.birthDateCollisions.find(item => item.dateOfBirth === pair.dateOfBirth);
    assert.ok(collision);
    assert.equal(collision.resolved, false);
    assert.equal(collision.mergeApproved, false);
    assert.deepEqual(pair.observations.map(row => row.matchLocalReference).sort(),
      collision.observations.map(row => row.matchLocalReference).sort());
    for (const row of pair.observations) {
      const source = queued.get(row.matchLocalReference);
      assert.ok(source);
      for (const key of ['name', 'shirtNumber', 'starter', 'dateOfBirth', 'sourceRowSha256']) {
        assert.deepEqual(row[key], source[key], `${row.name}: ${key}`);
      }
      assert.deepEqual(row.documentEvidence, source.documentEvidence);
      assert.equal(pair.providerMatchId, source.providerMatchId);
      assert.equal(pair.side, source.side);
      assert.equal(pair.dateOfBirth, source.dateOfBirth);
      assert.equal(source.canonicalPlayerId, null);
      assert.equal(source.canImport, false);
      const match = extraction.matches.find(item => item.providerMatchId === pair.providerMatchId);
      const selected = match.lineups[pair.side].filter(item => item.number === row.shirtNumber);
      assert.equal(selected.length, 1);
      assert.equal(row.positionAsPrinted, selected[0].position);
      assert.ok(review.documents.some(doc => doc.path === base + row.documentEvidence.filename &&
        doc.sha256 === row.documentEvidence.sha256 && doc.pagesVisuallyReviewed.includes(row.documentEvidence.page)));
    }
  }
});

test('marker erratum corrects the ASIA label while preserving frozen person evidence', () => {
  const erratum = review.markerErratum;
  assert.deepEqual([erratum.providerMatchId, erratum.side, erratum.shirtNumber, erratum.name, erratum.page],
    [37037, 'home', 10, 'KENTO NAGASAKI', 1]);
  assert.deepEqual(erratum.actualLegend, {A: 'ASIA', S: 'ASEAN'});
  assert.match(erratum.correctedClaim, /ASIA eligibility marker/);
  assert.equal(erratum.frozenFilesChanged, false);
  assert.equal(erratum.identityLinksChanged, false);
  assert.deepEqual(erratum.affectedFrozenFiles, [
    base + 'edition-208-person-visual-review-20261010.json',
    base + 'edition-208-person-evidence-review-20261010.json',
  ]);
  assert.equal(fingerprint(json(erratum.affectedFrozenFiles[0])),
    'c732e34a30ac12f00e042dcd9274ea4af43c2e548ec39c0f8d5a5ae02505835c');
  assert.equal(fingerprint(json(erratum.affectedFrozenFiles[1])), queue.inputs.personEvidenceSha256);
  assert.equal(queue.summary.canonicalLinkedSelections, 0);
  assert.equal(queue.summary.queuedSelections, 128);
});

test('Bangkok spotcheck records five observed rows without registration or identity completeness', () => {
  assert.equal(spotcheck.status, 'OFFICIAL_TABLE_SPOTCHECK_NOT_COMPLETE_REGISTRATION');
  assert.deepEqual([spotcheck.providerClubId, spotcheck.tournamentTeamId, spotcheck.tournamentId], [27, 6436, 208]);
  assert.equal(spotcheck.selectedSeason, '2025/2026');
  assert.equal(spotcheck.rowCountObserved, 5);
  assert.equal(spotcheck.rows.length, spotcheck.rowCountObserved);
  assert.equal(new Set(spotcheck.rows.map(row => row[0])).size, 5);
  assert.deepEqual(spotcheck.columns, ['shirtNumber', 'nameAsPrinted', 'positionAsPrinted', 'countryCodeAsPrinted']);
  assert.ok(spotcheck.rows.every(row => row.length === spotcheck.columns.length));
  for (const key of ['canImport', 'completeRegistrationClaimed', 'dateOfBirthExposed', 'providerPlayerIdsCaptured']) {
    assert.equal(spotcheck[key], false);
  }
  assert.equal(spotcheck.writesPerformed, 0);
  assert.deepEqual(spotcheck.canonicalBindings, []);
  assert.deepEqual(spotcheck.playerProfileLinksObserved, []);
  assert.match(spotcheck.limitations.join(' '), /Absence from this table is not evidence/);
});
