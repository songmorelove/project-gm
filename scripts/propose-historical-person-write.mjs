// Builds a reviewable insert proposal only. No SQL executor, credentials or network access.
import {readFileSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildHistoricalPersonBatch, loadHistoricalPersonBatchInputs} from './propose-historical-person-batch.mjs';
import {screenCrossSeasonRows} from './propose-historical-cross-season-people.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
export const writePaths = {
  batch: base + 'edition-208-person-batch-proposal-20261011.json',
  inventory: base + 'edition-208-person-write-inventory-20261011.json',
  availability: base + 'edition-208-report-availability-batch02.json',
  query: 'validation/pipe03-historical-person-write-inventory-read.sql',
};
const tables = ['sourceRecords', 'sourcePolicies', 'people', 'observations', 'facts'];
const inventoryTables = [...tables, 'aliases', 'aliasEvidence', 'sourceIdentities'];
const check = (ok, message) => { if (!ok) throw Error(message); };
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sort = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ?
  Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;
const fingerprint = rows => sha(JSON.stringify(stable([...rows].sort((a, b) => sort(JSON.stringify(stable(a)), JSON.stringify(stable(b)))))));
const time = value => typeof value === 'string' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value));
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const officialUrl = value => {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password &&
    ['thaileague.co.th', 'competition.tl.prod.c0d1um.io'].includes(url.hostname); } catch { return false; }
};
const docPath = evidence => evidence.documentPath ?? base + evidence.documentEvidence.filename;
const docHash = evidence => evidence.documentSha256 ?? evidence.documentEvidence.sha256;
const reference = evidence => typeof evidence.sourceReference === 'string' ? JSON.parse(evidence.sourceReference) : evidence.sourceReference;
// Postgres returns +00:00 and may omit zero fractional seconds. Preserve nonzero microseconds.
const normalizedRow = row => Object.fromEntries(Object.entries(row).map(([key, value]) =>
  [key, ['retrieved_at', 'observed_at', 'last_updated_at'].includes(key) && typeof value === 'string' ?
    value.replace(/\+00:00$/, 'Z').replace(/\.([0-9]+)Z$/, (_, digits) => {
      const fraction = digits.replace(/0+$/, ''); return (fraction ? '.' + fraction : '') + 'Z';
    }) : value]));

