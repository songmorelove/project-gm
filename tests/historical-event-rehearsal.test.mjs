import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {foundationDigest} from '../scripts/rehearse-edition-foundation.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {eventFactsFromRow} from '../application/competition-event-writer.server.mjs';
import {loadHistoricalEventRehearsalInputs, validateHistoricalEventPreflight,
  buildHistoricalEventDelta, renderHistoricalEventPreflightSql,
  renderHistoricalEventRehearsalSql, verifyHistoricalEventRehearsal} from '../scripts/rehearse-historical-events.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const retainedInputs = loadHistoricalEventRehearsalInputs(root);
const retainedBefore = JSON.parse(readFileSync(new URL(
  '../data-staging/thai-league-2/2025-26/edition-208-event-rehearsal-preflight-20261010.json', import.meta.url), 'utf8'));
const setup = () => ({inputs: structuredClone(retainedInputs), before: structuredClone(retainedBefore)});
const options = before => ({asOf: before.context.observedAt});
const delta = ({inputs, before}) => buildHistoricalEventDelta(inputs, before, options(before));
const render = ({inputs, before}) => renderHistoricalEventRehearsalSql(inputs, before, options(before));
const reject = (change, pattern) => {
  const data = setup();
  change(data);
  assert.throws(() => delta(data), pattern);
};
const add = (before, key, row) => {
  before.context.collisions[key].push(structuredClone(row));
  before.context.collisionCounts[key] = before.context.collisions[key].length;
};
const candidateRows = () => delta(setup()).rows;
const present = (data, indices = [0, 1, 2], createdAt = data.before.context.observedAt) => {
  const rows = candidateRows();
  for (const index of indices) {
    add(data.before, 'events', rows.events[index]);
    add(data.before, 'eventRevisions', {...rows.eventRevisions[index], created_at: createdAt});
  }
};

// These receipt/readback fixtures simulate verifier inputs only. No SQL is executed.
function syntheticReceiptFixture() {
  const {inputs, before} = setup();
  const plan = buildHistoricalEventDelta(inputs, before, options(before));
  const after = structuredClone(before);
  after.context.observedAt = new Date(Date.parse(before.context.observedAt) + 2000).toISOString();
  const inside = {status: 'IN_TRANSACTION_EVENT_CHECKS_PASSED_NOT_COMMITTED',
    projectId: before.context.projectId, insertedRows: 6, constraintsForced: true,
    exactDelta: true, protectedUnchanged: true, foundationUnchanged: true, schemaUnchanged: true,
    preflightAt: before.context.observedAt, preflightSha256: foundationDigest(before),
    planSha256: foundationDigest(plan),
    observedAt: new Date(Date.parse(before.context.observedAt) + 1000).toISOString(),
    tentativeRows: {events: plan.rows.events, eventRevisions: plan.rows.eventRevisions.map(row =>
      ({...row, created_at: before.context.observedAt}))}};
  return {inputs, before, inside, after};
}
const verify = fixture => verifyHistoricalEventRehearsal(fixture.inputs, fixture.before, fixture.inside, fixture.after);

