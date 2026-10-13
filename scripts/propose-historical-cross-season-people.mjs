// Offline proposal only: no ID allocation, canonical links, database client or SQL output.
import {readFileSync, realpathSync} from 'node:fs';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {reviewPlayerObservations} from '../application/player-identity-review.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
export const paths = {
  inventory: base + 'edition-208-cross-season-canonical-inventory-20261011.json',
  review: base + 'edition-208-cross-season-visual-review-20261011.json',
  checklist: base + 'edition-208-cross-season-visual-checklist-20261011.json',
  preview: base + 'edition-208-cross-season-candidates-preview-20261010.json',
  query: 'validation/pipe03-cross-season-person-inventory-read.sql',
};
const sha = value => createHash('sha256').update(value).digest('hex');
const check = (ok, message) => { if (!ok) throw Error(message); };
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const same = isDeepStrictEqual;
const norm = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toUpperCase();
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
const validTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const hashPattern = /^[a-f0-9]{64}$/;
const currentFields = ['documentPath', 'documentSha256', 'page', 'table', 'row', 'side', 'shirtNumber',
  'documentName', 'dateOfBirth', 'clubAsReported', 'date', 'sourceReference'];

// Main reviewer's explicit instruction, recorded at date precision; not inferred by this script.
export const songmaDisposition = {
  decision: 'DISTINCT_SOURCE_PEOPLE_FOR_OFFLINE_PROPOSAL_ONLY',
  recordedOn: '2026-10-11', reviewer: 'Main agent', canonicalIdentityApproved: false,
  reason: 'The same official starting list simultaneously lists two distinct full names and shirts. Keep two provisional people, retain the shared-DOB collision, do not merge or infer a family relationship.',
  sourcePairReviewId: 'PIPE03_E208_CROSS_SEASON_VISUAL_20261011',
  sourcePairStatus: 'SOURCE_NAME_DOB_AND_SELECTION_CONTEXT_CORROBORATED',
  dateOfBirth: '1996-01-13',
  names: ['JAKKRAWUT SONGMA', 'JAKKRIT SONGMA'],
  documents: [
    {path: base + 'report-batch02-20261009/37037-starting-list-en.pdf',
      sha256: 'e596e0e751ef166bc3ba49813d3b5517e647c6c3749c58fec2c482ccecdaacdc',
      page: 1, providerMatchId: 37037, side: 'home', shirtNumbers: [16, 17], selectionRole: 'substitutes',
      mainReviewerVisuallyInspectedFullPage: true},
    {path: base + 'report-samples-20261009/37385-starting-list-en.pdf',
      sha256: '77c35e51d4ceb312f0759377b3d513f1b6cbb065d8011a0e076f0c51ad6dec5d',
      page: 1, providerMatchId: 37385, side: 'away', shirtNumbers: [16, 17], selectionRole: 'starters',
      mainReviewerVisuallyInspectedFullPage: true},
  ],
};

function validateInventory(inventory) {
  check(inventory.status === 'READ_ONLY_CROSS_SEASON_PERSON_INVENTORY' && inventory.projectId === 'fkfzuvuiqlvioamcnyqe' &&
    inventory.transactionReadOnly === 'on' && inventory.transactionIsolation === 'repeatable read' &&
    inventory.canImport === false && inventory.databaseWrites === 0 && validTime(inventory.observedAt), 'READ_ONLY_INVENTORY_REQUIRED');
  for (const key of ['people', 'aliases', 'observations', 'aliasEvidence', 'sourceIdentities']) check(Array.isArray(inventory[key]), 'COMPLETE_INVENTORY_ARRAYS_REQUIRED');
  const ids = new Set();
  for (const player of inventory.people) {
    check(/^PLY_\d{6}$/.test(player.id) && !ids.has(player.id) && norm(player.name) &&
      (player.date_of_birth === null || validDate(player.date_of_birth)), 'INVALID_INVENTORY_PERSON');
    ids.add(player.id);
  }
  for (const key of ['aliases', 'observations', 'aliasEvidence', 'sourceIdentities']) for (const row of inventory[key]) {
    check((key === 'observations' && row.player_id === null) || ids.has(row.player_id), 'DANGLING_INVENTORY_PERSON_REFERENCE');
  }
}

