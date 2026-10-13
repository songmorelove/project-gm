import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {foundationDigest, loadFoundationRehearsalInputs} from '../scripts/rehearse-edition-foundation.mjs';
import {renderFoundationCommitSql, verifyFoundationCommit} from '../scripts/commit-edition-foundation.mjs';

// Offline contract fixtures only. No database client, credentials or SQL execution.
const base = 'data-staging/thai-league-2/2025-26/';
const read = name => JSON.parse(readFileSync(base + name, 'utf8'));
const inputs = loadFoundationRehearsalInputs(base + 'edition-208-foundation-review-20261010.json');
const baseline = read('edition-208-foundation-rehearsal-preflight-20261010.json');
const schemaReview = read('edition-208-foundation-rehearsal-schema-review-20261010.json');
const approval = read('edition-208-foundation-commit-approval-20261010.json');
const rehearsalReceipt = read('edition-208-foundation-rehearsal-receipt-20261010.json');
const approvalHash = 'dee96fc56cb3c73aac0342fea1d611b87317adafd2ef24cfa1c9b3423a257085';
const rehearsalHash = '7188efb9cbe457ed4bf4b85c5da1bb3749896b1c5f75b700d8c2eff3d233c439';
const total = rows => Object.values(rows).reduce((count, rs) => count + rs.length, 0);
const afterRows = before => Object.fromEntries(Object.keys(inputs.baseline).map(key => {
  const columns = Object.keys(before.foundation[key][0]);
  return [key, [...structuredClone(before.foundation[key]), ...inputs.plan.insertRows[key].map(row =>
    Object.fromEntries(columns.map(column => [column, row[column] ?? null])))]];
}));
const fixture = () => {
  const before = structuredClone(baseline);
  before.observedAt = new Date(Date.parse(approval.recordedAt) + 1000).toISOString();
  const inside = {
    status: 'IN_TRANSACTION_FOUNDATION_COMMIT_CHECKS_PASSED', projectId: approval.projectId,
    insertedRows: 66, constraintsForced: true, foundationExactDelta: true, protectedUnchanged: true,
    approvalId: approval.approvalId, approvalSha256: approvalHash, inputSha256: approval.inputSha256,
    rehearsalReceiptSha256: rehearsalHash, preflightAt: before.observedAt,
    observedAt: new Date(Date.parse(before.observedAt) + 1000).toISOString(),
  };
  const after = {...structuredClone(before), foundation: afterRows(before),
    observedAt: new Date(Date.parse(before.observedAt) + 2000).toISOString()};
  return {before, inside, after};
};
const render = (value = fixture()) => renderFoundationCommitSql(inputs, value.before, schemaReview, approval, rehearsalReceipt);
const verify = ({before, inside, after}) => verifyFoundationCommit(inputs, before, inside, after, schemaReview, approval, rehearsalReceipt);
const withoutComments = sql => sql.replace(/^--.*$/gm, '');

test('retained approval binds exactly the frozen validation scope and successful rehearsal', () => {
  assert.equal(foundationDigest(approval), approvalHash);
  assert.equal(foundationDigest(rehearsalReceipt), rehearsalHash);
  assert.equal(approval.inputSha256, foundationDigest(inputs));
  assert.equal(approval.rehearsalReceiptSha256, rehearsalHash);
  assert.equal(approval.projectId, 'fkfzuvuiqlvioamcnyqe');
  assert.equal(approval.scope.insertRows, 66);
  assert.equal(approval.scope.updateRows, 0);
  assert.equal(approval.scope.deleteRows, 0);
  for (const field of ['players', 'matches', 'events', 'reports', 'grants', 'schema', 'production']) assert.equal(approval.scope[field], false);
});

test('commit SQL has one terminal COMMIT and no rollback, update, delete, schema or permission path', () => {
  const sql = withoutComments(render());
  assert.match(sql, /^\s*BEGIN ISOLATION LEVEL REPEATABLE READ;/);
  assert.match(sql, /SET LOCAL synchronous_commit=on;/);
  assert.match(sql, /SET LOCAL search_path=pg_catalog,public;/);
  assert.match(sql, /COMMIT;\n$/);
  assert.equal([...sql.matchAll(/\bCOMMIT\s*;/g)].length, 1);
  assert.doesNotMatch(sql, /\b(?:ROLLBACK|UPDATE|DELETE|GRANT|REVOKE|ALTER|DROP|CREATE)\b/i);
  assert.doesNotMatch(sql, /project_gm\.foundation_rehearsal|ON CONFLICT|DO NOTHING/);
});