export function resolvePersonSources(batch, availability, reports, inventory) {
  const documents = new Map();
  for (const person of batch.proposedPeople) for (const observation of person.proposedObservations) {
    const evidence = person.evidence[observation.evidenceRole], path = docPath(evidence), hash = docHash(evidence);
    const ref = reference(evidence);
    check(ref.length === 4 && ref[0] === 'thaileague' && Number.isInteger(ref[2]) && Number.isInteger(ref[3]), 'SOURCE_REFERENCE_REQUIRED');
    if (documents.has(path)) {
      check(documents.get(path).sha256 === hash && same(documents.get(path).matchReference, ref), 'REUSED_DOCUMENT_CONTEXT_DRIFT');
      continue;
    }
    let url, entryUrl, retrievedAt, acquisition, metadataPath;
    if (ref[2] === 208) {
      check(ref[1] === '2025/26', 'HISTORICAL_EDITION_DRIFT');
      const entries = availability.entries.filter(e => e.providerMatchId === evidence.providerMatchId &&
        e.kind === 'starting_list' && e.language === 'en' && e.status === 'available');
      check(entries.length === 1, 'ONE_HISTORICAL_SOURCE_ENTRY_REQUIRED');
      const attempts = entries[0].attempts.filter(a => a.outcome === 'available' && a.opened &&
        base + a.archive?.filename === path && a.archive.sha256 === hash);
      check(attempts.length === 1, 'EXACT_ARCHIVED_SOURCE_REQUIRED');
      const attempt = attempts[0];
      check(attempt.contextReview.tournamentId === 208 && attempt.contextReview.seasonLabel === ref[1] &&
        attempt.contextReview.sourceMatchNumber === ref[3] && attempt.contextReview.date === evidence.date &&
        time(attempt.archive.archivedAt), 'SOURCE_CONTEXT_OR_ARCHIVE_TIME_DRIFT');
      url = attempt.documentUrl; entryUrl = attempt.entryUrl; retrievedAt = attempt.archive.archivedAt;
      acquisition = {recordedValue: retrievedAt, precision: 'timestamp', basis: 'recorded archive write time'};
      metadataPath = writePaths.availability;
    } else {
      check(ref[2] === 226 && ref[1] === '2026/27', 'CURRENT_EDITION_DRIFT');
      metadataPath = path.replace(/starting-list-en\.pdf$/, 'report.json');
      const report = reports[metadataPath];
      check(report && report.season === ref[1] && report.tournament === ref[2] &&
        report.sourceMatchNumber === ref[3] && report.date === evidence.date, 'CURRENT_REPORT_CONTEXT_DRIFT');
      const sources = report.lineage.documents.filter(d => d.filename === 'starting-list-en.pdf' && d.sha256 === hash);
      check(sources.length === 1 && date(report.lineage.observedOn), 'CURRENT_SOURCE_HASH_OR_DATE_REQUIRED');
      url = sources[0].url; entryUrl = report.lineage.sourceUrl;
      if (url === null) check(sources[0].urlStatus === 'LEGACY_DIRECT_URL_NOT_RECORDED', 'UNEXPLAINED_MISSING_DIRECT_URL');
      retrievedAt = report.lineage.observedOn + 'T00:00:00Z';
      acquisition = {recordedValue: report.lineage.observedOn, precision: 'day',
        basis: 'legacy observedOn; UTC midnight is a proposed storage convention, NOT a known retrieval time'};
    }
    check(officialUrl(entryUrl) && (url === null || officialUrl(url)), 'RECORDED_OFFICIAL_SOURCE_URL_REQUIRED');
    const id = `SRC_PIPE03_E${ref[2]}_M${ref[3]}_SL_EN`;
    const source = {id, source_name: `Thai League ${ref[1]} edition ${ref[2]} match ${ref[3]} Starting List EN`,
      source_url: url ?? entryUrl, data_category: 'PublicFact', retrieved_at: retrievedAt};
    // Same URL is surfaced even when source_name differs; never silently duplicate a registered source.
    const existing = inventory.sourceRecords.filter(s => s.id === id || s.source_url === source.source_url);
    check(existing.length === 0, 'SOURCE_ALREADY_REGISTERED_REQUIRES_EXPLICIT_REUSE');
    const namespace = `thaileague:${ref[1].replace('/', '-')}:${ref[2]}:${ref[3]}:starting-list-en:person-review`;
    check(!inventory.sourcePolicies.some(p => p.id === id || p.namespace === namespace), 'SOURCE_POLICY_COLLISION');
    const policy = {id, namespace, rights: 'OfficialApproved',
      reference: `Proposed validation person review only; requires owner approval before insertion. Archived SHA256 ${hash}; ${metadataPath}; ${acquisition.basis}; ${url === null ? 'direct PDF URL not retained; official entry URL only; ' : ''}no redistribution license asserted.`};
    documents.set(path, {path, sha256: hash, matchReference: ref, metadataPath,
      directDocumentUrl: url, entryUrl, urlPrecision: url === null ? 'entry-page-only' : 'document',
      acquisition, proposedSource: source, proposedPolicy: policy});
  }
  const result = [...documents.values()].sort((a, b) => sort(a.path, b.path));
  check(new Set(result.map(d => d.proposedSource.id)).size === result.length &&
    new Set(result.map(d => d.proposedSource.source_url)).size === result.length, 'DUPLICATE_PROPOSED_SOURCE');
  return result;
}

