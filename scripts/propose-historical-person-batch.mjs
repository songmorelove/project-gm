// Consolidates reviewed evidence offline. No canonical allocation, SQL or database access.
import {readFileSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildPersonProposal, loadPersonProposalInputs, screenCrossSeasonRows} from './propose-historical-cross-season-people.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
export const batchPaths = {
  prior: base + 'edition-208-cross-season-person-proposal-20261011.json',
  review: base + 'edition-208-different-match-visual-review-20261011.json',
  first: base + 'edition-208-extraction-candidate-batch02.json',
  second: base + 'edition-208-extraction-candidate.json',
};
const check = (ok, message) => { if (!ok) throw Error(message); };
const sha = value => createHash('sha256').update(value).digest('hex');
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const isoDob = value => String(value).split('-').reverse().join('-');

function validateAdditionalReview(review, cross, first, second) {
  check(review.status === 'HISTORICAL_DIFFERENT_MATCH_VISUAL_CORROBORATION_NOT_IDENTITY' &&
    review.reviewId === 'PIPE03_E208_DIFFERENT_MATCH_VISUAL_20261011' && review.visualReviewPerformed === true &&
    review.canImport === false && review.canPublish === false && same(review.canonicalBindings, []) &&
    review.databaseReads === 0 && review.databaseWrites === 0 && review.newPlayerAllocations === 0 &&
    Number.isFinite(Date.parse(review.reviewedAt)), 'ADDITIONAL_REVIEW_BOUNDARY_REQUIRED');
  check(same(review.rendering, {tool: 'pdftoppm', dpi: 130, fullPagesInspected: true}) &&
    review.rows.length === 7 && new Set(review.rows.map(r => r.matchLocalReference)).size === 7 &&
    same(review.rows.map(r => r.historical.shirtNumber).sort((a, b) => a - b), [3, 13, 14, 41, 69, 83, 99]), 'EXACT_SEVEN_REVIEWED_PAIRS_REQUIRED');
  check(review.documents.length === 2 && same(review.documents.map(d => [d.providerMatchId, d.pagesVisuallyReviewed]),
    [[37037, [1]], [37385, [1, 2]]]), 'ADDITIONAL_DOCUMENT_SCOPE_DRIFT');
  const a = first.matches.find(m => m.providerMatchId === 37037);
  const b = second.matches.find(m => m.providerMatchId === 37385);
  check(a && b && first.canImport === false && second.canImport === false &&
    [a, b].every(m => m.tournamentId === 208 && m.seasonLabel === '2025/26' && m.canImport === false) &&
    a.header.date === '2026-04-25' && b.header.date === '2026-05-23', 'HISTORICAL_MATCH_SCOPE_DRIFT');
  const used = new Set();
  for (const row of review.rows) {
    const h = row.historical, c = row.corroboratingObservation;
    const queued = cross.preview.rows.find(q => q.matchLocalReference === row.matchLocalReference);
    check(queued && same(h, queued.historical) && row.sourceGroupId === queued.sourceGroupId &&
      !cross.review.rows.some(r => r.matchLocalReference === row.matchLocalReference), 'ADDITIONAL_ROW_NOT_EXACT_DISJOINT_QUEUE_ENTRY');
    check(row.canonicalPlayerId === null && row.identityApproved === false && row.membershipVerified === false && row.transferDate === null &&
      row.outcome === 'DIFFERENT_MATCH_SOURCE_PAIR_VISUALLY_CORROBORATED' &&
      row.nextStep === 'REQUIRES_FRESH_CANONICAL_AND_BATCH_COLLISION_REVIEW' &&
      same(row.fieldsVisuallyChecked, ['fullName', 'dateOfBirth', 'shirtNumber', 'teamSide', 'club', 'matchHeader']), 'ADDITIONAL_ROW_APPROVAL_LEAK');
    check(h.providerMatchId === 37037 && h.side === 'home' && h.clubAsPrinted === 'NONGBUA PITCHAYA FC' &&
      c.providerMatchId === 37385 && c.side === 'away' && c.clubAsPrinted === h.clubAsPrinted &&
      c.home === 'PATTANI FC' && c.away === h.clubAsPrinted && c.season === '2025/26' && c.tournamentId === 208 &&
      c.date === b.header.date && c.sourceReference === JSON.stringify(['thaileague', '2025/26', 208, b.header.sourceMatchNumber]) &&
      h.sourceReference === JSON.stringify(['thaileague', '2025/26', 208, a.header.sourceMatchNumber]), 'ADDITIONAL_MATCH_CONTEXT_DRIFT');
    const left = a.lineups.home.filter(r => r.number === h.shirtNumber);
    const right = b.lineups.away.filter(r => r.number === c.shirtNumber);
    check(left.length === 1 && right.length === 1, 'ADDITIONAL_SOURCE_ROW_NOT_UNIQUE');
    check(left[0].name === h.nameAsPrinted && right[0].name === c.nameAsPrinted && h.nameAsPrinted === c.nameAsPrinted &&
      left[0].dobRaw === right[0].dobRaw && isoDob(left[0].dobRaw) === h.dateOfBirth && c.dateOfBirth === h.dateOfBirth &&
      h.shirtNumber === c.shirtNumber, 'ADDITIONAL_EXACT_NAME_DOB_PAIR_REQUIRED');
    for (const [match, sourceRow, path, hash, coords] of [
      [a, left[0], base + h.documentEvidence.filename, h.documentEvidence.sha256, h.documentEvidence],
      [b, right[0], c.documentPath, c.documentSha256, c],
    ]) {
      const document = match.documents.find(d => d.kind === 'starting_list');
      const visual = review.documents.find(d => d.path === path);
      check(document && path === base + document.filename && hash === document.sha256 && visual?.sha256 === hash &&
        visual.pagesVisuallyReviewed.includes(coords.page) && ['page', 'table', 'row', 'rawName'].every(k => same(coords[k], sourceRow[k])),
      'ADDITIONAL_DOCUMENT_ROW_DRIFT');
    }
    const key = JSON.stringify([c.documentPath, c.page, c.table, c.row]);
    check(!used.has(key), 'REUSED_CORROBORATING_ROW'); used.add(key);
  }
}

