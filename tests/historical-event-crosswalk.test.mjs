import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, copyFileSync, mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildHistoricalEventCrosswalk, loadHistoricalEventInputs,
  renderHistoricalEventObservationSql} from '../scripts/preview-historical-event-crosswalk.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const reviewPath = 'data-staging/thai-league-2/2025-26/edition-208-event-crosswalk-review-20261010.json';
const sourceManifest = JSON.parse(readFileSync(resolve(root, reviewPath), 'utf8'));
const realCandidate = JSON.parse(readFileSync(resolve(root, sourceManifest.inputs.candidate.path), 'utf8'));
// Loader tests use a synthetic subprocess double, not a claim of fresh PDF extraction.
const syntheticRun = () => ({status: 0, stdout: JSON.stringify(realCandidate)});
const load = (path, directory, run = syntheticRun) => loadHistoricalEventInputs(path, directory,
  {python: 'synthetic-python-process-double', run});
const retained = load(reviewPath, root);
const input = () => structuredClone(retained);
const build = data => buildHistoricalEventCrosswalk(data, {asOf: data.observation.observedAt});
const reject = (change, pattern) => {
  const data = input();
  change(data);
  assert.throws(() => build(data), pattern);
};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const eventId = 'EVT_PIPE03_TL208_37039';
const sourceReference = '["thaileague","2025/26",208,304]';
const editionId = 'CPS_PIPE03_T2_2025_26';
const collision = (data, key, row) => {
  data.observation.collisions[key].push(row);
  data.observation.collisionCounts[key] = data.observation.collisions[key].length;
};
// Synthetic collision rows are mutations of the retained observation, not DB evidence.
const syntheticRows = () => ({
  events: {...retained.observation.collisions.events[0], id: eventId, edition_id: editionId,
    provider_event_key: '37039', published: false},
  eventRevisions: {...retained.observation.collisions.eventRevisions[0], event_id: eventId,
    published: false},
  reportLinks: {...retained.observation.collisions.reportLinks[0], event_id: eventId,
    source_reference: sourceReference},
  privateLinks: {event_id: eventId, match_id: 'MAT_SYNTHETIC_PRIVATE',
    club_id: 'CLB_POLICE_TERO', review_reference: 'SYNTHETIC_TEST'},
  audiences: {...retained.observation.collisions.audiences[0], edition_id: editionId},
  reports: {...retained.observation.collisions.reports[0], source_reference: sourceReference,
    published: false},
});

test('retained triple maps provider identity, printed numbers and ordered clubs without approval', () => {
  const result = build(input());
  assert.equal(result.status, 'SHARED_EVENT_CROSSWALK_PREVIEW_NOT_APPROVAL');
  assert.deepEqual(result.summary, {matches: 3, candidateMatches: 3, conflicts: 0,
    canonicalEventsBound: 0, selections: 132});
  assert.equal(result.editionId, editionId);
  assert.deepEqual(result.matches.map(m => [m.providerMatchId, m.sourceMatchNumber,
    m.clubs.home.tournamentTeamId, m.clubs.home.providerClubId, m.clubs.home.canonicalClubId,
    m.clubs.away.tournamentTeamId, m.clubs.away.providerClubId, m.clubs.away.canonicalClubId]), [
    [37039, 304, 6434, 126, 'CLB_ENG008_007', 6439, 127, 'CLB_ENG008_015'],
    [37038, 305, 6436, 27, 'CLB_ENG013_064', 6443, 116, 'CLB_PIPE03_TRAT'],
    [37037, 306, 6429, 119, 'CLB_ENG008_009', 6444, 196, 'CLB_ENG013_007'],
  ]);
  assert.deepEqual(result.matches.map(m => [m.facts.homeScore, m.facts.awayScore]), [[3, 4], [1, 1], [3, 3]]);
  for (const match of result.matches) {
    assert.equal(match.proposedEvent.id, `EVT_PIPE03_TL208_${match.providerMatchId}`);
    assert.equal(match.proposedEvent.providerEventKey, String(match.providerMatchId));
    assert.equal(match.proposedEvent.providerNamespace, 'thaileague');
    assert.equal(match.sourceReference, JSON.stringify(['thaileague', '2025/26', 208, match.sourceMatchNumber]));
    assert.equal(match.facts.localDate, '2026-04-25');
    assert.equal(match.facts.status, 'FINISHED');
    assert.equal(match.facts.kickoffAt, null);
    assert.equal(match.kickoffAsPrinted, '18:00');
    assert.equal(match.kickoffResolution, 'TIMEZONE_NOT_BOUND');
    assert.equal(match.contractCheck, 'READY');
    assert.equal(match.canonicalEventId, null);
    assert.equal(match.canImport, false);
    assert.deepEqual(match.initialTokens, {expectedRevision: 0, expectedHash: null});
    assert.match(match.proposedEvent.evidenceSha256, /^[a-f0-9]{64}$/);
    for (const side of ['home', 'away']) assert.equal(match.clubs[side].participantEvidenceId,
      `EVD_PIPE03_E208_TT_${match.clubs[side].tournamentTeamId}`);
  }
});

