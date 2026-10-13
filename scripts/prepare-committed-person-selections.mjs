// Offline adapter: committed person evidence -> bounded match-local proposals.
// No SQL, network client, identity allocation, automatic matching, or publication.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {reviewSelectionEvidence} from '../application/selection-evidence-review.mjs';
import {applyReportRevision, projectPostMatch, reportScope} from '../application/post-match-revisions.mjs';
import {adaptExtractionReport} from './preview-extraction-identities.mjs';
import {loadHistoricalSelectionReview, prepareHistoricalSelectionReview} from './prepare-historical-selection-review.mjs';
import {loadPersonRehearsalProposal, digest} from './rehearse-historical-people.mjs';
import {loadPersonCommitRehearsal, verifyPersonCommit} from './commit-historical-people.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const reference = 'PIPE03_E208_COMMITTED_PERSON_SELECTION_PREVIEW_20261011';
const check = (ok, code) => { if (!ok) throw Error(code); };
const same = (a,b) => digest(a) === digest(b);
const one = (rows, predicate, code) => {
  const found = rows.filter(predicate); check(found.length === 1, code); return found[0];
};

export function prepareCommittedPersonSelections({selectionInputs, proposal, commit, rehearsal}) {
  const receipt = verifyPersonCommit(proposal, commit.before, commit.inside, commit.after, commit.approval, rehearsal);
  check(same(receipt, commit.receipt) && digest(receipt) ===
    'b5d90e660588f36b300bb71f57cb13cc5b752b8c34033a436462a982ea0ea218', 'COMMIT_RECEIPT_DRIFT');
  const previous = prepareHistoricalSelectionReview(selectionInputs);
  const {identity, crosswalk} = selectionInputs.personInputs;
  const inventory = commit.after.inventory;
  const decisions = proposal.decisions.map(d => {
    const row = one(identity.rows, r => r.matchLocalReference === d.matchLocalReference, 'EXACT_HISTORICAL_SELECTION_REQUIRED');
    const observation = one(inventory.observations, o => o.id === d.observationIds.historical, 'COMMITTED_OBSERVATION_REQUIRED');
    const person = one(inventory.people, p => p.id === d.proposedPlayerId, 'COMMITTED_PERSON_REQUIRED');
    const doc = one(proposal.documents, p => p.proposedSource.id === observation.source_id, 'COMMITTED_DOCUMENT_REQUIRED');
    check(observation.player_id === person.id && observation.reference === row.matchLocalReference &&
      observation.observed_name === row.name && person.date_of_birth === row.dateOfBirth &&
      d.proposedCore.fullName === row.name && doc.path === base + row.documentEvidence.filename &&
      doc.sha256 === row.documentEvidence.sha256 && JSON.stringify(doc.matchReference) === row.sourceReference,
    'COMMITTED_PERSON_SELECTION_CONTEXT_DRIFT');
    const cross = one(crosswalk.matches, m => m.sourceReference === row.sourceReference, 'SELECTION_EVENT_REQUIRED');
    const club = cross.clubs[row.side];
    check(club.providerClubId === row.providerClubId && club.tournamentTeamId === row.tournamentTeamId,
      'HISTORICAL_CLUB_CONTEXT_DRIFT');
    return {matchLocalReference: row.matchLocalReference, canonicalPlayerId: person.id,
      sourceReference: row.sourceReference, providerMatchId: row.providerMatchId, side: row.side,
      shirtNumber: row.shirtNumber, reportedName: row.name, dateOfBirth: row.dateOfBirth,
      starter: row.starter, club: club.printedName, clubId: club.canonicalClubId,
      eventId: cross.proposedEvent.id, documentSha256: doc.sha256,
      documentEvidence: row.documentEvidence, committedObservationId: observation.id,
      evidenceBasis: 'EXACT_COMMITTED_PERSON_OBSERVATION_AND_SOURCE_SELECTION',
      personDecisionSha256: digest(d), selectionRowSha256: fingerprint(row)};
  });
  const priorDecisions = selectionInputs.decision.entries.map(d => {
    const row = one(identity.rows, r => r.matchLocalReference === d.matchLocalReference, 'PRIOR_SELECTION_REQUIRED');
    return {...d, starter: row.starter, documentEvidence: row.documentEvidence,
      evidenceBasis: 'RETAINED_FOUR_SELECTION_REVIEW', selectionRowSha256: fingerprint(row)};
  });
  const scoped = [...priorDecisions, ...decisions];
  check(scoped.length === 61 && new Set(scoped.map(d => d.matchLocalReference)).size === scoped.length,
    'EXACT_61_SELECTION_SCOPE_REQUIRED');
  check(proposal.heldSelections.every(h => !scoped.some(d => d.matchLocalReference === h.matchLocalReference)),
    'HELD_SELECTION_MUST_REMAIN_UNRESOLVED');
  const {bindings, matches} = projectCommittedSelectionMappings({selectionInputs, previous, scoped,
    inventory, unresolvedReasons: proposal.heldSelections, reference});
  check(previous.reviewedBindings.every(b => bindings.some(n => same({...n,reviewReference: b.reviewReference}, b))),
    'PRIOR_FOUR_LINKS_CHANGED');
  const summary = {matches: matches.length, selections: identity.rows.length, previousLocalLinks: 4,
    newProposedLocalLinks: decisions.length, proposedLocalLinks: bindings.length,
    unresolvedSelections: matches.reduce((n,m) => n + m.unresolvedSelectionCount,0),
    sourceEvents: matches.reduce((n,m) => n + m.sourceEventCount,0),
    fullyLinkedEvents: matches.reduce((n,m) => n + m.fullyLinkedEvents,0),
    draftPerformances: matches.reduce((n,m) => n + m.draftPerformances.length,0), publishableReports: 0};
  check(summary.proposedLocalLinks === 61 && summary.unresolvedSelections === 71, 'SELECTION_PARTITION_DRIFT');
  return {schemaVersion: 1, status: 'COMMITTED_PERSON_SELECTION_MAPPING_OFFLINE_ONLY', reviewReference: reference,
    canImport: false, canPublish: false, databaseWritesAuthorized: false, writesPerformed: 0,
    canonicalDatabaseBindingsAdded: 0, newPlayerAllocations: 0, commands: [],
    evidenceSha256: digest({selectionInputs,proposal,commit,rehearsal}),
    personCommitReceiptSha256: digest(receipt), personInventoryAsOf: commit.after.observedAt,
    eventEvidenceAsOf: selectionInputs.personInputs.receipt.afterAt, databaseReadsThisRun: 0,
    proposedBindings: bindings, selectionDecisions: scoped, matches, summary,
    limitations: ['61 match-local mappings are offline proposals, not persisted selections or approved publication.',
      'Dated retained readbacks are not a fresh database preflight; event and person observations are separate.',
      'All original events and unresolved actors remain. No player is guessed from a shirt or similar name.',
      'A selected substitute is not necessarily an appearance. Minutes and assists remain unknown.',
      'No new membership, current captain, transfer date, full-season totals, audience, or runtime changes.']};
}

