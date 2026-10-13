import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {
  loadFoundationRehearsalInputs, renderFoundationObservationSql, foundationDigest,
  validateFoundationPreflight, renderFoundationRehearsalSql, verifyFoundationRehearsal,
} from '../scripts/rehearse-edition-foundation.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const inputs = loadFoundationRehearsalInputs(base + 'edition-208-foundation-review-20261010.json');
const observed = JSON.parse(readFileSync(base + 'edition-208-foundation-rehearsal-preflight-20261010.json', 'utf8'));
const schemaReview = JSON.parse(readFileSync(base + 'edition-208-foundation-rehearsal-schema-review-20261010.json', 'utf8'));
const tableNames = {
  sourceRecords: 'source_records', evidence: 'foundation_evidence', countries: 'countries',
  competitions: 'competitions', competitionDetails: 'competition_details', footballSeasons: 'football_seasons',
  competitionSeasons: 'competition_seasons', editionDetails: 'competition_edition_details', clubs: 'clubs',
  clubDetails: 'club_details', clubAliases: 'club_aliases', participants: 'competition_participants',
  participantEvidence: 'participant_evidence',
};
const insertOrder = ['sourceRecords', 'evidence', 'footballSeasons', 'competitionSeasons', 'editionDetails',
  'clubs', 'clubDetails', 'clubAliases', 'participants', 'participantEvidence'];
const withoutComments = sql => sql.replace(/^--.*$/gm, '');
const sql = () => renderFoundationRehearsalSql(inputs, observed, schemaReview);
const fixture = () => {
  const before = structuredClone(observed), after = structuredClone(observed);
  const inside = {
    status: 'IN_TRANSACTION_CHECKS_PASSED_NOT_COMMITTED', insertedRows: 66, constraintsForced: true,
    foundationExactDelta: true, protectedUnchanged: true, projectId: 'fkfzuvuiqlvioamcnyqe',
    preflightAt: before.observedAt,
    observedAt: new Date(Date.parse(before.observedAt) + 1000).toISOString(),
  };
  after.observedAt = new Date(Date.parse(before.observedAt) + 2000).toISOString();
  return {before, inside, after};
};
const verify = ({before, inside, after}) => verifyFoundationRehearsal(inputs, before, inside, after, schemaReview);

test('loader returns the pinned 66-row absent proposal without commit authority', () => {
  assert.equal(foundationDigest(inputs), 'a6419e4096056685983792162eb5084b2b1920c8588f05b164eb59372a92e13a');
  assert.equal(inputs.plan.summary.insertRows, 66);
  assert.equal(inputs.plan.summary.replay, 'ABSENT_DELTA');
  assert.equal(inputs.plan.canImport, false);
  assert.equal(inputs.plan.writesPerformed, 0);
  assert.equal(Object.keys(inputs.baseline).length, 13);
  assert.equal(Object.keys(observed.protected).length, 21);
  assert.equal(schemaReview.schemaSha256, foundationDigest(observed.schema));
});

test('digest is object-key stable but remains sensitive to row data', () => {
  assert.equal(foundationDigest({b: 2, a: {d: null, c: 1}}), foundationDigest({a: {c: 1, d: null}, b: 2}));
  assert.notEqual(foundationDigest({name: null}), foundationDigest({name: ''}));
  assert.notEqual(foundationDigest([1, 2]), foundationDigest([2, 1]));
});

