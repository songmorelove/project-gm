import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {buildHistoricalUnresolvedSelections, loadHistoricalUnresolvedSelections}
  from '../scripts/preview-historical-unresolved-selections.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const retained = loadHistoricalUnresolvedSelections(root);
const input = () => structuredClone(retained);
const build = data => buildHistoricalUnresolvedSelections(data);
const reject = (change, pattern) => { const data = input(); change(data); assert.throws(() => build(data), pattern); };
const unreviewed = data => data.identity.rows.filter(row => row.candidates.length === 0);

test('retained queue is deterministic, offline, nonmutating and not an identity allocation', () => {
  const data = input(), before = structuredClone(data), result = build(data);
  assert.deepEqual(data, before);
  assert.deepEqual(result, build(data));
  assert.equal(result.status, 'HISTORICAL_UNRESOLVED_SELECTION_SOURCE_QUEUE_NOT_IDENTITY');
  assert.equal(result.canImport, false);
  assert.equal(result.allScopeComplete, false);
  assert.equal(result.writesPerformed, 0);
  assert.equal(result.newPlayerAllocations, 0);
  assert.deepEqual(result.canonicalBindings, []);
  assert.equal(result.scope.freshDatabaseRead, false);
  assert.deepEqual(result.summary, {sourceSelections: 132, separateCorroboratedCandidateSelections: 4,
    queuedSelections: 128, sourceObservationGroups: 128, clubs: 6, heldCanonicalCandidateSelections: 1,
    noExactInventoryCandidateSelections: 127, birthDateCollisionSets: 3, birthDateCollisionSelections: 6,
    unknownBirthDateSelections: 0, canonicalLinkedSelections: 0, importRows: 0});
});

test('every source selection survives in exactly one queue partition with full document evidence', () => {
  const result = build(input());
  const all = [...result.groups.flatMap(group => group.observations), ...result.separateReview];
  assert.equal(all.length, 132);
  assert.equal(new Set(all.map(row => row.matchLocalReference)).size, 132);
  for (const source of retained.identity.rows) {
    const row = all.find(row => row.matchLocalReference === source.matchLocalReference);
    assert.deepEqual(Object.fromEntries(Object.keys(source).map(key => [key, row[key]])), source);
    assert.equal(row.sourceRowSha256, fingerprint(source));
  }
  for (const group of result.groups) {
    assert.equal(group.isPersonIdentity, false);
    assert.equal(group.canonicalPlayerId, null);
    assert.equal(group.canImport, false);
  }
});

test('six source clubs remain separate and counts are selections rather than people', () => {
  const clubs = build(input()).clubs;
  assert.deepEqual(clubs.map(club => [club.providerClubId, club.sourceSelections, club.queuedSelections,
    club.separateCorroboratedCandidateSelections, club.heldCanonicalCandidateSelections,
    club.noExactInventoryCandidateSelections, club.birthDateCollisionSelections]), [
    [27, 23, 22, 1, 0, 22, 2], [116, 20, 20, 0, 0, 20, 0],
    [119, 23, 22, 1, 0, 22, 2], [126, 22, 20, 2, 1, 19, 0],
    [127, 23, 23, 0, 0, 23, 0], [196, 21, 21, 0, 0, 21, 2],
  ]);
});

test('Patcharapol stays a held canonical candidate, not one of the 127 no-candidate selections', () => {
  const result = build(input());
  const group = result.groups.find(group => group.nameAsPrinted === 'PATCHARAPOL INTANEE');
  assert.equal(group.queueState, 'HELD_CANONICAL_CANDIDATE');
  assert.equal(group.observations[0].personEvidenceOutcome, 'HOLD_CANONICAL_NAME_VARIANT');
  assert.equal(group.observations[0].candidates[0].playerId, 'PLY_000013');
  assert.equal(group.observations[0].canonicalPlayerId, null);
  assert.equal(result.separateReview.length, 4);
  assert.ok(result.separateReview.every(row => row.canonicalPlayerId === null));
});

test('same-DOB different-name source rows remain separate including all three actual pairs', () => {
  const result = build(input());
  assert.deepEqual(result.birthDateCollisions.map(collision => [collision.dateOfBirth,
    collision.observations.map(row => row.nameAsPrinted).sort()]), [
    ['1996-01-13', ['JAKKRAWUT SONGMA', 'JAKKRIT SONGMA']],
    ['1998-01-20', ['YANNARIT SUKCHAROEN', 'YANNASIT SUKCHAROEN']],
    ['2001-02-14', ['NATCHANON YONGSAKOOL', 'NATTAPON YONGSAKOOL']],
  ]);
  for (const collision of result.birthDateCollisions) {
    assert.equal(collision.mergeApproved, false);
    assert.equal(collision.resolved, false);
    assert.equal(collision.sourceGroupIds.length, 2);
    assert.ok(collision.sourceGroupIds.every(id => result.groups.some(group => group.sourceGroupId === id)));
  }
});

