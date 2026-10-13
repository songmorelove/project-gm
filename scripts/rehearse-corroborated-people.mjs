// Corroborated 60-person batch. Adapted from the frozen 57-person rehearsal; no executor or commit mode.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {assessPersonWriteDelta} from './propose-historical-person-write.mjs';
import {loadRevisedCorroboratedWrite} from './revise-corroborated-person-write.mjs';

export const projectId = 'fkfzuvuiqlvioamcnyqe';
export const proposalPath = 'data-staging/thai-league-2/2025-26/edition-208-corroborated-person-write-proposal-v2-20261012.json';
export const proposalHash = 'c7b59055658f76d61624bb5ee5c8cdf4da9701c6424d1cbc0f3a1e40ca3ffcde';
export const tables = {sourceRecords: 'project_gm_source_records', sourcePolicies: 'project_gm_source_identity_policies',
  people: 'project_gm_players', observations: 'project_gm_player_observations', facts: 'project_gm_player_fact_evidence'};
const inventoryTables = {...tables, aliases: 'project_gm_player_aliases', aliasEvidence: 'project_gm_player_alias_evidence',
  sourceIdentities: 'project_gm_player_source_identities'};
const protectedNames = ['club_aliases','club_details','club_event_links','club_memberships','clubs','coaching_documents',
  'competition_details','competition_edition_details','competition_event_revisions','competition_events','competition_groups',
  'competition_participants','competition_seasons','competition_stages','competitions','contracts','countries','edition_audiences',
  'event_report_links','fixture_import_runs','fixture_plan_phases','fixture_plan_roster','fixture_tactical_plans',
  'football_operations_events','football_seasons','foundation_evidence','group_memberships','import_runs',
  'ingestion_items','ingestion_observations','ingestion_runs','matches','opponent_knowledge','opponent_reports',
  'participant_evidence','permissions','player_membership_evidence','player_position_evidence','player_positions','positions',
  'public_match_performances','public_match_revisions','recruitment_cases','role_assignments','role_permissions','roles',
  'scouting_observations','scouting_reports','scouting_watchlist','seasons','squad_depth_charts','squad_depth_entries',
  'squad_memberships','tactic_phases','tactic_roster','tactic_slot_templates','tactical_board_frames','tactical_board_objects',
  'tactical_boards','tactics','training_participation','training_session_blocks','training_sessions','users'];
const check = (ok, message) => { if (!ok) throw Error(message); };
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ?
  Object.fromEntries(Object.keys(value).sort().map(k => [k, stable(value[k])])) : value;
export const digest = value => createHash('sha256').update(JSON.stringify(stable(value))).digest('hex');
const bytesHash = value => createHash('sha256').update(value).digest('hex');
const names = Object.values(tables).map(n => "'" + n + "'").join(',');
const targets = Object.values(tables).map(n => 'public.' + n);
const records = table => `(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb) FROM public.${table} r)`;
const inventorySql = `jsonb_build_object(${Object.entries(inventoryTables).map(([k,t]) => `'${k}',${records(t)}`).join(',')})`;
// Keep each jsonb_build_object below PostgreSQL's 100-argument limit.
const protectedSql = '(' + [protectedNames.slice(0, 32), protectedNames.slice(32)].map(group =>
  `jsonb_build_object(${group.map(n => `'${n}',(SELECT jsonb_build_object('count',count(*),'md5',md5(coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb)::text)) FROM public.project_gm_${n} r)`).join(',')})`).join(' || ') + ')';
