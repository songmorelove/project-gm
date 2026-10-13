// Pure preparation/readback verification for one owner-approved validation batch.
// No executor, implicit retry, schema changes, or publication path.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {digest, projectId, proposalHash, tables, validatePersonRehearsal,
  renderPersonRehearsalSql, verifyPersonRehearsal} from './rehearse-historical-people.mjs';
import {assessPersonWriteDelta} from './propose-historical-person-write.mjs';

export const approvalHash = '4ddcaba07a34040a72a9e642fe1a9517969ff5db4f9a7c0694e949c43a42be6b';
export const rehearsalHash = '688215c1dc0702452bfa2ca146c5030cbf7f3a9d0392c3b4843fb114832704dc';
const counts = {sourceRecords: 13, sourcePolicies: 13, people: 57, observations: 114, facts: 114};
const check = (ok, code) => { if (!ok) throw Error(code); };
const iso = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
const once = (text, from, to) => {
  check(text.split(from).length === 2, 'REHEARSAL_TEMPLATE_CHANGED'); return text.replace(from, to);
};

export function loadPersonCommitRehearsal(root = process.cwd()) {
  const read = suffix => JSON.parse(readFileSync(resolve(root,
    'data-staging/thai-league-2/2025-26/edition-208-person-rehearsal-' + suffix + '-20261011.json')));
  return {before: read('run-preflight'), inside: read('inside'), after: read('postflight'),
    approval: read('approval'), schema: read('schema-review'), receipt: read('receipt')};
}

export function validatePersonCommit(proposal, before, approval, rehearsal, options) {
  check(digest(approval) === approvalHash, 'EXACT_OWNER_COMMIT_APPROVAL_REQUIRED');
  check(approval.status === 'OWNER_APPROVED_VALIDATION_PERSON_COMMIT' && approval.projectId === projectId &&
    approval.authorizedAction === 'COMMIT_EXACT_REHEARSED_PERSON_BATCH' && approval.proposalSha256 === proposalHash &&
    approval.rehearsalReceiptSha256 === rehearsalHash && same(approval.insertCounts, counts) &&
    approval.insertedRows === 311 && approval.updatedRows === 0 && approval.deletedRows === 0 &&
    approval.canPublish === false && iso(approval.recordedAt), 'COMMIT_APPROVAL_SCOPE_MISMATCH');
  check(rehearsal && digest(rehearsal.receipt) === rehearsalHash, 'SUCCESSFUL_REHEARSAL_REQUIRED');
  check(same(rehearsal.receipt, verifyPersonRehearsal(proposal, rehearsal.before, rehearsal.inside,
    rehearsal.after, rehearsal.approval, rehearsal.schema)), 'REHEARSAL_EVIDENCE_CHANGED');
  validatePersonRehearsal(proposal, before, rehearsal.approval, rehearsal.schema, options);
  check(Date.parse(before.observedAt) >= Date.parse(approval.recordedAt) &&
    Date.parse(approval.recordedAt) > Date.parse(rehearsal.receipt.afterAt), 'POST_APPROVAL_PREFLIGHT_REQUIRED');
  return true;
}

export function renderPersonCommitSql(proposal, before, approval, rehearsal, options) {
  validatePersonCommit(proposal, before, approval, rehearsal, options);
  let sql = renderPersonRehearsalSql(proposal, before, rehearsal.approval, rehearsal.schema, options);
  sql = once(sql, '-- Owner-approved validation-only person rehearsal; terminal rollback is mandatory.',
    '-- Owner-approved validation-only person commit. Exact 311 rehearsed rows; no publication.');
  sql = once(sql, 'SET LOCAL standard_conforming_strings=on;',
    'SET LOCAL standard_conforming_strings=on;\nSET LOCAL synchronous_commit=on;');
  sql = once(sql, 'IN_TRANSACTION_PERSON_CHECKS_PASSED_NOT_COMMITTED', 'IN_TRANSACTION_PERSON_COMMIT_CHECKS_PASSED');
  sql = once(sql, "'approvalSha256','" + digest(rehearsal.approval) + "'",
    "'approvalSha256','" + approvalHash + "','rehearsalReceiptSha256','" + rehearsalHash + "'");
  check(sql.split('project_gm.person_rehearsal').length === 3, 'REHEARSAL_TEMPLATE_CHANGED');
  sql = sql.replaceAll('project_gm.person_rehearsal', 'project_gm.person_commit');
  sql = once(sql, "SELECT current_setting('project_gm.person_commit')::jsonb AS rehearsal;\nROLLBACK;\n",
    "SELECT current_setting('project_gm.person_commit')::jsonb AS person_commit;\nCOMMIT;\n");
  check(!/\bROLLBACK\s*;/.test(sql) && sql.match(/\bCOMMIT\s*;/g)?.length === 1 && sql.endsWith('COMMIT;\n'),
    'COMMIT_TEMPLATE_INVALID');
  return sql;
}

