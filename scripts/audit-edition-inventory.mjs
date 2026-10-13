import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Offline source-observation audit only: no network, database, environment or writes.
export const inventoryColumns = [
  'id', 'tournament_id', 'stage_id', 'match_day_id', 'match_day_name',
  'match_no', 'start_date', 'home_team', 'away_team', 'match_status',
  'is_cancel', 'is_ca_approve',
];
const origin = 'https://competition.tl.prod.c0d1um.io';
const endpoint = '/thaileague/api/match-day-match-public/';
const queryKeys = new Set(['tournament', 'only_valid_match', 'page', 'tournament_team', 'stage', 'match_day', 'match_status', 'show_have_photo_field']);
const emptyFilters = ['tournament_team', 'stage', 'match_day', 'match_status'];
const positiveId = value => Number.isSafeInteger(value) && value > 0;
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const validTimestamp = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().replace('.000Z', 'Z') === value.replace('.000Z', 'Z');
const sortedIds = values => [...values].sort((a, b) => a - b);
const tally = values => Object.fromEntries([...new Set(values)].sort().map(value => [String(value), values.filter(v => v === value).length]));

export function auditEditionInventory(input) {
  const issues = [];
  const add = (code, path, detail) => issues.push({code, path, ...(detail === undefined ? {} : {detail})});
  const data = object(input) ? input : {};
  if (!object(input)) add('INVALID_OBSERVATION', '$');
  if (data.schemaVersion !== 1) add('INVALID_SCHEMA_VERSION', 'schemaVersion');
  if (!positiveId(data.tournamentId)) add('INVALID_TOURNAMENT_ID', 'tournamentId');
  if (!object(data.scope) || data.scope.onlyValidMatch !== true || Object.keys(data.scope).some(key => key !== 'onlyValidMatch')) add('INVALID_FILTER_SCOPE', 'scope');
  if (!nonempty(data.observationId)) add('INVALID_OBSERVATION_ID', 'observationId');
  if (!validDate(data.observedOn)) add('INVALID_OBSERVATION_DATE', 'observedOn');
  if (!validTimestamp(data.recordedAt)) add('INVALID_RECORDING_TIMESTAMP', 'recordedAt');
  let participantSource;
  try { participantSource = new URL(data.participantSource); } catch { /* Report invalid provenance below. */ }
  if (!participantSource || participantSource.origin !== origin || participantSource.pathname !== '/thaileague/api/tournament-team-dropdown-public/' ||
    participantSource.username || participantSource.password || participantSource.hash ||
    [...participantSource.searchParams.keys()].length !== 1 || participantSource.searchParams.get('tournament') !== String(data.tournamentId)) {
    add('INVALID_PARTICIPANT_SOURCE', 'participantSource');
  }
  const columnsValid = Array.isArray(data.columns) && data.columns.length === inventoryColumns.length &&
    new Set(data.columns).size === inventoryColumns.length && inventoryColumns.every(name => data.columns.includes(name));
  if (!columnsValid) add('INVALID_COLUMNS', 'columns');

  // Normalize equivalent empty default filters, while retaining every active query flag.
  const readUrl = (raw, path, resultFilter) => {
    if (!nonempty(raw)) { add('INVALID_PAGE_URL', path); return null; }
    let url;
    try { url = new URL(raw); } catch { add('INVALID_PAGE_URL', path); return null; }
    if (url.origin !== origin || url.pathname !== endpoint || url.username || url.password || url.hash) add('UNEXPECTED_PAGE_SOURCE', path);
    const keys = [...url.searchParams.keys()];
    if (new Set(keys).size !== keys.length || keys.some(key => !queryKeys.has(key))) add('UNREVIEWED_QUERY_PARAMETERS', path);
    if (url.searchParams.has('show_have_photo_field') && !['true', 'false'].includes(url.searchParams.get('show_have_photo_field'))) add('UNREVIEWED_QUERY_PARAMETERS', path);
    if (url.searchParams.get('tournament') !== String(data.tournamentId) || url.searchParams.get('only_valid_match') !== 'true') add('PAGE_EDITION_OR_SCOPE_MISMATCH', path);
    if (['tournament_team', 'stage', 'match_day'].some(key => (url.searchParams.get(key) ?? '') !== '') ||
      (url.searchParams.get('match_status') ?? '') !== (resultFilter ? 'results' : '')) add('UNEXPECTED_PAGE_FILTER', path);
    const pageText = url.searchParams.get('page') ?? '1';
    const page = /^\d+$/.test(pageText) ? Number(pageText) : NaN;
    if (!positiveId(page)) add('INVALID_PAGE_NUMBER', path);
    url.searchParams.set('page', String(page));
    for (const key of emptyFilters) if (url.searchParams.get(key) === '') url.searchParams.delete(key);
    url.searchParams.sort();
    const normalized = url.href;
    url.searchParams.delete('page');
    const scope = url.href;
    url.searchParams.delete('match_status');
    return {page, normalized, scope, comparisonScope: url.href};
  };

  const auditPages = (pages, path, resultFilter) => {
    if (!Array.isArray(pages) || pages.length === 0) { add('MISSING_PAGES', path); return {rows: [], count: null, pages: 0}; }
    const urls = pages.map((page, index) => readUrl(page?.url, `${path}[${index}].url`, resultFilter));
    const count = pages[0]?.count;
    const seenUrls = new Set();
    const rows = [];
    pages.forEach((page, index) => {
      const at = `${path}[${index}]`;
      if (!object(page)) { add('INVALID_PAGE', at); return; }
      const url = urls[index];
      if (url) {
        if (url.page !== index + 1) add('PAGE_SEQUENCE_MISMATCH', `${at}.url`);
        if (seenUrls.has(url.normalized)) add('DUPLICATE_PAGE_URL', `${at}.url`);
        seenUrls.add(url.normalized);
        if (url.scope !== urls[0]?.scope) add('PAGE_QUERY_DRIFT', `${at}.url`);
      }
      if (!nonnegative(page.count)) add('INVALID_PAGE_COUNT', `${at}.count`);
      else if (page.count !== count) add('PAGE_COUNT_DRIFT', `${at}.count`);
      for (const [key, offset] of [['previous', -1], ['next', 1]]) {
        const adjacent = index + offset;
        if (adjacent < 0 || adjacent >= pages.length) {
          if (page[key] !== null) add(key === 'next' ? 'NONTERMINAL_LAST_PAGE' : 'NONINITIAL_FIRST_PAGE', `${at}.${key}`);
        } else {
          const link = readUrl(page[key], `${at}.${key}`, resultFilter);
          if (!link || link.normalized !== urls[adjacent]?.normalized) add('PAGE_CHAIN_MISMATCH', `${at}.${key}`);
        }
      }
      const field = resultFilter ? 'ids' : 'rows';
      if (!Array.isArray(page[field])) add('INVALID_PAGE_ROWS', `${at}.${field}`);
      else {
        if (page[field].length === 0 && pages.length > 1) add('EMPTY_PAGINATED_PAGE', `${at}.${field}`);
        for (let i = 0; i < page[field].length; i++) rows.push({value: page[field][i], path: `${at}.${field}[${i}]`});
      }
    });
    if (rows.length !== count) add('COUNT_ROW_MISMATCH', path, {reported: count ?? null, captured: rows.length});
    return {rows, count: nonnegative(count) ? count : null, pages: pages.length, comparisonScope: urls[0]?.comparisonScope};
  };

  const participants = new Map();
  const clubIds = new Set();
  if (!Array.isArray(data.participants)) add('INVALID_PARTICIPANTS', 'participants');
  else data.participants.forEach((team, index) => {
    const path = `participants[${index}]`;
    if (!object(team) || !positiveId(team.id) || !positiveId(team.club_id) || !nonempty(team.name_en)) { add('INVALID_PARTICIPANT', path); return; }
    if (participants.has(team.id)) add('DUPLICATE_PARTICIPANT_ID', path, team.id);
    if (clubIds.has(team.club_id)) add('DUPLICATE_PROVIDER_CLUB_ID', path, team.club_id);
    participants.set(team.id, team);
    clubIds.add(team.club_id);
  });
  const stages = new Map();
  if (!Array.isArray(data.stages)) add('INVALID_STAGES', 'stages');
  else data.stages.forEach((stage, index) => {
    const path = `stages[${index}]`;
    if (!object(stage) || !positiveId(stage.id) || !nonempty(stage.name_en)) { add('INVALID_STAGE', path); return; }
    if (stages.has(stage.id)) add('DUPLICATE_STAGE_ID', path, stage.id);
    stages.set(stage.id, stage);
  });

  const inventory = auditPages(data.pages, 'pages', false);
  const matches = [];
  const byId = new Map();
  for (const {value, path} of inventory.rows) {
    if (!columnsValid || !Array.isArray(value) || value.length !== inventoryColumns.length) { add('INVALID_ROW_SHAPE', path); continue; }
    const row = Object.fromEntries(data.columns.map((name, index) => [name, value[index]]));
    const invalid = ['id', 'tournament_id', 'stage_id', 'home_team', 'away_team'].filter(name => !positiveId(row[name]));
    for (const name of ['match_day_id', 'match_no']) if (row[name] !== null && !positiveId(row[name])) invalid.push(name);
    if (row.match_day_name !== null && !nonempty(row.match_day_name)) invalid.push('match_day_name');
    if (row.start_date !== null && !validDate(row.start_date)) invalid.push('start_date');
    if (!nonnegative(row.match_status)) invalid.push('match_status');
    for (const name of ['is_cancel', 'is_ca_approve']) if (typeof row[name] !== 'boolean') invalid.push(name);
    if (invalid.length) { add('INVALID_ROW_TYPES', path, invalid); continue; }
    if (row.tournament_id !== data.tournamentId) add('ROW_EDITION_MISMATCH', path, row.id);
    if (!stages.has(row.stage_id)) add('UNKNOWN_STAGE_ID', path, row.stage_id);
    for (const name of ['home_team', 'away_team']) if (!participants.has(row[name])) add('UNKNOWN_PARTICIPANT_ID', `${path}.${name}`, row[name]);
    if (row.home_team === row.away_team) add('SELF_MATCH', path, row.id);
    if (byId.has(row.id)) {
      add('DUPLICATE_MATCH_ID', path, row.id);
      if (JSON.stringify(byId.get(row.id)) !== JSON.stringify(row)) add('CONFLICTING_MATCH_ID', path, row.id);
    } else byId.set(row.id, row);
    matches.push(row);
  }
  if (byId.size !== inventory.count) add('COUNT_UNIQUE_ID_MISMATCH', 'pages', {reported: inventory.count, uniqueIds: byId.size});
  const uniqueMatches = [...byId.values()];
  const summariseRows = rows => {
    const dates = rows.map(row => row.start_date).filter(date => date !== null).sort();
    return {
      matchCount: rows.length,
      rawStatuses: tally(rows.map(row => row.match_status)),
      cancellationFlags: tally(rows.map(row => row.is_cancel)),
      approvalFlags: tally(rows.map(row => row.is_ca_approve)),
      rawStates: [...new Set(rows.map(row => JSON.stringify([row.match_status, row.is_cancel, row.is_ca_approve])))].sort().map(key => {
        const [matchStatus, isCancel, isCaApprove] = JSON.parse(key);
        return {matchStatus, isCancel, isCaApprove, count: rows.filter(row => row.match_status === matchStatus && row.is_cancel === isCancel && row.is_ca_approve === isCaApprove).length};
      }),
      dateRange: {first: dates[0] ?? null, last: dates.at(-1) ?? null, missing: rows.length - dates.length},
      missingMatchNumbers: rows.filter(row => row.match_no === null).map(row => row.id),
    };
  };
  const stageIds = sortedIds(new Set([...stages.keys(), ...uniqueMatches.map(row => row.stage_id)]));
  const stageSummaries = stageIds.map(id => ({stageId: id, name: stages.get(id)?.name_en ?? null, ...summariseRows(uniqueMatches.filter(row => row.stage_id === id))}));
  const participantIds = sortedIds(participants.keys());
  const perStageParticipants = stageIds.flatMap(stageId => participantIds.map(tournamentTeamId => {
    const rows = uniqueMatches.filter(row => row.stage_id === stageId);
    const homeRows = rows.filter(row => row.home_team === tournamentTeamId);
    const awayRows = rows.filter(row => row.away_team === tournamentTeamId);
    return {stageId, tournamentTeamId, providerClubId: participants.get(tournamentTeamId).club_id,
      name: participants.get(tournamentTeamId).name_en,
      home: homeRows.length, away: awayRows.length,
      homeRawStatuses: tally(homeRows.map(row => row.match_status)), awayRawStatuses: tally(awayRows.map(row => row.match_status))};
  }));
  const pairGroups = new Map();
  for (const row of uniqueMatches) {
    const key = JSON.stringify([row.stage_id, row.home_team, row.away_team]);
    if (!pairGroups.has(key)) pairGroups.set(key, []);
    pairGroups.get(key).push(row);
  }
  const repeatedDirectedPairs = [...pairGroups.values()].filter(rows => rows.length > 1).map(rows => ({
    stageId: rows[0].stage_id, homeTournamentTeamId: rows[0].home_team, awayTournamentTeamId: rows[0].away_team,
    matches: rows.slice().sort((a, b) => a.id - b.id),
    interpretation: 'Distinct provider IDs sharing a directed pair within a stage; no merge, deletion or replacement inferred.',
  })).sort((a, b) => a.stageId - b.stageId || a.homeTournamentTeamId - b.homeTournamentTeamId || a.awayTournamentTeamId - b.awayTournamentTeamId);

  let resultsFilter = {observed: false, complete: null, uniqueMatchIds: null, rawCode2Comparison: null};
  if (data.resultsFilter !== undefined) {
    const issueStart = issues.length;
    if (!object(data.resultsFilter) || data.resultsFilter.complete !== true) add('RESULTS_CAPTURE_NOT_COMPLETE', 'resultsFilter.complete');
    const captured = auditPages(data.resultsFilter?.pages, 'resultsFilter.pages', true);
    if (captured.comparisonScope && inventory.comparisonScope && captured.comparisonScope !== inventory.comparisonScope)
      add('RESULTS_SCOPE_MISMATCH', 'resultsFilter.pages');
    const ids = new Set();
    for (const {value, path} of captured.rows) {
      if (!positiveId(value)) { add('INVALID_RESULTS_MATCH_ID', path); continue; }
      if (ids.has(value)) add('DUPLICATE_RESULTS_MATCH_ID', path, value);
      if (!byId.has(value)) add('RESULTS_ID_OUTSIDE_INVENTORY', path, value);
      ids.add(value);
    }
    if (ids.size !== captured.count) add('RESULTS_COUNT_UNIQUE_ID_MISMATCH', 'resultsFilter.pages');
    const rawCode2Ids = new Set(uniqueMatches.filter(row => row.match_status === 2).map(row => row.id));
    resultsFilter = {observed: true, complete: issues.length === issueStart, pages: captured.pages, reportedCount: captured.count, uniqueMatchIds: ids.size,
      inventoryIdsOutsideResults: sortedIds(new Set([...byId.keys()].filter(id => !ids.has(id)))),
      rawCode2Comparison: {
        meaning: 'Diagnostic comparison only; numeric code 2 is not assigned a global status meaning.',
        rawCode2IdsOutsideResults: sortedIds(new Set([...rawCode2Ids].filter(id => !ids.has(id)))),
        resultsIdsOutsideRawCode2: sortedIds(new Set([...ids].filter(id => !rawCode2Ids.has(id)))),
      }};
  }
  return {
    schemaVersion: 1, observationId: data.observationId ?? null, observedOn: data.observedOn ?? null, recordedAt: data.recordedAt ?? null,
    tournamentId: data.tournamentId ?? null, scope: data.scope ?? null,
    integrityOk: issues.length === 0, inventoryCompleteWithinFilter: issues.length === 0,
    meaning: 'Completeness covers captured provider pages within the stated filter and observation window only; it does not certify every match in the competition.',
    canImport: false, allScopeComplete: false, registrationsComplete: null, reportAvailabilityComplete: null, statusSemanticsVerified: null,
    counts: {pages: inventory.pages, reportedCount: inventory.count, rows: inventory.rows.length, validTypedRows: matches.length,
      uniqueMatchIds: byId.size, participants: participants.size, uniqueProviderClubs: clubIds.size, stages: stages.size},
    inventory: summariseRows(uniqueMatches), stageSummaries, perStageParticipants, repeatedDirectedPairs,
    participantsWithoutObservedMatches: participantIds.filter(id => !uniqueMatches.some(row => row.home_team === id || row.away_team === id)),
    resultsFilter, issues,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node scripts/audit-edition-inventory.mjs <observation.json>');
    const result = auditEditionInventory(JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8')));
    console.log(JSON.stringify(result, null, 2));
    if (!result.integrityOk) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
