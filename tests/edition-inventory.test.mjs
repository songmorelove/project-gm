import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {auditEditionInventory, inventoryColumns} from '../scripts/audit-edition-inventory.mjs';

// These helpers create synthetic test fixtures, never publication evidence.
const url = (page, results = false) => `https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=999&only_valid_match=true&page=${page}${results ? '&match_status=results' : ''}`;
const row = (id, patch = {}) => {
  const record = {id, tournament_id: 999, stage_id: 900, match_day_id: 90, match_day_name: 'Synthetic matchday',
    match_no: id, start_date: '2025-09-01', home_team: 10, away_team: 11, match_status: 2, is_cancel: false, is_ca_approve: true, ...patch};
  return inventoryColumns.map(name => record[name]);
};
const fixture = () => ({schemaVersion: 1, tournamentId: 999, scope: {onlyValidMatch: true}, columns: [...inventoryColumns],
  observationId: 'SYNTHETIC_TEST_ONLY', observedOn: '2026-10-09', recordedAt: '2026-10-09T02:48:28Z',
  participantSource: 'https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=999',
  participants: [{id: 10, club_id: 100, name_en: 'Synthetic A'}, {id: 11, club_id: 101, name_en: 'Synthetic B'}, {id: 12, club_id: 102, name_en: 'Synthetic unused'}],
  stages: [{id: 900, name_en: 'Synthetic stage'}, {id: 901, name_en: 'Synthetic second stage'}],
  pages: [
    {url: url(1), count: 3, previous: null, next: url(2), rows: [row(1), row(2, {match_no: null, match_status: 0, is_ca_approve: false})]},
    {url: url(2), count: 3, previous: url(1), next: null, rows: [row(3, {stage_id: 901, home_team: 11, away_team: 10})]},
  ], resultsFilter: {complete: true, pages: [{url: url(1, true), count: 2, previous: null, next: null, ids: [3, 1]}]},
});
const fails = (mutate, code) => {
  const data = fixture(); mutate(data); const result = auditEditionInventory(data);
  assert.equal(result.integrityOk, false); assert.equal(result.inventoryCompleteWithinFilter, false);
  assert.ok(result.issues.some(issue => issue.code === code), `${code}: ${JSON.stringify(result.issues)}`);
};

test('complete synthetic pages reconcile IDs while preserving unknown wider coverage', () => {
  const result = auditEditionInventory(fixture());
  assert.equal(result.integrityOk, true); assert.equal(result.inventoryCompleteWithinFilter, true);
  assert.deepEqual(result.issues, []); assert.equal(result.counts.uniqueMatchIds, 3);
  assert.equal(result.canImport, false); assert.equal(result.allScopeComplete, false);
  for (const field of ['registrationsComplete', 'reportAvailabilityComplete', 'statusSemanticsVerified']) assert.equal(result[field], null);
  assert.deepEqual(result.participantsWithoutObservedMatches, [12]);
  assert.deepEqual(result.resultsFilter.inventoryIdsOutsideResults, [2]);
  assert.deepEqual(result.resultsFilter.rawCode2Comparison.rawCode2IdsOutsideResults, []);
});

test('same directed pair retains distinct provider rows without inferring replacement', () => {
  const result = auditEditionInventory(fixture());
  assert.equal(result.repeatedDirectedPairs.length, 1);
  assert.deepEqual(result.repeatedDirectedPairs[0].matches.map(match => match.id), [1, 2]);
  assert.equal(result.repeatedDirectedPairs[0].matches[1].match_no, null);
  assert.deepEqual(result.stageSummaries[0].rawStates, [
    {matchStatus: 0, isCancel: false, isCaApprove: false, count: 1},
    {matchStatus: 2, isCancel: false, isCaApprove: true, count: 1},
  ]);
  assert.deepEqual(result.perStageParticipants.find(team => team.stageId === 900 && team.tournamentTeamId === 10),
    {stageId: 900, tournamentTeamId: 10, providerClubId: 100, name: 'Synthetic A', home: 2, away: 0,
      homeRawStatuses: {'0': 1, '2': 1}, awayRawStatuses: {}});
});