test('all safety checks and forced constraints precede the commit receipt and COMMIT', () => {
  const sql = render();
  const offsets = ['LOCK TABLE ', "RAISE EXCEPTION 'Stale commit preflight'", "RAISE EXCEPTION 'Schema or DML hooks changed'",
    "RAISE EXCEPTION 'Foundation changed before insert: sourceRecords'", "RAISE EXCEPTION 'Protected records changed before insert'",
    "EXECUTE 'INSERT INTO ", 'SET CONSTRAINTS ALL IMMEDIATE;', "RAISE EXCEPTION 'Foundation changed outside proposed delta: sourceRecords'",
    "RAISE EXCEPTION 'Protected records changed during rehearsal'", 'IF inserted<>66', "result:=jsonb_build_object(",
    "'approvalSha256'", "SELECT current_setting('project_gm.foundation_commit')::jsonb AS foundation_commit;", 'COMMIT;']
    .map(fragment => { const offset = sql.indexOf(fragment); assert.ok(offset >= 0, fragment); return offset; });
  assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b));
  assert.match(sql, /IN SHARE ROW EXCLUSIVE MODE;/);
  assert.equal([...sql.matchAll(/Foundation changed before insert:/g)].length, 13);
  assert.equal([...sql.matchAll(/Foundation changed outside proposed delta:/g)].length, 13);
});

test('SQL payloads remain exact reviewed data rather than interpolated source text', () => {
  const value = fixture(), sql = render(value);
  const payloads = [...sql.matchAll(/convert_from\(decode\('([a-f0-9]+)','hex'\),'UTF8'\)::jsonb/g)]
    .map(match => JSON.parse(Buffer.from(match[1], 'hex').toString('utf8')));
  assert.deepEqual(payloads, [value.before.foundation, inputs.plan.insertRows, value.before.schema, value.before.protected]);
  assert.equal(total(payloads[1]), 66);
  assert.doesNotMatch(sql, /ตราด เอฟซี|มหาสารคาม|https:\/\/competition\.tl/);
});

test('SQL inserts only ten fixed foundation tables with bound candidate values and exact affected counts', () => {
  const sql = render();
  const inserts = [...sql.matchAll(/EXECUTE 'INSERT INTO public\.(project_gm_[a-z_]+) \(([^)]+)\) SELECT ([a-z_,]+) FROM jsonb_populate_recordset\(NULL::public\.\1,\$1\)' USING candidate->'([A-Za-z]+)';/g)];
  assert.deepEqual(inserts.map(match => match[1]), ['source_records', 'foundation_evidence', 'football_seasons',
    'competition_seasons', 'competition_edition_details', 'clubs', 'club_details', 'club_aliases',
    'competition_participants', 'participant_evidence'].map(name => 'project_gm_' + name));
  assert.equal([...sql.matchAll(/\bINSERT INTO\b/g)].length, 10);
  for (const match of inserts) {
    assert.equal(match[2], Object.keys(inputs.plan.insertRows[match[4]][0]).join(','));
    assert.equal(match[2], match[3]);
    assert.ok(sql.includes(`IF affected<>${inputs.plan.insertRows[match[4]].length} THEN RAISE EXCEPTION 'Unexpected insert count: ${match[4]}'`));
  }
});

test('SQL binds approval provenance and enforces the live clock freshness window before any insert', () => {
  const value = fixture(), sql = render(value);
  assert.ok(sql.includes(`clock_timestamp()<'${value.before.observedAt}'::timestamptz`));
  assert.ok(sql.includes(`clock_timestamp()>'${value.before.observedAt}'::timestamptz+interval '15 minutes'`));
  assert.ok(sql.includes(`'approvalId','${approval.approvalId}'`));
  assert.ok(sql.includes(`'approvalSha256','${approvalHash}'`));
  assert.ok(sql.includes(`'inputSha256','${approval.inputSha256}'`));
  assert.ok(sql.includes(`'rehearsalReceiptSha256','${rehearsalHash}'`));
});