export function verifyPersonCommit(proposal, before, inside, after, approval, rehearsal) {
  validatePersonCommit(proposal, before, approval, rehearsal, {asOf: before.observedAt});
  const targetCounts = Object.fromEntries(Object.keys(tables).map(k => [k, before.inventory[k].length + counts[k]]));
  check(inside?.status === 'IN_TRANSACTION_PERSON_COMMIT_CHECKS_PASSED' && inside.projectId === projectId &&
    inside.insertedRows === 311 && same(inside.insertCounts, counts) && same(inside.targetCounts, targetCounts) &&
    inside.constraintsForced === true && inside.exactDelta === true && inside.protectedUnchanged === true &&
    inside.schemaUnchanged === true && inside.preflightAt === before.observedAt &&
    inside.preflightSha256 === digest(before) && inside.proposalSha256 === proposalHash &&
    inside.schemaSha256 === digest(before.schema) && inside.approvalSha256 === approvalHash &&
    inside.rehearsalReceiptSha256 === rehearsalHash, 'EXACT_COMMIT_TRANSACTION_EVIDENCE_REQUIRED');
  check(after?.projectId === projectId && after.readOnly === 'on' && after.isolation === 'repeatable read' &&
    after.replicationRole === 'origin' && iso(inside.observedAt) && iso(after.observedAt) &&
    Date.parse(before.observedAt) <= Date.parse(inside.observedAt) &&
    Date.parse(inside.observedAt) - Date.parse(before.observedAt) <= 310000 &&
    Date.parse(inside.observedAt) < Date.parse(after.observedAt), 'INDEPENDENT_POST_COMMIT_READ_REQUIRED');
  check(same(Object.keys(before.inventory).sort(), Object.keys(after.inventory ?? {}).sort()) &&
    Object.keys(before.inventory).every(k => Array.isArray(after.inventory[k]) &&
      after.inventory[k].length === before.inventory[k].length + (counts[k] ?? 0)), 'COMPLETE_POST_COMMIT_INVENTORY_REQUIRED');
  const delta = assessPersonWriteDelta(proposal, after.inventory);
  check(delta.status === 'EXACT_REPLAY_NO_OP' && delta.noOps === 311 && delta.proposedInserts === 0,
    'POST_COMMIT_EXACT_DELTA_REQUIRED');
  check(same(before.protected, after.protected), 'POST_COMMIT_PROTECTED_DRIFT');
  check(same(before.schema, after.schema), 'POST_COMMIT_SCHEMA_DRIFT');
  return {schemaVersion: 1, status: 'VALIDATION_PERSON_COMMITTED_AND_READ_BACK', projectId,
    committedRows: 311, updatedRows: 0, deletedRows: 0, insertCounts: counts, targetCounts,
    independentReadback: true, exactDelta: true, baselinePreserved: true, protectedUnchanged: true,
    schemaUnchanged: true, inventoryTables: 8, protectedTables: 64, canPublish: false,
    beforeAt: before.observedAt, insideAt: inside.observedAt, afterAt: after.observedAt,
    proposalSha256: proposalHash, approvalSha256: approvalHash, rehearsalReceiptSha256: rehearsalHash,
    preflightSha256: digest(before), insideSha256: digest(inside), postflightSha256: digest(after),
    schemaSha256: digest(before.schema), sqlSha256: createHash('sha256').update(
      renderPersonCommitSql(proposal, before, approval, rehearsal, {asOf: before.observedAt})).digest('hex'),
    retryPolicy: 'Reconcile live state after unknown outcome; never retry the write blindly.',
    reversalPolicy: 'No automatic delete path. Any reversal requires exact row/dependency checks and separate approval.',
    visibility: 'Validation person/source facts only. No membership, event-selection, performance or audience publication.'};
}