const schemaSql=`jsonb_build_object(
 'relations',(SELECT jsonb_agg(jsonb_build_object('table',c.relname,'kind',c.relkind,'rls',c.relrowsecurity,'forceRls',c.relforcerowsecurity,'acl',c.relacl) ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN (${names})),
 'columns',(SELECT jsonb_agg(jsonb_build_object('table',c.relname,'name',a.attname,'type',format_type(a.atttypid,a.atttypmod),'notNull',a.attnotnull,'identity',a.attidentity,'generated',a.attgenerated,'default',pg_get_expr(d.adbin,d.adrelid)) ORDER BY c.relname,a.attnum) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum WHERE n.nspname='public' AND c.relname IN (${names})),
 'triggers',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'name',t.tgname,'enabled',t.tgenabled,'type',t.tgtype,'definition',pg_get_triggerdef(t.oid),'function',p.proname,'functionSchema',pn.nspname,'functionDefinition',pg_get_functiondef(p.oid)) ORDER BY c.relname,t.tgname),'[]'::jsonb) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace WHERE n.nspname='public' AND c.relname IN (${names}) AND NOT t.tgisinternal),
 'internalTriggers',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'name',t.tgname,'enabled',t.tgenabled,'function',p.proname,'functionSchema',pn.nspname) ORDER BY c.relname,t.tgname),'[]'::jsonb) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace WHERE n.nspname='public' AND c.relname IN (${names}) AND t.tgisinternal),
 'indexes',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'name',ic.relname,'method',am.amname,'valid',i.indisvalid,'ready',i.indisready,'live',i.indislive,'definition',pg_get_indexdef(i.indexrelid),'expression',pg_get_expr(i.indexprs,i.indrelid),'predicate',pg_get_expr(i.indpred,i.indrelid)) ORDER BY c.relname,ic.relname),'[]'::jsonb) FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_class ic ON ic.oid=i.indexrelid JOIN pg_am am ON am.oid=ic.relam WHERE n.nspname='public' AND c.relname IN (${names})),
 'rules',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'name',r.rulename,'definition',pg_get_ruledef(r.oid)) ORDER BY c.relname,r.rulename),'[]'::jsonb) FROM pg_rewrite r JOIN pg_class c ON c.oid=r.ev_class JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN (${names})),
 'constraints',(SELECT jsonb_agg(jsonb_build_object('table',c.relname,'name',k.conname,'definition',pg_get_constraintdef(k.oid),'validated',k.convalidated) ORDER BY c.relname,k.conname) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN (${names})),
 'incomingForeignKeys',(SELECT jsonb_agg(jsonb_build_object('child',k.conrelid::regclass::text,'parent',k.confrelid::regclass::text,'name',k.conname,'definition',pg_get_constraintdef(k.oid),'validated',k.convalidated) ORDER BY k.conrelid::regclass::text,k.conname) FROM pg_constraint k WHERE k.contype='f' AND k.confrelid IN (${targets.map(n=>`'${n}'::regclass`).join(',')})),
 'policies',(SELECT jsonb_agg(to_jsonb(p) ORDER BY p.tablename,p.policyname) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename IN (${names}))
)`;