test('observation bucket may contain two rows but preserves both shirts and coordinates', () => {
  const data = input(), [first, second] = unreviewed(data).filter(row => row.providerClubId === 126);
  second.name = first.name;
  second.dateOfBirth = first.dateOfBirth;
  second.dobRaw = first.dobRaw;
  const result = build(data), group = result.groups.find(group => group.nameAsPrinted === first.name && group.providerClubId === 126);
  assert.equal(result.summary.queuedSelections, 128);
  assert.equal(result.summary.sourceObservationGroups, 127);
  assert.equal(group.selectionCount, 2);
  assert.deepEqual(group.observations.map(row => row.shirtNumber).sort((a, b) => a - b),
    [first.shirtNumber, second.shirtNumber].sort((a, b) => a - b));
  assert.equal(new Set(group.observations.map(row => row.documentEvidence.row)).size, 2);
  assert.equal(group.isPersonIdentity, false);
});

test('same exact name and DOB at another club does not merge buckets', () => {
  const data = input(), first = unreviewed(data)[0];
  const other = unreviewed(data).find(row => row.providerClubId !== first.providerClubId);
  other.name = first.name;
  other.dateOfBirth = first.dateOfBirth;
  other.dobRaw = first.dobRaw;
  const result = build(data);
  const groups = result.groups.filter(group => group.nameAsPrinted === first.name);
  assert.equal(groups.length, 2);
  assert.notEqual(groups[0].sourceGroupId, groups[1].sourceGroupId);
  assert.ok(result.birthDateCollisions.some(collision => collision.dateOfBirth === first.dateOfBirth &&
    new Set(collision.observations.map(row => row.providerClubId)).size === 2));
});

test('exact grouping does not normalize name case or whitespace', () => {
  const data = input(), [first, second] = unreviewed(data).filter(row => row.providerClubId === 126);
  second.name = first.name.toLowerCase();
  second.dateOfBirth = first.dateOfBirth;
  second.dobRaw = first.dobRaw;
  const result = build(data);
  assert.equal(result.summary.sourceObservationGroups, 128);
  assert.ok(result.groups.some(group => group.nameAsPrinted === first.name));
  assert.ok(result.groups.some(group => group.nameAsPrinted === second.name));
});

test('missing DOB remains unknown and does not create a null-date collision', () => {
  const data = input(), [first, second] = unreviewed(data);
  for (const row of [first, second]) { row.dateOfBirth = null; row.dobRaw = 'unreadable'; }
  const result = build(data);
  assert.equal(result.summary.unknownBirthDateSelections, 2);
  assert.ok(result.birthDateCollisions.every(collision => collision.dateOfBirth !== null));
});

test('cross-batch DOB collisions include corroborated rows without taking them out of separate review', () => {
  const data = input(), reviewed = data.identity.rows.find(row => row.candidates[0]?.playerId === 'PLY_000018');
  const row = unreviewed(data).find(row => row.providerMatchId !== reviewed.providerMatchId);
  row.dateOfBirth = reviewed.dateOfBirth;
  row.dobRaw = reviewed.dobRaw;
  const result = build(data), collision = result.birthDateCollisions.find(collision => collision.dateOfBirth === reviewed.dateOfBirth);
  assert.ok(collision.observations.some(row => row.disposition === 'CORROBORATED_CANDIDATE_SEPARATE_REVIEW'));
  assert.equal(result.separateReview.length, 4);
  assert.equal(result.summary.queuedSelections, 128);
});

test('omitted or duplicated selection references are rejected', () => {
  reject(data => { data.identity.rows.pop(); }, /UNBOUND_EDITION208_SELECTIONS_REQUIRED/);
  reject(data => { data.identity.rows[1] = structuredClone(data.identity.rows[0]); }, /UNBOUND_EDITION208_SELECTIONS_REQUIRED/);
  reject(data => { data.identity.rows[0].matchLocalReference = 'invented'; }, /SELECTION_SCOPE_OR_IDENTITY_DRIFT/);
});