function validateReview(review, checklist) {
  check(review.status === 'VISUALLY_CORROBORATED_SOURCE_PAIRS_NOT_CANONICAL_IDENTITY' && review.visualReviewPerformed === true &&
    review.canImport === false && review.canPublish === false && review.databaseReads === 0 && review.databaseWrites === 0 &&
    review.newPlayerAllocations === 0 && same(review.canonicalBindings, []) && validTime(review.reviewedAt), 'SOURCE_REVIEW_BOUNDARY_REQUIRED');
  check(checklist.status === 'CROSS_SEASON_VISUAL_CHECKLIST_PREPARATION_ONLY' && checklist.visualReviewPerformed === false &&
    checklist.canImport === false && checklist.identityApproved === false && same(checklist.canonicalBindings, []), 'PREPARATION_BOUNDARY_REQUIRED');
  check(review.rows.length === 52 && checklist.rows.length === 52 && new Set(review.rows.map(r => r.matchLocalReference)).size === 52 &&
    new Set(checklist.rows.map(r => r.matchLocalReference)).size === 52, 'EXACT_52_SOURCE_PAIRS_REQUIRED');
  check(review.documents.length === 13 && new Set(review.documents.map(d => d.path)).size === 13 &&
    review.documents.reduce((n, d) => n + d.pagesVisuallyReviewed.length, 0) === 17, 'REVIEW_DOCUMENT_SCOPE_DRIFT');
  const selectedCurrentKeys = new Set();
  for (const row of review.rows) {
    const prepared = checklist.rows.find(r => r.matchLocalReference === row.matchLocalReference);
    check(prepared && row.sourceGroupId === prepared.sourceGroupId && same(row.historical, prepared.historical) &&
      currentFields.every(key => same(row.selectedCurrent[key], prepared.selectedCurrent[key])), 'SOURCE_PAIR_CHECKLIST_DRIFT');
    check(row.canonicalPlayerId === null && row.identityApproved === false && row.membershipVerified === false && row.transferDate === null &&
      row.outcome === 'SOURCE_NAME_DOB_AND_SELECTION_CONTEXT_CORROBORATED' &&
      same(row.fieldsVisuallyChecked, ['fullName', 'dateOfBirth', 'shirtNumber', 'teamSide', 'club', 'matchHeader']), 'ROW_REVIEW_BOUNDARY_REQUIRED');
    const h = row.historical, c = row.selectedCurrent, href = JSON.parse(h.sourceReference);
    check(same(href.slice(0, 3), ['thaileague', '2025/26', 208]) && same(c.sourceReference.slice(0, 3), ['thaileague', '2026/27', 226]) &&
      href.length === 4 && c.sourceReference.length === 4 && Number.isInteger(href[3]) && Number.isInteger(c.sourceReference[3]), 'EDITION_SCOPE_DRIFT');
    check(['home', 'away'].includes(h.side) && ['home', 'away'].includes(c.side) && Number.isInteger(h.shirtNumber) && Number.isInteger(c.shirtNumber) &&
      row.matchLocalReference === JSON.stringify([h.sourceReference, h.side, h.shirtNumber]), 'MATCH_LOCAL_REFERENCE_DRIFT');
    check(h.nameAsPrinted === c.documentName && norm(h.nameAsPrinted) && validDate(h.dateOfBirth) && h.dateOfBirth === c.dateOfBirth &&
      validDate(h.date) && validDate(c.date), 'EXACT_SOURCE_NAME_DOB_REQUIRED');
    for (const [path, hash, page, kind, date, matchNumber, club, side] of [
      [h.documentPath, h.documentEvidence.sha256, h.documentEvidence.page, 'historical', h.date, href[3], h.clubAsPrinted, h.side],
      [c.documentPath, c.documentSha256, c.page, 'current', c.date, c.sourceReference[3], c.clubAsReported, c.side],
    ]) {
      const doc = review.documents.find(d => d.path === path);
      check(doc && doc.sha256 === hash && doc.kind === kind && doc.matchHeaderVisuallyChecked === true &&
        new Set(doc.pagesVisuallyReviewed).size === doc.pagesVisuallyReviewed.length && doc.pagesVisuallyReviewed.includes(1) &&
        doc.pagesVisuallyReviewed.includes(page) && doc.context.date === date && doc.context.sourceMatchNumber === matchNumber &&
        norm(doc.context[side]) === norm(club), 'DOCUMENT_CONTEXT_DRIFT');
    }
    check([h.documentEvidence.page, h.documentEvidence.table, h.documentEvidence.row, c.page, c.table, c.row].every(n => Number.isInteger(n) && n > 0), 'ROW_COORDINATES_REQUIRED');
    const key = JSON.stringify([c.documentPath, c.page, c.table, c.row]);
    check(!selectedCurrentKeys.has(key), 'DUPLICATE_SELECTED_CURRENT_ROW'); selectedCurrentKeys.add(key);
    check(['REQUIRES_FRESH_CANONICAL_INVENTORY_REVIEW', 'REQUIRES_CANONICAL_SPELLING_BRIDGE'].includes(row.nextStep), 'UNKNOWN_ROW_DISPOSITION');
  }
}

