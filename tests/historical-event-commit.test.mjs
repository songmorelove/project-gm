import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {foundationDigest} from '../scripts/rehearse-edition-foundation.mjs';
import {loadHistoricalEventRehearsalInputs, buildHistoricalEventDelta,
  renderHistoricalEventRehearsalSql} from '../scripts/rehearse-historical-events.mjs';
import {renderHistoricalEventCommitSql, verifyHistoricalEventCommit} from '../scripts/commit-historical-events.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => JSON.parse(readFileSync(new URL(
  `../data-staging/thai-league-2/2025-26/${name}`, import.meta.url), 'utf8'));
const retainedInputs = loadHistoricalEventRehearsalInputs(root);
const retainedApproval = read('edition-208-event-commit-approval-20261010.json');
const retainedRehearsal = read('edition-208-event-rehearsal-receipt-20261010.json');
const retainedPreflight = read('edition-208-event-rehearsal-run-preflight-20261010.json');
const syntheticBeforeAt = new Date(Date.parse(retainedApproval.recordedAt) + 1000).toISOString();

// Synthetic post-approval snapshot/receipts below are verifier fixtures, not DB evidence.
function setup() {
  const before = structuredClone(retainedPreflight);
  before.context.observedAt = syntheticBeforeAt;
  return {inputs: structuredClone(retainedInputs), before, approval: structuredClone(retainedApproval),
    rehearsal: structuredClone(retainedRehearsal)};
}
const options = data => ({asOf: data.before.context.observedAt});
const plan = data => buildHistoricalEventDelta(data.inputs, data.before, options(data));
const render = data => renderHistoricalEventCommitSql(data.inputs, data.before, data.approval, data.rehearsal, options(data));
const verify = data => verifyHistoricalEventCommit(data.inputs, data.before, data.inside, data.after,
  data.approval, data.rehearsal);
const rejectRender = (change, pattern) => {
  const data = setup();
  change(data);
  assert.throws(() => render(data), pattern);
};
const add = (snapshot, key, row) => {
  snapshot.context.collisions[key].push(structuredClone(row));
  snapshot.context.collisionCounts[key] = snapshot.context.collisions[key].length;
};
function syntheticCommittedFixture() {
  const data = setup(), delta = plan(data);
  const image = {events: structuredClone(delta.rows.events),
    eventRevisions: delta.rows.eventRevisions.map(row => ({...row, created_at: data.before.context.observedAt}))};
  data.inside = {status: 'IN_TRANSACTION_EVENT_COMMIT_CHECKS_PASSED', projectId: data.approval.projectId,
    insertedRows: 6, constraintsForced: true, exactDelta: true, protectedUnchanged: true,
    foundationUnchanged: true, schemaUnchanged: true, approvalId: data.approval.approvalId,
    approvalSha256: foundationDigest(data.approval), inputSha256: data.approval.inputSha256,
    rowFactsSha256: data.approval.rowFactsSha256, rehearsalReceiptSha256: foundationDigest(data.rehearsal),
    planSha256: foundationDigest(delta), preflightSha256: foundationDigest(data.before),
    preflightAt: data.before.context.observedAt,
    observedAt: new Date(Date.parse(data.before.context.observedAt) + 1000).toISOString(),
    insertedRowsImage: image};
  data.after = structuredClone(data.before);
  data.after.context.observedAt = new Date(Date.parse(data.before.context.observedAt) + 2000).toISOString();
  for (const [key, rows] of Object.entries(image)) for (const row of rows) add(data.after, key, row);
  return data;
}
const rejectVerify = (change, pattern) => {
  const data = syntheticCommittedFixture();
  change(data);
  assert.throws(() => verify(data), pattern);
};