// All-or-nothing offline preflight: unchanged baseline OR exact whole-batch replay only.
export function assessPersonWriteDelta(proposal, inventory) {
  const missing = [], present = [], conflicts = [];
  for (const table of tables) for (const row of proposal.inserts[table]) {
    const found = inventory[table].filter(r => r.id === row.id);
    if (found.length === 0) missing.push([table, row.id]);
    else if (found.length === 1 && same(normalizedRow(found[0]), normalizedRow(row))) present.push([table, row.id]);
    else conflicts.push([table, row.id]);
  }
  if (conflicts.length) return {status: 'CONFLICT', proposedInserts: 0, noOps: 0, conflicts};
  if (missing.length && present.length) return {status: 'PARTIAL_BATCH_BLOCKED', proposedInserts: 0, noOps: 0};
  for (const table of inventoryTables) {
    const ids = new Set((proposal.inserts[table] ?? []).map(r => r.id));
    const baseline = inventory[table].filter(r => !ids.has(r.id));
    if (fingerprint(baseline) !== proposal.baseline[table].sha256) {
      return {status: 'BASELINE_DRIFT', table, proposedInserts: 0, noOps: 0};
    }
  }
  return {status: present.length ? 'EXACT_REPLAY_NO_OP' : 'EXACT_INSERT_PROPOSAL',
    proposedInserts: missing.length, noOps: present.length};
}