test('preview is deterministic, nonmutating and contains no commands or private fixture IDs', () => {
  const data = input(), before = structuredClone(data), result = build(data);
  assert.deepEqual(result, build(data));
  assert.deepEqual(data, before);
  assert.equal(result.canImport, false);
  assert.equal(result.writesPerformed, 0);
  for (const key of ['canonicalBindings', 'playerBindings', 'audienceChanges']) assert.deepEqual(result[key], []);
  const visit = value => {
    if (!value || typeof value !== 'object') return;
    for (const [key, item] of Object.entries(value)) {
      assert.ok(!['command', 'commands', 'importRows', 'matchId', 'privateMatchId', 'match_id'].includes(key), key);
      visit(item);
    }
  };
  visit(result);
});

test('observation refresh changes observation hash but not immutable proposed event identity', () => {
  const data = input(), first = build(data);
  data.observation.observedAt = new Date(Date.parse(data.observation.observedAt) + 60000).toISOString();
  const refreshed = build(data);
  assert.notEqual(first.observation.sha256, refreshed.observation.sha256);
  assert.deepEqual(first.matches.map(m => m.proposedEvent), refreshed.matches.map(m => m.proposedEvent));
});

test('saved preview exactly reproduces at its retained asOf without consulting the current clock', () => {
  const saved = JSON.parse(readFileSync(resolve(root,
    'data-staging/thai-league-2/2025-26/edition-208-event-crosswalk-preview-20261010.json'), 'utf8'));
  assert.deepEqual(buildHistoricalEventCrosswalk(input(), {asOf: saved.observation.asOf}), saved);
});

test('wrong review scope, provider selection and duplicate provider IDs fail closed', () => {
  for (const change of [
    d => { d.review.editionId = 'CPS_ENG008_001'; },
    d => { d.review.projectId = 'foreign-project'; },
    d => { d.review.canImport = true; },
    d => { d.review.writesPerformed = 1; },
    d => { d.review.matchIds[0] = 37031; },
  ]) reject(change, /REVIEW_SCOPE_REQUIRED/);
  reject(d => { d.review.matches[0].providerMatchId = 37031; }, /DUPLICATE_OR_UNSCOPED_MATCH/);
  reject(d => { d.review.matches[1] = structuredClone(d.review.matches[0]); }, /DUPLICATE_OR_UNSCOPED_MATCH/);
  reject(d => { d.review.matches[0].proposedEventId = 'EVT_OTHER'; }, /PROPOSED_ID_MISMATCH/);
});

test('printed match number, source reference, date, stage and match day must match retained source', () => {
  for (const [key, value] of [['sourceMatchNumber', 37039], ['sourceReference', '["thaileague","2025/26",208,37039]'],
    ['date', '2026-04-26'], ['stageId', 1195], ['matchDayId', 7325]]) {
    reject(d => { d.review.matches[0][key] = value; }, /EXPLICIT_SOURCE_CONTEXT_MISMATCH/);
  }
  reject(d => { d.identityReview.matches[0].sourceReference = '["thaileague","2026/27",226,304]'; }, /REPORT_SCOPE_MISMATCH/);
  reject(d => { d.identityReview.matches[0].season = '2026/27'; }, /FINISHED_SOURCE_REQUIRED/);
  reject(d => { d.identityReview.matches[0].tournamentId = 226; }, /FINISHED_SOURCE_REQUIRED/);
});

test('ordered provider clubs and canonical Bangkok FC cannot be swapped or guessed', () => {
  reject(d => { d.review.matches[0].clubs.home.providerClubId = 127; }, /ORDERED_PROVIDER_CLUB_MISMATCH/);
  reject(d => { d.review.matches[0].clubs.home.tournamentTeamId = 6439; }, /ORDERED_PROVIDER_CLUB_MISMATCH/);
  reject(d => {
    const clubs = d.review.matches[0].clubs;
    [clubs.home, clubs.away] = [clubs.away, clubs.home];
  }, /ORDERED_PROVIDER_CLUB_MISMATCH/);
  reject(d => { d.review.matches[1].clubs.home.canonicalClubId = 'CLB_ENG013_005'; }, /CANONICAL_CLUB_MISMATCH/);
});

