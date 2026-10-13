// Offline source-work queue only: a group is NOT a person identity or an allocation.
import {readFileSync, realpathSync} from 'node:fs';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {parsePrintedBirthDate} from './preview-extraction-identities.mjs';
import {buildHistoricalPersonEvidence, loadHistoricalPersonEvidence} from './review-historical-person-evidence.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const check = (ok, code) => { if (!ok) throw Error(code); };
const same = (a, b) => fingerprint(a) === fingerprint(b);
const text = value => typeof value === 'string' && value.trim().length > 0;
const positive = value => Number.isSafeInteger(value) && value > 0;
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const unique = (rows, key) => Array.isArray(rows) && new Set(rows.map(key)).size === rows.length;
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const groupedKey = row => JSON.stringify(['thaileague', '2025/26', 208,
  row.providerClubId, row.name, row.dateOfBirth]);
const groupId = row => 'SOURCE_GROUP_' + fingerprint(groupedKey(row));
const sorted = rows => [...rows].sort((a, b) => order(a.matchLocalReference, b.matchLocalReference));

// Pure builder. Disk callers use the loader to check the pinned source bytes and
// regenerate the reviewed evidence; this does not read or claim fresh DB state.
export function buildHistoricalUnresolvedSelections({identity, personEvidence}) {
  check(identity?.schemaVersion === 1 && identity.status === 'EXTRACTION_IDENTITY_REVIEW_NOT_APPROVAL' &&
    identity.canImport === false && identity.allScopeComplete === false && identity.writesPerformed === 0 &&
    identity.newPlayerAllocations === 0 && identity.canonicalBindings?.length === 0 &&
    hash(identity.evidenceFingerprint) && unique(identity.rows, row => row.matchLocalReference) &&
    identity.summary?.selections === identity.rows.length && identity.rows.length === 132 &&
    identity.summary.canonicalLinkedSelections === 0 && identity.summary.importRows === 0,
  'UNBOUND_EDITION208_SELECTIONS_REQUIRED');
  check(unique(identity.matches, match => match.providerMatchId) &&
    same(identity.matches.map(match => match.providerMatchId).sort(), [37037, 37038, 37039]),
  'EXACT_HISTORICAL_MATCH_SCOPE_REQUIRED');
  check(personEvidence?.schemaVersion === 1 && personEvidence.status === 'HISTORICAL_PERSON_EVIDENCE_NOT_APPROVAL' &&
    personEvidence.canImport === false && personEvidence.writesPerformed === 0 && personEvidence.newPlayerAllocations === 0 &&
    personEvidence.canonicalBindings?.length === 0 && hash(personEvidence.evidenceSha256) &&
    unique(personEvidence.rows, row => row.matchLocalReference) &&
    same(personEvidence.summary, {matches: 3, selections: 132, candidateSelections: 5, corroboratedCandidates: 4,
      heldNameVariants: 1, selectionsWithoutCandidates: 127, linkedSelections: 0, importRows: 0}),
  'UNAPPROVED_PERSON_EVIDENCE_REQUIRED');

  const matches = new Map(identity.matches.map(match => [match.providerMatchId, match]));
  for (const match of matches.values()) {
    check(match.season === '2025/26' && match.tournamentId === 208 && positive(match.sourceMatchNumber) &&
      match.sourceReference === JSON.stringify(['thaileague', match.season, match.tournamentId, match.sourceMatchNumber]) &&
      /^\d{4}-\d{2}-\d{2}$/.test(match.date) &&
      identity.rows.filter(row => row.providerMatchId === match.providerMatchId).length === match.selectionCount &&
      Array.isArray(match.documents) && match.canImport === false, 'HISTORICAL_MATCH_CONTEXT_DRIFT');
    for (const side of ['home', 'away']) {
      const club = match.clubs?.[side];
      check(club && positive(club.providerClubId) && positive(club.tournamentTeamId) && text(club.printedName),
        'SOURCE_CLUB_CONTEXT_REQUIRED');
    }
  }
  const reviews = new Map(personEvidence.rows.map(row => [row.matchLocalReference, row]));
  const dispositions = new Map();
  for (const row of identity.rows) {
    const match = matches.get(row.providerMatchId), club = match?.clubs?.[row.side];
    check(match && ['home', 'away'].includes(row.side) && row.sourceReference === match.sourceReference &&
      positive(row.shirtNumber) && row.matchLocalReference === JSON.stringify([row.sourceReference, row.side, row.shirtNumber]) &&
      row.providerClubId === club?.providerClubId && row.tournamentTeamId === club?.tournamentTeamId &&
      text(row.name) && row.dateOfBirth === parsePrintedBirthDate(row.dobRaw) &&
      typeof row.starter === 'boolean' && typeof row.captainAsPrinted === 'boolean' &&
      row.canonicalPlayerId === null && row.membershipVerified === false && row.canImport === false &&
      Array.isArray(row.candidates) && Array.isArray(row.batchConflicts), 'SELECTION_SCOPE_OR_IDENTITY_DRIFT');
    const doc = row.documentEvidence, starting = match.documents.filter(doc => doc.kind === 'starting_list');
    check(starting.length === 1 && doc && doc.filename === starting[0].filename && hash(doc.sha256) &&
      doc.sha256 === starting[0].sha256 && positive(doc.page) && row.page === doc.page &&
      positive(doc.table) && positive(doc.row) && text(doc.rawName), 'SELECTION_DOCUMENT_EVIDENCE_DRIFT');
    const review = reviews.get(row.matchLocalReference);
    if (!row.candidates.length) {
      check(!review, 'UNEXPECTED_REVIEW_FOR_UNMATCHED_SELECTION');
      dispositions.set(row.matchLocalReference, 'NO_EXACT_INVENTORY_CANDIDATE');
      continue;
    }
    check(row.candidates.length === 1 && review && review.providerMatchId === row.providerMatchId &&
      review.candidatePlayerId === row.candidates[0].playerId && review.canonicalPlayerId === null &&
      review.crossSeasonIdentityApproved === false && review.membershipVerified === false && review.canImport === false &&
      review.historical?.sourceReference === row.sourceReference && review.historical.date === match.date &&
      review.historical.club === club.printedName && review.historical.side === row.side &&
      review.historical.shirtNumber === row.shirtNumber && review.historical.name === row.name &&
      review.historical.dateOfBirth === row.dateOfBirth && review.historical.starter === row.starter &&
      same(review.historical.document, doc), 'PERSON_REVIEW_SELECTION_DRIFT');
    check(['CORROBORATED_CANDIDATE_NOT_APPROVAL', 'HOLD_CANONICAL_NAME_VARIANT'].includes(review.outcome),
      'UNKNOWN_PERSON_REVIEW_OUTCOME');
    dispositions.set(row.matchLocalReference, review.outcome === 'CORROBORATED_CANDIDATE_NOT_APPROVAL'
      ? 'CORROBORATED_CANDIDATE_SEPARATE_REVIEW' : 'HELD_CANONICAL_CANDIDATE');
  }
  check(reviews.size === 5 && personEvidence.rows.every(row => dispositions.has(row.matchLocalReference)) &&
    [...dispositions.values()].filter(value => value === 'CORROBORATED_CANDIDATE_SEPARATE_REVIEW').length === 4 &&
    [...dispositions.values()].filter(value => value === 'HELD_CANONICAL_CANDIDATE').length === 1,
  'PERSON_REVIEW_COVERAGE_DRIFT');

  const toObservation = row => ({...structuredClone(row), sourceRowSha256: fingerprint(row),
    date: matches.get(row.providerMatchId).date,
    clubAsPrinted: matches.get(row.providerMatchId).clubs[row.side].printedName,
    sourceGroupId: groupId(row), disposition: dispositions.get(row.matchLocalReference),
    personEvidenceOutcome: reviews.get(row.matchLocalReference)?.outcome ?? null});
  const separateReview = sorted(identity.rows.filter(row =>
    dispositions.get(row.matchLocalReference) === 'CORROBORATED_CANDIDATE_SEPARATE_REVIEW')).map(toObservation);
  const queued = sorted(identity.rows.filter(row =>
    dispositions.get(row.matchLocalReference) !== 'CORROBORATED_CANDIDATE_SEPARATE_REVIEW'));
  const groupMap = new Map();
  for (const row of queued) {
    const key = groupedKey(row);
    if (!groupMap.has(key)) groupMap.set(key, {sourceGroupId: groupId(row), sourceGroupKey: key,
      providerNamespace: 'thaileague', season: '2025/26', tournamentId: 208,
      providerClubId: row.providerClubId, nameAsPrinted: row.name, dateOfBirth: row.dateOfBirth,
      observations: [], isPersonIdentity: false, canonicalPlayerId: null, canImport: false});
    groupMap.get(key).observations.push(toObservation(row));
  }
  const groups = [...groupMap.values()].sort((a, b) => a.providerClubId - b.providerClubId || order(a.sourceGroupKey, b.sourceGroupKey));
  for (const group of groups) {
    const types = [...new Set(group.observations.map(row => row.disposition))].sort();
    group.queueState = types.length === 1 ? types[0] : 'MIXED_OBSERVATIONS_REQUIRE_SEPARATE_REVIEW';
    group.selectionCount = group.observations.length;
    group.birthDateCollisionIds = [];
  }

  // DOB collisions are checked across all 132 observations (including the four
  // separately reviewed candidates), never used to merge different source keys.
  const byBirthDate = new Map();
  for (const row of sorted(identity.rows)) {
    if (row.dateOfBirth === null) continue;
    if (!byBirthDate.has(row.dateOfBirth)) byBirthDate.set(row.dateOfBirth, []);
    byBirthDate.get(row.dateOfBirth).push(row);
  }
  const birthDateCollisions = [...byBirthDate.entries()].filter(([, rows]) =>
    new Set(rows.map(groupedKey)).size > 1).sort(([a], [b]) => order(a, b)).map(([dateOfBirth, rows]) => ({
    collisionId: 'DOB_COLLISION_' + dateOfBirth, dateOfBirth,
    reason: 'SAME_DOB_DIFFERENT_SOURCE_NAME_OR_CLUB_NOT_IDENTITY',
    sourceGroupIds: [...new Set(rows.map(groupId))].sort(),
    observations: rows.map(row => ({matchLocalReference: row.matchLocalReference,
      providerMatchId: row.providerMatchId, providerClubId: row.providerClubId, nameAsPrinted: row.name,
      shirtNumber: row.shirtNumber, sourceGroupId: groupId(row),
      disposition: dispositions.get(row.matchLocalReference), sourceRowSha256: fingerprint(row)})),
    resolved: false, mergeApproved: false,
  }));
  for (const group of groups) group.birthDateCollisionIds = birthDateCollisions
    .filter(collision => collision.sourceGroupIds.includes(group.sourceGroupId)).map(collision => collision.collisionId);
  const clubs = [...new Set(identity.rows.map(row => row.providerClubId))].sort((a, b) => a - b).map(providerClubId => {
    const rows = queued.filter(row => row.providerClubId === providerClubId);
    return {providerClubId,
      printedNames: [...new Set(identity.rows.filter(row => row.providerClubId === providerClubId)
        .map(row => matches.get(row.providerMatchId).clubs[row.side].printedName))].sort(),
      sourceSelections: identity.rows.filter(row => row.providerClubId === providerClubId).length,
      separateCorroboratedCandidateSelections: separateReview.filter(row => row.providerClubId === providerClubId).length,
      queuedSelections: rows.length, sourceObservationGroups: groups.filter(group => group.providerClubId === providerClubId).length,
      heldCanonicalCandidateSelections: rows.filter(row => dispositions.get(row.matchLocalReference) === 'HELD_CANONICAL_CANDIDATE').length,
      noExactInventoryCandidateSelections: rows.filter(row => dispositions.get(row.matchLocalReference) === 'NO_EXACT_INVENTORY_CANDIDATE').length,
      birthDateCollisionSelections: rows.filter(row => birthDateCollisions.some(collision =>
        collision.observations.some(observation => observation.matchLocalReference === row.matchLocalReference))).length};
  });
  return {schemaVersion: 1, status: 'HISTORICAL_UNRESOLVED_SELECTION_SOURCE_QUEUE_NOT_IDENTITY',
    canImport: false, allScopeComplete: false, writesPerformed: 0, newPlayerAllocations: 0,
    canonicalBindings: [], scope: {providerNamespace: 'thaileague', season: '2025/26', tournamentId: 208,
      providerMatchIds: [...matches.keys()].sort((a, b) => a - b), inventoryIsDated: true, freshDatabaseRead: false},
    inputs: {identitySha256: fingerprint(identity), personEvidenceSha256: fingerprint(personEvidence),
      extractionEvidenceFingerprint: identity.evidenceFingerprint, personEvidenceFingerprint: personEvidence.evidenceSha256},
    summary: {sourceSelections: identity.rows.length, separateCorroboratedCandidateSelections: separateReview.length,
      queuedSelections: queued.length, sourceObservationGroups: groups.length, clubs: clubs.length,
      heldCanonicalCandidateSelections: queued.filter(row => dispositions.get(row.matchLocalReference) === 'HELD_CANONICAL_CANDIDATE').length,
      noExactInventoryCandidateSelections: queued.filter(row => dispositions.get(row.matchLocalReference) === 'NO_EXACT_INVENTORY_CANDIDATE').length,
      birthDateCollisionSets: birthDateCollisions.length,
      birthDateCollisionSelections: birthDateCollisions.reduce((count, collision) => count + collision.observations.length, 0),
      unknownBirthDateSelections: queued.filter(row => row.dateOfBirth === null).length,
      canonicalLinkedSelections: 0, importRows: 0},
    clubs, groups, separateReview, birthDateCollisions,
    limitations: ['Source groups are exact edition/club/name/DOB observation buckets, not people or proposed new players.',
      'All source rows and document coordinates remain distinct; no name normalization, merge, membership or transfer inference.',
      'Four corroborated candidates are separated for scoped review, not approved or removed from the evidence.',
      'No exact candidate means absent from a dated inventory screen, not absent from all football records.',
      'DOB collisions require source review and never imply two rows represent the same person.',
      'This queue performs no file, network, database, publication or UI writes.']};
}

export function loadHistoricalUnresolvedSelections(root = process.cwd()) {
  root = realpathSync(root);
  const evidenceInputs = loadHistoricalPersonEvidence(root);
  const packetPath = realpathSync(resolve(root, base + 'edition-208-person-evidence-review-20261010.json'));
  const relativePacketPath = relative(root, packetPath);
  check(relativePacketPath && !relativePacketPath.startsWith('..') && !isAbsolute(relativePacketPath),
    'SAVED_PERSON_EVIDENCE_OUTSIDE_WORKSPACE');
  const personEvidence = JSON.parse(readFileSync(packetPath, 'utf8'));
  check(same(personEvidence, buildHistoricalPersonEvidence(evidenceInputs)), 'SAVED_PERSON_EVIDENCE_REGENERATION_DRIFT');
  return {identity: evidenceInputs.identity, personEvidence};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildHistoricalUnresolvedSelections(loadHistoricalUnresolvedSelections());
  console.log(JSON.stringify(process.argv.includes('--summary') ? {...result, groups: undefined, separateReview: undefined} : result, null, 2));
}
