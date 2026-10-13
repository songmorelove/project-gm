import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadPersonRehearsalProposal, digest, proposalHash, tables, renderPersonRehearsalSql} from '../scripts/rehearse-corroborated-people.mjs';
import {approvalHash, rehearsalHash, loadPersonCommitRehearsal, validatePersonCommit,
  renderPersonCommitSql, verifyPersonCommit} from '../scripts/commit-corroborated-people.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const approval = JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-commit-approval-20261012.json', import.meta.url)));
const proposal = loadPersonRehearsalProposal(root), rehearsal = loadPersonCommitRehearsal(root);
const before = {...structuredClone(rehearsal.after), observedAt: new Date(Date.parse(approval.recordedAt) + 1000).toISOString()};
const options = {asOf: before.observedAt};
const render = () => renderPersonCommitSql(proposal, before, approval, rehearsal, options);
const fixture = () => {
  const inside = {status: 'IN_TRANSACTION_PERSON_COMMIT_CHECKS_PASSED', projectId: before.projectId,
    observedAt: new Date(Date.parse(before.observedAt) + 1000).toISOString(),
    insertedRows: 310, insertCounts: approval.insertCounts, constraintsForced: true, exactDelta: true,
    protectedUnchanged: true, schemaUnchanged: true, preflightAt: before.observedAt, preflightSha256: digest(before),
    proposalSha256: proposalHash, schemaSha256: digest(before.schema), approvalSha256: approvalHash,
    rehearsalReceiptSha256: rehearsalHash,
    targetCounts: Object.fromEntries(Object.keys(tables).map(k => [k, before.inventory[k].length + approval.insertCounts[k]]))};
  const after = {...structuredClone(before), observedAt: new Date(Date.parse(before.observedAt) + 2000).toISOString()};
  for (const k of Object.keys(tables)) after.inventory[k].push(...structuredClone(proposal.inserts[k]));
  return {inside, after};
};
const verify = f => verifyPersonCommit(proposal, before, f.inside, f.after, approval, rehearsal);

test('only separate exact commit approval and reproducible successful rehearsal authorize rendering', () => {
  assert.equal(validatePersonCommit(proposal, before, approval, rehearsal, options), true);
  for (const mutate of [a => {a.canPublish = true;}, a => {a.projectId = 'production';},
    a => {a.insertedRows = 312;}, a => {a.updatedRows = 1;}, a => {a.deletedRows = 1;},
    a => {a.rehearsalReceiptSha256 = '0'.repeat(64);}, a => {a.proposalSha256 = '0'.repeat(64);}]) {
    const a = structuredClone(approval); mutate(a);
    assert.throws(() => validatePersonCommit(proposal, before, a, rehearsal, options), /EXACT_OWNER_COMMIT_APPROVAL_REQUIRED/);
  }
  assert.throws(() => validatePersonCommit(proposal, before, rehearsal.approval, rehearsal, options), /EXACT_OWNER_COMMIT_APPROVAL_REQUIRED/);
});

test('rehearsal receipt and underlying readback cannot be substituted', () => {
  const r = structuredClone(rehearsal); r.receipt.personInventoryRestored = false;
  assert.throws(() => validatePersonCommit(proposal, before, approval, r, options), /SUCCESSFUL_REHEARSAL_REQUIRED/);
  const bad = structuredClone(rehearsal); bad.after.inventory.people[0].name += ' changed';
  assert.throws(() => validatePersonCommit(proposal, before, approval, bad, options), /POST_ROLLBACK_STATE_CHANGED/);
});