test('the exact edition and committed match source scope cannot drift', () => {
  reject(data => { data.identity.matches[0].providerMatchId = 37042; }, /EXACT_HISTORICAL_MATCH_SCOPE_REQUIRED/);
  reject(data => { data.identity.matches[0].season = '2026/27'; }, /HISTORICAL_MATCH_CONTEXT_DRIFT/);
  reject(data => { data.identity.matches[0].sourceMatchNumber = 301; }, /HISTORICAL_MATCH_CONTEXT_DRIFT/);
  reject(data => { data.identity.rows[0].sourceReference = '["thaileague","2026/27",226,304]'; }, /SELECTION_SCOPE_OR_IDENTITY_DRIFT/);
  reject(data => { data.identity.rows[0].providerClubId = 94; }, /SELECTION_SCOPE_OR_IDENTITY_DRIFT/);
  reject(data => { data.identity.rows[0].tournamentTeamId = 6439; }, /SELECTION_SCOPE_OR_IDENTITY_DRIFT/);
});

test('selection PDF hashes and every coordinate must match their source document', () => {
  reject(data => { data.identity.rows[0].documentEvidence.sha256 = 'a'.repeat(64); }, /SELECTION_DOCUMENT_EVIDENCE_DRIFT/);
  reject(data => { data.identity.rows[0].documentEvidence.filename = '../other.pdf'; }, /SELECTION_DOCUMENT_EVIDENCE_DRIFT/);
  for (const key of ['page', 'table', 'row']) reject(data => { data.identity.rows[0].documentEvidence[key] = 0; },
    /SELECTION_DOCUMENT_EVIDENCE_DRIFT/);
  reject(data => { data.identity.rows[0].page = 9; }, /SELECTION_DOCUMENT_EVIDENCE_DRIFT/);
  reject(data => { data.identity.rows[0].dateOfBirth = '2000-01-01'; }, /SELECTION_SCOPE_OR_IDENTITY_DRIFT/);
});

test('previous candidate evidence cannot approve, remove or replace a selection', () => {
  reject(data => { data.personEvidence.rows[0].historical.shirtNumber = 80; }, /PERSON_REVIEW_SELECTION_DRIFT/);
  reject(data => { data.personEvidence.rows[0].historical.document.row++; }, /PERSON_REVIEW_SELECTION_DRIFT/);
  reject(data => { data.personEvidence.rows[0].candidatePlayerId = 'PLY_999999'; }, /PERSON_REVIEW_SELECTION_DRIFT/);
  reject(data => { data.personEvidence.rows[0].crossSeasonIdentityApproved = true; }, /PERSON_REVIEW_SELECTION_DRIFT/);
  reject(data => { data.personEvidence.rows[0].outcome = 'APPROVED'; }, /UNKNOWN_PERSON_REVIEW_OUTCOME/);
  reject(data => { data.personEvidence.rows.pop(); }, /PERSON_REVIEW_SELECTION_DRIFT|PERSON_REVIEW_COVERAGE_DRIFT/);
  reject(data => { data.personEvidence.rows[0].matchLocalReference = data.identity.rows[0].matchLocalReference; },
    /UNEXPECTED_REVIEW_FOR_UNMATCHED_SELECTION/);
});

test('write authority, imported rows or canonical allocation fail closed', () => {
  reject(data => { data.identity.canImport = true; });
  reject(data => { data.identity.rows[0].canonicalPlayerId = 'PLY_999999'; });
  reject(data => { data.identity.rows[0].membershipVerified = true; });
  reject(data => { data.personEvidence.writesPerformed = 1; });
  reject(data => { data.personEvidence.newPlayerAllocations = 1; });
  reject(data => { data.personEvidence.canonicalBindings.push({}); });
  reject(data => { data.personEvidence.summary.importRows = 4; });
});

test('loader reads the checked, regenerated retained person packet and preserves semantic input hashes', () => {
  const loaded = loadHistoricalUnresolvedSelections(root), result = build(loaded);
  assert.deepEqual(loaded, retained);
  assert.equal(result.inputs.identitySha256, fingerprint(loaded.identity));
  assert.equal(result.inputs.personEvidenceSha256, fingerprint(loaded.personEvidence));
});

test('saved unresolved selection queue exactly matches regenerated checked evidence', () => {
  const saved = JSON.parse(readFileSync(new URL(
    '../data-staging/thai-league-2/2025-26/edition-208-unresolved-selection-queue-20261010.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, build(loadHistoricalUnresolvedSelections(root)));
});