export function buildHistoricalPersonBatch({cross, prior, review, first, second, sourceFiles}) {
  const regenerated = buildPersonProposal(cross);
  check(same(prior, regenerated), 'PRIOR_PROPOSAL_NO_LONGER_REPRODUCES');
  validateAdditionalReview(review, cross, first, second);
  check(Array.isArray(sourceFiles) && new Set(sourceFiles.map(s => s.path)).size === sourceFiles.length &&
    sourceFiles.every(s => /^[a-f0-9]{64}$/.test(s.sha256)), 'UNIQUE_PINNED_SOURCES_REQUIRED');
  for (const source of [...prior.sourceFiles, ...review.inputs, ...review.documents]) {
    check(sourceFiles.some(s => s.path === source.path && s.sha256 === source.sha256), 'BATCH_SOURCE_NOT_PINNED');
  }
  for (const path of Object.values(batchPaths)) check(sourceFiles.some(s => s.path === path), 'BATCH_INPUT_NOT_PINNED');
  const screened = screenCrossSeasonRows(review.rows, cross.inventory, cross.preview.rows);
  const proposedPeople = structuredClone(prior.proposedPeople), heldSelections = structuredClone(prior.heldSelections);
  const reviewedRefs = new Set([...cross.review.rows, ...review.rows].map(r => r.matchLocalReference));
  let added = 0;
  for (const row of review.rows) {
    const rawScreen = screened.find(s => s.matchLocalReference === row.matchLocalReference);
    const screening = {...rawScreen, batchConflicts: rawScreen.batchConflicts.map(conflict => {
      const rest = {...conflict};
      delete rest.includedIn52PairVisualReview;
      return {...rest, includedInReviewedBatch: reviewedRefs.has(conflict.matchLocalReference)};
    })};
    const common = {matchLocalReference: row.matchLocalReference, sourceGroupId: row.sourceGroupId,
      canonicalPlayerId: null, identityApproved: false, screening,
      evidence: {historical: row.historical, corroboratingHistorical: row.corroboratingObservation,
        sourcePairReviewId: review.reviewId, sourcePairOutcome: row.outcome}};
    if (screening.existingInventoryHit || screening.batchConflicts.length) {
      heldSelections.push({...common, status: screening.existingInventoryHit ? 'HELD_EXISTING_INVENTORY_CANDIDATE' :
        'HELD_BATCH_COLLISION_REQUIRES_MANUAL_CLASSIFICATION', proposedPerson: null});
      continue;
    }
    const key = 'PROPOSED_E208_PERSON_' + sha(row.matchLocalReference).slice(0, 20);
    const h = row.historical, c = row.corroboratingObservation;
    proposedPeople.push({...common, provisionalPersonKey: key, manualDisposition: null,
      status: 'PROPOSED_NEW_PERSON_NO_EXACT_INVENTORY_OR_BATCH_HIT',
      proposedCore: {name: h.nameAsPrinted, fullName: h.nameAsPrinted, dateOfBirth: h.dateOfBirth},
      proposedObservations: [
        {provisionalObservationKey: key + '_HISTORICAL', sourcePlayerId: null, observedName: h.nameAsPrinted,
          reference: row.matchLocalReference, evidenceRole: 'historical', identityState: 'PENDING_CANONICAL_REVIEW'},
        {provisionalObservationKey: key + '_CORROBORATING_HISTORICAL', sourcePlayerId: null, observedName: c.nameAsPrinted,
          reference: JSON.stringify([c.sourceReference, c.side, c.shirtNumber]), evidenceRole: 'corroboratingHistorical', identityState: 'PENDING_CANONICAL_REVIEW'},
      ], proposedFacts: [{field: 'officialName', value: h.nameAsPrinted, evidenceRole: 'historical'},
        {field: 'dob', value: h.dateOfBirth, evidenceRole: 'historical'}]});
    added++;
  }
  const pending = cross.preview.rows.filter(r => !reviewedRefs.has(r.matchLocalReference)).map(r => r.matchLocalReference).sort(order);
  const refs = [...proposedPeople, ...heldSelections].map(r => r.matchLocalReference);
  check(refs.length === reviewedRefs.size && new Set(refs).size === reviewedRefs.size &&
    refs.every(ref => reviewedRefs.has(ref)) && new Set([...refs, ...pending]).size === 128, 'BATCH_PARTITION_DRIFT');
  check(new Set(proposedPeople.map(p => p.provisionalPersonKey)).size === proposedPeople.length, 'DUPLICATE_PROVISIONAL_PERSON');
  return {schemaVersion: 1, status: 'OFFLINE_HISTORICAL_PERSON_BATCH_NOT_APPROVED',
    canImport: false, canPublish: false, identityApproved: false, databaseReads: 0, databaseWrites: 0,
    newPlayerAllocations: 0, reservedPlayerIds: [], canonicalBindings: [],
    inventorySnapshot: prior.inventorySnapshot, inventoryReadThisRun: false,
    sourceFiles: [...sourceFiles].sort((a, b) => order(a.path, b.path)),
    sourceReviews: [{path: cross.sourceFiles.find(s => s.path.endsWith('cross-season-visual-review-20261011.json')).path,
      reviewId: cross.review.reviewId, reviewedAt: cross.review.reviewedAt, pairs: 52},
    {path: batchPaths.review, reviewId: review.reviewId, reviewedAt: review.reviewedAt, pairs: 7}],
    summary: {queuedSelections: 128, reviewedSelections: refs.length, priorProposals: prior.proposedPeople.length,
      additionalReviewedPairs: 7, additionalProposals: added, proposedPeople: proposedPeople.length,
      heldSelections: heldSelections.length, remainingWithoutReviewedPair: pending.length,
      proposedObservations: proposedPeople.reduce((n, p) => n + p.proposedObservations.length, 0),
      proposedNameDobFacts: proposedPeople.reduce((n, p) => n + p.proposedFacts.length, 0),
      approvedCanonicalIdentities: 0, allocatedPlayerIds: 0, historicalDatabaseBindingsAdded: 0},
    proposedPeople: proposedPeople.sort((a, b) => order(a.matchLocalReference, b.matchLocalReference)),
    heldSelections: heldSelections.sort((a, b) => order(a.matchLocalReference, b.matchLocalReference)),
    pendingSelectionReferences: pending, manualDispositions: prior.manualDispositions,
    membershipProposals: [], sourceIdentityProposals: [], aliasProposals: [], performanceProposals: [],
    limitations: [...prior.limitations,
      'Additional seven pairs are different matches in 2025/26, not cross-season or current-roster evidence. No current team is inferred.',
      'Inventory is the retained dated read-only snapshot, not a fresh database read in this run. Revalidate it and resolve source records/policies before any separately approved write.',
      'The full report 37385 retains its unresolved event/shootout issues. Selection evidence does not approve the report.',
      'Frozen 50-person proposal, 128-selection queue, four prior local links and canonical database state are not changed by this combined proposal.']};
}

