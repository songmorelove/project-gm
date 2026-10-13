// Offline extension of the retained 61 links using the independently read-back 60-person commit.
// No SQL execution, network, identity allocation, membership or publication.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {digest, loadPersonRehearsalProposal} from './rehearse-corroborated-people.mjs';
import {loadPersonCommitRehearsal, verifyPersonCommit} from './commit-corroborated-people.mjs';
import {loadCommittedPersonSelections, prepareCommittedPersonSelections,
  projectCommittedSelectionMappings} from './prepare-committed-person-selections.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const reference = 'PIPE03_E208_CORROBORATED_PERSON_SELECTION_PREVIEW_20261012';
const check = (ok, code) => { if (!ok) throw Error(code); };
const same = (a,b) => digest(a) === digest(b);
const one = (rows, predicate, code) => {
  const found = rows.filter(predicate); check(found.length === 1, code); return found[0];
};

export function prepareCorroboratedPersonSelections({priorInputs, proposal, commit, rehearsal}) {
  const previous = prepareCommittedPersonSelections(priorInputs);
  const receipt = verifyPersonCommit(proposal, commit.before, commit.inside, commit.after, commit.approval, rehearsal);
  check(same(receipt, commit.receipt), 'CORROBORATED_COMMIT_RECEIPT_DRIFT');
  const inventory = commit.after.inventory;
  // Explicitly preserve every old person/source/fact, not just the 61 selected player IDs.
  for (const [table, rows] of Object.entries(priorInputs.commit.after.inventory)) {
    check(rows.every(row => inventory[table].some(current => same(row,current))), 'PRIOR_PERSON_BASELINE_CHANGED');
  }
  const {selectionInputs} = priorInputs;
  const {identity, crosswalk} = selectionInputs.personInputs;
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
    check(!previous.selectionDecisions.some(p => p.matchLocalReference === row.matchLocalReference), 'PRIOR_SELECTION_OVERLAP');
    return {matchLocalReference: row.matchLocalReference, canonicalPlayerId: person.id,
      sourceReference: row.sourceReference, providerMatchId: row.providerMatchId, side: row.side,
      shirtNumber: row.shirtNumber, reportedName: row.name, dateOfBirth: row.dateOfBirth,
      starter: row.starter, club: club.printedName, clubId: club.canonicalClubId,
      eventId: cross.proposedEvent.id, documentSha256: doc.sha256,
      documentEvidence: row.documentEvidence, committedObservationId: observation.id,
      evidenceBasis: 'EXACT_COMMITTED_PERSON_OBSERVATION_AND_SOURCE_SELECTION',
      personDecisionSha256: digest(d), selectionRowSha256: fingerprint(row)};
  });
  const scoped = [...previous.selectionDecisions, ...decisions];
  check(scoped.length === 121 && new Set(scoped.map(d => d.matchLocalReference)).size === 121,
    'EXACT_121_SELECTION_SCOPE_REQUIRED');
  const remaining = identity.rows.filter(r => !scoped.some(d => d.matchLocalReference === r.matchLocalReference));
  check(remaining.length === 11 && proposal.retainedQueue.length === 11 &&
    remaining.every(r => proposal.retainedQueue.some(q => q.matchLocalReference === r.matchLocalReference)),
  'RETAINED_UNRESOLVED_PARTITION_CHANGED');
  const {bindings, matches} = projectCommittedSelectionMappings({selectionInputs, previous, scoped,
    inventory, unresolvedReasons: proposal.retainedQueue, reference});
  check(previous.proposedBindings.every(b => bindings.some(n => same({...n,reviewReference:b.reviewReference},b))),
    'PRIOR_61_LINKS_CHANGED');
  check(matches.every(m => m.unresolvedSelectionCount > 0), 'REPORT_STATUS_REQUIRES_REVIEW');
  for (const m of matches) {
    // The shared legacy field counts all links added since the original four-link review.
    m.currentBatchSelectionLinks = decisions.filter(d => d.providerMatchId === m.providerMatchId).length;
  }
  const drafts = matches.flatMap(m => m.draftPerformances);
  const summary = {matches: matches.length, selections: identity.rows.length, previousLocalLinks: 61,
    newProposedLocalLinks: decisions.length, proposedLocalLinks: bindings.length,
    unresolvedSelections: matches.reduce((n,m) => n + m.unresolvedSelectionCount,0),
    sourceEvents: matches.reduce((n,m) => n + m.sourceEventCount,0),
    fullyLinkedEvents: matches.reduce((n,m) => n + m.fullyLinkedEvents,0),
    draftPerformances: drafts.length, starters: drafts.filter(p => p.starter).length,
    usedSubstitutes: drafts.filter(p => !p.starter && p.appeared).length,
    unusedSubstitutes: drafts.filter(p => !p.starter && !p.appeared).length, publishableReports: 0};
  check(summary.proposedLocalLinks === 121 && summary.unresolvedSelections === 11, 'SELECTION_PARTITION_DRIFT');
  return {schemaVersion: 1, status: 'CORROBORATED_PERSON_SELECTION_MAPPING_OFFLINE_ONLY', reviewReference: reference,
    canImport: false, canPublish: false, databaseWritesAuthorized: false, writesPerformed: 0,
    canonicalDatabaseBindingsAdded: 0, newPlayerAllocations: 0, commands: [],
    evidenceSha256: digest({priorInputs,proposal,commit,rehearsal}),
    priorPreviewSha256: digest(previous), personCommitReceiptSha256: digest(receipt),
    personInventoryAsOf: commit.after.observedAt, eventEvidenceAsOf: previous.eventEvidenceAsOf,
    databaseReadsThisRun: 0, proposedBindings: bindings, selectionDecisions: scoped, matches, summary,
    limitations: ['121 match-local mappings are offline proposals, not persisted selections or approved publication.',
      'Dated retained readbacks are not a fresh database preflight; event and person observations are separate.',
      'All original events and unresolved actors remain. No player is guessed from a shirt or similar name.',
      'A selected substitute is not necessarily an appearance. Minutes and assists remain unknown.',
      'No new membership, current captain, transfer date, full-season totals, audience, or runtime changes.']};
}

export function loadCorroboratedPersonSelections(root = process.cwd()) {
  const read = suffix => JSON.parse(readFileSync(resolve(root, base +
    'edition-208-corroborated-person-commit-' + suffix + '-20261012.json')));
  return {priorInputs: loadCommittedPersonSelections(root), proposal: loadPersonRehearsalProposal(root),
    commit: {before:read('preflight'),inside:read('inside'),after:read('postflight'),approval:read('approval'),receipt:read('receipt')},
    rehearsal: loadPersonCommitRehearsal(root)};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = prepareCorroboratedPersonSelections(loadCorroboratedPersonSelections());
  console.log(JSON.stringify(process.argv.includes('--summary') ? {...result, proposedBindings: undefined,
    selectionDecisions: undefined, matches: result.matches.map(m => ({...m,
      eventLinks: undefined, draftPerformances: undefined, unresolved: undefined}))} : result, null, 2));
}
