// Offline exact-selection review. No DB client, SQL, identity allocation or publication commands.
import {readFileSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {reviewSelectionEvidence} from '../application/selection-evidence-review.mjs';
import {applyReportRevision, projectPostMatch, reportScope} from '../application/post-match-revisions.mjs';
import {adaptExtractionReport} from './preview-extraction-identities.mjs';
import {buildHistoricalPersonEvidence, loadHistoricalPersonEvidence} from './review-historical-person-evidence.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const check = (ok, code) => { if (!ok) throw Error(code); };
const same = (a, b) => fingerprint(a) === fingerprint(b);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const one = (rows, predicate, code) => {
  const found = rows.filter(predicate); check(found.length === 1, code); return found[0];
};
const ref = b => JSON.stringify([b.fixtureReference, b.side, b.shirtNumber]);

export function prepareHistoricalSelectionReview({personInputs, personEvidence, candidate, ledger, decision}) {
  const evidence = buildHistoricalPersonEvidence(personInputs);
  check(same(evidence, personEvidence), 'PERSON_EVIDENCE_REGENERATION_DRIFT');
  const {identity, observation, crosswalk, receipt} = personInputs;
  check(decision?.schemaVersion === 1 && decision.status === 'REVIEWED_MATCH_LOCAL_SELECTIONS_OFFLINE_ONLY' &&
    decision.reviewReference === 'PIPE03_E208_SELECTION_IDENTITIES_20261010' &&
    decision.scope === 'EXACT_FOUR_MATCH_LOCAL_SELECTIONS' && decision.canImport === false &&
    decision.canPublish === false && decision.databaseWritesAuthorized === false &&
    Array.isArray(decision.entries) && decision.entries.length === 4, 'EXPLICIT_SCOPED_SELECTION_REVIEW_REQUIRED');
  check(typeof decision.reviewedAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(decision.reviewedAt) &&
    Number.isFinite(Date.parse(decision.reviewedAt)) && new Date(decision.reviewedAt).toISOString() === decision.reviewedAt &&
    Date.parse(decision.reviewedAt) <= Date.now() &&
    Date.parse(decision.reviewedAt) >= Date.parse(personInputs.review.reviewedAt), 'SELECTION_REVIEW_TIME_INVALID');
  const bound = {personEvidence, identity, observation, crosswalk, receipt, candidate, ledger};
  check(Object.keys(bound).every(k => decision.inputFingerprints?.[k] === fingerprint(bound[k])) &&
    Object.keys(decision.inputFingerprints).length === Object.keys(bound).length, 'SCOPED_REVIEW_INPUT_DRIFT');
  check(new Set(decision.entries.map(e => e.matchLocalReference)).size === decision.entries.length,
    'DUPLICATE_SELECTION_REVIEW');
  const corroborated = evidence.rows.filter(r => r.outcome === 'CORROBORATED_CANDIDATE_NOT_APPROVAL');
  check(corroborated.length === decision.entries.length && corroborated.every(r =>
    decision.entries.some(d => d.matchLocalReference === r.matchLocalReference)), 'SELECTION_SCOPE_CHANGED');
  const entries = decision.entries.map(d => {
    const row = one(corroborated, r => r.matchLocalReference === d.matchLocalReference, 'CORROBORATED_ROW_REQUIRED');
    check(d.canonicalPlayerId === row.candidatePlayerId && d.personEvidenceRowSha256 === fingerprint(row) &&
      d.canonicalRecordSha256 === fingerprint(row.canonicalReference) &&
      d.sourceReference === row.historical.sourceReference && d.eventId === row.canonicalEventId &&
      d.providerMatchId === row.providerMatchId && d.side === row.historical.side &&
      d.shirtNumber === row.historical.shirtNumber && d.reportedName === row.historical.name &&
      d.dateOfBirth === row.historical.dateOfBirth && d.club === row.historical.club &&
      d.clubId === row.historical.canonicalClubId && d.documentSha256 === row.historical.document.sha256 &&
      d.reviewBasis === 'CROSS_SEASON_DOCUMENTS_AND_EXISTING_PUBLICATION', 'SCOPED_SELECTION_DECISION_DRIFT');
    return {season: '2025/26', club: d.club, reportedName: d.reportedName, dateOfBirth: d.dateOfBirth,
      canonicalPlayerId: d.canonicalPlayerId, reviewedAliases: [], referenceEvidence: decision.reviewReference,
      referenceEvidenceHash: d.personEvidenceRowSha256};
  });
  const reports = [], documents = [];
  for (const m of identity.matches) {
    const extracted = one(candidate.matches, r => r.providerMatchId === m.providerMatchId, 'EXTRACTED_MATCH_REQUIRED');
    const starting = one(ledger.entries, e => e.providerMatchId === m.providerMatchId &&
      e.kind === 'starting_list' && e.language === 'en', 'STARTING_LIST_LEDGER_REQUIRED');
    const attempt = starting.attempts.at(-1);
    check(starting.status === 'available' && attempt.outcome === 'available' &&
      Number.isSafeInteger(attempt.pageCount) && attempt.pageCount > 0, 'ARCHIVED_STARTING_LIST_REQUIRED');
    const report = adaptExtractionReport(extracted, attempt.contextReview);
    check(fingerprint(report) === m.reportFingerprint && reportScope(report) === m.sourceReference,
      'HISTORICAL_REPORT_FINGERPRINT_DRIFT');
    const sourceRows = identity.rows.filter(r => r.providerMatchId === m.providerMatchId);
    const doc = one(m.documents, d => d.kind === 'starting_list', 'SELECTION_DOCUMENT_REQUIRED');
    check(same({kind: 'starting_list', ...attempt.archive}, doc) && sourceRows.every(r =>
      r.documentEvidence.sha256 === doc.sha256 && r.documentEvidence.filename === doc.filename),
    'STARTING_LIST_LINEAGE_DRIFT');
    reports.push(report);
    documents.push({status: 'PARTIAL_DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY',
      sourceReference: JSON.parse(m.sourceReference), sha256: doc.sha256, pageCount: attempt.pageCount,
      rows: sourceRows.map(r => [r.side, r.shirtNumber, r.name, r.dateOfBirth, r.page]),
      reviewedSelectionKeys: decision.entries.filter(d => d.sourceReference === m.sourceReference)
        .map(d => [d.side, d.shirtNumber])});
  }
  const reviewed = reviewSelectionEvidence({reports, documents, inventory: observation.people, decisions: {
    status: 'REVIEWED_FOR_ROLLBACK_REHEARSAL_ONLY', canImport: false, reviewReference: decision.reviewReference,
    inventoryHash: fingerprint(observation.people), documentsHash: fingerprint(documents), entries,
  }});
  check(reviewed.bindings.length === 4 && reviewed.bindings.every(b => decision.entries.some(d =>
    d.matchLocalReference === ref(b) && d.canonicalPlayerId === b.canonicalPlayerId &&
    d.documentSha256 === b.evidenceSha256 && d.club === b.club && d.reportedName === b.reportedName)) &&
    reviewed.unresolvedCount === identity.rows.length - 4, 'EXACT_MATCH_LOCAL_BINDINGS_REQUIRED');
  const matchPreviews = reports.map(report => {
    const reference = reportScope(report);
    const cross = one(crosswalk.matches, m => m.sourceReference === reference, 'EVENT_CROSSWALK_REQUIRED');
    const event = one(receipt.insertedRows.events, e => e.id === cross.proposedEvent.id, 'COMMITTED_EVENT_REQUIRED');
    const revision = one(receipt.insertedRows.eventRevisions, r => r.event_id === event.id, 'COMMITTED_RESULT_REQUIRED');
    check(event.edition_id === 'CPS_PIPE03_T2_2025_26' && event.published === true &&
      event.home_club_id === cross.clubs.home.canonicalClubId &&
      event.away_club_id === cross.clubs.away.canonicalClubId && event.evidence_sha256 === cross.proposedEvent.evidenceSha256 &&
      revision.revision === 1 && revision.published && revision.local_date === report.date &&
      revision.home_score === report.homeScore && revision.away_score === report.awayScore,
    'EVENT_REPORT_CONTEXT_DRIFT');
    const accepted = applyReportRevision({}, report, {reviewReference: decision.reviewReference});
    check(accepted.status === 'APPLIED', 'OFFLINE_REPORT_REJECTED');
    const projected = projectPostMatch(accepted.state, reviewed.bindings);
    const linked = projected.appearances.filter(p => p.canonicalPlayerId);
    const unresolved = projected.appearances.filter(p => !p.canonicalPlayerId);
    const expected = decision.entries.filter(d => d.sourceReference === reference);
    check(linked.length === expected.length && linked.every(p => expected.some(d =>
      d.matchLocalReference === p.matchLocalReference && d.canonicalPlayerId === p.canonicalPlayerId)),
    'PROJECTED_SELECTION_SCOPE_DRIFT');
    return {providerMatchId: cross.providerMatchId, sourceReference: reference, eventId: event.id,
      privateFixtureId: null, eventRevisionAsObserved: revision.revision, eventHashAsObserved: revision.content_sha256,
      reportFingerprint: fingerprint(report), reportDatabaseRevision: null, localProjectionRevision: 1,
      status: 'BLOCKED_UNRESOLVED_SELECTION_IDENTITIES', canPublish: false,
      selectionCount: projected.appearances.length, reviewedSelectionCount: linked.length,
      unresolvedSelectionCount: unresolved.length, sourceEventCount: report.events.length,
      draftPerformances: linked.map(({revision: localProjectionRevision, ...performance}) => ({...performance,
        eventId: event.id, privateFixtureId: null, localProjectionRevision,
        clubId: expected.find(d => d.canonicalPlayerId === performance.canonicalPlayerId).clubId})),
      unresolved: unresolved.map(p => ({matchLocalReference: p.matchLocalReference, name: p.name, club: p.club}))};
  });
  return {schemaVersion: 1, status: 'REVIEWED_SELECTIONS_OFFLINE_ONLY', reviewReference: decision.reviewReference,
    canImport: false, canPublish: false, writesPerformed: 0, newPlayerAllocations: 0,
    databaseWritesAuthorized: false, commands: [], canonicalDatabaseBindingsAdded: 0,
    evidenceSha256: fingerprint({bound, decision}), sourceEvidenceAt: evidence.databaseObservations,
    reviewedBindings: reviewed.bindings, matches: matchPreviews,
    summary: {matches: matchPreviews.length, selections: reviewed.selectionCount,
      reviewedLocalLinks: reviewed.linkedCount, unresolvedSelections: reviewed.unresolvedCount,
      uniqueReviewedPlayers: reviewed.uniqueLinkedPlayers, publishableReports: 0, draftPerformances: reviewed.linkedCount},
    limitations: ['Four exact selection links are reviewed locally, not persisted identities or publication authority.',
      'Dated database observations are not a fresh preflight; any write requires current state and separate scope review.',
      'No private fixture, alias, membership, transfer date, roster fact, audience or season ranking is created.',
      'Report revision 1 here is local projection only; reportDatabaseRevision is unknown, not an absent-baseline assertion.',
      'Source events remain unchanged; minutes and assists stay unknown.']};
}

export function loadHistoricalSelectionReview(root = process.cwd()) {
  root = realpathSync(root);
  const personInputs = loadHistoricalPersonEvidence(root);
  const historicalRoot = realpathSync(resolve(root, base));
  const bytes = name => {
    check(typeof name === 'string' && !isAbsolute(name), 'HISTORICAL_FILE_SCOPE_INVALID');
    const path = realpathSync(resolve(historicalRoot, name));
    const scoped = relative(historicalRoot, path);
    check(scoped && !scoped.startsWith('..') && !isAbsolute(scoped), 'HISTORICAL_FILE_OUTSIDE_EVIDENCE_DIRECTORY');
    return readFileSync(path);
  };
  const read = name => JSON.parse(bytes(name).toString('utf8'));
  const personEvidence = read('edition-208-person-evidence-review-20261010.json');
  // Draft appearances/goals also depend on match-report PDFs, not just starting lists.
  for (const match of personInputs.identity.matches) for (const doc of match.documents) {
    check(sha(bytes(doc.filename)) === doc.sha256, 'HISTORICAL_DOCUMENT_BYTES_DRIFT');
  }
  const source = key => {
    const spec = personInputs.identity.inputFiles[key];
    check(spec && /^[a-z0-9-]+\.json$/.test(spec.filename), 'SOURCE_FILE_SCOPE_INVALID');
    const content = bytes(spec.filename);
    check(sha(content) === spec.sha256, 'SOURCE_FILE_BYTES_DRIFT'); return JSON.parse(content.toString('utf8'));
  };
  return {personInputs, personEvidence, candidate: source('candidate'), ledger: source('ledger'),
    decision: read('edition-208-selection-identity-review-20261010.json')};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = prepareHistoricalSelectionReview(loadHistoricalSelectionReview());
  console.log(JSON.stringify(process.argv.includes('--summary') ? {...result, reviewedBindings: undefined,
    matches: result.matches.map(m => ({...m, draftPerformances: undefined, unresolved: undefined}))} : result, null, 2));
}
