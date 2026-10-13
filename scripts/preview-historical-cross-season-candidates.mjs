// Offline comparison work leads only. No canonical identities, allocations or publication.
import {readFileSync, readdirSync, realpathSync} from 'node:fs';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {rosterRowToTeamPlayer} from '../application/team-player-observation.mjs';

const historical = 'data-staging/thai-league-2/2025-26/';
const current = 'data-staging/thai-league-2/2026-27/';
export const observationPath = historical + 'edition-208-current-season-dob-extraction-20261010.json';
const queuePath = historical + 'edition-208-unresolved-selection-queue-20261010.json';
const sha = value => createHash('sha256').update(value).digest('hex');
const check = (ok, message) => { if (!ok) throw Error(message); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const normalizeSourceName = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ').toUpperCase();
const validDob = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;

export function compareHistoricalSelections({queue, observation, reports, rosters, sourceFiles = []}) {
  check(queue.status === 'HISTORICAL_UNRESOLVED_SELECTION_SOURCE_QUEUE_NOT_IDENTITY' &&
    queue.canImport === false && queue.canonicalBindings.length === 0 && queue.newPlayerAllocations === 0 &&
    queue.writesPerformed === 0 && queue.scope.season === '2025/26' && queue.scope.tournamentId === 208,
  'UNBOUND_SOURCE_QUEUE_REQUIRED');
  check(observation.status === 'CURRENT_SEASON_DOB_EXTRACTION_NOT_IDENTITY_REVIEW' &&
    observation.visualReviewPerformed === false && observation.canonicalBindings.length === 0 &&
    observation.sourceSeason === '2026/27' && observation.tournamentId === 226 &&
    observation.databaseReads === 0 && observation.databaseWrites === 0 && observation.freshNetworkRead === false,
  'EXTRACTION_ONLY_OBSERVATION_REQUIRED');
  const currentRows = [], unextractedRows = [];
  for (const entry of observation.entries) {
    const report = reports[entry.folder];
    check(report && report.season === '2026/27' && report.tournament === 226 &&
      same(entry.sourceReference, ['thaileague', report.season, report.tournament, report.sourceMatchNumber]) &&
      entry.date === report.date && entry.clubs.home === report.home && entry.clubs.away === report.away,
    'REPORT_CONTEXT_DRIFT');
    const expected = ['home', 'away'].flatMap(side => report.lineups[side].map(row => ({side, ...row})));
    check(expected.length === entry.reportSelectionCount, 'REPORT_SELECTION_COUNT_DRIFT');
    const projection = (side, shirtNumber, documentName, dateOfBirth, page) => ({
      sourceReference: entry.sourceReference, folder: entry.folder, date: entry.date,
      clubAsReported: entry.clubs[side], side, shirtNumber, documentName, dateOfBirth, page,
      documentPath: entry.documentPath, documentSha256: entry.documentSha256,
      visualReviewPerformed: false, canonicalPlayerId: null,
    });
    if (entry.status === 'STRICT_EXTRACTION_FAILED') {
      check(entry.rows.length === 0 && typeof entry.extractionError === 'string' && entry.extractionError.length > 0,
        'FAILED_EXTRACTION_CANNOT_SUPPLY_DOB_ROWS');
      unextractedRows.push(...expected.map(row => ({...projection(row.side, row.number, row.name, null, null),
        nameSource: entry.reportPath, extractionError: entry.extractionError})));
      continue;
    }
    check(entry.status === 'EXTRACTION_ONLY_REQUIRES_VISUAL_REVIEW' && entry.extractionError === null &&
      entry.rows.length === expected.length && Number.isInteger(entry.pageCount) && entry.pageCount > 0,
    'EXTRACTION_COUNT_OR_STATUS_DRIFT');
    const seen = new Set();
    for (const row of entry.rows) {
      const [side, shirtNumber, name, dob, page] = row;
      const key = JSON.stringify([side, shirtNumber]);
      check(row.length === 5 && !seen.has(key) && expected.some(r => r.side === side && r.number === shirtNumber && r.name === name) &&
        validDob(dob) && Number.isInteger(page) && page >= 1 && page <= entry.pageCount, 'EXTRACTION_ROW_DRIFT');
      seen.add(key);
      currentRows.push(projection(side, shirtNumber, name, dob, page));
    }
  }
  check(observation.summary.reportFolders === observation.entries.length &&
    observation.summary.extractedSelections === currentRows.length &&
    observation.summary.reportSelections === currentRows.length + unextractedRows.length &&
    observation.summary.failedFolders === observation.entries.filter(e => e.status === 'STRICT_EXTRACTION_FAILED').length &&
    observation.summary.successfulFolders === observation.entries.filter(e => e.status !== 'STRICT_EXTRACTION_FAILED').length,
  'OBSERVATION_SUMMARY_DRIFT');
  const rosterRows = rosters.flatMap(({path, dataset}) => dataset.rows.map((row, index) => ({
    path, rowIndex: index, rowKey: rosterRowToTeamPlayer(dataset, row, index).rowKey,
    clubName: dataset.clubName, providerClubId: Number(dataset.sourceIdentifiers.club),
    shirtNumber: row[0], nameAsDisplayed: row[1], dateOfBirth: null, providerPlayerId: null,
  })));
  const rows = queue.groups.flatMap(group => group.observations.map(h => {
    const normalized = normalizeSourceName(h.name);
    const sameName = currentRows.filter(r => normalizeSourceName(r.documentName) === normalized);
    const exact = h.dateOfBirth === null ? [] : sameName.filter(r => r.dateOfBirth === h.dateOfBirth);
    return {
      sourceGroupId: group.sourceGroupId, matchLocalReference: h.matchLocalReference,
      historical: {providerMatchId: h.providerMatchId, sourceReference: h.sourceReference, date: h.date,
        providerClubId: h.providerClubId, clubAsPrinted: h.clubAsPrinted, side: h.side, shirtNumber: h.shirtNumber,
        nameAsPrinted: h.name, dateOfBirth: h.dateOfBirth, sourceRowSha256: h.sourceRowSha256,
        documentEvidence: h.documentEvidence, disposition: h.disposition},
      outcome: exact.length ? 'EXACT_NORMALIZED_NAME_AND_DOB_REVIEW_CANDIDATE' : 'NO_NAME_AND_DOB_CORROBORATION_IN_EXTRACTED_SUBSET',
      currentNameAndDobMatches: exact.map(r => ({...r, literalNameEqual: r.documentName === h.name})),
      currentSameNameDifferentDob: sameName.filter(r => r.dateOfBirth !== h.dateOfBirth),
      currentNameOnlyUnextractedMatches: unextractedRows.filter(r => normalizeSourceName(r.documentName) === normalized),
      rosterNameOnlyMatches: rosterRows.filter(r => normalizeSourceName(r.nameAsDisplayed) === normalized),
      canonicalPlayerId: null, identityApproved: false, membershipVerified: false, transferDate: null,
    };
  }));
  check(rows.length === queue.summary.queuedSelections && new Set(rows.map(r => r.matchLocalReference)).size === rows.length,
    'QUEUE_COVERAGE_DRIFT');
  const candidateRows = rows.filter(r => r.currentNameAndDobMatches.length > 0);
  return {schemaVersion: 1, status: 'HISTORICAL_CROSS_SEASON_REVIEW_CANDIDATES_NOT_IDENTITY', canImport: false,
    visualReviewPerformed: false, databaseReads: 0, databaseWrites: 0, newPlayerAllocations: 0, canonicalBindings: [],
    sourceFiles, normalization: 'NFC, trim/collapse whitespace, uppercase only; no transliteration, spelling or punctuation repair.',
    summary: {queuedSelections: rows.length, currentReportFolders: observation.entries.length,
      successfulExtractionFolders: observation.summary.successfulFolders, failedExtractionFolders: observation.summary.failedFolders,
      currentReportSelections: observation.summary.reportSelections, currentExtractedSelections: currentRows.length,
      currentUnextractedSelections: unextractedRows.length, currentRosterDatasets: rosters.length, currentRosterRows: rosterRows.length,
      nameAndDobCandidateSelections: candidateRows.length,
      canonicalUnknownCandidateSelections: candidateRows.filter(r => r.historical.disposition === 'NO_EXACT_INVENTORY_CANDIDATE').length,
      heldCanonicalCandidateSelections: candidateRows.filter(r => r.historical.disposition === 'HELD_CANONICAL_CANDIDATE').length,
      literalNameAndDobCandidateSelections: candidateRows.filter(r => r.currentNameAndDobMatches.some(m => m.literalNameEqual)).length,
      matchingCurrentObservations: candidateRows.reduce((n, r) => n + r.currentNameAndDobMatches.length, 0),
      noNameAndDobCorroborationSelections: rows.length - candidateRows.length,
      sameNameDifferentDobSelections: rows.filter(r => r.currentSameNameDifferentDob.length).length,
      nameOnlyUnextractedSelections: rows.filter(r => r.currentNameOnlyUnextractedMatches.length).length,
      rosterNameOnlyCandidateSelections: rows.filter(r => r.rosterNameOnlyMatches.length).length},
    clubs: queue.clubs.map(club => ({providerClubId: club.providerClubId, printedNames: club.printedNames,
      queuedSelections: rows.filter(r => r.historical.providerClubId === club.providerClubId).length,
      nameAndDobCandidateSelections: candidateRows.filter(r => r.historical.providerClubId === club.providerClubId).length})),
    extractionFailures: observation.entries.filter(e => e.status === 'STRICT_EXTRACTION_FAILED').map(e => ({
      folder: e.folder, sourceReference: e.sourceReference, documentPath: e.documentPath,
      documentSha256: e.documentSha256, extractionError: e.extractionError, reportSelectionCount: e.reportSelectionCount})),
    rows,
    limitations: ['Candidates compare public observations, not canonical people. Existing unresolved dispositions remain unchanged.',
      'Current DOB rows are text extraction only; this batch has no new visual identity review.',
      'Five strict-extraction failures are preserved; their report names can supply only name-only work leads.',
      'Roster name matches contain no DOB or provider player IDs and cannot approve an identity.',
      'Different source clubs or shirts do not establish transfer dates, membership intervals or season registration completeness.']};
}

export function loadCrossSeasonInputs(root = process.cwd()) {
  root = realpathSync(root);
  const files = new Map();
  const bytes = path => {
    check(typeof path === 'string' && !isAbsolute(path), 'INPUT_PATH_MUST_BE_RELATIVE');
    const resolved = realpathSync(resolve(root, path)), rel = relative(root, resolved);
    check(rel && !rel.startsWith('..') && !isAbsolute(rel), 'INPUT_PATH_OUTSIDE_WORKSPACE');
    const data = readFileSync(resolved); files.set(path, sha(data)); return data;
  };
  const json = path => JSON.parse(bytes(path).toString('utf8'));
  const queue = json(queuePath), observation = json(observationPath);
  check(observation.extractor.path === 'scripts/extract-next-selection-dobs.py', 'EXACT_STRICT_EXTRACTOR_REQUIRED');
  check(sha(bytes(observation.extractor.path)) === observation.extractor.sha256, 'STRICT_EXTRACTOR_CHANGED');
  const folders = readdirSync(resolve(root, current), {withFileTypes: true}).filter(d => d.isDirectory())
    .map(d => d.name).filter(folder => readdirSync(resolve(root, current, folder)).includes('report.json')).sort();
  check(same(folders, observation.entries.map(e => e.folder).sort()) && folders.length === 35,
    'ARCHIVED_REPORT_FOLDER_COVERAGE_DRIFT');
  const reports = {};
  for (const entry of observation.entries) {
    check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.folder) && entry.reportPath === current + entry.folder + '/report.json' &&
      entry.documentPath === current + entry.folder + '/starting-list-en.pdf', 'OBSERVATION_PATH_DRIFT');
    check(sha(bytes(entry.reportPath)) === entry.reportSha256 && sha(bytes(entry.documentPath)) === entry.documentSha256,
      'CURRENT_SOURCE_BYTES_CHANGED');
    reports[entry.folder] = json(entry.reportPath);
    const doc = reports[entry.folder].lineage.documents.filter(d => d.filename === 'starting-list-en.pdf');
    check(doc.length === 1 && doc[0].sha256 === entry.documentSha256, 'PDF_REPORT_LINEAGE_DRIFT');
  }
  const rosterFiles = readdirSync(resolve(root, current)).filter(f => f.endsWith('-players.json') || f === 'next-tero-roster-observation.json').sort();
  check(rosterFiles.length === 18, 'ROSTER_DATASET_COVERAGE_DRIFT');
  const rosters = rosterFiles.map(file => ({path: current + file, dataset: json(current + file)}));
  check(rosters.every(r => r.dataset.sourceIdentifiers.tournament === '226' &&
    !r.dataset.columns.some(c => /dob|birth|player.?id/i.test(c))), 'ROSTER_SCOPE_OR_COLUMN_DRIFT');
  return {queue, observation, reports, rosters,
    sourceFiles: [...files].map(([path, sha256]) => ({path, sha256})).sort((a, b) => a.path.localeCompare(b.path))};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = compareHistoricalSelections(loadCrossSeasonInputs());
  console.log(JSON.stringify(process.argv.includes('--summary') ? {...result, sourceFiles: undefined, rows: undefined} : result, null, 2));
}