export function loadHistoricalPersonBatchInputs(root = process.cwd()) {
  root = realpathSync(root);
  const cross = loadPersonProposalInputs(root), sources = new Map(cross.sourceFiles.map(s => [s.path, s.sha256]));
  const read = path => {
    check(typeof path === 'string' && /^[a-zA-Z0-9_./-]+$/.test(path) && !isAbsolute(path) &&
      !path.split('/').some(p => !p || p === '.' || p === '..'), 'SAFE_BATCH_SOURCE_PATH_REQUIRED');
    const full = realpathSync(resolve(root, path)), rel = relative(root, full);
    check(rel && !rel.startsWith('..') && !isAbsolute(rel), 'BATCH_SOURCE_OUTSIDE_WORKSPACE');
    const bytes = readFileSync(full), hash = sha(bytes);
    check(!sources.has(path) || sources.get(path) === hash, 'BATCH_SOURCE_CHANGED_DURING_READ');
    sources.set(path, hash); return bytes;
  };
  const json = path => JSON.parse(read(path));
  const prior = json(batchPaths.prior), review = json(batchPaths.review);
  for (const source of [...prior.sourceFiles, ...review.inputs, ...review.documents]) {
    check(sha(read(source.path)) === source.sha256, 'PINNED_BATCH_SOURCE_CHANGED: ' + source.path);
  }
  const first = json(batchPaths.first), second = json(batchPaths.second);
  return {cross, prior, review, first, second, sourceFiles: [...sources].map(([path, sha256]) => ({path, sha256}))};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  check(process.argv.slice(2).every(arg => arg === '--summary'), 'ONLY_SUMMARY_ARGUMENT_SUPPORTED');
  const result = buildHistoricalPersonBatch(loadHistoricalPersonBatchInputs());
  console.log(JSON.stringify(process.argv.includes('--summary') ? result.summary : result, null, 2));
}