test('real frozen approval binds exactly the six proposed event/result rows and rehearsal receipt', () => {
  const data = setup(), delta = plan(data);
  assert.equal(data.approval.status, 'OWNER_APPROVED_HISTORICAL_EVENT_COMMIT');
  assert.equal(data.approval.recordedAt, '2026-10-10T08:52:09.000Z');
  assert.equal(data.approval.inputSha256, foundationDigest(data.inputs));
  assert.equal(data.approval.rehearsalReceiptSha256, foundationDigest(data.rehearsal));
  assert.equal(data.approval.rowFactsSha256, foundationDigest(delta.rows));
  assert.deepEqual(data.approval.scope.providerMatchIds, [37039, 37038, 37037]);
  assert.deepEqual(delta.summary, {matches: 3, proposedRows: 6, insertRows: 6, replay: 'ABSENT_DELTA'});
  assert.deepEqual(delta.rows.events.map(e => e.provider_event_key), ['37039', '37038', '37037']);
  assert.ok(delta.rows.eventRevisions.every(r => r.revision === 1 && r.kickoff_at === null));
  assert.match(render(data), /OWNER_APPROVED_E208_EVENTS_20261010/);
});

test('any approval scope, authority, timestamp or hash tampering is rejected', () => {
  for (const change of [
    d => { d.approval.status = 'DRAFT'; }, d => { d.approval.projectId = 'another-project'; },
    d => { d.approval.scope.insertRows = 7; }, d => { d.approval.scope.events = 4; },
    d => { d.approval.scope.revisions = 4; }, d => { d.approval.scope.updatedRows = 1; },
    d => { d.approval.scope.deletedRows = 1; }, d => { d.approval.scope.providerMatchIds[0] = 304; },
    d => { d.approval.scope.eventIds[0] = 'EVT_OTHER'; }, d => { d.approval.authority.userReply = 'Synthetic'; },
    d => { d.approval.recordedAt = '2026-10-10T00:00:00.000Z'; },
    d => { d.approval.inputSha256 = '0'.repeat(64); },
    d => { d.approval.rowFactsSha256 = '0'.repeat(64); },
    d => { d.approval.rehearsalReceiptSha256 = '0'.repeat(64); },
    d => { d.approval.exclusions = []; },
  ]) rejectRender(change, /EXACT_OWNER_APPROVAL_REQUIRED/);
});

test('successful rehearsal and frozen input artifacts cannot be replaced or relabeled', () => {
  for (const change of [
    d => { d.rehearsal.status = 'PASSED'; }, d => { d.rehearsal.committedRows = 6; },
    d => { d.rehearsal.tentativeInsertRows = 5; }, d => { d.rehearsal.independentReadback = false; },
    d => { d.rehearsal.sqlSha256 = '0'.repeat(64); },
  ]) rejectRender(change, /EXACT_SUCCESSFUL_REHEARSAL_REQUIRED/);
  rejectRender(d => { d.inputs.crosswalk.matches[0].facts.homeScore = 99; }, /APPROVAL_SCOPE_MISMATCH/);
  rejectRender(d => { d.inputs.baselineContext.collisions.events.pop(); }, /APPROVAL_SCOPE_MISMATCH/);
});

test('commit requires a post-approval fresh read-only preflight in the right project and schema', () => {
  rejectRender(d => { d.before.context.observedAt = new Date(Date.parse(d.approval.recordedAt) - 1).toISOString(); },
    /FRESH_POST_APPROVAL_PREFLIGHT_REQUIRED/);
  for (const [field, value] of [['projectId', 'foreign-project'], ['readOnly', 'off'],
    ['bypassRls', false], ['isolation', 'read committed'], ['scope', 'PUBLISHED_ONLY']]) {
    rejectRender(d => { d.before.context[field] = value; }, /READ_ONLY_VALIDATION_PREFLIGHT_REQUIRED/);
  }
  rejectRender(d => { d.before.replicationRole = 'replica'; }, /READ_ONLY_VALIDATION_PREFLIGHT_REQUIRED/);
  rejectRender(d => { d.before.schema.relations[0].rls = false; }, /REVIEWED_SCHEMA_REQUIRED/);
  rejectRender(d => { d.before.context.foundation.countries.pop(); }, /FOUNDATION_BASELINE_CHANGED/);
  const data = setup(), timestamp = Date.parse(data.before.context.observedAt);
  for (const asOf of [new Date(timestamp - 1).toISOString(), new Date(timestamp + 6 * 3600000 + 1).toISOString()]) {
    assert.throws(() => renderHistoricalEventCommitSql(data.inputs, data.before, data.approval, data.rehearsal, {asOf}),
      /FRESH_PREFLIGHT_REQUIRED/);
  }
});