function validateQueuedScope(preview, review) {
  check(preview.status === 'HISTORICAL_CROSS_SEASON_REVIEW_CANDIDATES_NOT_IDENTITY' && preview.canImport === false &&
    preview.visualReviewPerformed === false && same(preview.canonicalBindings, []) && preview.rows.length === 128 &&
    new Set(preview.rows.map(r => r.matchLocalReference)).size === 128, 'FULL_128_UNAPPROVED_QUEUE_REQUIRED');
  for (const row of preview.rows) {
    const h = row.historical, source = JSON.parse(h.sourceReference);
    check(same(source.slice(0, 3), ['thaileague', '2025/26', 208]) && source.length === 4 && Number.isInteger(source[3]) &&
      ['home', 'away'].includes(h.side) && Number.isInteger(h.shirtNumber) && norm(h.nameAsPrinted) && validDate(h.dateOfBirth) &&
      row.matchLocalReference === JSON.stringify([h.sourceReference, h.side, h.shirtNumber]) && row.canonicalPlayerId === null &&
      row.identityApproved === false && row.membershipVerified === false && row.transferDate === null, 'INVALID_QUEUED_SOURCE_ROW');
  }
  for (const row of review.rows) {
    const queued = preview.rows.find(r => r.matchLocalReference === row.matchLocalReference);
    check(queued && queued.sourceGroupId === row.sourceGroupId &&
      Object.keys(queued.historical).every(key => same(queued.historical[key], row.historical[key])) &&
      queued.currentNameAndDobMatches.some(current => currentFields.filter(key => !['table', 'row'].includes(key))
        .every(key => same(current[key], row.selectedCurrent[key]))), 'VISUAL_ROW_NOT_EXACT_QUEUED_CANDIDATE');
  }
}