test('preflight must be after approval, read-only, origin, and at most five minutes old', () => {
  assert.throws(() => validatePersonCommit(proposal, rehearsal.after, approval, rehearsal,
    {asOf: rehearsal.after.observedAt}), /POST_APPROVAL_PREFLIGHT_REQUIRED/);
  for (const d of [-1, 300001]) assert.throws(() => validatePersonCommit(proposal, before, approval, rehearsal,
    {asOf: new Date(Date.parse(before.observedAt) + d).toISOString()}), /FRESH_READ_ONLY_PREFLIGHT_REQUIRED/);
  for (const [key, val] of [['projectId','other'], ['readOnly','off'], ['isolation','read committed'], ['replicationRole','replica']])
    assert.throws(() => validatePersonCommit(proposal, {...before, [key]: val}, approval, rehearsal, options), /FRESH_READ_ONLY_PREFLIGHT_REQUIRED/);
});

test('modified payload, original rows, partial insert and exact replay stop write preparation', () => {
  const p = structuredClone(proposal); p.inserts.people[0].name += ' changed';
  assert.throws(() => renderPersonCommitSql(p, before, approval, rehearsal, options), /FROZEN_PERSON_PROPOSAL_REQUIRED/);
  for (const mutate of [b => {b.inventory.people[0].name += ' changed';},
    b => {b.inventory.people.push(proposal.inserts.people[0]);},
    b => {for (const k of Object.keys(tables)) b.inventory[k].push(...proposal.inserts[k]);}]) {
    const b = structuredClone(before); mutate(b);
    assert.throws(() => renderPersonCommitSql(proposal, b, approval, rehearsal, options), /PERSON_BASELINE_DRIFT_OR_REPLAY/);
  }
});

test('schema drift and missing protected-table fingerprint fail closed', () => {
  const b = structuredClone(before); b.schema.relations[0].rls = false;
  assert.throws(() => renderPersonCommitSql(proposal, b, approval, rehearsal, options), /REVIEWED_PERSON_SCHEMA_REQUIRED/);
  const missing = structuredClone(before); delete missing.protected.tactics;
  assert.throws(() => renderPersonCommitSql(proposal, missing, approval, rehearsal, options), /COMPLETE_PROTECTED_FINGERPRINTS_REQUIRED/);
});

test('commit SQL preserves five guarded inserts with one synchronous terminal COMMIT', () => {
  const sql = render();
  assert.equal([...sql.matchAll(/^INSERT INTO public\.project_gm_/gm)].length, 5);
  assert.equal([...sql.matchAll(/^COMMIT;$/gm)].length, 1);
  assert.match(sql, /SET LOCAL synchronous_commit=on;/);
  assert.match(sql, /SET CONSTRAINTS ALL IMMEDIATE;/);
  assert.match(sql, /LOCK TABLE .* IN SHARE ROW EXCLUSIVE MODE;/);
  for (const message of ['Preflight expired','Person baseline changed','Person exact delta mismatch','Protected records changed'])
    assert.ok(sql.includes(message));
  assert.ok(sql.includes(approvalHash)); assert.ok(sql.includes(rehearsalHash));
  assert.match(sql, /AS person_commit;\nCOMMIT;\n$/);
  assert.doesNotMatch(sql, /^\s*(?:ROLLBACK|UPDATE|DELETE|TRUNCATE|ALTER|CREATE|GRANT|REVOKE)\b/gm);
  assert.doesNotMatch(sql, /ON CONFLICT|DISABLE TRIGGER|session_replication_role\s*=/);
  const old = renderPersonRehearsalSql(proposal, rehearsal.before, rehearsal.approval, rehearsal.schema,
    {asOf: rehearsal.before.observedAt});
  assert.match(old, /AS rehearsal;\nROLLBACK;\n$/);
});

test('synthetic independent exact readback confirms all 310 rows, not just counts', () => {
  const f = fixture(), receipt = verify(f);
  assert.equal(receipt.committedRows, 310); assert.equal(receipt.canPublish, false);
  assert.equal(receipt.targetCounts.people, 192); assert.equal(receipt.protectedTables, 64);
  assert.equal(receipt.sqlSha256, createHash('sha256').update(render()).digest('hex'));
  // PostgreSQL may return UTC timestamps with +00:00; preserve semantic equality.
  for (const rows of Object.values(f.after.inventory)) for (const r of rows)
    for (const [key, value] of Object.entries(r)) if (typeof value === 'string' && value.includes('T') && value.endsWith('Z'))
      r[key] = value.replace(/Z$/, '+00:00');
  assert.equal(verify(f).committedRows, 310);
});