test('any approval change including broader scope, target, timestamp or SQL-bearing ID fails closed', () => {
  const changes = [
    x => { x.projectId = 'production'; }, x => { x.status = 'DRAFT'; }, x => { x.scope.insertRows = 67; },
    x => { x.scope.players = true; }, x => { x.scope.updateRows = 1; }, x => { x.scope.deleteRows = 1; },
    x => { x.approvalId = "'; COMMIT; --"; }, x => { x.recordedAt = '2026-10-09T00:00:00.000Z'; },
    x => { x.inputSha256 = '0'.repeat(64); }, x => { x.rehearsalReceiptSha256 = '0'.repeat(64); },
    x => { x.extraAuthority = true; },
  ];
  for (const change of changes) {
    const value = structuredClone(approval); change(value);
    assert.throws(() => renderFoundationCommitSql(inputs, fixture().before, schemaReview, value, rehearsalReceipt), /EXACT_OWNER_APPROVAL_REQUIRED/);
  }
});

test('forged or altered successful rehearsal receipts cannot authorize commit', () => {
  for (const change of [x => { x.status = 'PASSED'; }, x => { x.committedRows = 1; },
    x => { x.foundationRestored = false; }, x => { x.afterSha256 = '0'.repeat(64); }, x => { x.sqlSha256 = '0'.repeat(64); }]) {
    const value = structuredClone(rehearsalReceipt); change(value);
    assert.throws(() => renderFoundationCommitSql(inputs, fixture().before, schemaReview, approval, value), /EXACT_SUCCESSFUL_REHEARSAL_REQUIRED/);
  }
});

test('changed inputs, rows, table/column identifiers or source payloads cannot reach rendering', () => {
  for (const change of [
    x => { x.plan.insertRows.clubs[0].name = "'; COMMIT; --"; },
    x => { x.plan.insertRows.sourceRecords[0].source_url = 'https://example.invalid/'; },
    x => { x.plan.insertRows.clubs[0]['name); DELETE FROM x; --'] = 'x'; },
    x => { x.plan.insertRows.players = [{id: 'unapproved'}]; },
    x => { x.plan.insertRows.participantEvidence.pop(); },
    x => { x.baseline.clubs[0].name += ' changed'; },
  ]) {
    const value = structuredClone(inputs); change(value);
    assert.throws(() => renderFoundationCommitSql(value, fixture().before, schemaReview, approval, rehearsalReceipt), /APPROVAL_SCOPE_MISMATCH/);
  }
});

test('a pre-approval observation is not a fresh commit preflight', () => {
  assert.throws(() => renderFoundationCommitSql(inputs, baseline, schemaReview, approval, rehearsalReceipt), /FRESH_POST_APPROVAL_PREFLIGHT_REQUIRED/);
  const value = fixture();
  value.before.observedAt = new Date(Date.parse(approval.recordedAt) - 1).toISOString();
  assert.throws(() => render(value), /FRESH_POST_APPROVAL_PREFLIGHT_REQUIRED/);
});

