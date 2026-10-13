// Read-only evidence comparison. This module has no DB/network client or writer.
import {readFileSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {reviewPlayerObservations} from '../application/player-identity-review.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const projectId = 'fkfzuvuiqlvioamcnyqe';
const check = (ok, code) => { if (!ok) throw Error(code); };
const same = (a, b) => fingerprint(a) === fingerprint(b);
const norm = s => String(s ?? '').normalize('NFKC').trim().toUpperCase();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const one = (rows, predicate, code) => {
  const found = rows.filter(predicate); check(found.length === 1, code); return found[0];
};
const unique = (rows, key) => Array.isArray(rows) && new Set(rows.map(key)).size === rows.length;
const instant = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{1,6}(Z|\+00:00)$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 19) === s.slice(0, 19);

export function buildHistoricalPersonEvidence(input) {
  const {identity, observation: db, publication, receipt, crosswalk, review, documents} = input;
  check(review?.status === 'HISTORICAL_PERSON_VISUAL_REVIEW_NOT_APPROVAL' && review.canImport === false &&
    review.reviewId === 'PIPE03_E208_PERSON_EVIDENCE_20261010' && Array.isArray(review.entries) &&
    unique(review.entries, r => r.matchLocalReference), 'EXPLICIT_PERSON_REVIEW_REQUIRED');
  check(instant(review.reviewedAt) && Date.parse(review.reviewedAt) <= Date.now() &&
    new Date(Date.parse(review.reviewedAt) + 7 * 3600000).toISOString().slice(0, 10) === review.reviewedOn,
  'REVIEW_TIME_INVALID');
  check(unique(review.visualReview?.historicalPages, p => p.providerMatchId) &&
    unique(review.visualReview?.currentPages, p => p), 'VISUAL_REVIEW_SCOPE_REQUIRED');
  check(identity?.status === 'EXTRACTION_IDENTITY_REVIEW_NOT_APPROVAL' && identity.canImport === false &&
    identity.writesPerformed === 0 && identity.newPlayerAllocations === 0 && identity.canonicalBindings?.length === 0 &&
    identity.summary.selections === identity.rows.length && unique(identity.rows, r => r.matchLocalReference) &&
    identity.rows.every(r => r.canonicalPlayerId === null && r.membershipVerified === false && r.canImport === false &&
      r.matchLocalReference === JSON.stringify([r.sourceReference, r.side, r.shirtNumber])), 'UNBOUND_SELECTIONS_REQUIRED');
  for (const [snapshot, status] of [[db, 'READ_ONLY_HISTORICAL_PERSON_EVIDENCE'],
    [publication, 'READ_ONLY_CURRENT_PERSON_PUBLICATION_EVIDENCE']]) {
    check(snapshot?.status === status && snapshot.projectId === projectId && snapshot.canImport === false &&
      snapshot.writesPerformed === 0 && snapshot.transactionReadOnly === 'on' &&
      snapshot.transactionIsolation === 'repeatable read' && instant(snapshot.observedAt) &&
      Date.parse(snapshot.observedAt) <= Date.parse(review.reviewedAt) &&
      Date.parse(review.reviewedAt) - Date.parse(snapshot.observedAt) <= 6 * 3600000,
    'READ_ONLY_PERSON_OBSERVATION_REQUIRED');
  }
  check(unique(db.people, p => p.id) && db.people.every(p => /^PLY_\d{6}$/.test(p.id) &&
    typeof p.name === 'string' && p.name.trim()) && ['observations','sourceIdentities','aliases','aliasEvidence','facts','memberships']
    .every(k => Array.isArray(db[k])), 'INVALID_PERSON_INVENTORY');
  check(review.personInventory?.rows === db.people.length &&
    review.personInventory.sha256 === fingerprint(db.people) && db.scope?.people === 'ALL_CANONICAL_PLAYERS' &&
    unique(db.scope.candidatePlayerIds, p => p) && same([...db.scope.candidatePlayerIds].sort(),
      [...new Set(review.entries.map(e => e.candidatePlayerId))].sort()) &&
    ['observations','sourceIdentities','aliases','aliasEvidence','facts','memberships'].every(k =>
      db[k].every(r => db.scope.candidatePlayerIds.includes(r.player_id))), 'COMPLETE_PERSON_INVENTORY_REQUIRED');
  check(receipt?.status === 'VALIDATION_HISTORICAL_EVENTS_COMMITTED_AND_READ_BACK' &&
    receipt.projectId === projectId && receipt.committedRows === 6 && receipt.updatedRows === 0 &&
    receipt.deletedRows === 0 && receipt.independentReadback && receipt.exactDelta && receipt.baselinePreserved &&
    Date.parse(db.observedAt) >= Date.parse(receipt.afterAt) &&
    same(db.historicalEvents, receipt.insertedRows.events), 'COMMITTED_EVENT_PROOF_REQUIRED');
  check(unique(identity.matches, m => m.providerMatchId) && identity.matches.length === 3 &&
    unique(crosswalk.matches, m => m.providerMatchId) && crosswalk.matches.length === identity.matches.length &&
    unique(db.historicalEvents, e => e.id) && db.historicalEvents.length === identity.matches.length &&
    identity.matches.every(m => m.season === '2025/26' && m.tournamentId === 208 &&
      m.sourceReference === JSON.stringify(['thaileague', m.season, m.tournamentId, m.sourceMatchNumber]) &&
      identity.rows.filter(r => r.providerMatchId === m.providerMatchId).length === m.selectionCount) &&
    identity.rows.every(r => identity.matches.some(m => m.providerMatchId === r.providerMatchId &&
      m.sourceReference === r.sourceReference)), 'HISTORICAL_MATCH_SCOPE_INVALID');
  check(unique(publication.reports, r => r.source_reference) && unique(publication.performances,
    p => JSON.stringify([p.source_reference, p.revision, p.player_id])), 'DUPLICATE_PUBLICATION_EVIDENCE');
  for (const r of publication.reports) check(r.published === true && Number.isSafeInteger(r.revision) && r.revision > 0 &&
    instant(r.created_at) && Date.parse(r.created_at) <= Date.parse(publication.observedAt) &&
    r.report_hash === fingerprint(r.report) && r.source_reference ===
      JSON.stringify(['thaileague', r.report.season, r.report.tournament, r.report.sourceMatchNumber]),
  'CURRENT_REPORT_HASH_OR_SCOPE_DRIFT');
  check(unique(documents, d => d.key), 'DUPLICATE_DOCUMENT_EVIDENCE');
  const screened = identity.matches.flatMap(m => {
    const rows = identity.rows.filter(r => r.providerMatchId === m.providerMatchId);
    return reviewPlayerObservations({rows: rows.map(r => [r.side, r.shirtNumber, r.name, r.dateOfBirth, r.page])}, db.people)
      .map((r, i) => ({...r, original: rows[i]}));
  });
  const candidates = screened.filter(r => r.candidates.length);
  check(candidates.length === review.entries.length && candidates.every(r => r.candidates.length === 1 &&
    review.entries.some(e => e.matchLocalReference === r.original.matchLocalReference)), 'CANDIDATE_REVIEW_COVERAGE_CHANGED');
  const rows = candidates.map(r => {
    const historical = r.original;
    const entry = one(review.entries, e => e.matchLocalReference === historical.matchLocalReference, 'REVIEW_ROW_REQUIRED');
    check(entry.historicalRowSha256 === fingerprint(historical) && entry.candidatePlayerId === r.candidates[0].playerId,
      'HISTORICAL_SELECTION_OR_CANDIDATE_DRIFT');
    check(review.visualReview.historicalPages.some(p => p.providerMatchId === historical.providerMatchId &&
      p.pages.includes(historical.documentEvidence.page)), 'HISTORICAL_VISUAL_PAGE_REQUIRED');
    const person = one(db.people, p => p.id === entry.candidatePlayerId, 'CANONICAL_PERSON_REQUIRED');
    check(entry.canonicalRecordSha256 === fingerprint(person) && person.date_of_birth === historical.dateOfBirth,
      'CANONICAL_PERSON_DRIFT');
    const m = one(crosswalk.matches, m => m.providerMatchId === historical.providerMatchId, 'MATCH_CROSSWALK_REQUIRED');
    const event = one(db.historicalEvents, e => e.provider_event_key === String(historical.providerMatchId) &&
      e.provider_namespace === 'thaileague' && e.edition_id === 'CPS_PIPE03_T2_2025_26', 'COMMITTED_MATCH_REQUIRED');
    const originalMatch = one(identity.matches, x => x.providerMatchId === historical.providerMatchId, 'ORIGINAL_MATCH_REQUIRED');
    const revision = one(receipt.insertedRows.eventRevisions, x => x.event_id === event.id, 'COMMITTED_RESULT_REQUIRED');
    check(revision.revision === 1 && revision.published === true && revision.status === 'FINISHED' &&
      revision.local_date === originalMatch.date && m.facts.localDate === originalMatch.date &&
      revision.home_score === originalMatch.score.home && revision.away_score === originalMatch.score.away &&
      m.facts.homeScore === revision.home_score && m.facts.awayScore === revision.away_score,
    'HISTORICAL_RESULT_CONTEXT_DRIFT');
    check(m.sourceReference === historical.sourceReference && m.proposedEvent.id === event.id && event.published &&
      event.evidence_sha256 === m.proposedEvent.evidenceSha256 &&
      m.clubs[historical.side]?.canonicalClubId === event[historical.side + '_club_id'] &&
      m.clubs[historical.side].providerClubId === historical.providerClubId &&
      m.clubs[historical.side].tournamentTeamId === historical.tournamentTeamId,
    'HISTORICAL_CLUB_CONTEXT_DRIFT');
    const d = one(documents, d => d.key === entry.currentDocumentKey, 'CURRENT_DOCUMENT_REQUIRED');
    const ref = JSON.stringify(d.sourceReference);
    check(d.status === 'DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY' && d.sourceReference[1] === '2026/27' &&
      d.sourceReference[2] === 226 && d.document === 'starting-list-en.pdf', 'CURRENT_DOCUMENT_SCOPE_INVALID');
    const current = one(d.rows, row => row[0] === entry.currentSide && row[1] === entry.currentShirtNumber,
      'CURRENT_SELECTION_REQUIRED');
    check(current[2] === historical.name && current[3] === historical.dateOfBirth &&
      d.pagesVisuallyReviewed.includes(current[4]) && review.visualReview.currentPages.includes(d.key + ':' + current[4]),
    'CROSS_SEASON_DOCUMENT_DRIFT');
    const report = one(publication.reports, p => p.source_reference === ref, 'CURRENT_REPORT_REQUIRED');
    check(report.report.date === d.date && report.report.home === d.home && report.report.away === d.away &&
      report.report.lineage.documents.some(doc => doc.filename === d.document && doc.sha256 === d.sha256),
    'CURRENT_DOCUMENT_REPORT_LINEAGE_DRIFT');
    const selected = one(report.report.lineups[entry.currentSide], p => p.number === current[1], 'CURRENT_LINEUP_REQUIRED');
    check(selected.name === current[2], 'CURRENT_LINEUP_NAME_DRIFT');
    const performances = publication.performances.filter(p => p.source_reference === ref && p.player_id === person.id);
    const exactName = [person.name, person.full_name].some(name => norm(name) === norm(historical.name));
    if (entry.outcome === 'CORROBORATED_CANDIDATE_NOT_APPROVAL') {
      check(exactName && performances.length === 1, 'EXISTING_PUBLICATION_LINK_REQUIRED');
      const p = performances[0], v = p.performance;
      check(p.revision === report.revision && v.revision === report.revision && v.canonicalPlayerId === person.id &&
        v.fixtureReference === ref && v.matchLocalReference === JSON.stringify([ref, current[0], current[1]]) &&
        v.name === current[2] && v.shirtNumber === current[1] && v.club === report.report[current[0]] &&
        v.starter === selected.starter && v.identityReview?.evidenceSha256 === d.sha256 &&
        typeof v.identityReview.reference === 'string' && v.identityReview.reference.trim(),
      'EXISTING_PERFORMANCE_LINK_DRIFT');
    } else {
      check(entry.outcome === 'HOLD_CANONICAL_NAME_VARIANT' && !exactName && performances.length === 0 &&
        db.sourceIdentities.every(x => x.player_id !== person.id) && db.aliases.every(x => x.player_id !== person.id) &&
        db.aliasEvidence.every(x => x.player_id !== person.id), 'HELD_VARIANT_NEEDS_REVIEW');
    }
    let local = null;
    if (entry.localDocumentKey) {
      const localDoc = one(documents, d => d.key === entry.localDocumentKey, 'LOCAL_DOCUMENT_REQUIRED');
      check(same(localDoc.sourceReference, d.sourceReference) && localDoc.document === 'starting-list-th.pdf' &&
        localDoc.status === 'DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY', 'LOCAL_DOCUMENT_SCOPE_DRIFT');
      const lr = one(localDoc.rows, x => x[0] === current[0] && x[1] === current[1], 'LOCAL_SELECTION_REQUIRED');
      check(lr[3] === current[3] && localDoc.pagesVisuallyReviewed.includes(lr[4]) && lr[2] === entry.localNameAsReviewed &&
        review.visualReview.currentPages.includes(localDoc.key + ':' + lr[4]),
        'LOCAL_DOCUMENT_ROW_DRIFT');
      local = {name: lr[2], sha256: localDoc.sha256, path: localDoc.path, page: lr[4], canonicalAliasApproved: false};
    }
    return {matchLocalReference: historical.matchLocalReference, providerMatchId: historical.providerMatchId,
      canonicalEventId: event.id, candidatePlayerId: person.id, outcome: entry.outcome,
      historical: {sourceReference: historical.sourceReference, date: m.facts.localDate,
        club: m.clubs[historical.side].printedName, canonicalClubId: event[historical.side + '_club_id'],
        side: historical.side, shirtNumber: historical.shirtNumber, name: historical.name,
        dateOfBirth: historical.dateOfBirth, starter: historical.starter, document: historical.documentEvidence},
      current: {sourceReference: ref, date: report.report.date, club: report.report[current[0]], side: current[0],
        shirtNumber: current[1], name: current[2], dateOfBirth: current[3], path: d.path, sha256: d.sha256,
        page: current[4], reportRevision: report.revision, reportHash: report.report_hash,
        existingCanonicalPublication: performances.length === 1, local},
      canonicalReference: person, evidenceNotes: entry.notes,
      canonicalPlayerId: null, crossSeasonIdentityApproved: false, membershipVerified: false,
      transferDate: null, canImport: false};
  });
  return {schemaVersion: 1, status: 'HISTORICAL_PERSON_EVIDENCE_NOT_APPROVAL', reviewId: review.reviewId,
    canImport: false, writesPerformed: 0, newPlayerAllocations: 0, canonicalBindings: [],
    databaseObservations: {personAt: db.observedAt, publicationAt: publication.observedAt, atomicTogether: false,
      personCount: db.people.length, projectId, candidateOnlyRelations: true},
    summary: {matches: identity.matches.length, selections: identity.rows.length, candidateSelections: rows.length,
      corroboratedCandidates: rows.filter(r => r.outcome === 'CORROBORATED_CANDIDATE_NOT_APPROVAL').length,
      heldNameVariants: rows.filter(r => r.outcome === 'HOLD_CANONICAL_NAME_VARIANT').length,
      selectionsWithoutCandidates: identity.rows.length - rows.length, linkedSelections: 0, importRows: 0},
    rows, evidenceSha256: fingerprint(input), limitations: [
      'Document matches plus existing publication corroborate candidates, not cross-season identity approval.',
      'Current and historical club/shirt facts remain separate; no transfer dates or season membership inferred.',
      'Unmatched selections are observations, not confirmed new people.',
      'Two read-only observations have separate timestamps; they are not one atomic or continuously fresh snapshot.',
      'No player, report, audience, private fixture or UI publication is changed.']};
}