test('actual retained preflight proposes only three events and three first revisions', () => {
  const data = setup(), plan = delta(data);
  assert.equal(validateHistoricalEventPreflight(data.inputs, data.before, options(data.before)), true);
  assert.equal(plan.status, 'HISTORICAL_EVENT_DELTA_NOT_COMMIT_APPROVAL');
  assert.deepEqual(plan.summary, {matches: 3, proposedRows: 6, insertRows: 6, replay: 'ABSENT_DELTA'});
  assert.equal(plan.canImport, false);
  assert.equal(plan.canCommit, false);
  assert.equal(plan.writesPerformed, 0);
  assert.deepEqual(Object.keys(plan.rows).sort(), ['eventRevisions', 'events']);
  assert.deepEqual(plan.rows.events.map(e => [e.id, e.provider_event_key, e.home_club_id, e.away_club_id]), [
    ['EVT_PIPE03_TL208_37039', '37039', 'CLB_ENG008_007', 'CLB_ENG008_015'],
    ['EVT_PIPE03_TL208_37038', '37038', 'CLB_ENG013_064', 'CLB_PIPE03_TRAT'],
    ['EVT_PIPE03_TL208_37037', '37037', 'CLB_ENG008_009', 'CLB_ENG013_007'],
  ]);
  assert.deepEqual(plan.rows.eventRevisions.map(r => r.content_sha256), [
    '9a02c1c7a0a4c2ea690734fedfd5a4c99c81b4784016f94fc719c86483a61afb',
    'dde45491a000a3187335f7130018df7966ce11a1bce463cecae0c1ad115fd8b0',
    '0cc3c474e34c73309087c9f80f3e2ff85626f42270bf115a56c586d32614e727',
  ]);
  for (const [index, row] of plan.rows.eventRevisions.entries()) {
    assert.equal(row.event_id, plan.rows.events[index].id);
    assert.equal(row.revision, 1);
    assert.equal(row.published, true);
    assert.equal(row.local_date, '2026-04-25');
    assert.equal(row.kickoff_at, null);
    assert.equal(row.status, 'FINISHED');
    assert.equal(row.content_sha256, fingerprint(eventFactsFromRow(row)));
    assert.equal(Object.hasOwn(row, 'created_at'), false);
    assert.equal(plan.rows.events[index].evidence_sha256, data.inputs.crosswalk.matches[index].proposedEvent.evidenceSha256);
  }
  assert.ok(plan.states.every(s => s.status === 'ABSENT'));
});

test('plan and SQL rendering are deterministic and leave retained inputs untouched', () => {
  const data = setup(), original = structuredClone(data);
  assert.deepEqual(delta(data), delta(data));
  assert.equal(render(data), render(data));
  assert.deepEqual(data, original);
});