test('held extraction, unresolved facts, fingerprints and document drift are rejected', () => {
  reject(d => { d.candidate.matches.find(m => m.providerMatchId === 37039).extractionChecksPassed = false; },
    /EXTRACTION_NOT_READY_FOR_IDENTITY_REVIEW/);
  reject(d => { d.candidate.matches.find(m => m.providerMatchId === 37039).issues.push('SYNTHETIC_HELD'); },
    /EXTRACTION_NOT_READY_FOR_IDENTITY_REVIEW/);
  reject(d => { d.identityReview.matches[0].reportFingerprint = '0'.repeat(64); }, /REPORT_EVIDENCE_MISMATCH/);
  reject(d => { d.candidate.matches.find(m => m.providerMatchId === 37039).documents[0].sha256 = '0'.repeat(64); },
    /REPORT_EVIDENCE_MISMATCH/);
  reject(d => { d.candidate.matches.find(m => m.providerMatchId === 37039).header.venueAsPrinted = 'Changed'; },
    /REPORT_EVIDENCE_MISMATCH/);
  reject(d => { d.review.matches[0].kickoffAt = '2026-04-25T11:00:00Z'; }, /PRINTED_FACT_PROJECTION_MISMATCH/);
  reject(d => { d.review.matches[0].kickoffAsPrinted = '19:00'; }, /PRINTED_FACT_PROJECTION_MISMATCH/);
  reject(d => { d.review.matches[0].venueName = 'Guessed venue'; }, /PRINTED_FACT_PROJECTION_MISMATCH/);
});

test('foundation receipt, readback, live participation and evidence remain mandatory', () => {
  for (const [key, value] of [['status', 'REHEARSED_ONLY'], ['committedRows', 65], ['updatedRows', 1],
    ['deletedRows', 1], ['independentReadback', false], ['afterSha256', '0'.repeat(64)]]) {
    reject(d => { d.foundationReceipt[key] = value; }, /FOUNDATION_RECEIPT_REQUIRED/);
  }
  reject(d => { d.foundationPostflight.foundation.clubs[0].name = 'Changed'; }, /FOUNDATION_RECEIPT_REQUIRED/);
  reject(d => { d.foundationReview.proposedIds.edition = 'CPS_ENG008_001'; }, /FOUNDATION_SCOPE_MISMATCH/);
  reject(d => { d.observation.foundation.participants = d.observation.foundation.participants.filter(p =>
    !(p.competition_season_id === editionId && p.club_id === 'CLB_ENG008_007')); }, /LIVE_FOUNDATION_MISMATCH/);
  reject(d => { d.observation.foundation.participantEvidence.find(p =>
    p.edition_id === editionId && p.club_id === 'CLB_ENG008_007').evidence_id = 'EVD_FOREIGN'; }, /LIVE_FOUNDATION_MISMATCH/);
  reject(d => { d.observation.foundation.evidence.find(e => e.id === 'EVD_PIPE03_E208_TT_6434').source_entity_id =
    'tournament_team:6439'; }, /LIVE_FOUNDATION_MISMATCH/);
  reject(d => { d.observation.foundation.clubs.find(c => c.id === 'CLB_ENG008_007').name = 'Changed'; },
    /FOUNDATION_BASELINE_CHANGED/);
  reject(d => { d.observation.foundation.participants.push({...d.observation.foundation.participants.find(p =>
    p.competition_season_id === editionId), club_id: 'CLB_SYNTHETIC_EXTRA'}); }, /EXACT_EDITION_PARTICIPANTS_REQUIRED/);
});

test('frozen foundation receipt rejects approval provenance or inserted-row digest tampering', () => {
  for (const change of [
    d => { d.foundationReceipt.approvalId = 'SYNTHETIC_OTHER_APPROVAL'; },
    d => { d.foundationReceipt.approvalSha256 = '0'.repeat(64); },
    d => { d.foundationReceipt.inputSha256.review = '0'.repeat(64); },
    d => { d.foundationReceipt.insertedRows.clubs[0].name = 'Synthetic changed receipt'; },
  ]) reject(change, /FOUNDATION_RECEIPT_REQUIRED/);
});