const header = readOnly => `BEGIN ISOLATION LEVEL REPEATABLE READ${readOnly ? ' READ ONLY' : ''};
SET LOCAL statement_timeout='10s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='30s';
SET LOCAL timezone='UTC';
SET LOCAL search_path=pg_catalog,public;
SET LOCAL standard_conforming_strings=on;
`;
const json = value => "'" + JSON.stringify(value).replace(/'/g, "''") + "'::jsonb";
const nowSql = `to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

export function renderPersonRehearsalObservationSql() {
  return header(true) + `SELECT jsonb_build_object('projectId','${projectId}','observedAt',${nowSql},
 'readOnly',current_setting('transaction_read_only'),'isolation',current_setting('transaction_isolation'),
 'replicationRole',current_setting('session_replication_role'),
 'inventory',${inventorySql},'protected',${protectedSql},'schema',${schemaSql}) AS observation;
ROLLBACK;
`;
}

export function loadPersonRehearsalProposal(root = process.cwd()) {
  const bytes = readFileSync(resolve(root, proposalPath));
  check(bytesHash(bytes) === proposalHash, 'APPROVED_PROPOSAL_BYTES_CHANGED');
  const proposal = JSON.parse(bytes);
  check(same(proposal, loadRevisedCorroboratedWrite(root)), 'APPROVED_PROPOSAL_NO_LONGER_REPRODUCES');
  return proposal;
}

const reviewedSchema = '35c9ac9940e27b5dc0cbd3e4686752b26dc3ab47d0ddb030607dd3406e6a5b6c';
const approvedContent = '9827114808cfae81593990b0302d3d92f9ea0a9808eb025e97b45250db76c946';
const insertCounts = {sourceRecords: 5, sourcePolicies: 5, people: 60, observations: 120, facts: 120};
const validTime = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(value) && Number.isFinite(Date.parse(value));
const rowsEqual = (a, b) => same(a.map(digest).sort(), b.map(digest).sort());

export function validatePersonRehearsal(proposal, before, approval, schemaReview, {asOf = new Date().toISOString()} = {}) {
  check(digest(proposal) === approvedContent, 'FROZEN_PERSON_PROPOSAL_REQUIRED');
  check(approval?.status === 'OWNER_APPROVED_ROLLBACK_ONLY_PERSON_REHEARSAL' && approval.projectId === projectId &&
    approval.authorizedAction === 'ROLLBACK_ONLY_REHEARSAL' && approval.canCommit === false && approval.canPublish === false &&
    approval.proposal?.path === proposalPath && approval.proposal.sha256 === proposalHash &&
    approval.proposal.contentSha256 === approvedContent && same(approval.allowedInserts, insertCounts) &&
    approval.allowedUpdates === 0 && approval.allowedDeletes === 0 && validTime(approval.recordedAt), 'EXACT_REHEARSAL_APPROVAL_REQUIRED');
  check(before?.projectId === projectId && before.readOnly === 'on' && before.isolation === 'repeatable read' &&
    before.replicationRole === 'origin' && validTime(before.observedAt) && validTime(asOf) &&
    Date.parse(before.observedAt) >= Date.parse(approval.recordedAt) && Date.parse(asOf) >= Date.parse(before.observedAt) && Date.parse(asOf) - Date.parse(before.observedAt) <= 300000,
  'FRESH_READ_ONLY_PREFLIGHT_REQUIRED');
  check(same(Object.keys(before.inventory ?? {}).sort(), Object.keys(inventoryTables).sort()) &&
    Object.values(before.inventory).every(Array.isArray), 'COMPLETE_PERSON_INVENTORY_REQUIRED');
  check(assessPersonWriteDelta(proposal, before.inventory).status === 'EXACT_INSERT_PROPOSAL', 'PERSON_BASELINE_DRIFT_OR_REPLAY');
  check(same(Object.keys(before.protected ?? {}).sort(), [...protectedNames].sort()) &&
    Object.values(before.protected).every(p => Number.isSafeInteger(p.count) && p.count >= 0 && /^[a-f0-9]{32}$/.test(p.md5)), 'COMPLETE_PROTECTED_FINGERPRINTS_REQUIRED');
  check(schemaReview?.status === 'REVIEWED_PERSON_REHEARSAL_SCHEMA_ONLY' && schemaReview.projectId === projectId &&
    schemaReview.canCommit === false && schemaReview.noExternalInsertHooks === true && schemaReview.noSequenceDefaults === true &&
    validTime(schemaReview.reviewedAt) && Date.parse(schemaReview.reviewedAt) <= Date.parse(before.observedAt) &&
    schemaReview.schemaSha256 === reviewedSchema && digest(before.schema) === reviewedSchema, 'REVIEWED_PERSON_SCHEMA_REQUIRED');
  check(proposal.inserts.facts.length === 120 && proposal.inserts.facts.filter(f => f.field === 'officialName').length === 60 &&
    proposal.inserts.facts.filter(f => f.field === 'dob').length === 60, 'FACT_FIELD_CONTRACT_REQUIRED');
  return true;
}

export function renderPersonRehearsalSql(proposal, before, approval, schemaReview, options) {
  validatePersonRehearsal(proposal, before, approval, schemaReview, options);
  const statements = Object.entries(tables).map(([key, table]) => {
    const columns = Object.keys(proposal.inserts[key][0]);
    check(columns.every(c => /^[a-z_]+$/.test(c)), 'SAFE_COLUMN_NAMES_REQUIRED');
    return `INSERT INTO public.${table} (${columns.join(',')})
SELECT ${columns.join(',')} FROM jsonb_populate_recordset(NULL::public.${table}, additions->'${key}');
GET DIAGNOSTICS inserted = ROW_COUNT;
IF inserted <> ${insertCounts[key]} THEN RAISE EXCEPTION 'Wrong insert count: ${key}'; END IF;`;
  }).join('\n');
  const expected = `jsonb_build_object(${Object.entries(inventoryTables).map(([key, table]) =>
    `'${key}',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb) FROM jsonb_populate_recordset(NULL::public.${table}, (baseline->'${key}') || coalesce(additions->'${key}','[]'::jsonb)) r)`).join(',')})`;
  const counts = `jsonb_build_object(${Object.entries(tables).map(([key, table]) => `'${key}',(SELECT count(*) FROM public.${table})`).join(',')})`;
  return '-- Owner-approved validation-only person rehearsal; terminal rollback is mandatory.\n' + header(false) +
`LOCK TABLE ${targets.join(',')} IN SHARE ROW EXCLUSIVE MODE;
DO $person_rehearsal$
DECLARE baseline jsonb := ${json(before.inventory)};
 additions jsonb := ${json(proposal.inserts)};
 expected_protected jsonb := ${json(before.protected)};
 expected_schema jsonb := ${json(before.schema)};
 inserted integer;
BEGIN
IF current_setting('session_replication_role') <> 'origin' THEN RAISE EXCEPTION 'Replication role changed'; END IF;
IF clock_timestamp() < '${before.observedAt}'::timestamptz OR clock_timestamp() > '${before.observedAt}'::timestamptz + interval '5 minutes' THEN RAISE EXCEPTION 'Preflight expired'; END IF;
IF ${inventorySql} IS DISTINCT FROM baseline THEN RAISE EXCEPTION 'Person baseline changed'; END IF;
IF ${protectedSql} IS DISTINCT FROM expected_protected THEN RAISE EXCEPTION 'Protected baseline changed'; END IF;
IF ${schemaSql} IS DISTINCT FROM expected_schema THEN RAISE EXCEPTION 'Person schema changed'; END IF;
${statements}
SET CONSTRAINTS ALL IMMEDIATE;
IF ${inventorySql} IS DISTINCT FROM ${expected} THEN RAISE EXCEPTION 'Person exact delta mismatch'; END IF;
IF ${protectedSql} IS DISTINCT FROM expected_protected THEN RAISE EXCEPTION 'Protected records changed'; END IF;
IF ${schemaSql} IS DISTINCT FROM expected_schema THEN RAISE EXCEPTION 'Person schema changed during rehearsal'; END IF;
PERFORM set_config('project_gm.corroborated_person_rehearsal', jsonb_build_object(
 'status','IN_TRANSACTION_PERSON_CHECKS_PASSED_NOT_COMMITTED','projectId','${projectId}',
 'observedAt',${nowSql},'insertedRows',310,'insertCounts',${json(insertCounts)},
 'constraintsForced',true,'exactDelta',true,'protectedUnchanged',true,'schemaUnchanged',true,
 'preflightAt','${before.observedAt}','preflightSha256','${digest(before)}',
 'proposalSha256','${proposalHash}','schemaSha256','${reviewedSchema}',
 'approvalSha256','${digest(approval)}','targetCounts',${counts})::text,true);
END $person_rehearsal$;
SELECT current_setting('project_gm.corroborated_person_rehearsal')::jsonb AS rehearsal;
ROLLBACK;
`;
}

export function verifyPersonRehearsal(proposal, before, inside, after, approval, schemaReview) {
  validatePersonRehearsal(proposal, before, approval, schemaReview, {asOf: before.observedAt});
  check(inside?.status === 'IN_TRANSACTION_PERSON_CHECKS_PASSED_NOT_COMMITTED' && inside.projectId === projectId &&
    inside.insertedRows === 310 && same(inside.insertCounts, insertCounts) && inside.constraintsForced === true &&
    inside.exactDelta === true && inside.protectedUnchanged === true && inside.schemaUnchanged === true &&
    inside.preflightAt === before.observedAt && inside.preflightSha256 === digest(before) &&
    inside.proposalSha256 === proposalHash && inside.schemaSha256 === reviewedSchema && inside.approvalSha256 === digest(approval) &&
    validTime(inside.observedAt), 'EXACT_IN_TRANSACTION_RECEIPT_REQUIRED');
  check(same(inside.targetCounts, Object.fromEntries(Object.keys(tables).map(k => [k, before.inventory[k].length + insertCounts[k]]))), 'WRONG_TENTATIVE_TARGET_COUNTS');
  check(after?.projectId === projectId && after.readOnly === 'on' && after.isolation === 'repeatable read' &&
    after.replicationRole === 'origin' && validTime(after.observedAt) &&
    Date.parse(before.observedAt) <= Date.parse(inside.observedAt) && Date.parse(inside.observedAt) < Date.parse(after.observedAt), 'INDEPENDENT_POST_ROLLBACK_READ_REQUIRED');
  check(same(Object.keys(after.inventory ?? {}).sort(), Object.keys(inventoryTables).sort()) &&
    Object.keys(inventoryTables).every(k => Array.isArray(after.inventory[k]) && rowsEqual(before.inventory[k], after.inventory[k])) &&
    same(before.protected, after.protected) && same(before.schema, after.schema), 'POST_ROLLBACK_STATE_CHANGED');
  return {schemaVersion: 1, status: 'VALIDATION_PERSON_REHEARSAL_ROLLED_BACK', projectId, canCommit: false, canPublish: false,
    tentativeInserts: 310, committedRows: 0, updates: 0, deletes: 0, insertCounts,
    personInventoryRestored: true, protectedRestored: true, schemaUnchanged: true,
    inventoryTables: 8, protectedTables: 64, beforeAt: before.observedAt, insideAt: inside.observedAt, afterAt: after.observedAt,
    proposalSha256: proposalHash, preflightSha256: digest(before), insideSha256: digest(inside), postflightSha256: digest(after),
    approvalSha256: digest(approval), schemaSha256: reviewedSchema,
    sqlSha256: bytesHash(renderPersonRehearsalSql(proposal, before, approval, schemaReview, {asOf: before.observedAt}))};
}