export function screenCrossSeasonRows(rows, inventory, comparisonRows = rows) {
  validateInventory(inventory);
  check(new Set(rows.map(r => r.matchLocalReference)).size === rows.length, 'DUPLICATE_MATCH_LOCAL_REFERENCE');
  check(new Set(comparisonRows.map(r => r.matchLocalReference)).size === comparisonRows.length, 'DUPLICATE_QUEUE_MATCH_LOCAL_REFERENCE');
  check(rows.every(r => comparisonRows.some(q => q.matchLocalReference === r.matchLocalReference)), 'SCREEN_ROWS_NOT_IN_COMPARISON_SCOPE');
  const reports = new Map(), existingScreens = new Map();
  for (const row of comparisonRows) {
    const key = row.historical.sourceReference;
    if (!reports.has(key)) reports.set(key, []);
    reports.get(key).push(row);
  }
  // Reuse the report-local reviewer without treating side+shirt as a global key.
  for (const group of reports.values()) {
    const result = reviewPlayerObservations({rows: group.map(({historical: h}) =>
      [h.side, h.shirtNumber, h.nameAsPrinted, h.dateOfBirth, h.documentEvidence.page])}, inventory.people);
    group.forEach((row, index) => existingScreens.set(row.matchLocalReference, result[index]));
  }
  return rows.map(row => {
    const h = row.historical, name = norm(h.nameAsPrinted);
    const core = inventory.people.filter(p => [p.name, p.full_name].some(n => norm(n) === name) || p.date_of_birth === h.dateOfBirth)
      .map(p => ({playerId: p.id, name: p.name, fullName: p.full_name, dateOfBirth: p.date_of_birth,
        sameName: [p.name, p.full_name].some(n => norm(n) === name), sameBirthDate: p.date_of_birth === h.dateOfBirth}));
    const aliases = inventory.aliases.filter(a => norm(a.alias) === name).map(a => ({playerId: a.player_id, alias: a.alias, ordinal: a.ordinal}));
    const observations = inventory.observations.filter(o => norm(o.observed_name) === name)
      .map(o => ({observationId: o.id, playerId: o.player_id, observedName: o.observed_name, state: o.state, reference: o.reference}));
    const aliasEvidence = inventory.aliasEvidence.filter(a => norm(a.name) === name)
      .map(a => ({aliasEvidenceId: a.id, playerId: a.player_id, name: a.name, observationId: a.observation_id}));
    const batchConflicts = comparisonRows.filter(other => other.matchLocalReference !== row.matchLocalReference &&
      (norm(other.historical.nameAsPrinted) === name || other.historical.dateOfBirth === h.dateOfBirth))
      .map(other => ({matchLocalReference: other.matchLocalReference, name: other.historical.nameAsPrinted,
        dateOfBirth: other.historical.dateOfBirth, sameName: norm(other.historical.nameAsPrinted) === name,
        sameBirthDate: other.historical.dateOfBirth === h.dateOfBirth, sourceGroupId: other.sourceGroupId,
        sourceReference: other.historical.sourceReference, providerMatchId: other.historical.providerMatchId,
        clubAsPrinted: other.historical.clubAsPrinted, side: other.historical.side, shirtNumber: other.historical.shirtNumber,
        documentEvidence: other.historical.documentEvidence,
        includedIn52PairVisualReview: rows.some(r => r.matchLocalReference === other.matchLocalReference)}))
      .sort((a, b) => order(a.matchLocalReference, b.matchLocalReference));
    return {matchLocalReference: row.matchLocalReference, canonicalCoreMatches: core, aliasMatches: aliases,
      observedNameMatches: observations, aliasEvidenceMatches: aliasEvidence, batchConflicts,
      existingInventoryHit: core.length + aliases.length + observations.length + aliasEvidence.length > 0,
      reportLocalScreenState: existingScreens.get(row.matchLocalReference).state};
  });
}

function isManualSongmaPair(row, screen, review, disposition) {
  if (!disposition || !songmaDisposition.names.includes(row.historical.nameAsPrinted)) return false;
  check(same(disposition, songmaDisposition), 'UNRECOGNIZED_MANUAL_DISPOSITION');
  const pair = review.rows.filter(r => disposition.names.includes(r.historical.nameAsPrinted));
  check(pair.length === 2 && pair.every(r => r.historical.dateOfBirth === disposition.dateOfBirth &&
    r.historical.providerMatchId === 37037 && r.historical.side === 'home' && r.historical.documentEvidence.page === 1 &&
    r.historical.documentEvidence.sha256 === disposition.documents[0].sha256) &&
    same(pair.map(r => r.historical.shirtNumber).sort((a, b) => a - b), [16, 17]) &&
    review.reviewId === disposition.sourcePairReviewId, 'MANUAL_DISPOSITION_SOURCE_DRIFT');
  return screen.batchConflicts.length === 1 && screen.batchConflicts.every(c =>
    disposition.names.includes(c.name) && c.sameBirthDate && !c.sameName);
}

