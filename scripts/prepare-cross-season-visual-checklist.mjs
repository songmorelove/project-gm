// Reviewer preparation only. Prints a checklist; never records a visual or identity decision.
import {readFileSync, realpathSync} from 'node:fs';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const base = 'data-staging/thai-league-2/2025-26/';
export const previewPath = base + 'edition-208-cross-season-candidates-preview-20261010.json';
const historicalPath = base + 'edition-208-identity-dry-run-batch02.json';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const check = (ok, message) => { if (!ok) throw Error(message); };
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const pageKey = m => `${m.documentPath}#${m.page}`;

export function selectReviewPages(rows) {
  const candidates = rows.filter(r => r.currentNameAndDobMatches.length > 0);
  check(new Set(candidates.map(r => r.matchLocalReference)).size === candidates.length, 'DUPLICATE_CANDIDATE_REFERENCE');
  const pages = new Map();
  for (const candidate of candidates) for (const match of candidate.currentNameAndDobMatches) {
    const key = pageKey(match);
    if (!pages.has(key)) pages.set(key, {key, documentPath: match.documentPath, documentSha256: match.documentSha256,
      page: match.page, folder: match.folder, candidateIds: new Set()});
    check(pages.get(key).documentSha256 === match.documentSha256, 'PAGE_SOURCE_HASH_CONFLICT');
    pages.get(key).candidateIds.add(candidate.matchLocalReference);
  }
  const uncovered = new Set(candidates.map(r => r.matchLocalReference)), selected = [];
  while (uncovered.size) {
    const next = [...pages.values()].map(p => ({...p, assignedCandidateIds: [...p.candidateIds].filter(id => uncovered.has(id)).sort(order)}))
      .sort((a, b) => b.assignedCandidateIds.length - a.assignedCandidateIds.length || order(a.key, b.key))[0];
    check(next?.assignedCandidateIds.length > 0, 'UNCOVERED_CANDIDATE');
    selected.push({...next, candidateIds: [...next.candidateIds].sort(order)});
    for (const id of next.assignedCandidateIds) uncovered.delete(id);
  }
  return {candidates: [...candidates].sort((a, b) => order(a.matchLocalReference, b.matchLocalReference)), selected,
    availablePages: pages.size};
}