export function buildHistoricalPersonWrite({batchInputs, batch, inventory, availability, reports, sourceFiles}) {
  check(same(batch, buildHistoricalPersonBatch(batchInputs)), 'COMBINED_PROPOSAL_DRIFT');
  check(inventory.status === 'READ_ONLY_HISTORICAL_PERSON_WRITE_INVENTORY' && inventory.projectId === 'fkfzuvuiqlvioamcnyqe' &&
    inventory.projectName === 'project-gm-validation' && inventory.transactionReadOnly === 'on' &&
    inventory.transactionIsolation === 'repeatable read' && inventory.databaseWrites === 0 && inventory.canImport === false &&
    time(inventory.observedAt) && Date.parse(inventory.observedAt) > Date.parse(batch.inventorySnapshot.observedAt), 'NEWER_READ_ONLY_INVENTORY_REQUIRED');
  for (const table of inventoryTables) check(Array.isArray(inventory[table]), 'COMPLETE_WRITE_INVENTORY_REQUIRED');
  check(Array.isArray(sourceFiles) && new Set(sourceFiles.map(s => s.path)).size === sourceFiles.length &&
    sourceFiles.every(s => /^[a-f0-9]{64}$/.test(s.sha256)), 'PINNED_WRITE_INPUTS_REQUIRED');
  for (const source of batch.sourceFiles) check(sourceFiles.some(s => same(s, source)), 'MISSING_BATCH_SOURCE_PIN');
  for (const path of Object.values(writePaths)) check(sourceFiles.some(s => s.path === path), 'MISSING_WRITE_INPUT_PIN');
  check(inventory.query.path === writePaths.query && sourceFiles.some(s => s.path === inventory.query.path && s.sha256 === inventory.query.sha256), 'INVENTORY_QUERY_HASH_DRIFT');
  const rows = batch.proposedPeople.map(p => ({matchLocalReference: p.matchLocalReference, historical: p.evidence.historical}));
  // The legacy screener's status describes the five collision arrays; retain the actual new snapshot metadata in output.
  const screening = screenCrossSeasonRows(rows, {...inventory, status: 'READ_ONLY_CROSS_SEASON_PERSON_INVENTORY'}, batchInputs.cross.preview.rows);
  for (const person of batch.proposedPeople) {
    const fresh = screening.find(s => s.matchLocalReference === person.matchLocalReference);
    check(!fresh.existingInventoryHit, 'FRESH_PERSON_COLLISION: ' + person.proposedCore.name);
    const pairs = screen => screen.batchConflicts.map(({matchLocalReference, name, dateOfBirth}) => ({matchLocalReference, name, dateOfBirth}));
    check(same(pairs(fresh), pairs(person.screening)), 'BATCH_COLLISION_DISPOSITION_DRIFT');
    check(!fresh.batchConflicts.length || person.manualDisposition !== null, 'MANUAL_DISPOSITION_REQUIRED');
  }
  const documents = resolvePersonSources(batch, availability, reports, inventory);
  for (const document of documents) {
    check(sourceFiles.some(s => s.path === document.path && s.sha256 === document.sha256), 'SOURCE_DOCUMENT_HASH_NOT_PINNED');
    const metadata = sourceFiles.find(s => s.path === document.metadataPath);
    check(metadata, 'SOURCE_METADATA_NOT_PINNED'); document.metadataHash = metadata.sha256;
  }
  const inserts = Object.fromEntries(tables.map(t => [t, []]));
  inserts.sourceRecords = documents.map(d => d.proposedSource);
  inserts.sourcePolicies = documents.map(d => d.proposedPolicy);
  const maxId = Math.max(...inventory.people.map(p => Number(p.id.slice(4))));
  check(Number.isSafeInteger(maxId) && maxId + batch.proposedPeople.length <= 999999, 'PLAYER_ID_RANGE_EXHAUSTED');
  const decisions = batch.proposedPeople.map((person, index) => {
    const id = 'PLY_' + String(maxId + index + 1).padStart(6, '0');
    const core = person.proposedCore;
    inserts.people.push({id, name: core.name, full_name: core.fullName, nationality: null, second_nationality: null,
      date_of_birth: core.dateOfBirth, height_cm: null, preferred_foot: null, photo_url: null, last_updated_at: inventory.observedAt});
    const observationIds = {};
    const review = batch.sourceReviews.find(r => r.reviewId === person.evidence.sourcePairReviewId);
    check(review && time(review.reviewedAt), 'PERSON_SOURCE_REVIEW_REQUIRED');
    for (const observation of person.proposedObservations) {
      const evidence = person.evidence[observation.evidenceRole], path = docPath(evidence);
      const document = documents.find(d => d.path === path), coords = evidence.documentEvidence ?? evidence;
      const observationId = 'OBS_PIPE03_E208_' + sha(observation.reference).slice(0, 24);
      observationIds[observation.evidenceRole] = observationId;
      inserts.observations.push({id: observationId, source_id: document.proposedSource.id, source_player_id: null,
        reference: observation.reference, observed_at: review.reviewedAt, player_id: id,
        state: 'Verified', review_basis: 'IndependentEvidence', observed_name: observation.observedName,
        review_reference: `${review.reviewId}; ${path}; SHA256 ${document.sha256}; page ${coords.page}, table ${coords.table}, row ${coords.row}; proposed person ${person.provisionalPersonKey}; same-name/DOB source pair, not provider-ID proof; requires explicit person approval`});
    }
    for (const fact of person.proposedFacts) inserts.facts.push({id: `FACT_PIPE03_E208_${id}_${fact.field}`,
      player_id: id, observation_id: observationIds[fact.evidenceRole], field: fact.field, value: fact.value, state: 'Verified'});
    return {provisionalPersonKey: person.provisionalPersonKey, matchLocalReference: person.matchLocalReference,
      proposedPlayerId: id, decision: 'PROPOSE_NEW_PERSON_FROM_REVIEWED_SOURCE_PAIR', approved: false,
      sourcePairReviewId: review.reviewId, manualDisposition: person.manualDisposition,
      proposedCore: core, observationIds};
  });
  for (const table of tables) check(new Set(inserts[table].map(r => r.id)).size === inserts[table].length, 'DUPLICATE_PROPOSED_ROW_ID');
  const baseline = Object.fromEntries(inventoryTables.map(t => [t, {count: inventory[t].length, sha256: fingerprint(inventory[t])}]));
  const result = {schemaVersion: 1, status: 'OFFLINE_PERSON_WRITE_PROPOSAL_REQUIRES_APPROVAL',
    projectId: inventory.projectId, canImport: false, canPublish: false, identityApproved: false,
    databaseReads: 0, databaseWrites: 0, allocatedPlayerIds: [], reservedPlayerIds: [], canonicalBindings: [],
    inventorySnapshot: {path: writePaths.inventory, observedAt: inventory.observedAt, query: inventory.query},
    sourceFiles: [...sourceFiles].sort((a, b) => sort(a.path, b.path)), baseline, documents, decisions, inserts,
    summary: {proposedPeople: decisions.length, proposedObservations: inserts.observations.length,
      proposedNameDobFacts: inserts.facts.length, proposedSourceRecords: inserts.sourceRecords.length,
      proposedSourcePolicies: inserts.sourcePolicies.length, totalProposedInserts: tables.reduce((n, t) => n + inserts[t].length, 0),
      proposedUpdates: 0, proposedDeletes: 0, heldSelections: batch.heldSelections.length,
      remainingWithoutReviewedPair: batch.pendingSelectionReferences.length,
      dayPrecisionSources: documents.filter(d => d.acquisition.precision === 'day').length,
      entryPageOnlySources: documents.filter(d => d.urlPrecision === 'entry-page-only').length},
    heldSelections: batch.heldSelections.map(p => ({matchLocalReference: p.matchLocalReference, name: p.evidence.historical.nameAsPrinted, status: p.status})),
    requirementsBeforeWrite: [
      'Explicit owner approval of these person decisions, source policies and validation-only scope. Proposed Verified/OfficialApproved values are conditional, not current approval.',
      'Approve documented day-precision timestamp storage convention and match-29 entry-page-only lineage, or replace with better evidence without inventing retrieval facts.',
      'Fresh complete inventory and schema check; acquire deterministic locks and verify full baseline/exact delta inside a rollback-only rehearsal before separately authorized commit.',
      'These IDs are proposals, not reservations. Rebuild and reapprove on any collision or baseline drift. No partial-batch recovery or upsert.',
      'IndependentEvidence here means two visually corroborated match documents from the SAME publisher, not two independent providers.',
      'No club membership, event selection binding, source-player ID, alias, performance, report, audience, scheduler or UI publication in this batch.',
      'last_updated_at is the proposal inventory timestamp; it does not claim provider publication time. Revisions after proposal require a new reviewed artifact.',
    ]};
  result.offlineDelta = assessPersonWriteDelta(result, inventory);
  check(result.offlineDelta.status === 'EXACT_INSERT_PROPOSAL', 'PROPOSED_IDS_OR_BASELINE_COLLIDE');
  return result;
}