export function buildPersonProposal({review, checklist, preview, inventory, sourceFiles = [], manualDisposition = null}) {
  validateReview(review, checklist); validateInventory(inventory); validateQueuedScope(preview, review);
  check(Date.parse(inventory.observedAt) >= Date.parse(review.reviewedAt), 'INVENTORY_PREDATES_SOURCE_REVIEW');
  for (const source of sourceFiles) check(hashPattern.test(source.sha256), 'INVALID_SOURCE_HASH');
  check(new Set(sourceFiles.map(s => s.path)).size === sourceFiles.length, 'DUPLICATE_PINNED_SOURCE');
  for (const path of [paths.review, paths.checklist, paths.preview, paths.inventory, paths.query]) check(sourceFiles.some(s => s.path === path), 'PROPOSAL_INPUT_NOT_PINNED');
  for (const doc of review.documents) check(sourceFiles.some(s => s.path === doc.path && s.sha256 === doc.sha256), 'REVIEW_DOCUMENT_NOT_PINNED');
  if (manualDisposition) for (const doc of manualDisposition.documents) check(sourceFiles.some(s => s.path === doc.path && s.sha256 === doc.sha256), 'MANUAL_DISPOSITION_SOURCE_NOT_PINNED');
  const screens = screenCrossSeasonRows(review.rows, inventory, preview.rows);
  const proposedPeople = [], heldSelections = [];
  for (const row of [...review.rows].sort((a, b) => order(a.matchLocalReference, b.matchLocalReference))) {
    const screen = screens.find(s => s.matchLocalReference === row.matchLocalReference);
    const manual = isManualSongmaPair(row, screen, review, manualDisposition);
    const held = row.nextStep === 'REQUIRES_CANONICAL_SPELLING_BRIDGE' || screen.existingInventoryHit || (screen.batchConflicts.length > 0 && !manual);
    const evidence = {historical: row.historical, selectedCurrent: {...row.selectedCurrent,
      context: checklist.rows.find(r => r.matchLocalReference === row.matchLocalReference).selectedCurrent.context},
    sourcePairReviewId: review.reviewId, sourcePairOutcome: row.outcome};
    const common = {matchLocalReference: row.matchLocalReference, sourceGroupId: row.sourceGroupId,
      canonicalPlayerId: null, identityApproved: false, screening: screen, evidence};
    if (held) {
      heldSelections.push({...common, status: row.nextStep === 'REQUIRES_CANONICAL_SPELLING_BRIDGE' ? 'HELD_CANONICAL_SPELLING_BRIDGE' :
        screen.existingInventoryHit ? 'HELD_EXISTING_INVENTORY_CANDIDATE' : 'HELD_BATCH_COLLISION_REQUIRES_MANUAL_CLASSIFICATION', proposedPerson: null});
      continue;
    }
    const key = 'PROPOSED_E208_PERSON_' + sha(row.matchLocalReference).slice(0, 20);
    proposedPeople.push({...common, provisionalPersonKey: key,
      status: manual ? 'PROPOSED_SEPARATE_SOURCE_PERSON_SHARED_DOB_MANUALLY_CLASSIFIED' : 'PROPOSED_NEW_PERSON_NO_EXACT_INVENTORY_OR_BATCH_HIT',
      manualDisposition: manual ? manualDisposition.decision : null,
      proposedCore: {name: row.historical.nameAsPrinted, fullName: row.historical.nameAsPrinted, dateOfBirth: row.historical.dateOfBirth},
      proposedObservations: [
        {provisionalObservationKey: key + '_HISTORICAL', sourcePlayerId: null, observedName: row.historical.nameAsPrinted,
          reference: row.matchLocalReference, evidenceRole: 'historical', identityState: 'PENDING_CANONICAL_REVIEW'},
        {provisionalObservationKey: key + '_CURRENT', sourcePlayerId: null, observedName: row.selectedCurrent.documentName,
          reference: JSON.stringify([JSON.stringify(row.selectedCurrent.sourceReference), row.selectedCurrent.side, row.selectedCurrent.shirtNumber]),
          evidenceRole: 'selectedCurrent', identityState: 'PENDING_CANONICAL_REVIEW'},
      ],
      proposedFacts: [{field: 'officialName', value: row.historical.nameAsPrinted, evidenceRole: 'historical'},
        {field: 'dob', value: row.historical.dateOfBirth, evidenceRole: 'historical'}]});
  }
  const counts = Object.fromEntries(['people', 'aliases', 'observations', 'aliasEvidence', 'sourceIdentities'].map(k => [k, inventory[k].length]));
  return {schemaVersion: 1, status: 'OFFLINE_CROSS_SEASON_PERSON_PROPOSAL_NOT_APPROVED',
    canImport: false, canPublish: false, identityApproved: false, canonicalBindings: [],
    databaseReads: 0, databaseWrites: 0, newPlayerAllocations: 0, reservedPlayerIds: [],
    inventorySnapshot: {path: paths.inventory, observedAt: inventory.observedAt, projectId: inventory.projectId,
      transactionReadOnly: inventory.transactionReadOnly, transactionIsolation: inventory.transactionIsolation, counts},
    sourceReview: {path: paths.review, reviewId: review.reviewId, reviewedAt: review.reviewedAt,
      reviewedPairs: 52, otherCurrentMatchingObservationsNotReviewed: 106},
    sourceFiles: [...sourceFiles].sort((a, b) => order(a.path, b.path)),
    summary: {screenedSelections: review.rows.length, queuedSelectionsInCollisionScope: preview.rows.length, proposedPeople: proposedPeople.length,
      proposalsWithoutExactInventoryOrBatchHit: proposedPeople.filter(p => p.screening.batchConflicts.length === 0).length,
      manuallyClassifiedSharedDobProposals: proposedPeople.filter(p => p.manualDisposition !== null).length,
      heldSelections: heldSelections.length, selectionsWithExistingInventoryHits: screens.filter(s => s.existingInventoryHit).length,
      selectionsWithBatchCollisions: screens.filter(s => s.batchConflicts.length > 0).length,
      proposedObservations: proposedPeople.length * 2, proposedNameDobFacts: proposedPeople.length * 2,
      approvedCanonicalIdentities: 0, allocatedPlayerIds: 0, proposedMemberships: 0, proposedSourceIdentities: 0},
    manualDispositions: manualDisposition ? [manualDisposition] : [], proposedPeople, heldSelections,
    membershipProposals: [], sourceIdentityProposals: [], aliasProposals: [], performanceProposals: [],
    limitations: [
      'Exact normalized name/DOB screening is a candidate check, not proof that an existing person cannot use a different spelling. Aliases and observed names are collision leads, never approval.',
      'The 52 reviewed candidates are compared with all 128 queued historical selections. An outside-subset collision is not visually approved or added as a person proposal.',
      'The Yannarit/Yannasit hold means this proposal has no manual distinct-person disposition for that pair; it does not assert that the PDF is ambiguous or supersede earlier source-selection review.',
      'Normalization uses NFKC, case folding and whitespace collapse only; no fuzzy or transliteration identity decisions.',
      'Provisional keys are not canonical IDs, allocations, reservations or database rows. An approved write would require fresh inventory revalidation and explicit person decisions.',
      'Two source observations corroborate one proposal; only the selected 52 current rows were visually reviewed. The other 106 matches receive no visual or identity claim.',
      'Official documents from the same publisher are cross-document evidence, not independent publishers.',
      'Unknown nationality, height, preferred foot, photo and other attributes remain absent. No write timestamp is fabricated from a match date.',
      'Club, shirt and edition are source context only. No membership, transfer date, player provider ID, alias, event, performance or publication is inferred.',
      'Source records/policies and their database IDs must be resolved at a separately approved write stage; this inventory does not cover them.',
    ]};
}

