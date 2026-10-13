import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadPersonRehearsalProposal, validatePersonRehearsal, renderPersonRehearsalSql,
  renderPersonRehearsalObservationSql, verifyPersonRehearsal, digest, proposalHash, tables} from '../scripts/rehearse-corroborated-people.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = '../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-rehearsal-';
const artifact = suffix => JSON.parse(readFileSync(new URL(base + suffix + '-20261012.json', import.meta.url)));
const proposal = loadPersonRehearsalProposal(root), before = JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-schema-observation-20261012.json',import.meta.url))), approval = artifact('approval'), schema = artifact('schema-review');
// Synthetic timestamp after approval; row/schema data come from the real read-only inspection.
before.observedAt = new Date(Date.parse(approval.recordedAt) + 1000).toISOString();
const options = {asOf: before.observedAt};
const render = () => renderPersonRehearsalSql(proposal, before, approval, schema, options);
const fixture = () => {
  const inside = {status: 'IN_TRANSACTION_PERSON_CHECKS_PASSED_NOT_COMMITTED', projectId: before.projectId,
    observedAt: new Date(Date.parse(before.observedAt) + 1000).toISOString(), insertedRows: 310,
    insertCounts: approval.allowedInserts, constraintsForced: true, exactDelta: true, protectedUnchanged: true, schemaUnchanged: true,
    preflightAt: before.observedAt, preflightSha256: digest(before), proposalSha256: proposalHash, schemaSha256: digest(before.schema),
    approvalSha256: digest(approval), targetCounts: Object.fromEntries(Object.keys(tables).map(k => [k, before.inventory[k].length + approval.allowedInserts[k]]))};
  const after = {...structuredClone(before), observedAt: new Date(Date.parse(before.observedAt) + 2000).toISOString()};
  return {inside, after};
};

test('fresh baseline validates only the approved 310-row rollback-only batch', () => {
  assert.equal(validatePersonRehearsal(proposal, before, approval, schema, options), true);
  assert.equal(Object.keys(before.protected).length, 64);
  assert.equal(before.schema.columns.length, 35);
  assert.equal(before.schema.triggers.length, 2);
});

test('scope expansion, other project, missing approval and changed proposal fail closed', () => {
  for (const mutate of [a => { a.canCommit = true; }, a => { a.canPublish = true; },
    a => { a.authorizedAction = 'COMMIT'; }, a => { a.allowedInserts.people = 61; },
    a => { a.allowedUpdates = 1; }, a => { a.projectId = 'production'; }, a => { a.proposal.sha256 = '0'.repeat(64); }]) {
    const a = structuredClone(approval); mutate(a);
    assert.throws(() => validatePersonRehearsal(proposal, before, a, schema, options), /EXACT_REHEARSAL_APPROVAL_REQUIRED/);
  }
  assert.throws(() => validatePersonRehearsal(proposal, before, null, schema, options), /EXACT_REHEARSAL_APPROVAL_REQUIRED/);
  const p = structuredClone(proposal); p.inserts.people[0].name = 'Unapproved';
  assert.throws(() => validatePersonRehearsal(p, before, approval, schema, options), /FROZEN_PERSON_PROPOSAL_REQUIRED/);
});

test('read-only origin mode and five-minute freshness are mandatory', () => {
  for (const [field, value] of [['projectId', 'other'], ['readOnly', 'off'], ['isolation', 'read committed'], ['replicationRole', 'replica']]) {
    assert.throws(() => validatePersonRehearsal(proposal, {...before, [field]: value}, approval, schema, options), /FRESH_READ_ONLY_PREFLIGHT_REQUIRED/);
  }
  for (const difference of [-1, 300001]) assert.throws(() => validatePersonRehearsal(proposal, before, approval, schema,
    {asOf: new Date(Date.parse(before.observedAt) + difference).toISOString()}), /FRESH_READ_ONLY_PREFLIGHT_REQUIRED/);
});

