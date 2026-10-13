import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {auditReportAvailability, reportDocumentScope} from '../scripts/audit-report-availability.mjs';
import {inventoryColumns} from '../scripts/audit-edition-inventory.mjs';

// Synthetic data only. These fixtures are not provider observations or PDF evidence.
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const endpoint = results => `https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=999&only_valid_match=true&page=1${results ? '&match_status=results' : ''}`;
function fixture() {
  const rows = [1, 2, 3].map(id => inventoryColumns.map(column => ({id, tournament_id: 999, stage_id: 900,
    match_day_id: 90, match_day_name: 'Synthetic', match_no: id === 3 ? null : id, start_date: '2025-09-01',
    home_team: 10, away_team: 11, match_status: id === 3 ? 0 : 2, is_cancel: false, is_ca_approve: id !== 3})[column]));
  const inventory = {schemaVersion: 1, observationId: 'SYNTHETIC_INVENTORY_ONLY', tournamentId: 999, seasonLabel: '2025/26',
    observedOn: '2026-10-09', recordedAt: '2026-10-09T02:00:00Z', scope: {onlyValidMatch: true}, columns: [...inventoryColumns],
    participantSource: 'https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=999',
    participants: [{id: 10, club_id: 100, name_en: 'Synthetic Home'}, {id: 11, club_id: 101, name_en: 'Synthetic Away'}],
    stages: [{id: 900, name_en: 'Synthetic'}], pages: [{url: endpoint(false), count: 3, next: null, previous: null, rows}],
    resultsFilter: {complete: true, pages: [{url: endpoint(true), count: 2, next: null, previous: null, ids: [1, 2]}]}};
  const inventoryBytes = Buffer.from(JSON.stringify(inventory));
  const ledger = {schemaVersion: 1, observationId: 'SYNTHETIC_AVAILABILITY_ONLY', tournamentId: 999, seasonLabel: '2025/26',
    recordedAt: '2026-10-09T04:00:00Z', canImport: false, documentScope: structuredClone(reportDocumentScope),
    inventory: {filename: 'synthetic-inventory.json', observationId: inventory.observationId, sha256: sha(inventoryBytes)}, entries: []};
  return {ledger, inventory, inventoryBytes};
}
function available(providerMatchId = 1, kind = 'match_report') {
  return {providerMatchId, kind, language: 'en', status: 'available', attempts: [{
    observedAt: '2026-10-09T03:00:00Z', channel: 'official_browser_viewer', entryUrl: 'https://thaileague.co.th/results/224',
    documentUrl: `https://competition.tl.prod.c0d1um.io/media/tmp/synthetic-${providerMatchId}-${kind}.pdf`,
    outcome: 'available', opened: true, pageCount: 2, archive: null,
    contextReview: {tournamentId: 999, seasonLabel: '2025/26', sourceMatchNumber: providerMatchId, date: '2025-09-01',
      homeTournamentTeamId: 10, awayTournamentTeamId: 11, printedHomeTeam: 'SYNTHETIC HOME', printedAwayTeam: 'SYNTHETIC AWAY',
      printedDocumentKind: kind === 'starting_list' ? 'Starting List' : 'Match Report', pagesInspected: [1, 2]}}]};
}
const failure = (outcome, patch = {}) => ({observedAt: '2026-10-09T03:01:00Z', channel: 'web_reader',
  entryUrl: 'https://thaileague.co.th/results/224', documentUrl: null, outcome, opened: false, pageCount: null,
  contextReview: null, archive: null, evidence: `Synthetic explicit ${outcome} observation, not provider evidence.`, ...patch});
const audit = (data, reader) => auditReportAvailability(data.ledger, data.inventoryBytes, reader);
const fails = (mutate, code) => {
  const data = fixture(); data.ledger.entries = [available()]; mutate(data); const result = audit(data);
  assert.equal(result.integrityOk, false); assert.equal(result.reportAvailabilityComplete, false);
  assert.ok(result.issues.some(issue => issue.code === code), `${code}: ${JSON.stringify(result.issues)}`);
};