test('all six exact rows including generated metadata produce no insert replay', () => {
  for (const timestamp of [retainedBefore.context.observedAt, retainedBefore.context.observedAt.replace('Z', '+00:00')]) {
    const data = setup();
    present(data, [0, 1, 2], timestamp);
    const plan = delta(data);
    assert.equal(plan.summary.replay, 'ALREADY_PRESENT');
    assert.equal(plan.summary.insertRows, 0);
    assert.ok(plan.states.every(s => s.status === 'EXACT_PRESENT'));
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
});

test('partial exact batch is not completed automatically by renderer', () => {
  for (const indices of [[0], [0, 1]]) {
    const data = setup();
    present(data, indices);
    assert.equal(delta(data).summary.replay, 'PARTIAL_REPLAY');
    assert.equal(delta(data).summary.insertRows, 0);
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
});

test('event-only and orphan-revision partial pairs are conflicts rather than inserts', () => {
  for (const key of ['events', 'eventRevisions']) {
    const data = setup(), row = candidateRows()[key][0];
    add(data.before, key, key === 'events' ? row : {...row, created_at: data.before.context.observedAt});
    assert.equal(delta(data).summary.replay, 'CONFLICT');
    assert.equal(delta(data).states[0].status, 'CONFLICT');
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
});

test('unpublished events, unpublished revisions and extra draft history cannot become exact replay', () => {
  for (const change of [
    d => { d.before.context.collisions.events.at(-3).published = false; },
    d => { d.before.context.collisions.eventRevisions.at(-3).published = false; },
    d => { add(d.before, 'eventRevisions', {...candidateRows().eventRevisions[0], revision: 2,
      published: false, created_at: d.before.context.observedAt}); },
  ]) {
    const data = setup();
    present(data);
    change(data);
    assert.equal(delta(data).summary.replay, 'CONFLICT');
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
});

test('changed identity, evidence, facts or hash cannot pass as already present', () => {
  for (const [key, field, value] of [['events', 'evidence_sha256', '0'.repeat(64)],
    ['events', 'away_club_id', 'CLB_ENG008_009'], ['eventRevisions', 'home_score', 99],
    ['eventRevisions', 'content_sha256', '0'.repeat(64)], ['eventRevisions', 'review_reference', 'SYNTHETIC_OTHER']]) {
    const data = setup();
    present(data);
    data.before.context.collisions[key].at(-3)[field] = value;
    assert.equal(delta(data).summary.replay, 'CONFLICT');
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
});

test('missing, invalid or future revision timestamp is not exact present metadata', () => {
  for (const timestamp of [null, 'not-a-date', '2026-10-10', '2026-02-30T00:00:00.000Z',
    new Date(Date.parse(retainedBefore.context.observedAt) + 1000).toISOString()]) {
    const data = setup();
    present(data, [0, 1, 2], timestamp);
    assert.equal(delta(data).summary.replay, 'CONFLICT');
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
  const data = setup();
  present(data);
  delete data.before.context.collisions.eventRevisions.at(-1).created_at;
  assert.equal(delta(data).summary.replay, 'CONFLICT');
});

test('both canonical ID and provider tuple collisions block the bounded plan', () => {
  for (const changed of [{id: 'EVT_SYNTHETIC_DIFFERENT'},
    {provider_event_key: 'different', edition_id: 'CPS_ENG008_001'}]) {
    const data = setup();
    add(data.before, 'events', {...candidateRows().events[0], ...changed});
    assert.equal(delta(data).summary.replay, 'CONFLICT');
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
});

test('synthetic report, report-link and private-link dependencies require reconciliation', () => {
  const ref = retainedInputs.crosswalk.matches[0].sourceReference;
  const eventId = candidateRows().events[0].id;
  const rows = {
    reports: {...retainedBefore.context.collisions.reports[0], source_reference: ref, published: false},
    reportLinks: {...retainedBefore.context.collisions.reportLinks[0], event_id: eventId, source_reference: ref},
    privateLinks: {match_id: 'MAT_SYNTHETIC_PRIVATE', club_id: 'CLB_POLICE_TERO', event_id: eventId,
      edition_id: 'CPS_PIPE03_T2_2025_26', home_club_id: 'CLB_ENG008_007', away_club_id: 'CLB_ENG008_015',
      review_reference: 'SYNTHETIC_TEST_ONLY'},
  };
  for (const [key, row] of Object.entries(rows)) {
    const data = setup();
    add(data.before, key, row);
    assert.equal(delta(data).states[0].status, 'LINKED_RECONCILIATION');
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
});

test('foundation, existing shared records and historical audience scope cannot silently change', () => {
  reject(d => { d.before.context.foundation.countries.pop(); }, /FOUNDATION_BASELINE_CHANGED/);
  reject(d => { d.before.context.collisions.events[0].published = false; }, /EXISTING_SHARED_STATE_CHANGED/);
  reject(d => { add(d.before, 'audiences', {...d.before.context.collisions.audiences[0],
    edition_id: 'CPS_PIPE03_T2_2025_26'}); }, /HISTORICAL_AUDIENCE_REQUIRES_REVIEW/);
});

test('fixed source artifact and every schema category are pinned', () => {
  reject(d => { d.inputs.crosswalk.matches[0].facts.homeScore = 99; }, /FROZEN_CROSSWALK_INPUTS_REQUIRED/);
  reject(d => { d.inputs.baselineContext.observedAt = '2026-10-10T00:00:00.000Z'; }, /FROZEN_CROSSWALK_INPUTS_REQUIRED/);
  for (const key of Object.keys(retainedBefore.schema)) {
    reject(d => { d.before.schema[key].push({synthetic: true}); }, /REVIEWED_SCHEMA_REQUIRED/);
  }
});

test('project, read-only transaction, bypass-RLS and complete collision counts are required', () => {
  for (const [key, value] of [['projectId', 'other-project'], ['readOnly', 'off'], ['bypassRls', false],
    ['isolation', 'read committed'], ['scope', 'PUBLISHED_ONLY']]) {
    reject(d => { d.before.context[key] = value; }, /READ_ONLY_VALIDATION_PREFLIGHT_REQUIRED/);
  }
  reject(d => { d.before.replicationRole = 'replica'; }, /READ_ONLY_VALIDATION_PREFLIGHT_REQUIRED/);
  for (const key of Object.keys(retainedBefore.context.collisions)) {
    reject(d => { delete d.before.context.collisions[key]; }, /COMPLETE_COLLISION_STATE_REQUIRED/);
    reject(d => { d.before.context.collisionCounts[key] += 1; }, /COMPLETE_COLLISION_STATE_REQUIRED/);
    reject(d => { d.before.context.collisionCounts[key] = String(d.before.context.collisionCounts[key]); },
      /COMPLETE_COLLISION_STATE_REQUIRED/);
  }
});

test('malformed collision rows and duplicate rows are not completeness evidence', () => {
  for (const row of [null, [], {}, {id: 123}, {...candidateRows().events[0], provider_event_key: 37039}]) {
    reject(d => { add(d.before, 'events', row); }, /INVALID_COLLISION_ROW/);
  }
  reject(d => { add(d.before, 'events', d.before.context.collisions.events[0]); }, /INVALID_COLLISION_ROW/);
});

test('count-matching empty objects fail in every collision table', () => {
  for (const key of Object.keys(retainedBefore.context.collisions)) {
    reject(d => { add(d.before, key, {}); }, /INVALID_COLLISION_ROW/);
  }
});

test('same identity keys with different nonkey data cannot evade duplicate-row rejection', () => {
  reject(d => { add(d.before, 'events', {...d.before.context.collisions.events[0], evidence_sha256: '0'.repeat(64)}); },
    /INVALID_COLLISION_ROW/);
  reject(d => { add(d.before, 'eventRevisions', {...d.before.context.collisions.eventRevisions[0], published: false}); },
    /INVALID_COLLISION_ROW/);
});

test('preflight freshness rejects invalid, premature, future or expired snapshots', () => {
  for (const value of ['invalid', '2026-10-10', '2026-02-30T00:00:00.000Z',
    new Date(Date.parse(retainedInputs.crosswalk.observation.asOf) - 1).toISOString()]) {
    reject(d => { d.before.context.observedAt = value; }, /FRESH_PREFLIGHT_REQUIRED/);
  }
  const {inputs, before} = setup(), timestamp = Date.parse(before.context.observedAt);
  for (const asOf of [new Date(timestamp - 1).toISOString(), new Date(timestamp + 6 * 3600000 + 1).toISOString()]) {
    assert.throws(() => buildHistoricalEventDelta(inputs, before, {asOf}), /FRESH_PREFLIGHT_REQUIRED/);
  }
});

test('all protected fingerprints require exact collection and well-formed counts/hashes', () => {
  reject(d => { delete d.before.protected.players; }, /PROTECTED_FINGERPRINTS_REQUIRED/);
  reject(d => { d.before.protected.players.count = -1; }, /PROTECTED_FINGERPRINTS_REQUIRED/);
  reject(d => { d.before.protected.players.md5 = 'not-a-hash'; }, /PROTECTED_FINGERPRINTS_REQUIRED/);
});

test('SQL contains two fixed three-row inserts and mandatory terminal rollback, never commit/update/delete', () => {
  const sql = render(setup());
  assert.match(sql, /BEGIN ISOLATION LEVEL REPEATABLE READ;/);
  assert.match(sql, /SET LOCAL search_path=pg_catalog,public;/);
  assert.match(sql, /SET LOCAL standard_conforming_strings=on;/);
  assert.match(sql, /interval '15 minutes'/);
  assert.match(sql, /LOCK TABLE public\.project_gm_competition_events,public\.project_gm_competition_event_revisions IN SHARE ROW EXCLUSIVE MODE;/);
  assert.deepEqual([...sql.matchAll(/INSERT INTO public\.(\w+)/g)].map(m => m[1]),
    ['project_gm_competition_events', 'project_gm_competition_event_revisions']);
  assert.equal((sql.match(/IF affected<>3/g) ?? []).length, 2);
  assert.match(sql, /IF inserted<>6/);
  assert.match(sql, /created_at/);
  assert.ok(sql.indexOf('Event exact baseline mismatch') < sql.indexOf('INSERT INTO'));
  assert.ok(sql.indexOf('SET CONSTRAINTS ALL IMMEDIATE') > sql.lastIndexOf('INSERT INTO'));
  assert.ok(sql.indexOf('Event exact delta mismatch') > sql.indexOf('SET CONSTRAINTS ALL IMMEDIATE'));
  assert.ok(sql.indexOf('IN_TRANSACTION_EVENT_CHECKS_PASSED_NOT_COMMITTED') > sql.indexOf('Event exact delta mismatch'));
  assert.doesNotMatch(sql, /\b(COMMIT|UPDATE|DELETE|TRUNCATE|GRANT|CREATE)\b/i);
  assert.doesNotMatch(sql, /ON CONFLICT|DO NOTHING/i);
  assert.match(sql, /SELECT current_setting\('project_gm\.event_rehearsal'\)::jsonb AS rehearsal;\s*ROLLBACK;\s*$/);
});

test('preflight SQL is read-only rollback-only and includes schema/side-effect inventories', () => {
  const sql = renderHistoricalEventPreflightSql();
  assert.equal(sql, readFileSync(new URL('../validation/pipe03-edition208-event-rehearsal-observation.sql', import.meta.url), 'utf8'));
  assert.match(sql, /^BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;/);
  assert.match(sql, /ROLLBACK;\s*$/);
  assert.doesNotMatch(sql, /\b(INSERT|COMMIT|UPDATE|DELETE|TRUNCATE|GRANT|CREATE)\b/i);
  for (const key of ['incomingForeignKeys', 'internalTriggers', 'policies', 'indexes', 'protected', 'replicationRole']) {
    assert.ok(sql.includes(`'${key}'`), key);
  }
});

test('synthetic receipt fixture verifies six tentative inserts and zero committed rows', () => {
  const fixture = syntheticReceiptFixture(), before = structuredClone(fixture), receipt = verify(fixture);
  assert.equal(receipt.status, 'VALIDATION_EVENT_REHEARSAL_ROLLED_BACK');
  assert.equal(receipt.tentativeInsertRows, 6);
  assert.equal(receipt.committedRows, 0);
  assert.equal(receipt.canCommit, false);
  assert.equal(receipt.independentReadback, true);
  assert.equal(receipt.protectedTables, 32);
  for (const key of ['eventsRestored', 'foundationRestored', 'protectedRestored', 'schemaUnchanged']) assert.equal(receipt[key], true);
  assert.deepEqual(fixture, before);
  assert.deepEqual(receipt, verify(fixture));
});

test('synthetic verifier rejects missing receipts, flags, counts and wrong bound hashes', () => {
  for (const inside of [null, {}]) {
    const f = syntheticReceiptFixture();
    f.inside = inside;
    assert.throws(() => verify(f), /INSIDE_RECEIPT_REQUIRED/);
  }
  for (const [key, value] of [['status', 'COMMITTED'], ['projectId', 'other-project'], ['insertedRows', 5],
    ['constraintsForced', false], ['exactDelta', false], ['protectedUnchanged', false],
    ['foundationUnchanged', false], ['schemaUnchanged', false], ['preflightSha256', '0'.repeat(64)],
    ['planSha256', '0'.repeat(64)], ['preflightAt', '2026-10-10T00:00:00.000Z']]) {
    const f = syntheticReceiptFixture();
    f.inside[key] = value;
    assert.throws(() => verify(f), /INSIDE_RECEIPT_REQUIRED/);
  }
});

test('synthetic verifier checks receipt chronology and full tentative row images', () => {
  for (const offset of [-1, 2001, 15 * 60000 + 1]) {
    const f = syntheticReceiptFixture();
    f.inside.observedAt = new Date(Date.parse(f.before.context.observedAt) + offset).toISOString();
    assert.throws(() => verify(f), /CHRONOLOGICAL_READBACK_REQUIRED/);
  }
  for (const change of [
    f => { f.inside.tentativeRows.events.pop(); },
    f => { f.inside.tentativeRows.eventRevisions[0].home_score = 99; },
    f => { f.inside.tentativeRows.eventRevisions[0].created_at = f.inside.observedAt; },
    f => { delete f.inside.tentativeRows.eventRevisions[0].kickoff_at; },
  ]) {
    const f = syntheticReceiptFixture();
    change(f);
    assert.throws(() => verify(f), /EXACT_TENTATIVE_ROWS_REQUIRED/);
  }
});

test('synthetic post-read surviving rows, same-count protected drift and foundation/schema drift fail', () => {
  const changes = [
    [f => { add(f.after, 'events', f.inside.tentativeRows.events[0]); }, /POST_ROLLBACK_STATE_CHANGED/],
    [f => { f.after.protected.players.md5 = '0'.repeat(32); }, /POST_ROLLBACK_STATE_CHANGED/],
    [f => { f.after.context.foundation.clubs[0].name = 'Changed'; }, /FOUNDATION_BASELINE_CHANGED/],
    [f => { f.after.schema.relations[0].rls = false; }, /REVIEWED_SCHEMA_REQUIRED/],
    [f => { f.after.context.collisions.events[0].published = false; }, /EXISTING_SHARED_STATE_CHANGED/],
  ];
  for (const [change, expected] of changes) {
    const f = syntheticReceiptFixture();
    change(f);
    assert.throws(() => verify(f), expected);
  }
});

const retainedArtifact = name => JSON.parse(readFileSync(new URL(
  `../data-staging/thai-league-2/2025-26/${name}`, import.meta.url), 'utf8'));

test('retained actual rollback receipt reproduces from its saved independent observations', () => {
  const before = retainedArtifact('edition-208-event-rehearsal-run-preflight-20261010.json');
  const inside = retainedArtifact('edition-208-event-rehearsal-inside-20261010.json');
  const after = retainedArtifact('edition-208-event-rehearsal-postflight-20261010.json');
  const saved = retainedArtifact('edition-208-event-rehearsal-receipt-20261010.json');
  const expected = structuredClone(saved);
  delete expected.sqlSha256;
  assert.deepEqual(verifyHistoricalEventRehearsal(retainedInputs, before, inside, after), expected);
  assert.equal(saved.tentativeInsertRows, 6);
  assert.equal(saved.committedRows, 0);
  assert.equal(saved.independentReadback, true);
  assert.equal(saved.canCommit, false);
});

test('retained actual six-row plan exactly reproduces from its run preflight', () => {
  const before = retainedArtifact('edition-208-event-rehearsal-run-preflight-20261010.json');
  const saved = retainedArtifact('edition-208-event-delta-20261010.json');
  const receipt = retainedArtifact('edition-208-event-rehearsal-receipt-20261010.json');
  assert.deepEqual(buildHistoricalEventDelta(retainedInputs, before, options(before)), saved);
  assert.equal(foundationDigest(saved), receipt.planSha256);
  assert.equal(saved.summary.replay, 'ABSENT_DELTA');
});

test('retained actual rehearsal SQL exactly renders and its bytes match the saved receipt', () => {
  const before = retainedArtifact('edition-208-event-rehearsal-run-preflight-20261010.json');
  const saved = readFileSync(new URL('../validation/pipe03-edition208-event-rehearsal.sql', import.meta.url));
  const receipt = retainedArtifact('edition-208-event-rehearsal-receipt-20261010.json');
  assert.equal(renderHistoricalEventRehearsalSql(retainedInputs, before, options(before)), saved.toString('utf8'));
  assert.equal(createHash('sha256').update(saved).digest('hex'), receipt.sqlSha256);
});