export function loadHistoricalPersonEvidence(root = process.cwd()) {
  root = realpathSync(root);
  const readBytes = path => {
    check(typeof path === 'string' && !isAbsolute(path), 'RELATIVE_EVIDENCE_PATH_REQUIRED');
    const target = realpathSync(resolve(root, path)), rel = relative(root, target);
    check(rel && !rel.startsWith('..') && !isAbsolute(rel), 'EVIDENCE_OUTSIDE_WORKSPACE');
    return readFileSync(target);
  };
  const review = JSON.parse(readBytes(base + 'edition-208-person-visual-review-20261010.json'));
  const inputs = Object.fromEntries(Object.entries(review.inputs).map(([key, spec]) => {
    const bytes = readBytes(spec.path); check(sha(bytes) === spec.sha256, 'PERSON_EVIDENCE_BYTES_DRIFT');
    return [key, JSON.parse(bytes.toString('utf8'))];
  }));
  const documents = review.referenceDocuments.map(spec => {
    check(Object.keys(spec).every(k => ['key','inputKey','sourceReference','path','date','home','away','sha256',
      'pagesVisuallyReviewed'].includes(k)), 'DOCUMENT_METADATA_OVERRIDE_FORBIDDEN');
    const value = inputs[spec.inputKey], docs = Array.isArray(value) ? value : [value];
    const doc = one(docs, d => same(d.sourceReference, spec.sourceReference), 'DOCUMENT_OBSERVATION_REQUIRED');
    check(doc.sha256 === spec.sha256 && sha(readBytes(spec.path)) === spec.sha256, 'CURRENT_PDF_BYTES_DRIFT');
    return {...structuredClone(doc), ...spec};
  });
  const historicalHashes = new Map();
  for (const r of inputs.identity.rows) {
    const path = base + r.documentEvidence.filename;
    if (!historicalHashes.has(path)) historicalHashes.set(path, sha(readBytes(path)));
    check(historicalHashes.get(path) === r.documentEvidence.sha256, 'HISTORICAL_PDF_BYTES_DRIFT');
  }
  return {...inputs, review, documents};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildHistoricalPersonEvidence(loadHistoricalPersonEvidence());
  console.log(JSON.stringify(process.argv.includes('--summary') ? {...result, rows: undefined} : result, null, 2));
}