test('truncated old foundation tables cannot pass merely because they received no commit inserts', () => {
  for (const key of ['countries', 'competitions', 'competitionDetails']) {
    assert.equal(retained.foundationReceipt.insertedRows[key].length, 0);
    assert.ok(retained.foundationPostflight.foundation[key].length > 0);
    reject(d => { d.observation.foundation[key] = []; }, /FOUNDATION_BASELINE_CHANGED/);
  }
});

test('an identity binding or import-ready candidate cannot be relabeled as an offline draft', () => {
  reject(d => { d.identityReview.canonicalBindings.push({playerId: 'PLY_SYNTHETIC'}); }, /UNBOUND_IDENTITY_REVIEW_REQUIRED/);
  reject(d => { d.identityReview.writesPerformed = 1; }, /UNBOUND_IDENTITY_REVIEW_REQUIRED/);
  reject(d => { d.candidate.canImport = true; }, /CANDIDATE_IMPORT_DISABLED_REQUIRED/);
});

for (const [key, expected] of Object.entries({events: 'EXISTING_EVENT_REQUIRES_RECONCILIATION',
  eventRevisions: 'EXISTING_EVENT_REVISION', reportLinks: 'EXISTING_REPORT_LINK',
  privateLinks: 'EXISTING_PRIVATE_LINK', reports: 'EXISTING_REPORT_REQUIRES_RECONCILIATION'})) {
  test(`synthetic ${key} collision is held, including unpublished or orphan rows`, () => {
    const data = input();
    collision(data, key, syntheticRows()[key]);
    const result = build(data), match = result.matches[0];
    assert.equal(result.summary.candidateMatches, 2);
    assert.equal(match.status, 'RECONCILIATION_REQUIRED');
    assert.deepEqual(match.conflicts, [expected]);
    assert.equal(match.contractCheck, 'NOT_PREPARED');
    assert.equal(match.initialTokens, null);
    assert.equal(match.canonicalEventId, null);
    assert.equal(match.canImport, false);
  });
}

test('synthetic event collisions check ID and provider/edition/key independently', () => {
  for (const changes of [{id: 'EVT_SYNTHETIC_DIFFERENT'},
    {provider_event_key: 'different', edition_id: 'CPS_ENG008_001'}]) {
    const data = input();
    collision(data, 'events', {...syntheticRows().events, ...changes});
    assert.deepEqual(build(data).matches[0].conflicts, ['EXISTING_EVENT_REQUIRES_RECONCILIATION']);
  }
});

test('synthetic same report scope under a different event is not reusable', () => {
  const data = input();
  collision(data, 'reportLinks', {...syntheticRows().reportLinks, event_id: 'EVT_SYNTHETIC_OTHER'});
  assert.deepEqual(build(data).matches[0].conflicts, ['EXISTING_REPORT_LINK']);
});

test('another edition provider key is not a binding and audience rows never grant import', () => {
  const data = input();
  collision(data, 'events', {...syntheticRows().events, id: 'EVT_SYNTHETIC_OTHER', edition_id: 'CPS_ENG008_001'});
  collision(data, 'audiences', syntheticRows().audiences);
  const result = build(data);
  assert.equal(result.summary.candidateMatches, 3);
  assert.equal(result.observation.existingEditionAudiences.length, 1);
  assert.equal(result.canImport, false);
  assert.deepEqual(result.audienceChanges, []);
});

test('each collision collection requires its complete count and unique rows', () => {
  for (const key of Object.keys(syntheticRows())) {
    reject(d => { delete d.observation.collisions[key]; }, /COMPLETE_COLLISION_STATE_REQUIRED/);
    reject(d => { d.observation.collisionCounts[key] += 1; }, /COMPLETE_COLLISION_STATE_REQUIRED/);
    reject(d => { d.observation.collisionCounts[key] = String(d.observation.collisionCounts[key]); },
      /COMPLETE_COLLISION_STATE_REQUIRED/);
    reject(d => { collision(d, key, syntheticRows()[key]); d.observation.collisions[key].pop(); },
      /COMPLETE_COLLISION_STATE_REQUIRED/);
    reject(d => { collision(d, key, syntheticRows()[key]); collision(d, key, syntheticRows()[key]); },
      /DUPLICATE_COLLISION_ROW/);
  }
});