export function buildVisualChecklist({preview, reports, historicalMatches, sourceFiles, extractedPages = []}) {
  check(preview.status === 'HISTORICAL_CROSS_SEASON_REVIEW_CANDIDATES_NOT_IDENTITY' &&
    preview.canImport === false && preview.visualReviewPerformed === false && preview.canonicalBindings.length === 0,
  'UNREVIEWED_CANDIDATE_PREVIEW_REQUIRED');
  const {candidates, selected, availablePages} = selectReviewPages(preview.rows);
  check(candidates.length === preview.summary.nameAndDobCandidateSelections, 'CANDIDATE_COUNT_DRIFT');
  const pages = selected.map((selection, index) => {
    const report = reports[selection.folder];
    check(report?.season === '2026/27' && report.tournament === 226, 'CURRENT_REPORT_CONTEXT_REQUIRED');
    const extracted = extractedPages.find(p => p.documentPath === selection.documentPath && p.page === selection.page);
    return {...selection, reviewOrder: index + 1,
      context: {sourceReference: ['thaileague', report.season, report.tournament, report.sourceMatchNumber],
        sourceMatchNumber: report.sourceMatchNumber, date: report.date, kickoffAsRecorded: report.kickoff,
        home: report.home, away: report.away, venue: report.venue},
      pageContextStatus: 'ARCHIVED_REPORT_CONTEXT_FOR_VISUAL_CONFIRMATION',
      headerContextPage: 1, extractedTableCount: extracted?.tableCount ?? null,
      reviewStatus: 'NOT_REVIEWED', visualReviewPerformed: false};
  });
  const rows = candidates.map(candidate => {
    const selectedPage = pages.find(p => p.assignedCandidateIds.includes(candidate.matchLocalReference));
    const match = candidate.currentNameAndDobMatches.find(m => pageKey(m) === selectedPage.key);
    check(match && match.dateOfBirth === candidate.historical.dateOfBirth, 'SELECTED_OBSERVATION_DRIFT');
    const historic = historicalMatches.find(m => m.providerMatchId === candidate.historical.providerMatchId);
    check(historic && historic.sourceReference === candidate.historical.sourceReference && historic.season === '2025/26' &&
      historic.tournamentId === 208 && historic.date === candidate.historical.date, 'HISTORICAL_CONTEXT_DRIFT');
    const extracted = extractedPages.find(p => p.documentPath === match.documentPath && p.page === match.page);
    const hits = extracted?.rows.filter(r => r.shirtNumber === match.shirtNumber && r.name === match.documentName &&
      r.dateOfBirth === match.dateOfBirth && r.teamAsPrinted.toUpperCase() === match.clubAsReported.toUpperCase()) ?? [];
    const coordinate = hits.length === 1 ? hits[0] : null;
    return {matchLocalReference: candidate.matchLocalReference, sourceGroupId: candidate.sourceGroupId,
      reviewOrder: selectedPage.reviewOrder, reviewStatus: 'NOT_REVIEWED', visualReviewPerformed: false,
      historical: {...candidate.historical, documentPath: base + candidate.historical.documentEvidence.filename,
        context: {sourceMatchNumber: historic.sourceMatchNumber, date: historic.date,
          home: historic.clubs.home.printedName, away: historic.clubs.away.printedName}},
      selectedCurrent: {...match, context: selectedPage.context,
        coordinateStatus: coordinate ? 'EXTRACTED_TABLE_ROW_REQUIRES_VISUAL_CONFIRMATION' : 'TABLE_ROW_NOT_UNIQUELY_EXTRACTED',
        table: coordinate?.table ?? null, row: coordinate?.row ?? null,
        rawNameAsExtracted: coordinate?.rawName ?? null, dobAsExtracted: coordinate?.dobRaw ?? null,
        teamAsExtracted: coordinate?.teamAsPrinted ?? null, coordinateCandidateCount: hits.length},
      canonicalPlayerId: null, identityApproved: false, membershipVerified: false, transferDate: null};
  }).sort((a, b) => a.reviewOrder - b.reviewOrder || order(a.selectedCurrent.side, b.selectedCurrent.side) ||
    (a.selectedCurrent.table ?? 999) - (b.selectedCurrent.table ?? 999) ||
    (a.selectedCurrent.row ?? 999) - (b.selectedCurrent.row ?? 999) || order(a.matchLocalReference, b.matchLocalReference));
  const contextPages = pages.filter(p => p.page !== 1 && !pages.some(other => other.documentPath === p.documentPath && other.page === 1))
    .map(p => ({documentPath: p.documentPath, documentSha256: p.documentSha256, page: 1,
      context: p.context, reason: 'MATCH_HEADER_CONTEXT_FOR_SELECTED_CONTINUATION_PAGE', reviewStatus: 'NOT_REVIEWED'}));
  return {schemaVersion: 1, status: 'CROSS_SEASON_VISUAL_CHECKLIST_PREPARATION_ONLY',
    canImport: false, visualReviewPerformed: false, identityApproved: false, canonicalBindings: [],
    databaseReads: 0, databaseWrites: 0, sourceFiles,
    selectionMethod: 'Greedy maximum uncovered candidate coverage; ties use ascending PDF path and page. First selected page assigns one observation per candidate. This is a compact cover, not a minimum-cover claim.',
    summary: {candidateSelections: candidates.length, availableCurrentPages: availablePages,
      selectedCurrentPages: pages.length, additionalCurrentContextPages: contextPages.length,
      assignedCandidateRows: rows.length, currentRowsWithExtractedCoordinates: rows.filter(r => r.selectedCurrent.table !== null).length,
      currentRowsWithoutExtractedCoordinates: rows.filter(r => r.selectedCurrent.table === null).length,
      reviewedRows: 0, approvedIdentities: 0},
    currentPages: pages, currentContextPages: contextPages, rows,
    reviewerChecks: ['Confirm the full page header: date, printed match number, home and away clubs.',
      'Compare each historical and selected current row: side, shirt, full name and DOB; preserve any spelling or symbol discrepancy.',
      'Use table/row coordinates as extraction aids only; inspect the actual page and retain both rows of same-DOB collisions.',
      'Record visual findings in a separate reviewed artifact; this preparation file grants no identity, membership or publication approval.']};
}