test('preflight metadata and same-count foundation drift reject before generating SQL', () => {
  for (const change of [
    x => { x.before.readOnly = 'off'; }, x => { x.before.replicationRole = 'replica'; },
    x => { x.before.foundation.clubs[0].name += ' changed'; },
    x => { x.before.foundation.sourceRecords[0].source_url += '#changed'; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => render(value), /READ_ONLY_PREFLIGHT_REQUIRED|FROZEN_FOUNDATION_BASELINE_CHANGED/);
  }
});

test('partial application and complete replay are rejected rather than completed or reinserted', () => {
  for (const complete of [false, true]) {
    const value = fixture();
    if (complete) value.before.foundation = structuredClone(value.after.foundation);
    else value.before.foundation.sourceRecords.push(structuredClone(inputs.plan.insertRows.sourceRecords[0]));
    assert.throws(() => render(value), /FROZEN_FOUNDATION_BASELINE_CHANGED/);
  }
});

test('schema drift and recomputed schema approvals cannot authorize a different commit environment', () => {
  for (const change of [s => { s.triggers[0].functionDefinition += '\n-- changed'; },
    s => { s.indexes[0].expression = 'unreviewed_function()'; }, s => { s.internalTriggers[0].enabled = 'D'; }]) {
    const value = fixture(); change(value.before.schema);
    for (const review of [schemaReview, {...schemaReview, schemaSha256: foundationDigest(value.before.schema)}]) {
      assert.throws(() => renderFoundationCommitSql(inputs, value.before, review, approval, rehearsalReceipt), /REVIEWED_SCHEMA_REQUIRED/);
    }
  }
});

test('successful synthetic readback returns the 66 actual insert images and preserves caller inputs', () => {
  const value = fixture(), original = structuredClone(value), result = verify(value);
  assert.equal(result.status, 'VALIDATION_FOUNDATION_COMMITTED_AND_READ_BACK');
  assert.equal(result.committedRows, 66);
  assert.equal(result.updatedRows, 0);
  assert.equal(result.deletedRows, 0);
  assert.equal(result.exactDelta, true);
  assert.equal(result.baselinePreserved, true);
  assert.equal(result.protectedUnchanged, true);
  assert.equal(result.schemaUnchanged, true);
  assert.equal(total(result.insertedRows), 66);
  for (const [key, rows] of Object.entries(result.insertedRows)) {
    assert.equal(rows.length, inputs.plan.insertRows[key].length);
    for (const row of rows) assert.ok(value.after.foundation[key].includes(row));
  }
  assert.equal(result.beforeSha256, foundationDigest(value.before));
  assert.equal(result.insideSha256, foundationDigest(value.inside));
  assert.equal(result.afterSha256, foundationDigest(value.after));
  assert.match(result.retryPolicy, /Do not replay after unknown outcome/);
  assert.match(result.rollbackPolicy, /No automatic delete path/);
  assert.deepEqual(value, original);
});

test('readback compares typed images and tolerates row order/equivalent UTC timestamp rendering', () => {
  const value = fixture();
  for (const rows of Object.values(value.after.foundation)) {
    rows.reverse();
    for (const row of rows) for (const key of ['retrieved_at', 'verified_at']) {
      if (row[key] != null) row[key] = new Date(row[key]).toISOString().replace('Z', '+00:00');
    }
  }
  assert.equal(verify(value).committedRows, 66);
});

test('missing after readback or unchanged baseline cannot turn an inside receipt into success', () => {
  for (const change of [x => { x.after = null; }, x => { x.after = undefined; },
    x => { x.after.foundation = structuredClone(x.before.foundation); }]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /COMMIT_TRANSACTION_EVIDENCE_REQUIRED|POST_COMMIT_EXACT_DELTA_REQUIRED/);
  }
});

test('missing, rehearsal-only or incomplete inside receipt fails even when after contains all 66 rows', () => {
  for (const change of [x => { x.inside = null; }, x => { x.inside = {}; },
    x => { x.inside.status = 'IN_TRANSACTION_CHECKS_PASSED_NOT_COMMITTED'; },
    x => { x.inside.insertedRows = 65; }, x => { x.inside.constraintsForced = false; },
    x => { x.inside.foundationExactDelta = false; }, x => { x.inside.protectedUnchanged = false; }]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /COMMIT_TRANSACTION_EVIDENCE_REQUIRED/);
  }
});

test('inside receipt must carry the exact project, approval, input, rehearsal and preflight bindings', () => {
  for (const key of ['projectId', 'approvalId', 'approvalSha256', 'inputSha256', 'rehearsalReceiptSha256', 'preflightAt']) {
    const value = fixture(); value.inside[key] = 'forged';
    assert.throws(() => verify(value), /COMMIT_TRANSACTION_EVIDENCE_REQUIRED/);
  }
});

test('inside and after timestamps are strict ISO and obey ordering and the 15-minute limit', () => {
  const beforeTime = Date.parse(fixture().before.observedAt);
  for (const change of [
    x => { x.inside.observedAt = new Date(beforeTime - 1).toISOString(); },
    x => { x.inside.observedAt = new Date(beforeTime + 900001).toISOString(); x.after.observedAt = new Date(beforeTime + 900002).toISOString(); },
    x => { x.inside.observedAt = new Date(beforeTime + 1000).toUTCString(); },
    x => { x.after.observedAt = x.before.observedAt; },
    x => { x.after.observedAt = new Date(beforeTime + 2000).toUTCString(); },
    x => { x.after.observedAt = '2026-02-30T00:00:00.000Z'; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /COMMIT_TRANSACTION_EVIDENCE_REQUIRED/);
  }
  const boundary = fixture();
  boundary.inside.observedAt = new Date(beforeTime + 900000).toISOString();
  boundary.after.observedAt = new Date(beforeTime + 900001).toISOString();
  assert.equal(verify(boundary).committedRows, 66);
});

test('post-commit readback must include exactly all 13 foundation tables', () => {
  for (const change of [x => { delete x.after.foundation.clubAliases; }, x => { x.after.foundation.players = []; }]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /POST_COMMIT_FOUNDATION_TABLES_REQUIRED/);
  }
});