test('missing or forged transaction evidence never proves success', () => {
  for (const mutate of [f => {f.inside.status = 'IN_TRANSACTION_PERSON_CHECKS_PASSED_NOT_COMMITTED';},
    f => {f.inside.insertedRows = 309;}, f => {f.inside.constraintsForced = false;},
    f => {f.inside.approvalSha256 = '0'.repeat(64);}, f => {f.inside.preflightSha256 = '0'.repeat(64);},
    f => {f.inside.targetCounts.people = 131;}, f => {f.inside.rehearsalReceiptSha256 = '0'.repeat(64);}]) {
    const f = fixture(); mutate(f);
    assert.throws(() => verify(f), /EXACT_COMMIT_TRANSACTION_EVIDENCE_REQUIRED/);
  }
});

test('readback must be independently later and use the same safe project context', () => {
  for (const mutate of [f => {f.after.observedAt = f.inside.observedAt;},
    f => {f.after.projectId = 'other';}, f => {f.after.readOnly = 'off';},
    f => {f.inside.observedAt = before.observedAt.replace('2026','2025');},
    f => {f.after.replicationRole = 'replica';}]) {
    const f = fixture(); mutate(f);
    assert.throws(() => verify(f), /INDEPENDENT_POST_COMMIT_READ_REQUIRED/);
  }
});

test('absent/partial/extra rows and same-count mutations fail readback', () => {
  for (const mutate of [f => {f.after.inventory = before.inventory;},
    f => {f.after.inventory.facts.pop();}, f => {delete f.after.inventory.aliases;},
    f => {f.after.inventory.people[0].name += ' changed';},
    f => {f.after.inventory.people.at(-1).date_of_birth = '1900-01-01';},
    f => {f.after.inventory.people.at(-1).last_updated_at = '2026-10-10T20:12:56.000001Z';}]) {
    const f = fixture(); mutate(f);
    assert.throws(() => verify(f), /COMPLETE_POST_COMMIT_INVENTORY_REQUIRED|POST_COMMIT_EXACT_DELTA_REQUIRED/);
  }
});

test('unrelated tables and security/schema changes fail the receipt independently', () => {
  const protectedDrift = fixture(); protectedDrift.after.protected.tactics.md5 = '0'.repeat(32);
  assert.throws(() => verify(protectedDrift), /POST_COMMIT_PROTECTED_DRIFT/);
  const schemaDrift = fixture(); schemaDrift.after.schema.relations[0].rls = false;
  assert.throws(() => verify(schemaDrift), /POST_COMMIT_SCHEMA_DRIFT/);
});

test('actual committed readback reproduces receipt and retains all baseline rows', () => {
  const read = suffix => JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-commit-' + suffix + '-20261012.json', import.meta.url)));
  const actual = verifyPersonCommit(proposal, read('preflight'), read('inside'), read('postflight'), approval, rehearsal);
  assert.deepEqual(actual, read('receipt'));
  assert.equal(actual.committedRows, 310);
  assert.equal(read('postflight').inventory.people.length, 192);
  const sql = renderPersonCommitSql(proposal, read('preflight'), approval, rehearsal, {asOf: read('preflight').observedAt});
  assert.equal(sql, readFileSync(new URL('../validation/pipe03-edition208-corroborated-person-commit.sql', import.meta.url), 'utf8'));
  assert.equal(createHash('sha256').update(sql).digest('hex'), actual.sqlSha256);
  assert.throws(() => renderPersonCommitSql(proposal, read('postflight'), approval, rehearsal,
    {asOf: read('postflight').observedAt}), /PERSON_BASELINE_DRIFT_OR_REPLAY/);
});