export function loadChecklistInputs(root = process.cwd()) {
  root = realpathSync(root);
  const files = new Map();
  const bytes = path => {
    check(typeof path === 'string' && !isAbsolute(path), 'RELATIVE_SOURCE_PATH_REQUIRED');
    const full = realpathSync(resolve(root, path)), rel = relative(root, full);
    check(rel && !rel.startsWith('..') && !isAbsolute(rel), 'SOURCE_OUTSIDE_WORKSPACE');
    const value = readFileSync(full); files.set(path, sha(value)); return value;
  };
  const preview = JSON.parse(bytes(previewPath)), historical = JSON.parse(bytes(historicalPath));
  for (const source of preview.sourceFiles) check(sha(bytes(source.path)) === source.sha256, 'PINNED_PREVIEW_SOURCE_CHANGED');
  const {candidates, selected} = selectReviewPages(preview.rows), reports = {};
  for (const page of selected) {
    check(/^data-staging\/thai-league-2\/2026-27\/[a-z0-9-]+\/starting-list-en\.pdf$/.test(page.documentPath) &&
      sha(bytes(page.documentPath)) === page.documentSha256, 'CURRENT_PDF_HASH_OR_PATH_DRIFT');
    reports[page.folder] = JSON.parse(bytes(`data-staging/thai-league-2/2026-27/${page.folder}/report.json`));
  }
  for (const row of candidates) check(sha(bytes(base + row.historical.documentEvidence.filename)) === row.historical.documentEvidence.sha256,
    'HISTORICAL_PDF_HASH_DRIFT');
  return {root, preview, reports, historicalMatches: historical.matches,
    sourceFiles: [...files].map(([path, sha256]) => ({path, sha256})).sort((a, b) => order(a.path, b.path))};
}

// Existing PDF bytes only. Coordinates are extracted, never visually reviewed.
export function extractSelectedPageCoordinates(inputs, python = 'python') {
  const {selected} = selectReviewPages(inputs.preview.rows);
  const code = `import json,sys,re,hashlib
from pathlib import Path
from datetime import datetime
import pdfplumber
result=[]
for item in json.load(sys.stdin):
 p=Path(item['documentPath'])
 assert hashlib.sha256(p.read_bytes()).hexdigest()==item['documentSha256']
 with pdfplumber.open(p) as pdf:
  tables=pdf.pages[item['page']-1].extract_tables();rows=[]
  for ti,table in enumerate(tables,1):
   team=' '.join((table[0][0] or '').split())
   for ri,row in enumerate(table,1):
    if len(row)!=12 or not re.fullmatch(r'[0-9]+',(row[0] or '').strip()):continue
    raw=' '.join((row[1] or '').split());dob=' '.join((row[4] or '').split())
    name=re.sub(r'(?:\\s+(?:\\(C\\)|GK|F|A|S|U21|U23))+$','',raw)
    try: iso=datetime.strptime(dob,'%d-%m-%Y').date().isoformat()
    except ValueError: continue
    rows.append({'table':ti,'row':ri,'teamAsPrinted':team,'shirtNumber':int(row[0]),'rawName':raw,'name':name,'dobRaw':dob,'dateOfBirth':iso})
  result.append({'documentPath':item['documentPath'],'page':item['page'],'tableCount':len(tables),'rows':rows})
 assert hashlib.sha256(p.read_bytes()).hexdigest()==item['documentSha256']
print(json.dumps(result,ensure_ascii=True))`;
  const run = spawnSync(python, ['-B', '-c', code], {cwd: inputs.root, input: JSON.stringify(selected),
    encoding: 'utf8', maxBuffer: 5_000_000, timeout: 60_000});
  check(run.status === 0, `COORDINATE_EXTRACTION_FAILED: ${run.stderr || run.error?.message || run.status}`);
  return JSON.parse(run.stdout);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const inputs = loadChecklistInputs();
  const pyIndex = process.argv.indexOf('--python');
  const extractedPages = process.argv.includes('--without-coordinates') ? [] :
    extractSelectedPageCoordinates(inputs, pyIndex >= 0 ? process.argv[pyIndex + 1] : 'python');
  const result = buildVisualChecklist({...inputs, extractedPages});
  console.log(JSON.stringify(process.argv.includes('--summary') ? {...result, sourceFiles: undefined, rows: undefined} : result, null, 2));
}