export function loadHistoricalPersonWriteInputs(root = process.cwd()) {
  root = realpathSync(root);
  const batchInputs = loadHistoricalPersonBatchInputs(root), sources = new Map(batchInputs.sourceFiles.map(s => [s.path, s.sha256]));
  const read = path => {
    check(typeof path === 'string' && /^[a-zA-Z0-9_./-]+$/.test(path) && !isAbsolute(path) &&
      !path.split('/').some(p => !p || p === '.' || p === '..'), 'SAFE_WRITE_SOURCE_PATH_REQUIRED');
    const full = realpathSync(resolve(root, path)), rel = relative(root, full);
    check(rel && !rel.startsWith('..') && !isAbsolute(rel), 'WRITE_SOURCE_OUTSIDE_WORKSPACE');
    const bytes = readFileSync(full), hash = sha(bytes);
    check(!sources.has(path) || sources.get(path) === hash, 'WRITE_SOURCE_CHANGED_DURING_READ');
    sources.set(path, hash); return bytes;
  };
  const json = path => JSON.parse(read(path));
  const batch = json(writePaths.batch), inventory = json(writePaths.inventory), availability = json(writePaths.availability);
  check(sha(read(writePaths.query)) === inventory.query.sha256, 'PINNED_INVENTORY_QUERY_CHANGED');
  for (const source of batch.sourceFiles) check(sha(read(source.path)) === source.sha256, 'PINNED_BATCH_SOURCE_CHANGED');
  const reports = {};
  for (const person of batch.proposedPeople) if (person.evidence.selectedCurrent) {
    const path = person.evidence.selectedCurrent.documentPath.replace(/starting-list-en\.pdf$/, 'report.json');
    if (!reports[path]) reports[path] = json(path);
  }
  return {batchInputs, batch, inventory, availability, reports, sourceFiles: [...sources].map(([path, sha256]) => ({path, sha256}))};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  check(process.argv.slice(2).every(arg => arg === '--summary'), 'ONLY_SUMMARY_ARGUMENT_SUPPORTED');
  const result = buildHistoricalPersonWrite(loadHistoricalPersonWriteInputs());
  console.log(JSON.stringify(process.argv.includes('--summary') ? result.summary : result, null, 2));
}
