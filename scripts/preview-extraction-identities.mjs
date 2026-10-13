// Offline adapter into the existing identity/fixture/import preview contracts.
// No DB client, network, identity allocation, environment reads or file writes.
import {readFileSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {basename, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {reviewPlayerObservations} from '../application/player-identity-review.mjs';
import {reportScope, validatePostMatch} from '../application/post-match-revisions.mjs';
import {previewFixtureCrosswalk} from '../application/fixture-crosswalk-preview.mjs';
import {previewPerformanceImport} from '../application/post-match-import-preview.mjs';
import {auditEditionInventory} from './audit-edition-inventory.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const same = (a, b) => fingerprint(a) === fingerprint(b);
const requireThat = (ok, code) => { if (!ok) throw Error(code); };
const positive = n => Number.isSafeInteger(n) && n > 0;
const text = s => typeof s === 'string' && s.trim().length > 0;
const date = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const hash = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);

export function parsePrintedBirthDate(raw) {
  if (typeof raw !== 'string' || !/^\d{2}-\d{2}-\d{4}$/.test(raw)) return null;
  const [day, month, year] = raw.split('-');
  const result = `${year}-${month}-${day}`;
  return date(result) ? result : null;
}

export function adaptExtractionReport(match, context) {
  requireThat(match?.extractionChecksPassed === true && Array.isArray(match.issues) && match.issues.length === 0 &&
    ['unresolvedObservations', 'unsupportedEventObservations', 'shootoutObservations', 'identityBindings'].every(k =>
      Array.isArray(match[k]) && match[k].length === 0) && match.canImport === false &&
    match.header?.score?.shootout === null, 'EXTRACTION_NOT_READY_FOR_IDENTITY_REVIEW');
  requireThat(context && context.tournamentId === match.tournamentId && context.seasonLabel === match.seasonLabel &&
    context.sourceMatchNumber === match.header.sourceMatchNumber && context.date === match.header.date &&
    text(context.printedHomeTeam) && text(context.printedAwayTeam), 'EXTRACTION_CONTEXT_MISMATCH');
  const report = {
    season: match.seasonLabel, tournament: match.tournamentId, providerMatchId: match.providerMatchId,
    sourceMatchNumber: match.header.sourceMatchNumber, date: match.header.date,
    kickoffAsPrinted: match.header.kickoffAsPrinted, venueAsPrinted: match.header.venueAsPrinted,
    home: context.printedHomeTeam, away: context.printedAwayTeam,
    homeScore: match.header.score.home, awayScore: match.header.score.away,
    lineups: structuredClone(match.lineups),
    events: match.inPlayCandidateEvents.map(e => e.type === 'substitution'
      ? {...structuredClone(e), player: e.playerIn, out: e.playerOut}
      : structuredClone(e)),
    canImport: false,
  };
  requireThat(validatePostMatch(report).length === 0, 'ADAPTED_REPORT_REJECTED');
  return report;
}

// Pure builder over verified extraction output. Disk callers must use the
// loader below: hashes alone cannot certify a manually edited candidate.
export function buildExtractionIdentityReview({candidate, ledger, inventory, canonicalObservation, matchIds}) {
  requireThat(candidate?.schemaVersion === 1 && candidate.status === 'OFFLINE_EXTRACTION_REVIEW' &&
    candidate.canImport === false && candidate.allScopeComplete === false && text(candidate.reviewId) &&
    Array.isArray(candidate.matches) && candidate.matches.length > 0, 'INVALID_EXTRACTION_CANDIDATE');
  requireThat(auditEditionInventory(inventory).integrityOk && ledger?.canImport === false &&
    Array.isArray(ledger.entries) && ledger.tournamentId === inventory.tournamentId &&
    ledger.seasonLabel === inventory.seasonLabel, 'INVALID_SOURCE_INVENTORY');
  requireThat(Array.isArray(matchIds) && matchIds.length > 0 && matchIds.every(positive) &&
    new Set(matchIds).size === matchIds.length && new Set(candidate.matches.map(m => m.providerMatchId)).size ===
    candidate.matches.length, 'INVALID_OR_DUPLICATE_MATCH_SCOPE');
  requireThat(canonicalObservation?.status === 'READ_ONLY_CANONICAL_PLAYER_OBSERVATION' &&
    canonicalObservation.canImport === false && date(canonicalObservation.observedOn) &&
    Array.isArray(canonicalObservation.rows) && hash(canonicalObservation.fingerprint) &&
    fingerprint(canonicalObservation.rows) === canonicalObservation.fingerprint, 'CANONICAL_OBSERVATION_DRIFT');
  const people = canonicalObservation.rows;
  requireThat(new Set(people.map(p => p.id)).size === people.length && people.every(p =>
    /^PLY_\d{6}$/.test(p.id ?? '') && text(p.name) && (p.full_name === null || text(p.full_name)) &&
    (p.date_of_birth === null || date(p.date_of_birth))), 'INVALID_PERSON_REFERENCE');
  const sourceRows = inventory.pages.flatMap(p => p.rows.map(row =>
    Object.fromEntries(inventory.columns.map((key, i) => [key, row[i]]))));
  const results = new Set(inventory.resultsFilter.pages.flatMap(p => p.ids));
  const allRows = [], matches = [], sourceReferences = new Set();
  for (const providerMatchId of matchIds) {
    const match = candidate.matches.find(m => m.providerMatchId === providerMatchId);
    requireThat(match && match.tournamentId === inventory.tournamentId && match.seasonLabel === inventory.seasonLabel,
      'MATCH_NOT_IN_EXTRACTION_EDITION');
    const source = sourceRows.find(r => r.id === providerMatchId);
    requireThat(source && results.has(providerMatchId), 'MATCH_NOT_IN_RESULTS_INVENTORY');
    const pair = ['starting_list', 'match_report'].map(kind => {
      const entries = ledger.entries.filter(e => e.providerMatchId === providerMatchId && e.kind === kind && e.language === 'en');
      requireThat(entries.length === 1 && entries[0].status === 'available', 'ARCHIVED_PAIR_REQUIRED');
      const attempt = entries[0].attempts?.at(-1), context = attempt?.contextReview;
      requireThat(attempt?.outcome === 'available' && attempt.archive && context &&
        context.tournamentId === inventory.tournamentId && context.seasonLabel === inventory.seasonLabel &&
        context.sourceMatchNumber === source.match_no && context.date === source.start_date &&
        context.homeTournamentTeamId === source.home_team && context.awayTournamentTeamId === source.away_team,
        'PROVIDER_MATCH_CONTEXT_DRIFT');
      const docs = match.documents.filter(d => d.kind === kind);
      requireThat(docs.length === 1 && same(docs[0], {kind, ...attempt.archive}), 'CANDIDATE_DOCUMENT_DRIFT');
      return context;
    });
    requireThat(['printedHomeTeam', 'printedAwayTeam'].every(k => pair[0][k] === pair[1][k]), 'PAIR_TEAM_LABEL_DRIFT');
    const report = adaptExtractionReport(match, pair[1]), reference = reportScope(report);
    requireThat(!sourceReferences.has(reference), 'DUPLICATE_PRINTED_REPORT_SCOPE');
    sourceReferences.add(reference);
    const clubs = Object.fromEntries(['home', 'away'].map(side => {
      const participant = inventory.participants.find(p => p.id === source[side + '_team']);
      requireThat(participant && positive(participant.club_id), 'PROVIDER_PARTICIPANT_MISSING');
      return [side, {tournamentTeamId: participant.id, providerClubId: participant.club_id,
        providerName: participant.name_en, printedName: report[side], canonicalClubId: null}];
    }));
    const selections = ['home', 'away'].flatMap(side => report.lineups[side].map(p => ({side, ...p})));
    const observationRows = selections.map(p => [p.side, p.number, p.name, parsePrintedBirthDate(p.dobRaw), p.page]);
    const screening = reviewPlayerObservations({rows: observationRows}, people);
    const starting = match.documents.find(d => d.kind === 'starting_list');
    const rows = screening.map((r, i) => ({...r, sourceReference: reference, providerMatchId,
      candidates: r.candidates.map(c => {
        const person = people.find(p => p.id === c.playerId);
        return {...c, referenceName: person.name, referenceFullName: person.full_name,
          referenceDateOfBirth: person.date_of_birth, referenceRecordFingerprint: fingerprint(person)};
      }),
      matchLocalReference: JSON.stringify([reference, r.side, r.shirtNumber]),
      starter: selections[i].starter, captainAsPrinted: selections[i].captain,
      providerClubId: clubs[r.side].providerClubId, tournamentTeamId: clubs[r.side].tournamentTeamId,
      dobRaw: selections[i].dobRaw,
      dobStatus: r.dateOfBirth === null ? 'UNREADABLE_OR_MISSING' : 'PARSED_DATE_REQUIRES_IDENTITY_REVIEW',
      documentEvidence: {filename: starting.filename, sha256: starting.sha256,
        page: selections[i].page, table: selections[i].table, row: selections[i].row,
        rawName: selections[i].rawName, jerseyName: selections[i].jerseyName},
      canonicalPlayerId: null, membershipVerified: false, canImport: false}));
    allRows.push(...rows);
    // No invented edition/club/player/fixture mappings to make a dry-run green.
    const fixtureReview = previewFixtureCrosswalk(report, {});
    const importPreview = previewPerformanceImport(report, {fixture: null, bindings: [], knownPlayerIds: [],
      reviewReference: candidate.reviewId});
    requireThat(fixtureReview.fixture === null && importPreview.status === 'BLOCKED' &&
      importPreview.rows.length === 0 && importPreview.writesPerformed === 0 && importPreview.unresolved.length === rows.length,
      'UNEXPECTED_IMPORT_AUTHORITY');
    matches.push({providerMatchId, sourceReference: reference, sourceMatchNumber: source.match_no,
      tournamentId: inventory.tournamentId, season: inventory.seasonLabel, stageId: source.stage_id,
      matchDayId: source.match_day_id, matchDayAsPrinted: source.match_day_name, date: source.start_date,
      rawSourceStatus: source.match_status, score: structuredClone(match.header.score), clubs,
      canonicalEditionId: null, canonicalEventId: null, reportFingerprint: fingerprint(report),
      documents: structuredClone(match.documents), selectionCount: rows.length,
      starterCount: selections.filter(p => p.starter).length, candidateEventCount: report.events.length,
      substitutions: report.events.filter(e => e.type === 'substitution').length,
      selectionsWithPersonCandidates: rows.filter(r => r.candidates.length).length,
      fixtureReview, importPreview, canImport: false});
  }
  const result = {schemaVersion: 1, status: 'EXTRACTION_IDENTITY_REVIEW_NOT_APPROVAL', canImport: false,
    allScopeComplete: false, writesPerformed: 0, newPlayerAllocations: 0, canonicalBindings: [],
    extractionReviewId: candidate.reviewId, extractionReviewSha256: candidate.reviewSha256,
    referenceInventory: {status: canonicalObservation.status, observedOn: canonicalObservation.observedOn,
      fingerprint: canonicalObservation.fingerprint, rows: people.length, freshDatabaseRead: false,
      historicalMembershipCoverage: null, exhaustivePersonInventory: false},
    summary: {matches: matches.length, selections: allRows.length, starters: allRows.filter(r => r.starter).length,
      bench: allRows.filter(r => !r.starter).length, candidateEvents: matches.reduce((n, m) => n + m.candidateEventCount, 0),
      substitutions: matches.reduce((n, m) => n + m.substitutions, 0),
      selectionsWithPersonCandidates: allRows.filter(r => r.candidates.length).length,
      selectionsWithoutPersonCandidates: allRows.filter(r => !r.candidates.length).length,
      unknownBirthDates: allRows.filter(r => r.dateOfBirth === null).length,
      canonicalLinkedSelections: 0, unresolvedSelections: allRows.length, importRows: 0},
    heldExtractionMatches: candidate.matches.filter(m => m.extractionChecksPassed !== true)
      .map(m => ({providerMatchId: m.providerMatchId, issues: structuredClone(m.issues)})),
    matches, rows: allRows,
    limitations: ['Dated local person snapshot only, not a fresh or exhaustive database inventory.',
      'Name/DOB equality suggests review candidates only; no aliases, transfers, memberships or IDs inferred.',
      'No match-local PDF jersey or provider tournament-team ID is treated as a canonical identity.',
      'Printed DOB parsing is not independent identity corroboration; original date/name/coordinates retained.',
      'Existing fixture/import dry-run contracts run with no approved mappings and must stay blocked.',
      'Source row order/minuteRaw retained; minutes, assists and formation are not derived.']};
  return {...result, evidenceFingerprint: fingerprint({candidate, ledger, inventory, canonicalObservation, matchIds})};
}

export function loadExtractionIdentityReview({candidatePath, ledgerPath, inventoryPath, reviewPath,
  canonicalPath, matchIds, python}, run = spawnSync) {
  requireThat(text(python), 'EXPLICIT_PYTHON_EXECUTABLE_REQUIRED');
  const paths = Object.fromEntries(Object.entries({candidate: candidatePath, ledger: ledgerPath,
    inventory: inventoryPath, review: reviewPath, canonical: canonicalPath})
    .map(([key, path]) => [key, realpathSync(resolve(path))]));
  const bytes = Object.fromEntries(Object.entries(paths).map(([key, path]) => [key, readFileSync(path)]));
  const input = Object.fromEntries(Object.entries(bytes).map(([key, value]) => [key, JSON.parse(value.toString('utf8'))]));
  requireThat(input.candidate.reviewSha256 === sha(bytes.review) && input.candidate.ledgerSha256 === sha(bytes.ledger) &&
    input.candidate.inventorySha256 === sha(bytes.inventory), 'EXTRACTION_SOURCE_BYTES_MISMATCH');
  const extractor = fileURLToPath(new URL('./extract-report-compatibility.py', import.meta.url));
  const fresh = run(python, ['-B', extractor, '--ledger', paths.ledger, '--inventory', paths.inventory, '--review', paths.review],
    {encoding: 'utf8', timeout: 120000, maxBuffer: 32 * 1024 * 1024, windowsHide: true, shell: false});
  requireThat(!fresh.error && fresh.status === 0, 'FRESH_EXTRACTION_FAILED');
  requireThat(same(JSON.parse(fresh.stdout), input.candidate), 'CANDIDATE_REGENERATION_MISMATCH');
  requireThat(Object.entries(paths).every(([key, path]) => sha(readFileSync(path)) === sha(bytes[key])),
    'REVIEW_INPUT_CHANGED_DURING_EXTRACTION');
  const result = buildExtractionIdentityReview({...input, canonicalObservation: input.canonical, matchIds});
  return {...result, inputFiles: Object.fromEntries(Object.entries(bytes).map(([key, value]) =>
    [key, {filename: basename(paths[key]), sha256: sha(value)}]))};
}

export function summarizeExtractionIdentityReview(result) {
  return {...result, rows: undefined, matches: result.matches.map(m => ({...m,
    importPreview: {...m.importPreview, unresolved: undefined, unresolvedCount: m.importPreview.unresolved.length}}))};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), options = {}, keys = {candidate: 'candidatePath', ledger: 'ledgerPath',
      inventory: 'inventoryPath', review: 'reviewPath', canonical: 'canonicalPath', python: 'python', matches: 'matchIds'};
    let summary = false;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--summary' && !summary) { summary = true; continue; }
      const key = keys[args[i].replace(/^--/, '')];
      requireThat(args[i].startsWith('--') && key && !Object.hasOwn(options, key) && text(args[i + 1]) &&
        !args[i + 1].startsWith('--'), 'INVALID_CLI_ARGUMENTS');
      options[key] = args[++i];
    }
    requireThat(Object.values(keys).every(key => Object.hasOwn(options, key)) &&
      /^\d+(,\d+)*$/.test(options.matchIds), 'EXPLICIT_REVIEW_PATHS_AND_MATCH_IDS_REQUIRED');
    options.matchIds = options.matchIds.split(',').map(Number);
    const result = loadExtractionIdentityReview(options);
    console.log(JSON.stringify(summary ? summarizeExtractionIdentityReview(result) : result, null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'EXTRACTION_IDENTITY_REVIEW_FAILED');
    process.exitCode = 1;
  }
}