test('partial or full previously present batch never produces another commit SQL', () => {
  for (const indices of [[0], [0, 1], [0, 1, 2]]) {
    const data = setup(), rows = plan(data).rows;
    for (const index of indices) {
      add(data.before, 'events', rows.events[index]);
      add(data.before, 'eventRevisions', {...rows.eventRevisions[index], created_at: data.before.context.observedAt});
    }
    assert.throws(() => render(data), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
  }
});

test('commit SQL retains parent-first locks, exact six-row guards and one terminal COMMIT', () => {
  const sql = render(setup());
  assert.match(sql, /LOCK TABLE public\.project_gm_competition_events,public\.project_gm_competition_event_revisions IN SHARE ROW EXCLUSIVE MODE;/);
  assert.match(sql, /SET LOCAL synchronous_commit=on;/);
  assert.match(sql, /SET LOCAL search_path=pg_catalog,public;/);
  assert.match(sql, /SET LOCAL standard_conforming_strings=on;/);
  assert.match(sql, /interval '15 minutes'/);
  assert.deepEqual([...sql.matchAll(/INSERT INTO public\.(\w+)/g)].map(m => m[1]),
    ['project_gm_competition_events', 'project_gm_competition_event_revisions']);
  assert.equal((sql.match(/IF affected<>3/g) ?? []).length, 2);
  assert.match(sql, /IF inserted<>6/);
  assert.ok(sql.indexOf('Event exact baseline mismatch') < sql.indexOf('INSERT INTO'));
  assert.ok(sql.indexOf('SET CONSTRAINTS ALL IMMEDIATE') > sql.lastIndexOf('INSERT INTO'));
  assert.ok(sql.indexOf('Event exact delta mismatch') > sql.indexOf('SET CONSTRAINTS ALL IMMEDIATE'));
  assert.ok(sql.indexOf('IN_TRANSACTION_EVENT_COMMIT_CHECKS_PASSED') > sql.indexOf('Event exact delta mismatch'));
  assert.match(sql, /'insertedRowsImage',candidate/);
  for (const key of ['approvalId', 'approvalSha256', 'inputSha256', 'rowFactsSha256', 'rehearsalReceiptSha256']) {
    assert.ok(sql.includes(`'${key}'`));
  }
  assert.doesNotMatch(sql, /\b(ROLLBACK|UPDATE|DELETE|TRUNCATE|GRANT|CREATE|ALTER|DROP)\b/i);
  assert.doesNotMatch(sql, /ON CONFLICT|DO NOTHING|project_gm\.event_rehearsal/);
  assert.equal((sql.match(/\bCOMMIT\s*;/g) ?? []).length, 1);
  assert.match(sql, /SELECT current_setting\('project_gm\.event_commit'\)::jsonb AS event_commit;\s*COMMIT;\s*$/);
});

test('commit adapter is deterministic, nonmutating and leaves rollback renderer unchanged', () => {
  const data = setup(), original = structuredClone(data);
  const rollback = renderHistoricalEventRehearsalSql(data.inputs, data.before, options(data));
  assert.equal(render(data), render(data));
  assert.deepEqual(data, original);
  assert.equal(renderHistoricalEventRehearsalSql(data.inputs, data.before, options(data)), rollback);
  assert.match(rollback, /ROLLBACK;\s*$/);
  assert.doesNotMatch(rollback, /\bCOMMIT\s*;/);
});

test('synthetic complete commit/readback fixture verifies exactly six inserts and preserved baseline', () => {
  const data = syntheticCommittedFixture(), original = structuredClone(data), result = verify(data);
  assert.equal(result.status, 'VALIDATION_HISTORICAL_EVENTS_COMMITTED_AND_READ_BACK');
  assert.equal(result.committedRows, 6);
  assert.equal(result.updatedRows, 0);
  assert.equal(result.deletedRows, 0);
  assert.equal(result.protectedTables, 32);
  for (const key of ['independentReadback', 'exactDelta', 'baselinePreserved',
    'foundationUnchanged', 'protectedUnchanged', 'schemaUnchanged']) assert.equal(result[key], true);
  assert.deepEqual(Object.keys(result.insertedRows).sort(), ['eventRevisions', 'events']);
  assert.equal(result.insertedRows.events.length, 3);
  assert.equal(result.insertedRows.eventRevisions.length, 3);
  assert.ok(result.insertedRows.eventRevisions.every(r => r.kickoff_at === null && r.created_at === syntheticBeforeAt));
  assert.deepEqual(result, verify(data));
  assert.deepEqual(data, original);
});

test('synthetic inside evidence must include every success flag and all approval/input bindings', () => {
  for (const value of [null, {}]) rejectVerify(d => { d.inside = value; }, /COMMIT_TRANSACTION_EVIDENCE_REQUIRED/);
  for (const [key, value] of [['status', 'IN_TRANSACTION_EVENT_CHECKS_PASSED_NOT_COMMITTED'],
    ['projectId', 'another-project'], ['insertedRows', 5], ['constraintsForced', false], ['exactDelta', false],
    ['protectedUnchanged', false], ['foundationUnchanged', false], ['schemaUnchanged', false],
    ['approvalId', 'OTHER'], ['approvalSha256', '0'.repeat(64)], ['inputSha256', '0'.repeat(64)],
    ['rowFactsSha256', '0'.repeat(64)], ['rehearsalReceiptSha256', '0'.repeat(64)],
    ['planSha256', '0'.repeat(64)], ['preflightSha256', '0'.repeat(64)], ['preflightAt', 'wrong']]) {
    rejectVerify(d => { d.inside[key] = value; }, /COMMIT_TRANSACTION_EVIDENCE_REQUIRED/);
  }
});

test('synthetic commit receipt requires ordered timestamps within the SQL freshness window', () => {
  for (const offset of [-1, 2001, 15 * 60000 + 1]) {
    rejectVerify(d => { d.inside.observedAt = new Date(Date.parse(d.before.context.observedAt) + offset).toISOString(); },
      /CHRONOLOGICAL_READBACK_REQUIRED/);
  }
  rejectVerify(d => { d.after.context.observedAt = d.before.context.observedAt; }, /CHRONOLOGICAL_READBACK_REQUIRED/);
  rejectVerify(d => { d.inside.observedAt = '2026-10-10'; }, /CHRONOLOGICAL_READBACK_REQUIRED/);
  rejectVerify(d => { d.after.context.observedAt = 'invalid'; }, /CHRONOLOGICAL_READBACK_REQUIRED/);
});

test('synthetic inside images must exactly match the approved rows and preflight creation time', () => {
  for (const change of [
    d => { d.inside.insertedRowsImage.events.pop(); },
    d => { d.inside.insertedRowsImage.eventRevisions[0].home_score = 99; },
    d => { d.inside.insertedRowsImage.eventRevisions[0].created_at = d.inside.observedAt; },
    d => { delete d.inside.insertedRowsImage.eventRevisions[0].kickoff_at; },
    d => { d.inside.insertedRowsImage.players = []; },
  ]) rejectVerify(change, /EXACT_COMMIT_ROW_IMAGES_REQUIRED/);
});

test('synthetic post-read requires complete collections and exactly corresponding counts', () => {
  for (const key of Object.keys(retainedPreflight.context.collisions)) {
    rejectVerify(d => { delete d.after.context.collisions[key]; }, /COMPLETE_POST_COMMIT_COLLISIONS_REQUIRED/);
    rejectVerify(d => { delete d.after.context.collisionCounts[key]; }, /COMPLETE_POST_COMMIT_COLLISIONS_REQUIRED/);
    rejectVerify(d => { d.after.context.collisionCounts[key] += 1; }, /COMPLETE_POST_COMMIT_COLLISIONS_REQUIRED/);
    rejectVerify(d => { d.after.context.collisionCounts[key] = String(d.after.context.collisionCounts[key]); },
      /COMPLETE_POST_COMMIT_COLLISIONS_REQUIRED/);
  }
  rejectVerify(d => { d.after.context.collisions.events[0] = null; }, /COMPLETE_POST_COMMIT_COLLISIONS_REQUIRED/);
});

test('synthetic post-read rejects missing/extra/changed candidate rows and any changed baseline row', () => {
  for (const change of [
    d => { d.after.context.collisions.events.pop(); d.after.context.collisionCounts.events--; },
    d => { d.after.context.collisions.eventRevisions.pop(); d.after.context.collisionCounts.eventRevisions--; },
    d => { add(d.after, 'events', {...d.inside.insertedRowsImage.events[0], id: 'EVT_SYNTHETIC_EXTRA'}); },
    d => { add(d.after, 'eventRevisions', {...d.inside.insertedRowsImage.eventRevisions[0], revision: 2}); },
    d => { d.after.context.collisions.events.at(-1).published = false; },
    d => { d.after.context.collisions.eventRevisions.at(-1).home_score = 99; },
    d => { d.after.context.collisions.events[0].evidence_sha256 = '0'.repeat(64); },
    d => { d.after.context.collisions.reports[0].report_hash = '0'.repeat(64); },
    d => { d.after.context.collisions.reportLinks[0].review_reference = 'Changed'; },
    d => { add(d.after, 'audiences', {...d.after.context.collisions.audiences[0], edition_id: 'CPS_PIPE03_T2_2025_26'}); },
  ]) rejectVerify(change, /POST_COMMIT_EXACT_DELTA_REQUIRED/);
});

test('synthetic post-read still requires read-only metadata, schema, protected rows and foundation', () => {
  rejectVerify(d => { d.after.context.readOnly = 'off'; }, /READ_ONLY_VALIDATION_PREFLIGHT_REQUIRED/);
  rejectVerify(d => { d.after.context.projectId = 'other-project'; }, /READ_ONLY_VALIDATION_PREFLIGHT_REQUIRED/);
  rejectVerify(d => { d.after.context.bypassRls = false; }, /READ_ONLY_VALIDATION_PREFLIGHT_REQUIRED/);
  rejectVerify(d => { d.after.schema.relations[0].rls = false; }, /REVIEWED_SCHEMA_REQUIRED/);
  rejectVerify(d => { d.after.protected.players.md5 = '0'.repeat(32); }, /POST_COMMIT_PROTECTED_DRIFT/);
  rejectVerify(d => { d.after.context.foundation.clubs[0].name = 'Changed'; }, /FOUNDATION_BASELINE_CHANGED/);
});

test('synthetic equivalent UTC/offset timestamp renderings preserve exact typed row identity', () => {
  const data = syntheticCommittedFixture();
  for (const row of data.after.context.collisions.eventRevisions) {
    for (const key of ['created_at', 'kickoff_at']) {
      if (row[key] !== null) row[key] = row[key].endsWith('Z') ? row[key].replace(/Z$/, '+00:00') : row[key].replace(/\+00:00$/, 'Z');
    }
  }
  assert.equal(verify(data).committedRows, 6);
  const shifted = syntheticCommittedFixture();
  shifted.after.context.collisions.eventRevisions[0].created_at = '2026-09-30T12:29:20.932905+07:00';
  assert.equal(verify(shifted).committedRows, 6);
});

test('synthetic same-millisecond microsecond drift is detected in old and new revision metadata', () => {
  const original = retainedPreflight.context.collisions.eventRevisions[0].created_at;
  assert.equal(original, '2026-09-30T05:29:20.932905+00:00');
  assert.equal(Date.parse(original), Date.parse('2026-09-30T05:29:20.932906+00:00'));
  rejectVerify(d => { d.after.context.collisions.eventRevisions[0].created_at = '2026-09-30T05:29:20.932906+00:00'; },
    /POST_COMMIT_EXACT_DELTA_REQUIRED/);
  rejectVerify(d => { d.after.context.collisions.eventRevisions.at(-1).created_at = syntheticBeforeAt.replace('.000Z', '.000001Z'); },
    /POST_COMMIT_EXACT_DELTA_REQUIRED/);
});

test('synthetic invalid timestamp strings cannot be normalized into a successful readback', () => {
  for (const value of ['2026-10-10', 'invalid', '2026-02-30T00:00:00Z', '2026-10-10T08:52:10.0000001Z']) {
    rejectVerify(d => { d.after.context.collisions.eventRevisions.at(-1).created_at = value; }, /INVALID_READBACK_TIMESTAMP/);
  }
});

test('retained actual commit receipt regenerates from independent before/inside/after evidence', () => {
  const before = read('edition-208-event-commit-preflight-20261010.json');
  const inside = read('edition-208-event-commit-inside-20261010.json');
  const after = read('edition-208-event-commit-postflight-20261010.json');
  const saved = read('edition-208-event-commit-receipt-20261010.json');
  const sql = readFileSync(new URL('../validation/pipe03-edition208-event-commit.sql', import.meta.url));
  const regenerated = verifyHistoricalEventCommit(retainedInputs, before, inside, after,
    retainedApproval, retainedRehearsal);
  assert.deepEqual({...regenerated, sqlSha256: createHash('sha256').update(sql).digest('hex')}, saved);
  assert.equal(regenerated.committedRows, 6);
  assert.equal(regenerated.updatedRows, 0);
  assert.equal(regenerated.deletedRows, 0);
  assert.equal(regenerated.independentReadback, true);
  assert.equal(regenerated.protectedTables, 32);
});

test('retained actual commit SQL exactly renders and matches the receipt byte hash', () => {
  const before = read('edition-208-event-commit-preflight-20261010.json');
  const saved = readFileSync(new URL('../validation/pipe03-edition208-event-commit.sql', import.meta.url));
  const receipt = read('edition-208-event-commit-receipt-20261010.json');
  assert.equal(renderHistoricalEventCommitSql(retainedInputs, before, retainedApproval, retainedRehearsal,
    {asOf: before.context.observedAt}), saved.toString('utf8'));
  assert.equal(createHash('sha256').update(saved).digest('hex'), receipt.sqlSha256);
});

test('retained actual committed snapshot has zero insert delta and cannot render a replay', () => {
  const after = read('edition-208-event-commit-postflight-20261010.json');
  const fixedTime = {asOf: after.context.observedAt};
  const result = buildHistoricalEventDelta(retainedInputs, after, fixedTime);
  assert.equal(result.summary.replay, 'ALREADY_PRESENT');
  assert.equal(result.summary.insertRows, 0);
  assert.ok(result.states.every(state => state.status === 'EXACT_PRESENT'));
  assert.throws(() => renderHistoricalEventCommitSql(retainedInputs, after, retainedApproval, retainedRehearsal,
    fixedTime), /ABSENT_SIX_ROW_DELTA_REQUIRED/);
});