test('malformed collision keys and revision types cannot silently evade collision detection', () => {
  for (const [key, field, value] of [['events', 'provider_event_key', 37039], ['events', 'id', 123],
    ['eventRevisions', 'revision', 'bad'], ['eventRevisions', 'revision', 0],
    ['reportLinks', 'event_revision', '1'], ['reports', 'revision', -1],
    ['privateLinks', 'match_id', null]]) {
    reject(d => { collision(d, key, {...syntheticRows()[key], [field]: value}); }, /MALFORMED_COLLISION_ROW/);
  }
  reject(d => { delete d.observation.collisions.events[0].published; }, /MALFORMED_COLLISION_ROW/);
});

test('fresh observation requires the intended project, full scope and read-only privileged snapshot', () => {
  for (const [key, value] of [['projectId', 'other-project'], ['readOnly', 'off'],
    ['isolation', 'read committed'], ['bypassRls', false], ['scope', 'PUBLISHED_ONLY']]) {
    reject(d => { d.observation[key] = value; }, /COMPLETE_READ_ONLY_OBSERVATION_REQUIRED/);
  }
  for (const observedAt of ['invalid', '2026-10-10', '2026-02-30T01:00:00Z']) {
    reject(d => { d.observation.observedAt = observedAt; }, /FRESH_POST_COMMIT_OBSERVATION_REQUIRED/);
  }
  const data = input(), observed = Date.parse(data.observation.observedAt);
  for (const asOf of [new Date(observed - 1).toISOString(), new Date(observed + 6 * 3600000 + 1).toISOString()]) {
    assert.throws(() => buildHistoricalEventCrosswalk(data, {asOf}), /FRESH_POST_COMMIT_OBSERVATION_REQUIRED/);
  }
  data.observation.observedAt = new Date(Date.parse(data.foundationReceipt.afterAt) - 1).toISOString();
  assert.throws(() => build(data), /FRESH_POST_COMMIT_OBSERVATION_REQUIRED/);
});

test('rendered observation SQL is rollback-only, reads all identities and separately counts them', () => {
  const sql = renderHistoricalEventObservationSql();
  assert.equal(sql, readFileSync(resolve(root, 'validation/pipe03-edition208-event-observation.sql'), 'utf8'));
  assert.match(sql, /^BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;/);
  assert.match(sql, /SET LOCAL search_path=pg_catalog,public;/);
  assert.match(sql, /rolsuper OR rolbypassrls/);
  assert.match(sql, /ROLLBACK;\s*$/);
  assert.doesNotMatch(sql, /\b(INSERT|UPDATE|DELETE|COMMIT|TRUNCATE|GRANT|CREATE)\b/i);
  assert.doesNotMatch(sql, /WHERE\s+published|published\s*=\s*true/i);
  for (const table of ['competition_events', 'competition_event_revisions', 'event_report_links',
    'club_event_links', 'edition_audiences', 'public_match_revisions']) {
    assert.ok(sql.includes(`FROM public.project_gm_${table}`), table);
    assert.ok(sql.includes(`SELECT count(*) FROM public.project_gm_${table}`), table);
  }
  assert.match(sql, /SELECT source_reference,revision,published,report_hash FROM/);
});

function temporaryFixture(t, {full = false} = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'gm-historical-crosswalk-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const manifest = structuredClone(retained.review);
  const write = (path, value) => {
    const target = resolve(directory, path);
    mkdirSync(dirname(target), {recursive: true});
    writeFileSync(target, typeof value === 'string' ? value : JSON.stringify(value));
  };
  if (full) {
    const paths = new Set(Object.values(manifest.inputs).map(i => i.path));
    for (const item of Object.values(retained.foundationReview.inputs)) paths.add(item.path);
    for (const match of retained.identityReview.matches) for (const doc of match.documents) {
      paths.add(join(dirname(manifest.inputs.candidate.path), doc.filename));
    }
    for (const path of paths) {
      mkdirSync(dirname(resolve(directory, path)), {recursive: true});
      copyFileSync(resolve(root, path), resolve(directory, path));
    }
  }
  write(reviewPath, manifest);
  return {directory, manifest, write};
}