test('missing, duplicate or unapproved added rows fail exact post-commit comparison', () => {
  for (const change of [
    x => { x.after.foundation.participantEvidence.pop(); },
    x => { x.after.foundation.clubs.push(structuredClone(x.after.foundation.clubs.at(-1))); },
    x => { x.after.foundation.clubs.push({...x.after.foundation.clubs.at(-1), id: 'CLB_UNAPPROVED'}); },
    x => { x.after.foundation.participants = null; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /POST_COMMIT_EXACT_DELTA_REQUIRED/);
  }
});

test('same-count updates, baseline deletions and extra columns cannot hide inside an otherwise complete delta', () => {
  for (const change of [
    x => { x.after.foundation.clubs[0].name += ' changed'; },
    x => { x.after.foundation.clubs.at(-1).name = 'Not Trat'; },
    x => { x.after.foundation.sourceRecords.shift(); },
    x => { x.after.foundation.clubs.at(-1).unreviewed_column = 'unexpected'; },
    x => { x.after.foundation.clubAliases.at(-1).source_entity_id = ''; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /POST_COMMIT_EXACT_DELTA_REQUIRED/);
  }
});

test('post-commit protected fingerprints and transaction metadata must remain valid and unchanged', () => {
  for (const change of [
    x => { x.after.protected.players.md5 = '0'.repeat(32); },
    x => { x.after.protected.players.count += 1; }, x => { delete x.after.protected.matches; },
    x => { x.after.readOnly = 'off'; }, x => { x.after.replicationRole = 'replica'; },
    x => { x.after.isolation = 'read committed'; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /POST_COMMIT_PROTECTED_DRIFT|PROTECTED_FINGERPRINTS_REQUIRED|READ_ONLY_PREFLIGHT_REQUIRED/);
  }
});

test('post-commit schema, policy, index and trigger drift cannot be certified unchanged', () => {
  for (const change of [s => { s.triggers[0].functionDefinition += '\n-- changed'; },
    s => { s.indexes[0].ready = false; }, s => { s.internalTriggers[0].enabled = 'D'; },
    s => { s.policies[0].qual = 'true'; }]) {
    const value = fixture(); change(value.after.schema);
    assert.throws(() => verify(value), /REVIEWED_SCHEMA_REQUIRED/);
  }
});

// Retained-artifact integrity, not independent database execution or a new commit.
test('retained commit receipt and SQL regenerate exactly and the saved SQL byte hash matches', () => {
  const before = read('edition-208-foundation-commit-preflight-20261010.json');
  const inside = read('edition-208-foundation-commit-inside-20261010.json');
  const after = read('edition-208-foundation-commit-postflight-20261010.json');
  const receipt = read('edition-208-foundation-commit-receipt-20261010.json');
  const {transport, sqlSha256, ...verification} = receipt;
  assert.deepEqual(verification, verifyFoundationCommit(inputs, before, inside, after, schemaReview, approval, rehearsalReceipt));
  assert.equal(transport, 'Supabase MCP execute_sql completed COMMIT; separate read-only postflight transaction');
  const bytes = readFileSync('validation/pipe03-edition208-foundation-commit.sql');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sqlSha256);
  const rendered = renderFoundationCommitSql(inputs, before, schemaReview, approval, rehearsalReceipt);
  // Allow only the final newline added by CLI output, not other SQL changes.
  const finalNewlineOnly = text => text.replace(/(?:\r?\n)+$/, '');
  assert.equal(finalNewlineOnly(bytes.toString('utf8')), finalNewlineOnly(rendered));
});

test('retained committed postflight cannot be reused as an absent baseline to replay the 66 inserts', () => {
  const after = read('edition-208-foundation-commit-postflight-20261010.json');
  assert.throws(() => renderFoundationCommitSql(inputs, after, schemaReview, approval, rehearsalReceipt),
    /FROZEN_FOUNDATION_BASELINE_CHANGED/);
});