test('sparse observations derive unchecked slots and keep non-results records unresolved', () => {
  const data = fixture(); data.ledger.entries = [available()]; const result = audit(data);
  assert.equal(result.integrityOk, true); assert.deepEqual(result.issues, []);
  assert.equal(result.counts.inventoryMatches, 3); assert.equal(result.counts.slots, 6);
  assert.equal(result.results.slots, 4); assert.equal(result.results.currentStatuses.available, 1);
  assert.equal(result.results.currentStatuses.not_checked, 3); assert.equal(result.results.currentStatuses.unavailable, 0);
  assert.deepEqual(result.excludedFromResults.providerMatchIds, [3]); assert.equal(result.excludedFromResults.currentStatuses.not_checked, 2);
  assert.equal(result.counts.archivedSlots, 0); assert.equal(result.canImport, false); assert.equal(result.allScopeComplete, false);
  assert.equal(result.reportAvailabilityComplete, false);
});
test('availability complete means every results document currently opened; archive remains separate', () => {
  const data = fixture(); data.ledger.entries = [1, 2].flatMap(id => reportDocumentScope.map(scope => available(id, scope.kind)));
  const result = audit(data); assert.equal(result.integrityOk, true); assert.equal(result.reportAvailabilityComplete, true);
  assert.equal(result.counts.archivedSlots, 0); assert.equal(result.excludedFromResults.currentStatuses.not_checked, 2);
  assert.equal(result.allScopeComplete, false); assert.equal(result.canImport, false);
});
test('a later channel failure retains earlier successful inspection without remaining current available', () => {
  const data = fixture(); const entry = available(); entry.attempts.push(failure('request_failed')); entry.status = 'request_failed'; data.ledger.entries = [entry];
  const result = audit(data); assert.equal(result.integrityOk, true); assert.equal(result.results.currentStatuses.available, 0);
  assert.equal(result.results.currentStatuses.request_failed, 1); assert.equal(result.results.everAvailableSlots, 1);
  assert.equal(result.results.browserOpenedSlots, 1); assert.equal(result.results.attempts, 2);
});
test('all non-success states need explicit evidence; parse failure can retain a successful open', () => {
  for (const outcome of ['unavailable', 'request_failed', 'parse_failed', 'conflict']) {
    const data = fixture(); const attempt = failure(outcome, outcome === 'parse_failed' ? {
      opened: true, channel: 'official_browser_viewer', documentUrl: available().attempts[0].documentUrl, pageCount: 2} : {});
    data.ledger.entries = [{providerMatchId: 1, kind: 'match_report', language: 'en', status: outcome, attempts: [attempt]}];
    assert.equal(audit(data).integrityOk, true, outcome);
    delete attempt.evidence; assert.ok(audit(data).issues.some(issue => issue.code === 'MISSING_OUTCOME_EVIDENCE'));
  }
});
test('unavailable, unchecked and current status cannot contradict their attempts', () => {
  fails(data => { data.ledger.entries[0].status = 'unavailable'; }, 'CURRENT_STATUS_MISMATCH');
  fails(data => { data.ledger.entries[0].status = 'not_checked'; }, 'CURRENT_STATUS_MISMATCH');
  fails(data => { const attempt = data.ledger.entries[0].attempts[0]; attempt.outcome = 'unavailable'; attempt.evidence = 'Synthetic absence'; data.ledger.entries[0].status = 'unavailable'; }, 'UNAVAILABLE_OPENED_CONTRADICTION');
  const data = fixture(); data.ledger.entries = [{providerMatchId: 1, kind: 'starting_list', language: 'en', status: 'not_checked', attempts: []}];
  assert.equal(audit(data).integrityOk, true); assert.equal(audit(data).counts.observedSlots, 0);
});
test('bytes, observation identity, edition and season lock the captured inventory', () => {
  fails(data => { data.inventoryBytes = Buffer.from(JSON.stringify(data.inventory, null, 2)); }, 'INVENTORY_REFERENCE_MISMATCH');
  fails(data => { data.ledger.inventory.observationId = 'OTHER'; }, 'INVENTORY_REFERENCE_MISMATCH');
  fails(data => { data.ledger.tournamentId = 998; }, 'INVENTORY_SCOPE_MISMATCH');
  fails(data => { data.ledger.seasonLabel = '2026/27'; }, 'INVENTORY_SCOPE_MISMATCH');
  fails(data => { data.inventoryBytes = data.inventory; }, 'INVENTORY_BYTES_REQUIRED');
});
test('invalid and incomplete source inventory cannot create a trusted denominator', () => {
  fails(data => { data.inventory.pages[0].count = 4; data.inventoryBytes = Buffer.from(JSON.stringify(data.inventory)); data.ledger.inventory.sha256 = sha(data.inventoryBytes); }, 'INVALID_INVENTORY');
  fails(data => { delete data.inventory.resultsFilter; data.inventoryBytes = Buffer.from(JSON.stringify(data.inventory)); data.ledger.inventory.sha256 = sha(data.inventoryBytes); }, 'INCOMPLETE_RESULTS_INVENTORY');
});
test('duplicate, foreign and unsupported document identities fail', () => {
  fails(data => { data.ledger.entries.push(structuredClone(data.ledger.entries[0])); }, 'DUPLICATE_DOCUMENT_ENTRY');
  fails(data => { data.ledger.entries[0].providerMatchId = 44; }, 'MATCH_OUTSIDE_INVENTORY');
  fails(data => { data.ledger.entries[0].language = 'th'; }, 'UNREVIEWED_ENTRY_DOCUMENT');
  fails(data => { data.ledger.documentScope.push({kind: 'match_report', language: 'th'}); }, 'UNREVIEWED_DOCUMENT_SCOPE');
  fails(data => { data.ledger.canImport = true; }, 'IMPORT_NOT_AUTHORIZED');
});
test('availability requires exact edition, match, teams, date and printed document kind', () => {
  for (const [field, value] of [['tournamentId', 998], ['seasonLabel', '2026/27'], ['sourceMatchNumber', 2], ['date', '2025-09-02'],
    ['homeTournamentTeamId', 11], ['awayTournamentTeamId', 10], ['printedHomeTeam', 'Another club'], ['printedAwayTeam', 'Another club'], ['printedDocumentKind', 'Starting List']]) {
    fails(data => { data.ledger.entries[0].attempts[0].contextReview[field] = value; }, 'DOCUMENT_CONTEXT_MISMATCH');
  }
  const data = fixture(); const entry = available(); entry.attempts[0].contextReview.printedHomeTeam = ' synthetic   HOME '; data.ledger.entries = [entry];
  assert.equal(audit(data).integrityOk, true);
});
test('enabled buttons, partial pages and non-viewer responses do not prove available documents', () => {
  fails(data => { data.ledger.entries[0].attempts[0].opened = false; }, 'DOCUMENT_NOT_INSPECTED');
  fails(data => { data.ledger.entries[0].attempts[0].channel = 'web_reader'; }, 'DOCUMENT_NOT_INSPECTED');
  for (const pages of [[1], [1, 1], [1, 3], [0, 1]]) fails(data => { data.ledger.entries[0].attempts[0].contextReview.pagesInspected = pages; }, 'INCOMPLETE_PAGE_INSPECTION');
});
test('a failed channel cannot claim an opened PDF without its document URL', () => {
  const data = fixture(); data.ledger.entries = [{providerMatchId: 1, kind: 'match_report', language: 'en', status: 'request_failed',
    attempts: [failure('request_failed', {channel: 'official_browser_viewer', opened: true})]}];
  const result = audit(data); assert.equal(result.integrityOk, false); assert.equal(result.counts.browserOpenedSlots, 0);
  assert.ok(result.issues.some(issue => issue.code === 'OPENED_WITHOUT_DOCUMENT_URL'));
});
test('provenance rejects unrelated origins, credentials, queries and unreviewed paths', () => {
  for (const url of ['https://unreviewed.example/results/224', 'https://thaileague.co.th/results/224?extra=1', 'https://user@thaileague.co.th/results/224']) {
    fails(data => { data.ledger.entries[0].attempts[0].entryUrl = url; }, 'UNREVIEWED_ENTRY_URL');
  }
  for (const url of ['https://unreviewed.example/media/tmp/a.pdf', 'https://competition.tl.prod.c0d1um.io/media/a.pdf',
    'https://competition.tl.prod.c0d1um.io/media/tmp/a.pdf?token=1', 'https://user@competition.tl.prod.c0d1um.io/media/tmp/a.pdf']) {
    fails(data => { data.ledger.entries[0].attempts[0].documentUrl = url; }, 'UNREVIEWED_DOCUMENT_URL');
  }
});
test('timestamps are actual UTC observations in order and no later than ledger recording', () => {
  fails(data => { data.ledger.entries[0].attempts[0].observedAt = '2026-10-09'; }, 'INVALID_OBSERVATION_TIMESTAMP');
  fails(data => { data.ledger.entries[0].attempts[0].observedAt = '2026-10-09T05:00:00Z'; }, 'ATTEMPT_AFTER_RECORDING');
  fails(data => { data.ledger.entries[0].attempts.push(failure('request_failed', {observedAt: '2026-10-09T02:59:00Z'})); data.ledger.entries[0].status = 'request_failed'; }, 'ATTEMPT_ORDER_MISMATCH');
});
test('archived bytes require matching SHA-256, size and PDF signature, independently of opening', () => {
  const data = fixture(); const entry = available(); const bytes = Buffer.from('%PDF-1.7\nSynthetic test-only stand-in, not a valid football report.');
  entry.attempts[0].archive = {filename: 'match-1/report-en.pdf', bytes: bytes.length, sha256: sha(bytes), archivedAt: '2026-10-09T03:02:00Z'};
  data.ledger.entries = [entry]; const result = audit(data, () => bytes);
  assert.equal(result.integrityOk, true); assert.equal(result.counts.archivedSlots, 1); assert.equal(result.counts.availableAndArchivedSlots, 1);
  assert.ok(audit(data).issues.some(issue => issue.code === 'ARCHIVE_READER_REQUIRED'));
  assert.ok(audit(data, () => { throw Error('Missing'); }).issues.some(issue => issue.code === 'ARCHIVE_UNREADABLE'));
  assert.ok(audit(data, () => Buffer.from('%PDF-changed')).issues.some(issue => issue.code === 'ARCHIVE_CHECKSUM_MISMATCH'));
  entry.attempts[0].archive.bytes++; assert.ok(audit(data, () => bytes).issues.some(issue => issue.code === 'ARCHIVE_SIZE_MISMATCH'));
  const html = Buffer.from('<html>not a PDF</html>'); entry.attempts[0].archive.bytes = html.length; entry.attempts[0].archive.sha256 = sha(html);
  assert.ok(audit(data, () => html).issues.some(issue => issue.code === 'ARCHIVE_NOT_PDF'));
});
test('unsafe archive paths are rejected before the supplied reader can run', () => {
  for (const filename of ['../outside.pdf', '/outside.pdf', 'C:/outside.pdf', 'folder\\outside.pdf', 'a/../../outside.pdf', 'a//report.pdf']) {
    const data = fixture(); const entry = available(); entry.attempts[0].archive = {filename, bytes: 10, sha256: 'a'.repeat(64), archivedAt: '2026-10-09T03:02:00Z'}; data.ledger.entries = [entry];
    let called = false; const result = audit(data, () => { called = true; return Buffer.from('test'); });
    assert.equal(called, false); assert.ok(result.issues.some(issue => issue.code === 'INVALID_ARCHIVE'));
  }
});
test('a single document URL cannot silently claim two different matching contexts', () => {
  for (const normalize of [url => url, url => url.replace('.io/', '.io:443/')]) {
    const data = fixture(); data.ledger.entries = [available(1), available(2)];
    data.ledger.entries[1].attempts[0].documentUrl = normalize(data.ledger.entries[0].attempts[0].documentUrl);
    assert.ok(audit(data).issues.some(issue => issue.code === 'DOCUMENT_URL_CONTEXT_CONFLICT'));
  }
});
test('identical archived content cannot support incompatible available documents under different URLs', () => {
  const data = fixture(); const bytes = Buffer.from('%PDF-Synthetic identical report bytes, not real evidence.');
  data.ledger.entries = [available(1), available(2)];
  for (const entry of data.ledger.entries) entry.attempts[0].archive = {filename: `match-${entry.providerMatchId}/report.pdf`,
    sha256: sha(bytes), bytes: bytes.length, archivedAt: '2026-10-09T03:02:00Z'};
  assert.ok(audit(data, () => bytes).issues.some(issue => issue.code === 'ARCHIVE_CONTENT_CONTEXT_CONFLICT'));
  data.ledger.entries = [data.ledger.entries[0]];
  data.ledger.entries[0].attempts.push(structuredClone(data.ledger.entries[0].attempts[0]));
  assert.equal(audit(data, () => bytes).integrityOk, true, 'Repeated inspection of one document may reuse its exact bytes.');
});
test('malformed JSON objects in string fields yield issues instead of crashing the pure audit', () => {
  fails(data => { data.ledger.entries[0].kind = {toString: null}; }, 'UNREVIEWED_ENTRY_DOCUMENT');
  fails(data => { data.ledger.seasonLabel = {toString: null}; }, 'INVALID_SEASON_LABEL');
  fails(data => { data.ledger.inventory.sha256 = {toString: null}; }, 'INVENTORY_REFERENCE_MISMATCH');
  fails(data => { data.ledger.entries[0].attempts[0].archive = {filename: 'a.pdf', bytes: 10,
    sha256: {toString: null}, archivedAt: '2026-10-09T03:02:00Z'}; }, 'INVALID_ARCHIVE');
});
test('CLI requires both explicit local input paths', () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/audit-report-availability.mjs', import.meta.url))], {encoding: 'utf8'});
  assert.equal(run.status, 1); assert.match(run.stderr, /Usage:/); assert.equal(run.stdout, '');
});
test('9 October 2026 controlled edition-208 sample retains six archives and 618 unchecked results slots', () => {
  const base = new URL('../data-staging/thai-league-2/2025-26/', import.meta.url);
  const ledger = JSON.parse(readFileSync(new URL('edition-208-report-availability-observation.json', base), 'utf8'));
  const inventoryBytes = readFileSync(new URL('edition-208-inventory-observation.json', base));
  const readArchive = filename => readFileSync(new URL(filename, base));
  const result = auditReportAvailability(ledger, inventoryBytes, readArchive);
  assert.equal(result.observationId, 'TL2_208_REPORT_AVAILABILITY_20261009');
  assert.equal(result.integrityOk, true); assert.deepEqual(result.issues, []);
  assert.equal(result.counts.inventoryMatches, 313); assert.equal(result.counts.resultsMatches, 312); assert.equal(result.counts.slots, 626);
  assert.equal(result.results.slots, 624); assert.equal(result.results.currentStatuses.available, 6); assert.equal(result.results.currentStatuses.not_checked, 618);
  assert.equal(result.results.currentStatuses.unavailable, 0); assert.equal(result.results.currentStatuses.request_failed, 0);
  assert.equal(result.results.currentStatuses.parse_failed, 0); assert.equal(result.results.currentStatuses.conflict, 0);
  assert.equal(result.results.browserOpenedSlots, 6); assert.equal(result.results.archivedSlots, 6); assert.equal(result.results.availableAndArchivedSlots, 6);
  assert.deepEqual([...new Set(ledger.entries.map(entry => entry.providerMatchId))].sort((a, b) => a - b), [37042, 37385, 37386]);
  assert.deepEqual(result.excludedFromResults.providerMatchIds, [35804]); assert.equal(result.excludedFromResults.slots, 2);
  assert.equal(result.excludedFromResults.currentStatuses.not_checked, 2);
  assert.equal(result.reportAvailabilityComplete, false); assert.equal(result.allScopeComplete, false); assert.equal(result.canImport, false);
  const drifted = auditReportAvailability(ledger, Buffer.concat([inventoryBytes, Buffer.from('\n')]), readArchive);
  assert.equal(drifted.integrityOk, false); assert.equal(drifted.reportAvailabilityComplete, false);
  assert.ok(drifted.issues.some(issue => issue.code === 'INVENTORY_REFERENCE_MISMATCH'), 'Even whitespace-only byte drift invalidates the recorded inventory hash.');
});
test('CLI verifies the dated local archive through paths rooted at the ledger directory', () => {
  const base = new URL('../data-staging/thai-league-2/2025-26/', import.meta.url);
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/audit-report-availability.mjs', import.meta.url)),
    fileURLToPath(new URL('edition-208-report-availability-observation.json', base)), fileURLToPath(new URL('edition-208-inventory-observation.json', base))], {encoding: 'utf8'});
  assert.equal(run.status, 0); assert.equal(run.stderr, '');
  const result = JSON.parse(run.stdout); assert.equal(result.integrityOk, true); assert.equal(result.results.archivedSlots, 6);
  assert.equal(result.reportAvailabilityComplete, false); assert.equal(result.canImport, false);
});