test('synthetic loader manifest cannot add inputs, escape root or replace retained input bytes', t => {
  const fixture = temporaryFixture(t), {manifest, directory, write} = fixture;
  manifest.inputs.extra = {path: 'extra.json', sha256: '0'.repeat(64)};
  write(reviewPath, manifest);
  assert.throws(() => load(reviewPath, directory), /EXACT_INPUT_MANIFEST_REQUIRED/);
  delete manifest.inputs.extra;
  manifest.inputs.candidate.path = resolve(root, retained.review.inputs.candidate.path);
  write(reviewPath, manifest);
  assert.throws(() => load(reviewPath, directory), /RELATIVE_INPUT_PATH_REQUIRED/);
  manifest.inputs.candidate.path = 'changed.json';
  write('changed.json', '{}');
  write(reviewPath, manifest);
  assert.throws(() => load(reviewPath, directory), /INPUT_CHECKSUM_MISMATCH:candidate/);
  const nestedRoot = join(directory, 'nested');
  manifest.inputs.candidate.path = '../outside.json';
  write('outside.json', '{}');
  write(join('nested', reviewPath), manifest);
  assert.throws(() => load(reviewPath, nestedRoot), /INPUT_OUTSIDE_ROOT/);
});

test('synthetic copied fixture detects PDF byte drift even when all JSON inputs remain unchanged', t => {
  const {directory} = temporaryFixture(t, {full: true});
  assert.equal(build(load(reviewPath, directory)).summary.candidateMatches, 3);
  const doc = retained.identityReview.matches[0].documents[0];
  const path = resolve(directory, dirname(retained.review.inputs.candidate.path), doc.filename);
  const bytes = readFileSync(path);
  bytes[bytes.length - 1] ^= 1;
  writeFileSync(path, bytes);
  assert.throws(() => load(reviewPath, directory), /ARCHIVED_PDF_CHANGED/);
});

test('synthetic rehashed candidate cannot bypass the retained identity input hash chain', t => {
  const {directory, manifest, write} = temporaryFixture(t, {full: true});
  const changed = structuredClone(retained.candidate);
  changed.matches.find(m => m.providerMatchId === 37039).header.venueAsPrinted = 'Synthetic change';
  const bytes = JSON.stringify(changed);
  write(manifest.inputs.candidate.path, bytes);
  manifest.inputs.candidate.sha256 = hash(bytes);
  write(reviewPath, manifest);
  assert.throws(() => load(reviewPath, directory), /FROZEN_IDENTITY_INPUT_MISMATCH/);
});

test('loader requires explicit Python and constrains the synthetic subprocess invocation', () => {
  assert.throws(() => loadHistoricalEventInputs(reviewPath, root), /EXPLICIT_PYTHON_EXECUTABLE_REQUIRED/);
  const calls = [];
  const loaded = load(reviewPath, root, (program, args, options) => {
    calls.push({program, args, options});
    return syntheticRun();
  });
  assert.equal(build(loaded).summary.candidateMatches, 3);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].program, 'synthetic-python-process-double');
  assert.equal(calls[0].args[0], '-B');
  assert.match(calls[0].args[1], /extract-report-compatibility\.py$/);
  assert.deepEqual(calls[0].args.filter(a => a.startsWith('--')), ['--ledger', '--inventory', '--review']);
  assert.equal(calls[0].options.shell, false);
  assert.equal(calls[0].options.windowsHide, true);
  assert.equal(calls[0].options.timeout, 120000);
  assert.equal(calls[0].options.maxBuffer, 32 * 1024 * 1024);
});

test('synthetic process failure or different regenerated candidate is rejected', () => {
  assert.throws(() => load(reviewPath, root, () => ({status: 1, stdout: ''})), /FRESH_EXTRACTION_FAILED/);
  const changed = structuredClone(realCandidate);
  changed.matches.find(m => m.providerMatchId === 37039).header.venueAsPrinted = 'Synthetic changed extraction';
  assert.throws(() => load(reviewPath, root, () => ({status: 0, stdout: JSON.stringify(changed)})),
    /CANDIDATE_REGENERATION_MISMATCH/);
});

test('synthetic subprocess mutation of retained input bytes is detected after extraction', t => {
  for (const [key, error] of [['candidate', /REVIEW_INPUT_CHANGED_DURING_EXTRACTION/],
    ['review', /CROSSWALK_REVIEW_CHANGED_DURING_EXTRACTION/],
    ['observation', /CROSSWALK_INPUT_CHANGED_DURING_EXTRACTION/]]) {
    const {directory, manifest} = temporaryFixture(t, {full: true});
    assert.throws(() => load(reviewPath, directory, () => {
      const path = resolve(directory, key === 'review' ? reviewPath : manifest.inputs[key].path);
      writeFileSync(path, readFileSync(path, 'utf8') + '\n');
      return syntheticRun();
    }), error);
  }
});