test('observation SQL is read-only, bounded to foundation/protected/catalogue reads, and rolls back', () => {
  const statement = withoutComments(renderFoundationObservationSql());
  assert.match(statement, /^BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;/);
  assert.match(statement, /ROLLBACK;\s*$/);
  assert.doesNotMatch(statement, /\b(?:INSERT|UPDATE|DELETE|COMMIT|GRANT|REVOKE|ALTER|DROP|CREATE)\b/i);
  assert.match(statement, /pg_get_functiondef/);
  assert.match(statement, /pg_get_expr/);
  assert.match(statement, /pg_get_ruledef/);
  assert.match(statement, /'indexes',\(SELECT/);
  assert.match(statement, /pg_get_indexdef\(i\.indexrelid\)/);
  assert.match(statement, /pg_get_expr\(i\.indexprs,i\.indrelid\)/);
  assert.match(statement, /pg_get_expr\(i\.indpred,i\.indrelid\)/);
  assert.match(statement, /'internalTriggers',\(SELECT/);
  assert.match(statement, /AND t\.tgisinternal\)/);
  assert.match(statement, /current_setting\('session_replication_role'\)/);
});

test('observation and rehearsal put pg_catalog before public in the local search path', () => {
  for (const statement of [renderFoundationObservationSql(), sql()]) {
    assert.match(statement, /SET LOCAL search_path=pg_catalog,public;/);
    assert.doesNotMatch(statement, /SET LOCAL search_path=public/);
    assert.ok(statement.indexOf('SET LOCAL search_path=pg_catalog,public;') < statement.indexOf('SELECT'));
  }
});

test('captured schema includes safe index expressions and enabled built-in foreign-key triggers', () => {
  const {indexes, internalTriggers} = observed.schema;
  assert.ok(Array.isArray(indexes) && indexes.length > 0);
  assert.ok(indexes.every(index => index.method === 'btree' && index.valid === true && index.ready === true &&
    index.live === true && index.expression === null && index.predicate === null && typeof index.definition === 'string'));
  assert.ok(Array.isArray(internalTriggers) && internalTriggers.length > 0);
  assert.ok(internalTriggers.every(trigger => trigger.enabled === 'O' && trigger.functionSchema === 'pg_catalog' &&
    /^RI_FKey_/.test(trigger.function) && typeof trigger.definition === 'string'));
});

test('captured preflight validates without mutating inputs; row order and equivalent UTC timestamps are immaterial', () => {
  const original = structuredClone([inputs, observed, schemaReview]);
  assert.equal(validateFoundationPreflight(inputs, observed, schemaReview), true);
  const reordered = structuredClone(observed);
  for (const rows of Object.values(reordered.foundation)) {
    rows.reverse();
    for (const row of rows) for (const key of ['retrieved_at', 'verified_at']) {
      if (row[key] != null) row[key] = new Date(row[key]).toISOString();
    }
  }
  assert.equal(validateFoundationPreflight(inputs, reordered, schemaReview), true);
  assert.deepEqual([inputs, observed, schemaReview], original);
});

test('renderer emits only ten fixed INSERT targets with exact reviewed columns and bound data', () => {
  const statement = sql();
  const inserts = [...statement.matchAll(/EXECUTE 'INSERT INTO public\.(project_gm_[a-z_]+) \(([^)]+)\) SELECT ([a-z_,]+) FROM jsonb_populate_recordset\(NULL::public\.\1,\$1\)' USING candidate->'([A-Za-z]+)';/g)];
  assert.equal(inserts.length, 10);
  assert.deepEqual(inserts.map(m => m[4]), insertOrder);
  for (const match of inserts) {
    assert.equal(match[1], 'project_gm_' + tableNames[match[4]]);
    assert.equal(match[2], Object.keys(inputs.plan.insertRows[match[4]][0]).join(','));
    assert.equal(match[3], match[2]);
  }
  assert.equal([...statement.matchAll(/\bINSERT INTO\b/g)].length, 10);
  assert.equal([...statement.matchAll(/GET DIAGNOSTICS affected=ROW_COUNT;/g)].length, 10);
  for (const key of insertOrder) assert.ok(statement.includes(`IF affected<>${inputs.plan.insertRows[key].length} THEN RAISE EXCEPTION 'Unexpected insert count: ${key}'`));
  assert.doesNotMatch(statement, /ON CONFLICT|DO NOTHING|UPDATE SET/);
});

test('all four hex payloads decode to the actual frozen data and never expose source text as SQL', () => {
  const statement = sql();
  const payloads = [...statement.matchAll(/convert_from\(decode\('([a-f0-9]+)','hex'\),'UTF8'\)::jsonb/g)]
    .map(m => JSON.parse(Buffer.from(m[1], 'hex').toString('utf8')));
  assert.deepEqual(payloads, [observed.foundation, inputs.plan.insertRows, observed.schema, observed.protected]);
  assert.equal(Object.values(payloads[1]).reduce((n, rows) => n + rows.length, 0), 66);
  assert.equal(payloads[1].competitionSeasons[0].season_id, null);
  assert.ok(payloads[1].clubAliases.every(row => row.provider_namespace === null && row.source_entity_id === null));
  assert.doesNotMatch(statement, /ตราด เอฟซี|มหาสารคาม|https:\/\/competition\.tl/);
});

test('transaction locks and fresh baseline/schema checks precede writes, constraints precede receipt, rollback is terminal', () => {
  const statement = withoutComments(sql());
  const positions = [
    'BEGIN ISOLATION LEVEL REPEATABLE READ;', 'LOCK TABLE ', "RAISE EXCEPTION 'Schema or DML hooks changed'",
    "RAISE EXCEPTION 'Foundation changed before insert: sourceRecords'", "RAISE EXCEPTION 'Protected records changed before insert'",
    "EXECUTE 'INSERT INTO ", 'SET CONSTRAINTS ALL IMMEDIATE;', "RAISE EXCEPTION 'Foundation changed outside proposed delta: sourceRecords'",
    "RAISE EXCEPTION 'Protected records changed during rehearsal'", "IF inserted<>66", "result:=jsonb_build_object(",
    "SELECT current_setting('project_gm.foundation_rehearsal')::jsonb AS rehearsal;", 'ROLLBACK;',
  ].map(fragment => { const offset = statement.indexOf(fragment); assert.ok(offset >= 0, fragment); return offset; });
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(statement, /IN SHARE ROW EXCLUSIVE MODE;/);
  assert.match(statement, /ROLLBACK;\s*$/);
  assert.equal([...statement.matchAll(/\bROLLBACK;/g)].length, 1);
  assert.doesNotMatch(statement, /\b(?:COMMIT|UPDATE|DELETE|GRANT|REVOKE|ALTER|DROP|CREATE)\b/i);
});

test('all 13 before/after-images use actual database row types and compare the complete expected rows', () => {
  const statement = sql();
  for (const [key, name] of Object.entries(tableNames)) {
    const beforeCast = `jsonb_populate_recordset(NULL::public.project_gm_${name},baseline->'${key}')`;
    assert.ok(statement.includes(beforeCast));
    assert.ok(statement.indexOf(beforeCast) < statement.indexOf("EXECUTE 'INSERT INTO "));
    assert.ok(statement.includes(`RAISE EXCEPTION 'Foundation changed before insert: ${key}'`));
    assert.ok(statement.includes(`jsonb_populate_recordset(NULL::public.project_gm_${name},(baseline->'${key}')||(candidate->'${key}'))`));
    assert.ok(statement.includes(`RAISE EXCEPTION 'Foundation changed outside proposed delta: ${key}'`));
  }
  assert.doesNotMatch(statement, /IS DISTINCT FROM baseline->/);
});

test('frozen digest rejects source, payload, table, column, baseline and authority tampering before rendering', () => {
  const changes = [
    x => { x.plan.insertRows.sourceRecords[0].source_url = "https://example.invalid/'; DELETE FROM public.project_gm_players; --"; },
    x => { x.plan.insertRows.clubs[0].name = "$foundation_rehearsal$; COMMIT; --"; },
    x => { x.plan.insertRows.clubs[0]['name); DELETE FROM x; --'] = 'x'; },
    x => { x.plan.insertRows['players; DROP TABLE x'] = [{id: 'unexpected'}]; },
    x => { x.plan.insertRows.participantEvidence.pop(); },
    x => { x.baseline.clubs[0].name = 'same-count drift'; },
    x => { x.plan.canImport = true; },
    x => { x.plan.summary.replay = 'EXACT_NOOP'; },
  ];
  for (const change of changes) {
    const value = structuredClone(inputs); change(value);
    assert.throws(() => renderFoundationRehearsalSql(value, observed, schemaReview), /FROZEN_REHEARSAL_INPUTS_REQUIRED/);
  }
});

test('preflight rejects same-count reference drift and missing reference tables', () => {
  for (const change of [
    x => { x.foundation.sourceRecords[0].source_url = 'https://example.invalid/changed'; },
    x => { x.foundation.clubs[0].name += ' changed'; },
    x => { delete x.foundation.clubAliases; },
  ]) {
    const value = structuredClone(observed); change(value);
    assert.throws(() => validateFoundationPreflight(inputs, value, schemaReview), /FROZEN_FOUNDATION_BASELINE_CHANGED/);
  }
});

test('partial prior application and complete replay both require reconciliation instead of a fresh insert rehearsal', () => {
  for (const complete of [false, true]) {
    const value = structuredClone(observed);
    if (complete) for (const [key, rows] of Object.entries(inputs.plan.insertRows)) value.foundation[key].push(...structuredClone(rows));
    else value.foundation.sourceRecords.push(structuredClone(inputs.plan.insertRows.sourceRecords[0]));
    assert.throws(() => renderFoundationRehearsalSql(inputs, value, schemaReview), /FROZEN_FOUNDATION_BASELINE_CHANGED/);
  }
});

test('preflight rejects writable, nonrepeatable, replica-role and malformed timestamp observations', () => {
  for (const [key, value] of [['readOnly', 'off'], ['isolation', 'read committed'], ['replicationRole', 'replica'],
    ['observedAt', '2026-02-30T22:43:59.115Z'], ['observedAt', '2026-10-09T22:43:59Z'], ['observedAt', null]]) {
    assert.throws(() => validateFoundationPreflight(inputs, {...observed, [key]: value}, schemaReview), /READ_ONLY_PREFLIGHT_REQUIRED/);
  }
});

test('protected fingerprints require every scoped table and valid count/digest values', () => {
  for (const change of [
    x => { delete x.protected.players; }, x => { x.protected.players.count = -1; },
    x => { x.protected.players.md5 = 'not-a-digest'; }, x => { x.protected.unreviewed_table = {count: 0, md5: '0'.repeat(32)}; },
  ]) {
    const value = structuredClone(observed); change(value);
    assert.throws(() => validateFoundationPreflight(inputs, value, schemaReview), /PROTECTED_FINGERPRINTS_REQUIRED/);
  }
});

test('schema digest catches trigger bodies, defaults, rules, policies, constraints and ACL drift', () => {
  for (const change of [
    s => { s.triggers[0].functionDefinition += '\n-- changed'; },
    s => { s.columns[0].default = "nextval('unreviewed_sequence')"; },
    s => { s.rules.push({name: 'unreviewed_rule'}); },
    s => { s.policies[0].qual = 'true'; },
    s => { s.constraints[0].definition += ' changed'; },
    s => { s.relations[0].acl = null; },
  ]) {
    const value = structuredClone(observed); change(value.schema);
    assert.throws(() => validateFoundationPreflight(inputs, value, schemaReview), /REVIEWED_SCHEMA_REQUIRED/);
  }
});

test('schema review cannot grant commit authority or bypass explicit safety review flags', () => {
  for (const [key, value] of [['status', 'APPROVED'], ['projectId', 'other'], ['canCommit', true],
    ['noExternalInsertHooks', false], ['noSequenceDefaults', false], ['schemaSha256', '0'.repeat(64)]]) {
    assert.throws(() => validateFoundationPreflight(inputs, observed, {...schemaReview, [key]: value}), /REVIEWED_SCHEMA_REQUIRED/);
  }
});

test('index and internal-trigger metadata changes are rejected even when an altered schema review is rehashed', () => {
  for (const change of [
    s => { delete s.indexes; }, s => { delete s.internalTriggers; },
    s => { s.indexes[0].expression = 'unreviewed_function()'; },
    s => { s.indexes[0].predicate = 'unreviewed_function()'; },
    s => { s.indexes[0].method = 'unreviewed'; },
    s => { s.indexes[0].valid = false; }, s => { s.indexes[0].ready = false; }, s => { s.indexes[0].live = false; },
    s => { s.indexes[0].definition += ' changed'; },
    s => { s.internalTriggers[0].enabled = 'D'; },
    s => { s.internalTriggers[0].functionSchema = 'public'; },
    s => { s.internalTriggers[0].function = 'unreviewed_external_hook'; },
    s => { s.internalTriggers[0].definition += ' changed'; },
  ]) {
    const value = structuredClone(observed); change(value.schema);
    for (const review of [schemaReview, {...schemaReview, schemaSha256: foundationDigest(value.schema)}]) {
      assert.throws(() => validateFoundationPreflight(inputs, value, review), /REVIEWED_SCHEMA_REQUIRED/);
    }
  }
});

test('even rehashed schema fixtures reject defaults, identity/generated columns, rules, disabled hooks and invalid FKs', () => {
  for (const change of [
    s => { s.columns[0].default = "nextval('unreviewed_sequence')"; },
    s => { s.columns[0].identity = 'a'; }, s => { s.columns[0].generated = 's'; },
    s => { s.rules.push({name: 'unreviewed'}); }, s => { s.relations[0].kind = 'v'; },
    s => { s.constraints[0].validated = false; }, s => { s.incomingForeignKeys[0].validated = false; },
    s => { s.triggers[0].enabled = 'D'; }, s => { s.triggers[0].name = 'unreviewed_hook'; },
    s => { s.triggers[0].functionSchema = 'unreviewed'; }, s => { s.triggers.pop(); },
  ]) {
    const value = structuredClone(observed); change(value.schema);
    assert.throws(() => validateFoundationPreflight(inputs, value, {...schemaReview, schemaSha256: foundationDigest(value.schema)}),
      /REVIEWED_SCHEMA_REQUIRED/);
  }
});

test('successful synthetic receipt verifies restored images but never grants commit authority', () => {
  const value = fixture(), original = structuredClone(value), result = verify(value);
  assert.equal(result.status, 'VALIDATION_FOUNDATION_REHEARSAL_ROLLED_BACK');
  assert.equal(result.canCommit, false);
  assert.equal(result.committedRows, 0);
  assert.equal(result.tentativeInsertRows, 66);
  assert.equal(result.foundationRestored, true);
  assert.equal(result.protectedRestored, true);
  assert.equal(result.beforeSha256, foundationDigest(value.before));
  assert.equal(result.insideSha256, foundationDigest(value.inside));
  assert.equal(result.afterSha256, foundationDigest(value.after));
  assert.deepEqual(value, original);
});

test('matching post-rollback baseline cannot compensate for a missing or forged in-transaction receipt', () => {
  for (const change of [
    x => { x.inside = null; }, x => { x.inside = {}; },
    x => { x.inside.status = 'COMMITTED'; }, x => { x.inside.insertedRows = 65; },
    x => { x.inside.constraintsForced = false; }, x => { x.inside.foundationExactDelta = false; },
    x => { x.inside.protectedUnchanged = false; }, x => { x.inside.projectId = 'other'; },
    x => { x.inside.preflightAt = '2000-01-01T00:00:00.000Z'; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /IN_TRANSACTION_EVIDENCE_REQUIRED/);
  }
});

test('in-transaction receipt time must be canonical ISO and lie between the two observations', () => {
  const beforeTime = Date.parse(observed.observedAt);
  for (const time of [undefined, 'not-a-date', new Date(beforeTime - 1).toISOString(),
    new Date(beforeTime + 2001).toISOString(), new Date(beforeTime + 1000).toUTCString()]) {
    const value = fixture(); value.inside.observedAt = time;
    assert.throws(() => verify(value), /IN_TRANSACTION_EVIDENCE_REQUIRED/);
  }
});

test('post-rollback foundation drift and surviving tentative rows fail even when inside receipt passed', () => {
  for (const change of [
    x => { x.after.foundation.clubs[0].name += ' changed'; },
    x => { x.after.foundation.sourceRecords.push(structuredClone(inputs.plan.insertRows.sourceRecords[0])); },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => verify(value), /FROZEN_FOUNDATION_BASELINE_CHANGED/);
  }
});

test('post-rollback protected same-count drift and schema drift cannot be reported as restored', () => {
  const protectedDrift = fixture();
  protectedDrift.after.protected.players.md5 = '0'.repeat(32);
  assert.throws(() => verify(protectedDrift), /POST_ROLLBACK_PROTECTED_DRIFT/);
  const schemaDrift = fixture();
  schemaDrift.after.schema.triggers[0].functionDefinition += '\n-- drift';
  assert.throws(() => verify(schemaDrift), /REVIEWED_SCHEMA_REQUIRED/);
});

// Retained-artifact integrity only: these tests do not connect to or execute SQL on a database.
test('retained rehearsal receipt regenerates exactly from the retained before/inside/after observations', () => {
  const read = name => JSON.parse(readFileSync(base + name, 'utf8'));
  const inside = read('edition-208-foundation-rehearsal-inside-20261010.json');
  const after = read('edition-208-foundation-rehearsal-postflight-20261010.json');
  const receipt = read('edition-208-foundation-rehearsal-receipt-20261010.json');
  const {transport, sqlSha256, observationSqlSha256, ...verification} = receipt;
  assert.deepEqual(verification, verifyFoundationRehearsal(inputs, observed, inside, after, schemaReview));
  assert.equal(transport, 'Supabase MCP execute_sql; separate read-only postflight transaction');
  assert.match(sqlSha256, /^[a-f0-9]{64}$/);
  assert.match(observationSqlSha256, /^[a-f0-9]{64}$/);
});

test('retained SQL byte hashes and regenerated SQL match the recorded artifacts without executing them', () => {
  const receipt = JSON.parse(readFileSync(base + 'edition-208-foundation-rehearsal-receipt-20261010.json', 'utf8'));
  // CLI output may add a final newline; no SQL whitespace or line-ending changes are otherwise ignored.
  const finalNewlineOnly = text => text.replace(/(?:\r?\n)+$/, '');
  for (const [path, expectedHash, rendered] of [
    ['validation/pipe03-edition208-foundation-rehearsal.sql', receipt.sqlSha256, sql()],
    ['validation/pipe03-edition208-foundation-rehearsal-observation.sql', receipt.observationSqlSha256, renderFoundationObservationSql()],
  ]) {
    const bytes = readFileSync(path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expectedHash, path);
    assert.equal(finalNewlineOnly(bytes.toString('utf8')), finalNewlineOnly(rendered), path);
  }
});