test('edition-208 batch 02 preserves original evidence and represents all clubs without season completion', () => {
  const base = new URL('../data-staging/thai-league-2/2025-26/', import.meta.url);
  const priorBytes = readFileSync(new URL('edition-208-report-availability-observation.json', base));
  const prior = JSON.parse(priorBytes);
  const ledger = JSON.parse(readFileSync(new URL('edition-208-report-availability-batch02.json', base), 'utf8'));
  assert.equal(sha(priorBytes), 'e70f5509fbb638bbaaa22efcbfd9cff59b74faa6b8532dba3df5347f2ba7d907');
  assert.deepEqual(ledger.predecessor, {filename: 'edition-208-report-availability-observation.json',
    observationId: prior.observationId, sha256: sha(priorBytes), retainedEntries: 6});
  assert.deepEqual(ledger.entries.slice(0, 6), prior.entries, 'Old inspection times, context and archives stay unchanged.');
  assert.deepEqual(ledger.inventory, prior.inventory);
  const inventoryBytes = readFileSync(new URL('edition-208-inventory-observation.json', base));
  const result = auditReportAvailability(ledger, inventoryBytes, filename => readFileSync(new URL(filename, base)));
  assert.equal(result.integrityOk, true); assert.deepEqual(result.issues, []);
  assert.equal(result.results.slots, 624); assert.equal(result.results.availableAndArchivedSlots, 20);
  assert.equal(result.results.currentStatuses.not_checked, 604);
  assert.equal(result.excludedFromResults.currentStatuses.not_checked, 2);
  assert.equal(result.reportAvailabilityComplete, false); assert.equal(result.canImport, false); assert.equal(result.allScopeComplete, false);
  const represented = new Set(ledger.entries.flatMap(e => {
    const c = e.attempts.at(-1).contextReview; return [c.homeTournamentTeamId, c.awayTournamentTeamId];
  }));
  assert.deepEqual([...represented].sort((a, b) => a - b), JSON.parse(inventoryBytes).participants.map(p => p.id).sort((a, b) => a - b));
  const pairs = new Map();
  for (const e of ledger.entries) pairs.set(e.providerMatchId, [...(pairs.get(e.providerMatchId) || []), e.kind]);
  assert.equal(pairs.size, 10); assert.equal(represented.size, 18);
  for (const kinds of pairs.values()) assert.deepEqual(kinds.sort(), ['match_report', 'starting_list']);
  assert.deepEqual([...new Set(ledger.entries.slice(6).map(e => e.providerMatchId))].sort((a, b) => a - b),
    [37031, 37032, 37037, 37038, 37039, 37041, 37045]);
});

test('edition-208 batch 02 CLI verifies all cumulative archive bytes', () => {
  const base = new URL('../data-staging/thai-league-2/2025-26/', import.meta.url);
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/audit-report-availability.mjs', import.meta.url)),
    fileURLToPath(new URL('edition-208-report-availability-batch02.json', base)), fileURLToPath(new URL('edition-208-inventory-observation.json', base))], {encoding: 'utf8'});
  assert.equal(run.status, 0); assert.equal(run.stderr, '');
  const result = JSON.parse(run.stdout);
  assert.equal(result.integrityOk, true); assert.equal(result.results.archivedSlots, 20);
  assert.equal(result.results.currentStatuses.not_checked, 604); assert.equal(result.canImport, false);
});