export function loadPersonProposalInputs(root = process.cwd()) {
  root = realpathSync(root);
  const files = new Map();
  const bytes = path => {
    check(typeof path === 'string' && !isAbsolute(path) && /^[a-zA-Z0-9_./-]+$/.test(path) &&
      !path.split('/').some(part => part === '..' || part === '.' || !part), 'SAFE_RELATIVE_SOURCE_PATH_REQUIRED');
    const full = realpathSync(resolve(root, path)), rel = relative(root, full);
    check(rel && !rel.startsWith('..') && !isAbsolute(rel), 'SOURCE_OUTSIDE_WORKSPACE');
    const value = readFileSync(full); files.set(path, sha(value)); return value;
  };
  const json = path => JSON.parse(bytes(path));
  const review = json(paths.review), inventory = json(paths.inventory), checklist = json(paths.checklist), preview = json(paths.preview);
  bytes('application/player-identity-review.mjs');
  check(same(review.inputs.map(i => i.path).sort(), [paths.checklist, paths.preview].sort()), 'EXACT_REVIEW_INPUTS_REQUIRED');
  check(inventory.query.path === paths.query, 'EXPECTED_INVENTORY_QUERY_REQUIRED');
  for (const source of [...review.inputs, ...checklist.sourceFiles, ...review.documents, inventory.query, ...songmaDisposition.documents]) {
    check(hashPattern.test(source.sha256) && sha(bytes(source.path)) === source.sha256, 'PINNED_SOURCE_CHANGED: ' + source.path);
  }
  return {review, checklist, preview, inventory, manualDisposition: songmaDisposition,
    sourceFiles: [...files].map(([path, sha256]) => ({path, sha256}))};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  check(process.argv.slice(2).every(arg => arg === '--summary'), 'ONLY_SUMMARY_ARGUMENT_SUPPORTED');
  const result = buildPersonProposal(loadPersonProposalInputs());
  console.log(JSON.stringify(process.argv.includes('--summary') ? result.summary : result, null, 2));
}
