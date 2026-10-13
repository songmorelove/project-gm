import {readFileSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {basename, dirname, isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditEditionInventory} from './audit-edition-inventory.mjs';

// Offline observation audit only. No network, database, environment reads or writes.
// An opened document is not an immutable archive or permission to import its facts.
export const availabilityStatuses = ['not_checked', 'available', 'unavailable', 'request_failed', 'parse_failed', 'conflict'];
export const reportDocumentScope = [{kind: 'starting_list', language: 'en'}, {kind: 'match_report', language: 'en'}];
const titles = {starting_list: 'Starting List', match_report: 'Match Report'};
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const positive = value => Number.isSafeInteger(value) && value > 0;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const isBytes = value => Buffer.isBuffer(value) || value instanceof Uint8Array;
const timestamp = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().replace('.000Z', 'Z') === value.replace('.000Z', 'Z');
const normalized = value => typeof value === 'string' ? value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toUpperCase() : '';
const slotKey = (id, kind, language) => JSON.stringify([id, kind, language]);
const safeRelative = value => nonempty(value) && !value.includes('\\') &&
  value.split('/').every(part => /^[a-z0-9][a-z0-9._-]*$/i.test(part) && part !== '.' && part !== '..');
const validUrl = (raw, type) => {
  if (!nonempty(raw)) return false;
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.search || url.hash) return false;
    return type === 'entry'
      ? url.origin === 'https://thaileague.co.th' && url.pathname === '/results/224'
      : url.origin === 'https://competition.tl.prod.c0d1um.io' && /^\/media\/tmp\/[a-z0-9_-]+\.pdf$/i.test(url.pathname);
  } catch { return false; }
};
const countStatuses = slots => Object.fromEntries(availabilityStatuses.map(status => [status, slots.filter(slot => slot.status === status).length]));