test('new aliases, source changes, occupied IDs and partial batches stop before SQL generation', () => {
  for (const mutate of [b => { b.inventory.people[0].name += ' changed'; },
    b => { b.inventory.sourceRecords[0].source_url += '?changed'; },
    b => { b.inventory.people.push(proposal.inserts.people[0]); },
    b => { b.inventory.aliases.push({player_id: 'PLY_000001', ordinal: 99, alias: 'New'}); }]) {
    const b = structuredClone(before); mutate(b);
    assert.throws(() => renderPersonRehearsalSql(proposal, b, approval, schema, options), /PERSON_BASELINE_DRIFT_OR_REPLAY/);
  }
});

test('protected-table coverage and exact reviewed schema cannot shrink or drift', () => {
  const missing = structuredClone(before); delete missing.protected.tactics;
  assert.throws(() => validatePersonRehearsal(proposal, missing, approval, schema, options), /COMPLETE_PROTECTED_FINGERPRINTS_REQUIRED/);
  for (const mutate of [b => { b.schema.triggers[0].functionDefinition += ' changed'; },
    b => { b.schema.columns[0].default = 'nextval(\'counter\')'; },
    b => { b.schema.relations[0].rls = false; }, b => { b.schema.rules.push({name: 'unexpected'}); }]) {
    const b = structuredClone(before); mutate(b);
    assert.throws(() => validatePersonRehearsal(proposal, b, approval, schema, options), /REVIEWED_PERSON_SCHEMA_REQUIRED/);
  }
});

test('SQL contains five fixed inserts, exact typed comparisons and terminal rollback only', () => {
  const sql = render();
  assert.equal([...sql.matchAll(/^INSERT INTO public\.project_gm_/gm)].length, 5);
  for (const name of Object.values(tables)) assert.ok(sql.includes('INSERT INTO public.' + name + ' ('));
  assert.match(sql, /LOCK TABLE .* IN SHARE ROW EXCLUSIVE MODE;/);
  assert.match(sql, /SET LOCAL lock_timeout='3s';/);
  assert.match(sql, /SET CONSTRAINTS ALL IMMEDIATE;/);
  assert.match(sql, /Person exact delta mismatch/);
  assert.match(sql, /Protected records changed/);
  assert.match(sql, /Preflight expired/);
  assert.match(sql, /SELECT current_setting\('project_gm\.corroborated_person_rehearsal'\)::jsonb AS rehearsal;\nROLLBACK;\n$/);
  assert.doesNotMatch(sql, /^\s*(?:COMMIT|UPDATE|DELETE|TRUNCATE|ALTER|CREATE|GRANT|REVOKE)\b/gm);
  assert.doesNotMatch(sql, /ON CONFLICT|DISABLE TRIGGER|session_replication_role\s*=/);
});

test('read-only observation SQL reproduces; 64 protected tables use bounded JSON constructors', () => {
  const sql = renderPersonRehearsalObservationSql();
  assert.equal(sql, readFileSync(new URL('../validation/pipe03-edition208-person-rehearsal-observation.sql', import.meta.url), 'utf8'));
  assert.match(sql, /^BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;/);
  assert.match(sql, /\) \|\| jsonb_build_object\(/);
  assert.doesNotMatch(sql, /\bauth\./);
  assert.match(sql, /ROLLBACK;\n$/);
});

test('synthetic complete proof yields zero committed rows and all baseline tables restored', () => {
  const {inside, after} = fixture();
  const receipt = verifyPersonRehearsal(proposal, before, inside, after, approval, schema);
  assert.equal(receipt.committedRows, 0); assert.equal(receipt.tentativeInserts, 310);
  assert.equal(receipt.inventoryTables, 8); assert.equal(receipt.protectedTables, 64);
  assert.equal(receipt.canCommit, false); assert.equal(receipt.canPublish, false);
  assert.equal(receipt.sqlSha256, createHash('sha256').update(render()).digest('hex'));
});