test('missing pages, nonterminal responses and broken previous links fail closed', () => {
  fails(data => data.pages.pop(), 'NONTERMINAL_LAST_PAGE');
  fails(data => { data.pages[1].next = url(3); }, 'NONTERMINAL_LAST_PAGE');
  fails(data => { data.pages[1].previous = null; }, 'PAGE_CHAIN_MISMATCH');
  fails(data => { data.pages[0].previous = url(1); }, 'NONINITIAL_FIRST_PAGE');
});

test('count drift, dropped rows, repeated pages and loops are detected', () => {
  fails(data => { data.pages[1].count = 4; }, 'PAGE_COUNT_DRIFT');
  fails(data => { data.pages[0].rows.pop(); }, 'COUNT_ROW_MISMATCH');
  fails(data => { data.pages[1].url = url(1); }, 'DUPLICATE_PAGE_URL');
  fails(data => { data.pages[0].next = url(1); }, 'PAGE_CHAIN_MISMATCH');
  fails(data => { data.pages[1].rows = []; }, 'EMPTY_PAGINATED_PAGE');
});

test('cross-page duplicate IDs and conflicting records never become complete inventory', () => {
  fails(data => { data.pages[1].rows = [row(1)]; }, 'DUPLICATE_MATCH_ID');
  fails(data => { data.pages[1].rows = [row(1, {start_date: '2025-10-01'})]; }, 'CONFLICTING_MATCH_ID');
});

test('wrong source, edition, active filter and unreviewed parameters fail', () => {
  fails(data => { data.pages[0].url = url(1).replace('https://competition.tl.prod.c0d1um.io', 'https://example.test'); }, 'UNEXPECTED_PAGE_SOURCE');
  fails(data => { data.pages[0].url = url(1).replace('tournament=999', 'tournament=208'); }, 'PAGE_EDITION_OR_SCOPE_MISMATCH');
  fails(data => { data.pages[0].url += '&stage=900'; }, 'UNEXPECTED_PAGE_FILTER');
  fails(data => { data.pages[0].url += '&match_status=results'; }, 'UNEXPECTED_PAGE_FILTER');
  fails(data => { data.pages[0].url += '&unknown_filter=1'; }, 'UNREVIEWED_QUERY_PARAMETERS');
  fails(data => { data.pages[0].url += '&tournament=999'; }, 'UNREVIEWED_QUERY_PARAMETERS');
  fails(data => { data.pages[1].url += '&show_have_photo_field=true'; }, 'PAGE_QUERY_DRIFT');
});

test('equivalent empty filters and parameter order preserve pagination identity', () => {
  const data = fixture();
  data.pages[0].next = url(2) + '&stage=&match_day=&tournament_team=&match_status=';
  data.pages[1].previous = url(1).replace('?tournament=999&only_valid_match=true&page=1', '?page=1&only_valid_match=true&tournament=999');
  assert.equal(auditEditionInventory(data).integrityOk, true);
});

test('participant provenance must identify the reviewed provider and edition without hidden filters', () => {
  fails(data => { data.participantSource = data.participantSource.replace('tournament=999', 'tournament=208'); }, 'INVALID_PARTICIPANT_SOURCE');
  fails(data => { data.participantSource = data.participantSource.replace('competition.tl.prod.c0d1um.io', 'example.test'); }, 'INVALID_PARTICIPANT_SOURCE');
  fails(data => { data.participantSource += '&stage=900'; }, 'INVALID_PARTICIPANT_SOURCE');
  fails(data => { data.participantSource += '&tournament=999'; }, 'INVALID_PARTICIPANT_SOURCE');
  fails(data => { delete data.participantSource; }, 'INVALID_PARTICIPANT_SOURCE');
});

test('dated capture metadata and declared scope fail closed when malformed or unsupported', () => {
  fails(data => { data.scope.stage = 900; }, 'INVALID_FILTER_SCOPE');
  fails(data => { data.scope.matchStatus = 'results'; }, 'INVALID_FILTER_SCOPE');
  fails(data => { data.observationId = ''; }, 'INVALID_OBSERVATION_ID');
  for (const value of [undefined, '2035-13-40', '2026-02-30'])
    fails(data => { data.observedOn = value; }, 'INVALID_OBSERVATION_DATE');
  for (const value of [undefined, 'not a date', '2026-02-30T00:00:00Z', '2026-10-09T24:00:00Z'])
    fails(data => { data.recordedAt = value; }, 'INVALID_RECORDING_TIMESTAMP');
});