// Shared offline projection; callers must first verify their exact evidence scope.
export function projectCommittedSelectionMappings({selectionInputs, previous, scoped, inventory,
  unresolvedReasons, reference}) {
  const {identity} = selectionInputs.personInputs;
  const bindings = [], matches = [];
  for (const old of previous.matches) {
    const m = one(identity.matches, m => m.providerMatchId === old.providerMatchId, 'RETAINED_MATCH_REQUIRED');
    const extracted = one(selectionInputs.candidate.matches, x => x.providerMatchId === m.providerMatchId, 'RETAINED_EXTRACTION_REQUIRED');
    const starting = one(selectionInputs.ledger.entries, x => x.providerMatchId === m.providerMatchId &&
      x.kind === 'starting_list' && x.language === 'en', 'RETAINED_STARTING_LIST_REQUIRED');
    const attempt = starting.attempts.at(-1);
    const report = adaptExtractionReport(extracted, attempt.contextReview);
    check(reportScope(report) === old.sourceReference && fingerprint(report) === old.reportFingerprint,
      'RETAINED_REPORT_DRIFT');
    const selected = scoped.filter(d => d.sourceReference === old.sourceReference);
    const rows = identity.rows.filter(r => r.providerMatchId === m.providerMatchId);
    const document = one(m.documents, d => d.kind === 'starting_list', 'STARTING_DOCUMENT_REQUIRED');
    const documents = [{status: 'PARTIAL_DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY',
      sourceReference: JSON.parse(old.sourceReference), sha256: document.sha256, pageCount: attempt.pageCount,
      rows: rows.map(r => [r.side,r.shirtNumber,r.name,r.dateOfBirth,r.page]),
      reviewedSelectionKeys: selected.map(d => [d.side,d.shirtNumber])}];
    const reviewed = reviewSelectionEvidence({reports: [report], documents, inventory: inventory.people,
      decisions: {status: 'REVIEWED_FOR_ROLLBACK_REHEARSAL_ONLY', canImport: false, reviewReference: reference,
        inventoryHash: fingerprint(inventory.people), documentsHash: fingerprint(documents),
        entries: selected.map(d => ({season: report.season, club: d.club, reportedName: d.reportedName,
          dateOfBirth: d.dateOfBirth, canonicalPlayerId: d.canonicalPlayerId, reviewedAliases: [],
          referenceEvidence: reference, referenceEvidenceHash: digest(d)}))}});
    check(reviewed.bindings.length === selected.length && reviewed.bindings.every(b => selected.some(d =>
      d.matchLocalReference === JSON.stringify([b.fixtureReference,b.side,b.shirtNumber]) &&
      d.canonicalPlayerId === b.canonicalPlayerId && d.documentSha256 === b.evidenceSha256)),
    'UNSCOPED_SELECTION_BINDING');
    bindings.push(...reviewed.bindings);
    const accepted = applyReportRevision({}, report, {reviewReference: reference});
    check(accepted.status === 'APPLIED', 'OFFLINE_REPORT_REJECTED');
    const projection = projectPostMatch(accepted.state, reviewed.bindings);
    const linked = projection.appearances.filter(p => p.canonicalPlayerId);
    const unresolved = projection.appearances.filter(p => !p.canonicalPlayerId);
    const matchReportDocument = one(m.documents, d => d.kind === 'match_report', 'EVENT_DOCUMENT_REQUIRED');
    const eventLinks = report.events.map((event, index) => {
      const roles = event.type === 'substitution' ? [['in',event.player],['out',event.out]] : [['actor',event.player]];
      const actors = roles.map(([role,shirtNumber]) => {
        const matchLocalReference = JSON.stringify([old.sourceReference,event.side,shirtNumber]);
        const row = one(rows, r => r.matchLocalReference === matchLocalReference, 'SOURCE_EVENT_SELECTION_REQUIRED');
        const decision = selected.find(d => d.matchLocalReference === matchLocalReference);
        return {role, matchLocalReference, reportedName: row.name, shirtNumber, side: row.side,
          canonicalPlayerId: decision?.canonicalPlayerId ?? null};
      });
      return {eventIndex: index, sourceEvent: structuredClone(event), actors,
        allActorsLinked: actors.every(a => a.canonicalPlayerId !== null),
        sourceDocument: matchReportDocument};
    });
    matches.push({providerMatchId: m.providerMatchId, sourceReference: old.sourceReference,
      eventId: old.eventId, privateFixtureId: null, eventRevisionAsObserved: old.eventRevisionAsObserved,
      eventHashAsObserved: old.eventHashAsObserved, reportFingerprint: old.reportFingerprint,
      reportDatabaseRevision: null, localProjectionRevision: 1,
      status: 'BLOCKED_UNRESOLVED_SELECTION_IDENTITIES', canImport: false, canPublish: false,
      selectionCount: rows.length, linkedSelectionCount: linked.length, unresolvedSelectionCount: unresolved.length,
      newSelectionLinks: selected.filter(d => d.committedObservationId).length,
      sourceEventCount: report.events.length, fullyLinkedEvents: eventLinks.filter(e => e.allActorsLinked).length,
      eventLinks, draftPerformances: linked.map(({revision: localProjectionRevision,...p}) => ({...p,
        eventId: old.eventId, privateFixtureId: null, localProjectionRevision,
        clubId: one(selected, d => d.matchLocalReference === p.matchLocalReference, 'DRAFT_SELECTION_REQUIRED').clubId})),
      unresolved: unresolved.map(p => ({matchLocalReference: p.matchLocalReference, name: p.name, club: p.club,
        reason: unresolvedReasons.find(h => h.matchLocalReference === p.matchLocalReference)?.status ??
          'NO_REVIEWED_PERSON_MAPPING'}))});
  }
  return {bindings, matches};
}

export function loadCommittedPersonSelections(root = process.cwd()) {
  const read = suffix => JSON.parse(readFileSync(resolve(root, base + 'edition-208-person-commit-' + suffix + '-20261011.json')));
  return {selectionInputs: loadHistoricalSelectionReview(root), proposal: loadPersonRehearsalProposal(root),
    commit: {before: read('preflight'), inside: read('inside'), after: read('postflight'), approval: read('approval'), receipt: read('receipt')},
    rehearsal: loadPersonCommitRehearsal(root)};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = prepareCommittedPersonSelections(loadCommittedPersonSelections());
  console.log(JSON.stringify(process.argv.includes('--summary') ? {...result, proposedBindings: undefined,
    selectionDecisions: undefined, matches: result.matches.map(m => ({...m,
      eventLinks: undefined, draftPerformances: undefined, unresolved: undefined}))}
    : result, null, 2));
}