export function auditReportAvailability(input, inventoryBytes, readArchive) {
  const issues = [];
  const add = (code, path, detail) => issues.push({code, path, ...(detail === undefined ? {} : {detail})});
  const ledger = object(input) ? input : {};
  if (!object(input)) add('INVALID_LEDGER', '$');
  if (ledger.schemaVersion !== 1) add('INVALID_SCHEMA_VERSION', 'schemaVersion');
  if (!nonempty(ledger.observationId)) add('INVALID_OBSERVATION_ID', 'observationId');
  if (!timestamp(ledger.recordedAt)) add('INVALID_RECORDING_TIMESTAMP', 'recordedAt');
  if (ledger.canImport !== false) add('IMPORT_NOT_AUTHORIZED', 'canImport');
  if (!positive(ledger.tournamentId)) add('INVALID_TOURNAMENT_ID', 'tournamentId');
  if (typeof ledger.seasonLabel !== 'string' || !/^\d{4}\/\d{2}$/.test(ledger.seasonLabel)) add('INVALID_SEASON_LABEL', 'seasonLabel');
  if (!Array.isArray(ledger.documentScope) || ledger.documentScope.length !== reportDocumentScope.length ||
    reportDocumentScope.some(expected => ledger.documentScope.filter(item => object(item) &&
      Object.keys(item).length === 2 && item.kind === expected.kind && item.language === expected.language).length !== 1)) {
    add('UNREVIEWED_DOCUMENT_SCOPE', 'documentScope');
  }

  let inventory = null;
  let inventoryAudit = null;
  let inventorySha256 = null;
  if (!isBytes(inventoryBytes)) add('INVENTORY_BYTES_REQUIRED', 'inventory');
  else {
    inventorySha256 = digest(inventoryBytes);
    try {
      inventory = JSON.parse(Buffer.from(inventoryBytes).toString('utf8'));
      inventoryAudit = auditEditionInventory(inventory);
      if (!inventoryAudit.integrityOk) add('INVALID_INVENTORY', 'inventory', inventoryAudit.issues);
      if (inventoryAudit.resultsFilter.complete !== true) add('INCOMPLETE_RESULTS_INVENTORY', 'inventory');
    } catch { add('INVALID_INVENTORY_JSON', 'inventory'); }
  }
  if (!object(ledger.inventory) || !safeRelative(ledger.inventory.filename) || ledger.inventory.filename.includes('/') ||
    !ledger.inventory.filename.endsWith('.json') || typeof ledger.inventory.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(ledger.inventory.sha256) ||
    ledger.inventory.sha256 !== inventorySha256 || !nonempty(ledger.inventory.observationId) ||
    ledger.inventory.observationId !== inventory?.observationId) add('INVENTORY_REFERENCE_MISMATCH', 'inventory');
  if (ledger.tournamentId !== inventory?.tournamentId || ledger.seasonLabel !== inventory?.seasonLabel) add('INVENTORY_SCOPE_MISMATCH', 'inventory');

  // Only an internally valid captured inventory supplies a denominator.
  const matches = inventoryAudit?.integrityOk ? inventory.pages.flatMap(page => page.rows).map(values =>
    Object.fromEntries(inventory.columns.map((column, index) => [column, values[index]]))) : [];
  const byId = new Map(matches.map(match => [match.id, match]));
  const participants = new Map((inventoryAudit?.integrityOk ? inventory.participants : []).map(team => [team.id, team]));
  const resultIds = new Set(inventoryAudit?.integrityOk && inventoryAudit.resultsFilter.complete ? inventory.resultsFilter.pages.flatMap(page => page.ids) : []);
  const slots = matches.flatMap(match => reportDocumentScope.map(scope => ({providerMatchId: match.id, ...scope,
    inResults: resultIds.has(match.id), status: 'not_checked', observed: false, valid: true,
    attemptCount: 0, everAvailable: false, browserOpened: false, archived: false, availableAndArchived: false, archivedAttempts: 0})));
  const bySlot = new Map(slots.map(slot => [slotKey(slot.providerMatchId, slot.kind, slot.language), slot]));
  const seen = new Set();
  const archiveHashes = new Map();
  const availableUrls = new Map();
  const availableArchiveHashes = new Map();
  if (!Array.isArray(ledger.entries)) add('INVALID_ENTRIES', 'entries');
  else ledger.entries.forEach((entry, entryIndex) => {
    const path = `entries[${entryIndex}]`;
    const startIssues = issues.length;
    if (!object(entry)) { add('INVALID_ENTRY', path); return; }
    const key = slotKey(entry.providerMatchId, entry.kind, entry.language);
    const slot = bySlot.get(key);
    if (!positive(entry.providerMatchId) || !byId.has(entry.providerMatchId)) add('MATCH_OUTSIDE_INVENTORY', `${path}.providerMatchId`);
    if (!reportDocumentScope.some(scope => scope.kind === entry.kind && scope.language === entry.language)) add('UNREVIEWED_ENTRY_DOCUMENT', path);
    if (seen.has(key)) {
      add('DUPLICATE_DOCUMENT_ENTRY', path);
      if (slot) { slot.valid = false; slot.status = null; }
      return;
    }
    seen.add(key);
    if (!availabilityStatuses.includes(entry.status)) add('INVALID_ENTRY_STATUS', `${path}.status`);
    if (!Array.isArray(entry.attempts)) { add('INVALID_ATTEMPTS', `${path}.attempts`); }
    else {
      if (entry.status === 'not_checked' ? entry.attempts.length !== 0 : entry.attempts.length === 0 || entry.status !== entry.attempts.at(-1)?.outcome) {
        add('CURRENT_STATUS_MISMATCH', `${path}.status`);
      }
      let previousTime = null;
      entry.attempts.forEach((attempt, attemptIndex) => {
        const at = `${path}.attempts[${attemptIndex}]`;
        const attemptStart = issues.length;
        if (!object(attempt)) { add('INVALID_ATTEMPT', at); return; }
        if (!timestamp(attempt.observedAt)) add('INVALID_OBSERVATION_TIMESTAMP', `${at}.observedAt`);
        else {
          if (previousTime !== null && Date.parse(attempt.observedAt) < previousTime) add('ATTEMPT_ORDER_MISMATCH', `${at}.observedAt`);
          if (timestamp(ledger.recordedAt) && Date.parse(attempt.observedAt) > Date.parse(ledger.recordedAt)) add('ATTEMPT_AFTER_RECORDING', `${at}.observedAt`);
          previousTime = Date.parse(attempt.observedAt);
        }
        if (!nonempty(attempt.channel)) add('MISSING_OBSERVATION_CHANNEL', `${at}.channel`);
        if (!availabilityStatuses.includes(attempt.outcome) || attempt.outcome === 'not_checked') add('INVALID_ATTEMPT_OUTCOME', `${at}.outcome`);
        if (attempt.outcome !== 'available' && !nonempty(attempt.evidence)) add('MISSING_OUTCOME_EVIDENCE', `${at}.evidence`);
        if (!validUrl(attempt.entryUrl, 'entry')) add('UNREVIEWED_ENTRY_URL', `${at}.entryUrl`);
        if (attempt.documentUrl !== null && !validUrl(attempt.documentUrl, 'document')) add('UNREVIEWED_DOCUMENT_URL', `${at}.documentUrl`);
        if (typeof attempt.opened !== 'boolean') add('INVALID_OPENED_FLAG', `${at}.opened`);
        if (attempt.opened === true && !validUrl(attempt.documentUrl, 'document')) add('OPENED_WITHOUT_DOCUMENT_URL', `${at}.documentUrl`);
        if (attempt.pageCount !== null && !positive(attempt.pageCount)) add('INVALID_PAGE_COUNT', `${at}.pageCount`);
        if (attempt.contextReview !== null && !object(attempt.contextReview)) add('INVALID_CONTEXT_REVIEW', `${at}.contextReview`);
        if (attempt.outcome === 'unavailable' && attempt.opened !== false) add('UNAVAILABLE_OPENED_CONTRADICTION', at);
        if (attempt.outcome === 'parse_failed' && !validUrl(attempt.documentUrl, 'document')) add('PARSE_FAILURE_WITHOUT_DOCUMENT', at);
        if (attempt.outcome === 'available') {
          if (attempt.channel !== 'official_browser_viewer' || attempt.opened !== true || !validUrl(attempt.documentUrl, 'document') || !positive(attempt.pageCount)) add('DOCUMENT_NOT_INSPECTED', at);
          const context = object(attempt.contextReview) ? attempt.contextReview : {};
          const match = byId.get(entry.providerMatchId);
          const expectedTitle = typeof entry.kind === 'string' ? titles[entry.kind] : null;
          if (!match || context.tournamentId !== ledger.tournamentId || context.seasonLabel !== ledger.seasonLabel ||
            !positive(match.match_no) || context.sourceMatchNumber !== match.match_no || match.start_date === null || context.date !== match.start_date ||
            context.homeTournamentTeamId !== match.home_team || context.awayTournamentTeamId !== match.away_team ||
            !nonempty(context.printedHomeTeam) || normalized(context.printedHomeTeam) !== normalized(participants.get(match.home_team)?.name_en) ||
            !nonempty(context.printedAwayTeam) || normalized(context.printedAwayTeam) !== normalized(participants.get(match.away_team)?.name_en) ||
            normalized(context.printedDocumentKind) !== normalized(expectedTitle)) add('DOCUMENT_CONTEXT_MISMATCH', `${at}.contextReview`);
          if (!positive(attempt.pageCount) || !Array.isArray(context.pagesInspected) || context.pagesInspected.length !== attempt.pageCount ||
            new Set(context.pagesInspected).size !== attempt.pageCount || context.pagesInspected.some(page => !positive(page) || page > attempt.pageCount)) {
            add('INCOMPLETE_PAGE_INSPECTION', `${at}.contextReview.pagesInspected`);
          }
          if (validUrl(attempt.documentUrl, 'document')) {
            const canonicalUrl = new URL(attempt.documentUrl).href;
            const previousKey = availableUrls.get(canonicalUrl);
            if (previousKey && previousKey !== key) add('DOCUMENT_URL_CONTEXT_CONFLICT', `${at}.documentUrl`);
            availableUrls.set(canonicalUrl, key);
          }
        }
        let archived = false;
        if (attempt.archive !== null) {
          const archive = attempt.archive;
          if (!object(archive) || !safeRelative(archive.filename) || !archive.filename.endsWith('.pdf') ||
            !positive(archive.bytes) || typeof archive.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(archive.sha256) || !timestamp(archive.archivedAt)) add('INVALID_ARCHIVE', `${at}.archive`);
          else {
            if (timestamp(ledger.recordedAt) && Date.parse(archive.archivedAt) > Date.parse(ledger.recordedAt)) add('ARCHIVE_AFTER_RECORDING', `${at}.archive.archivedAt`);
            if (!validUrl(attempt.documentUrl, 'document')) add('ARCHIVE_WITHOUT_DOCUMENT_URL', `${at}.archive`);
            if (archiveHashes.has(archive.filename) && archiveHashes.get(archive.filename) !== archive.sha256) add('ARCHIVE_PATH_CONFLICT', `${at}.archive.filename`);
            archiveHashes.set(archive.filename, archive.sha256);
            if (typeof readArchive !== 'function') add('ARCHIVE_READER_REQUIRED', `${at}.archive`);
            else try {
              const bytes = readArchive(archive.filename);
              if (!isBytes(bytes)) add('ARCHIVE_BYTES_REQUIRED', `${at}.archive`);
              else {
                const hash = digest(bytes);
                const pdfSignature = Buffer.from(bytes).subarray(0, 5).toString('ascii') === '%PDF-';
                if (bytes.byteLength !== archive.bytes) add('ARCHIVE_SIZE_MISMATCH', `${at}.archive.bytes`);
                if (hash !== archive.sha256) add('ARCHIVE_CHECKSUM_MISMATCH', `${at}.archive.sha256`);
                if (!pdfSignature) add('ARCHIVE_NOT_PDF', `${at}.archive`);
                archived = bytes.byteLength === archive.bytes && hash === archive.sha256 && pdfSignature;
                // Identical bytes cannot support two incompatible available-document identities.
                // A conflict observation may intentionally preserve the wrong document as evidence.
                if (archived && attempt.outcome === 'available') {
                  const previousKey = availableArchiveHashes.get(hash);
                  if (previousKey && previousKey !== key) add('ARCHIVE_CONTENT_CONTEXT_CONFLICT', `${at}.archive.sha256`);
                  availableArchiveHashes.set(hash, key);
                }
              }
            } catch { add('ARCHIVE_UNREADABLE', `${at}.archive.filename`); }
          }
        }
        if (slot && issues.length === attemptStart) {
          slot.everAvailable ||= attempt.outcome === 'available';
          slot.browserOpened ||= attempt.channel === 'official_browser_viewer' && attempt.opened;
          slot.archived ||= archived;
          slot.availableAndArchived ||= attempt.outcome === 'available' && archived;
          if (archived) slot.archivedAttempts++;
        }
      });
    }
    if (slot) {
      slot.observed = Array.isArray(entry.attempts) && entry.attempts.length > 0;
      slot.attemptCount = Array.isArray(entry.attempts) ? entry.attempts.length : 0;
      slot.valid = issues.length === startIssues;
      slot.status = slot.valid ? entry.status : null;
    }
  });

  const resultSlots = slots.filter(slot => slot.inResults);
  const excludedSlots = slots.filter(slot => !slot.inResults);
  const summarise = selected => ({slots: selected.length, observedSlots: selected.filter(slot => slot.observed).length,
    invalidSlots: selected.filter(slot => !slot.valid).length, attempts: selected.reduce((sum, slot) => sum + slot.attemptCount, 0),
    currentStatuses: countStatuses(selected), everAvailableSlots: selected.filter(slot => slot.everAvailable).length,
    browserOpenedSlots: selected.filter(slot => slot.browserOpened).length, archivedSlots: selected.filter(slot => slot.archived).length,
    availableAndArchivedSlots: selected.filter(slot => slot.availableAndArchived).length,
    archivedAttempts: selected.reduce((sum, slot) => sum + slot.archivedAttempts, 0)});
  const integrityOk = issues.length === 0;
  return {schemaVersion: 1, observationId: ledger.observationId ?? null, recordedAt: ledger.recordedAt ?? null,
    tournamentId: ledger.tournamentId ?? null, seasonLabel: ledger.seasonLabel ?? null, inventorySha256,
    integrityOk, canImport: false, allScopeComplete: false,
    reportAvailabilityComplete: integrityOk && resultSlots.length > 0 && resultSlots.every(slot => slot.status === 'available'),
    meaning: 'Dated browser observations within the captured inventory and declared EN document scope only; browser opening, parsing and archived bytes are distinct. No registration, other-language or competition completeness is certified.',
    counts: {inventoryMatches: matches.length, resultsMatches: resultIds.size, ...summarise(slots)},
    results: summarise(resultSlots),
    excludedFromResults: {providerMatchIds: [...new Set(excludedSlots.map(slot => slot.providerMatchId))].sort((a, b) => a - b),
      interpretation: 'Unresolved inventory records outside the captured results filter; no absence of documents inferred.', ...summarise(excludedSlots)},
    slots, issues};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 4) throw new Error('Usage: node scripts/audit-report-availability.mjs <ledger.json> <inventory.json>');
    const ledgerPath = realpathSync(resolve(process.argv[2]));
    const inventoryPath = realpathSync(resolve(process.argv[3]));
    const ledger = JSON.parse(readFileSync(ledgerPath, 'utf8'));
    if (ledger.inventory?.filename !== basename(inventoryPath)) throw new Error('INVENTORY_FILENAME_MISMATCH');
    const archiveRoot = realpathSync(dirname(ledgerPath));
    const readArchive = filename => {
      if (!safeRelative(filename)) throw new Error('INVALID_ARCHIVE_PATH');
      const path = realpathSync(resolve(archiveRoot, filename));
      const within = relative(archiveRoot, path);
      if (!within || isAbsolute(within) || within === '..' || within.startsWith('../') || within.startsWith('..\\')) throw new Error('ARCHIVE_OUTSIDE_LEDGER_DIRECTORY');
      return readFileSync(path);
    };
    const result = auditReportAvailability(ledger, readFileSync(inventoryPath), readArchive);
    console.log(JSON.stringify(result, null, 2));
    if (!result.integrityOk) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