test('unreviewed display flag values or cross-traversal query differences are not silently reconciled', () => {
  const addFlag = (pages, value) => {
    for (const page of pages) for (const key of ['url', 'previous', 'next']) if (page[key] !== null) page[key] += `&show_have_photo_field=${value}`;
  };
  fails(data => { addFlag(data.pages, 'unknown'); }, 'UNREVIEWED_QUERY_PARAMETERS');
  fails(data => { addFlag(data.pages, 'true'); }, 'RESULTS_SCOPE_MISMATCH');
  const data = fixture(); addFlag(data.pages, 'true'); addFlag(data.resultsFilter.pages, 'true');
  assert.equal(auditEditionInventory(data).integrityOk, true);
});

test('invalid schema, row shape and raw field types fail without coercion', () => {
  fails(data => { data.schemaVersion = 2; }, 'INVALID_SCHEMA_VERSION');
  fails(data => { data.columns[1] = 'id'; }, 'INVALID_COLUMNS');
  fails(data => { data.pages[0].rows[0].pop(); }, 'INVALID_ROW_SHAPE');
  for (const patch of [{id: '1'}, {match_status: '2'}, {is_cancel: 0}, {is_ca_approve: null}, {start_date: '2025-02-30'}, {match_no: 0}])
    fails(data => { data.pages[0].rows[0] = row(1, patch); }, 'INVALID_ROW_TYPES');
  assert.equal(auditEditionInventory(null).integrityOk, false);
});

test('participant and stage IDs use explicit relations, never names', () => {
  fails(data => { data.pages[0].rows[0] = row(1, {tournament_id: 208}); }, 'ROW_EDITION_MISMATCH');
  fails(data => { data.pages[0].rows[0] = row(1, {home_team: 999}); }, 'UNKNOWN_PARTICIPANT_ID');
  fails(data => { data.pages[0].rows[0] = row(1, {away_team: 10}); }, 'SELF_MATCH');
  fails(data => { data.pages[0].rows[0] = row(1, {stage_id: 999}); }, 'UNKNOWN_STAGE_ID');
  fails(data => { data.participants.push({...data.participants[0]}); }, 'DUPLICATE_PARTICIPANT_ID');
  fails(data => { data.participants[1].club_id = 100; }, 'DUPLICATE_PROVIDER_CLUB_ID');
  fails(data => { data.stages.push({...data.stages[0]}); }, 'DUPLICATE_STAGE_ID');
});

test('repeated match numbers, unfamiliar codes, cancelled flags and missing dates stay raw observations', () => {
  const data = fixture();
  data.pages[0].rows[1] = row(2, {match_no: 1, start_date: null, match_status: 7, is_cancel: true, is_ca_approve: false});
  const result = auditEditionInventory(data);
  assert.equal(result.integrityOk, true);
  assert.equal(result.stageSummaries[0].rawStatuses['7'], 1);
  assert.equal(result.stageSummaries[0].cancellationFlags.true, 1);
  assert.equal(result.stageSummaries[0].dateRange.missing, 1);
  assert.equal(result.statusSemanticsVerified, null);
});

test('results pagination has its own completeness and ID checks', () => {
  fails(data => { data.resultsFilter.pages[0].next = url(2, true); }, 'NONTERMINAL_LAST_PAGE');
  fails(data => { data.resultsFilter.pages[0].ids = [1, 1]; }, 'DUPLICATE_RESULTS_MATCH_ID');
  fails(data => { data.resultsFilter.pages[0].ids = [1, 99]; }, 'RESULTS_ID_OUTSIDE_INVENTORY');
  fails(data => { data.resultsFilter.complete = false; }, 'RESULTS_CAPTURE_NOT_COMPLETE');
  fails(data => { data.resultsFilter.pages[0].url = url(1); }, 'UNEXPECTED_PAGE_FILTER');
});