test('receipt verifier rejects missing proof, wrong delta, timestamps and surviving data', () => {
  for (const mutate of [f => { f.inside.exactDelta = false; }, f => { f.inside.constraintsForced = false; },
    f => { f.inside.proposalSha256 = '0'.repeat(64); }, f => { f.inside.insertedRows = 309; },
    f => { f.inside.targetCounts.people = 131; }, f => { f.after.observedAt = before.observedAt; },
    f => { f.after.inventory.people.push(proposal.inserts.people[0]); },
    f => { f.after.protected.tactics.md5 = '0'.repeat(32); },
    f => { f.after.schema.relations[0].rls = false; }]) {
    const f = fixture(); mutate(f);
    assert.throws(() => verifyPersonRehearsal(proposal, before, f.inside, f.after, approval, schema),
      /EXACT_IN_TRANSACTION_RECEIPT_REQUIRED|WRONG_TENTATIVE_TARGET_COUNTS|INDEPENDENT_POST_ROLLBACK_READ_REQUIRED|POST_ROLLBACK_STATE_CHANGED/);
  }
});


test('approved boundary excludes pre-approval reads and rejects future schema review', () => {
  assert.throws(() => validatePersonRehearsal(proposal,{...before,observedAt:'2026-10-11T19:55:28.179Z'},
    approval,schema,options),/FRESH_READ_ONLY_PREFLIGHT_REQUIRED/);
  assert.throws(() => validatePersonRehearsal(proposal,before,approval,
    {...schema,reviewedAt:'2099-01-01T00:00:00Z'},options),/REVIEWED_PERSON_SCHEMA_REQUIRED/);
});

test('v2 only maps sixty name fields to schema-supported officialName; all IDs/values unchanged', () => {
  const original=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-write-proposal-20261012.json',import.meta.url)));
  assert.deepEqual(proposal.inserts,{...original.inserts,facts:original.inserts.facts.map(f =>
    f.field==='fullName'?{...f,field:'officialName'}:f)});
  assert.deepEqual(proposal.decisions,original.decisions);
  assert.deepEqual(proposal.baseline,original.baseline);
  assert.equal(proposal.schemaCorrection.fieldChanges,60);
  assert.ok(proposal.inserts.facts.every(f => ['officialName','dob'].includes(f.field)));
  assert.equal(proposal.inserts.facts.filter(f => f.field==='officialName').length,60);
  assert.throws(() => validatePersonRehearsal(original,before,approval,schema,options),/FROZEN_PERSON_PROPOSAL_REQUIRED/);
});

test('reused original source and policy changes fail baseline validation', () => {
  for(const table of ['sourceRecords','sourcePolicies']) {
    const b=structuredClone(before);
    b.inventory[table].find(r => r.id==='SRC_PIPE03_E208_M304_SL_EN').id='QC_CHANGED';
    assert.throws(() => renderPersonRehearsalSql(proposal,b,approval,schema,options),/PERSON_BASELINE_DRIFT_OR_REPLAY/);
  }
});

test('SQL new facts obey schema enum and do not insert reused sources', () => {
  assert.equal(proposal.inserts.sourceRecords.length,5);
  assert.ok(proposal.inserts.sourceRecords.every(s => !before.inventory.sourceRecords.some(old => old.id===s.id)));
  assert.equal(proposal.inserts.facts.filter(f => f.field==='fullName').length,0);
  assert.match(render(), /'insertedRows',310/);
});

test('actual 310-row rehearsal receipt independently proves every baseline row restored', () => {
  const actual = verifyPersonRehearsal(proposal,artifact('run-preflight'),artifact('inside'),artifact('postflight'),approval,schema);
  assert.deepEqual(actual,artifact('receipt'));
  assert.equal(actual.tentativeInserts,310);
  assert.equal(actual.committedRows,0);
  assert.equal(artifact('inside').targetCounts.people,192);
  assert.equal(artifact('postflight').inventory.people.length,132);
  assert.equal(actual.protectedTables,64);
  assert.equal(actual.personInventoryRestored,true);
  assert.equal(actual.protectedRestored,true);
  assert.equal(actual.schemaUnchanged,true);
});

test('executed rollback-only SQL exactly regenerates and retains the receipt hash', () => {
  const preflight=artifact('run-preflight');
  const sql=renderPersonRehearsalSql(proposal,preflight,approval,schema,{asOf:preflight.observedAt});
  assert.equal(sql,readFileSync(new URL('../validation/pipe03-edition208-corroborated-person-rehearsal.sql',import.meta.url),'utf8'));
  assert.equal(createHash('sha256').update(sql).digest('hex'),artifact('receipt').sqlSha256);
});