test('complete results can span multiple pages without sharing inventory pagination', () => {
  const data = fixture();
  data.resultsFilter.pages = [
    {url: url(1, true), count: 2, previous: null, next: url(2, true), ids: [3]},
    {url: url(2, true), count: 2, previous: url(1, true), next: null, ids: [1]},
  ];
  const result = auditEditionInventory(data);
  assert.equal(result.integrityOk, true); assert.equal(result.resultsFilter.complete, true);
  assert.equal(result.resultsFilter.pages, 2); assert.equal(result.resultsFilter.uniqueMatchIds, 2);
  assert.deepEqual(result.resultsFilter.inventoryIdsOutsideResults, [2]);
});

test('raw code 2 versus results is diagnostic, not a status conversion rule', () => {
  const data = fixture(); data.resultsFilter.pages[0].ids = [1, 2];
  const result = auditEditionInventory(data);
  assert.equal(result.integrityOk, true);
  assert.deepEqual(result.resultsFilter.rawCode2Comparison.rawCode2IdsOutsideResults, [3]);
  assert.deepEqual(result.resultsFilter.rawCode2Comparison.resultsIdsOutsideRawCode2, [2]);
});

test('results traversal may be absent without inventing its coverage', () => {
  const data = fixture(); delete data.resultsFilter;
  const result = auditEditionInventory(data);
  assert.equal(result.integrityOk, true); assert.equal(result.resultsFilter.complete, null);
  assert.equal(result.resultsFilter.uniqueMatchIds, null);
});

test('CLI requires an explicit local input path', () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/audit-edition-inventory.mjs', import.meta.url))], {encoding: 'utf8'});
  assert.equal(run.status, 1); assert.equal(run.stdout, ''); assert.match(run.stderr, /Usage:/);
});

test('9 October 2026 edition 208 observation reconciles its captured inventory without wider completeness claims', () => {
  // Assertions pin this dated, filtered provider observation, not universal season totals.
  const observation = JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json', import.meta.url), 'utf8'));
  assert.equal(observation.observedOn, '2026-10-09');
  assert.equal(observation.observationId, 'TL2_208_INVENTORY_20261009');
  const result = auditEditionInventory(observation);
  assert.equal(result.tournamentId, 208); assert.deepEqual(result.scope, {onlyValidMatch: true});
  assert.equal(result.integrityOk, true); assert.equal(result.inventoryCompleteWithinFilter, true);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.counts, {pages: 8, reportedCount: 313, rows: 313, validTypedRows: 313,
    uniqueMatchIds: 313, participants: 18, uniqueProviderClubs: 18, stages: 2});
  assert.deepEqual(result.stageSummaries.map(stage => ({id: stage.stageId, name: stage.name, count: stage.matchCount, rawStatuses: stage.rawStatuses})), [
    {id: 1054, name: 'T2', count: 307, rawStatuses: {'0': 1, '2': 306}},
    {id: 1195, name: 'Play-Off Round', count: 6, rawStatuses: {'2': 6}},
  ]);
  const regularStageTeams = result.perStageParticipants.filter(team => team.stageId === 1054);
  assert.equal(regularStageTeams.length, 18);
  for (const team of regularStageTeams) {
    assert.equal(team.homeRawStatuses['2'], 17, `Home raw code 2: provider team ${team.tournamentTeamId}`);
    assert.equal(team.awayRawStatuses['2'], 17, `Away raw code 2: provider team ${team.tournamentTeamId}`);
  }
  assert.equal(result.resultsFilter.complete, true); assert.equal(result.resultsFilter.uniqueMatchIds, 312);
  assert.deepEqual(result.resultsFilter.inventoryIdsOutsideResults, [35804]);
  assert.deepEqual(result.resultsFilter.rawCode2Comparison.rawCode2IdsOutsideResults, []);
  assert.deepEqual(result.resultsFilter.rawCode2Comparison.resultsIdsOutsideRawCode2, []);
  assert.equal(result.repeatedDirectedPairs.length, 1);
  assert.deepEqual(result.repeatedDirectedPairs[0].matches.map(match => match.id), [34526, 35804]);
  assert.equal(result.canImport, false); assert.equal(result.allScopeComplete, false);
  assert.equal(result.registrationsComplete, null); assert.equal(result.reportAvailabilityComplete, null);
  assert.equal(result.statusSemanticsVerified, null);
});
