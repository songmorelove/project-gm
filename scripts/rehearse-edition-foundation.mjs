// Fixed-proposal, rollback-only SQL preparation. No connection, credentials or commit mode.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {loadEditionFoundationPlan} from './preview-edition-foundation.mjs';

const check=(value,code)=>{if(!value)throw Error(code);};
const iso=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)&&
  Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
const tables={sourceRecords:'source_records',evidence:'foundation_evidence',countries:'countries',
  competitions:'competitions',competitionDetails:'competition_details',footballSeasons:'football_seasons',
  competitionSeasons:'competition_seasons',editionDetails:'competition_edition_details',clubs:'clubs',
  clubDetails:'club_details',clubAliases:'club_aliases',participants:'competition_participants',participantEvidence:'participant_evidence'};
const protectedNames=['players','player_aliases','player_positions','player_source_identities','player_observations',
  'player_fact_evidence','player_membership_evidence','squad_memberships','matches','competition_events',
  'competition_event_revisions','edition_audiences','event_report_links','club_event_links',
  'public_match_revisions','public_match_performances','club_memberships','role_assignments',
  'competition_stages','competition_groups','group_memberships'];
const target=name=>'public.project_gm_'+name;
const targets=Object.values(tables).map(target).sort();
const names=Object.values(tables).map(n=>"'project_gm_"+n+"'").join(',');
const records=name=>`(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb) FROM ${target(name)} r)`;
const foundationSql=`jsonb_build_object(${Object.entries(tables).map(([k,t])=>`'${k}',${records(t)}`).join(',')})`;
const protectedSql=`jsonb_build_object(${protectedNames.map(n=>`'${n}',(SELECT jsonb_build_object('count',count(*),'md5',md5(coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb)::text)) FROM ${target(n)} r)`).join(',')})`;
// pg_catalog only: read actual hooks/defaults/policies/FKs before any tentative DML.
const schemaSql=`jsonb_build_object(
 'relations',(SELECT jsonb_agg(jsonb_build_object('table',c.relname,'kind',c.relkind,'rls',c.relrowsecurity,'forceRls',c.relforcerowsecurity,'acl',c.relacl) ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN (${names})),
 'columns',(SELECT jsonb_agg(jsonb_build_object('table',c.relname,'name',a.attname,'type',format_type(a.atttypid,a.atttypmod),'identity',a.attidentity,'generated',a.attgenerated,'default',pg_get_expr(d.adbin,d.adrelid)) ORDER BY c.relname,a.attnum) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum WHERE n.nspname='public' AND c.relname IN (${names})),
 'triggers',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'name',t.tgname,'enabled',t.tgenabled,'definition',pg_get_triggerdef(t.oid),'function',p.proname,'functionSchema',pn.nspname,'functionDefinition',pg_get_functiondef(p.oid)) ORDER BY c.relname,t.tgname),'[]'::jsonb) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace WHERE n.nspname='public' AND c.relname IN (${names}) AND NOT t.tgisinternal),
 'internalTriggers',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'name',t.tgname,'enabled',t.tgenabled,'definition',pg_get_triggerdef(t.oid),'function',p.proname,'functionSchema',pn.nspname) ORDER BY c.relname,t.tgname),'[]'::jsonb) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace WHERE n.nspname='public' AND c.relname IN (${names}) AND t.tgisinternal),
 'indexes',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'name',ic.relname,'method',am.amname,'valid',i.indisvalid,'ready',i.indisready,'live',i.indislive,'definition',pg_get_indexdef(i.indexrelid),'expression',pg_get_expr(i.indexprs,i.indrelid),'predicate',pg_get_expr(i.indpred,i.indrelid)) ORDER BY c.relname,ic.relname),'[]'::jsonb) FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_class ic ON ic.oid=i.indexrelid JOIN pg_am am ON am.oid=ic.relam WHERE n.nspname='public' AND c.relname IN (${names})),
 'rules',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'name',r.rulename,'definition',pg_get_ruledef(r.oid)) ORDER BY c.relname,r.rulename),'[]'::jsonb) FROM pg_rewrite r JOIN pg_class c ON c.oid=r.ev_class JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN (${names})),
 'constraints',(SELECT jsonb_agg(jsonb_build_object('table',c.relname,'name',k.conname,'definition',pg_get_constraintdef(k.oid),'validated',k.convalidated) ORDER BY c.relname,k.conname) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN (${names})),
 'incomingForeignKeys',(SELECT jsonb_agg(jsonb_build_object('child',k.conrelid::regclass::text,'parent',k.confrelid::regclass::text,'name',k.conname,'definition',pg_get_constraintdef(k.oid),'validated',k.convalidated) ORDER BY k.conrelid::regclass::text,k.conname) FROM pg_constraint k WHERE k.contype='f' AND k.confrelid IN (${targets.map(n=>`'${n}'::regclass`).join(',')})),
 'policies',(SELECT jsonb_agg(to_jsonb(p) ORDER BY p.tablename,p.policyname) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename IN (${names}))
)`;
const header=readOnly=>`BEGIN ISOLATION LEVEL REPEATABLE READ${readOnly?' READ ONLY':''};
SET LOCAL statement_timeout='10s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='30s';
SET LOCAL timezone='UTC';
SET LOCAL search_path=pg_catalog,public;
SET LOCAL standard_conforming_strings=on;
`;
const json=value=>`convert_from(decode('${Buffer.from(JSON.stringify(value),'utf8').toString('hex')}','hex'),'UTF8')::jsonb`;
const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?
  Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
export const foundationDigest=value=>createHash('sha256').update(JSON.stringify(stable(value))).digest('hex');
const typed=row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,
  /^(retrieved_at|verified_at)$/.test(k)&&v!==null?new Date(v).toISOString():v]));
const ordered=rows=>rows.map(typed).map(stable).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
const sameRows=(a,b)=>isDeepStrictEqual(ordered(a),ordered(b));

export function renderFoundationObservationSql() {
  return header(true)+`SELECT jsonb_build_object('observedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'readOnly',current_setting('transaction_read_only'),'isolation',current_setting('transaction_isolation'),'replicationRole',current_setting('session_replication_role'),
 'foundation',${foundationSql},'protected',${protectedSql},'schema',${schemaSql}) AS observation;
ROLLBACK;
`;
}

export function loadFoundationRehearsalInputs(reviewPath,root=process.cwd()) {
  const plan=loadEditionFoundationPlan(reviewPath,root);
  check(plan.summary.replay==='ABSENT_DELTA'&&plan.summary.insertRows===66&&plan.conflicts.length===0,'EXACT_ABSENT_66_ROW_PROPOSAL_REQUIRED');
  const review=JSON.parse(readFileSync(resolve(root,reviewPath),'utf8'));
  const snapshot=JSON.parse(readFileSync(resolve(root,review.inputs.canonical.path),'utf8'));
  return {plan,baseline:Object.fromEntries(Object.keys(tables).map(k=>[k,snapshot.observation[k]]))};
}

export function validateFoundationPreflight(inputs,observation,schemaReview) {
  check(foundationDigest(inputs)==='a6419e4096056685983792162eb5084b2b1920c8588f05b164eb59372a92e13a','FROZEN_REHEARSAL_INPUTS_REQUIRED');
  check(observation?.readOnly==='on'&&observation.isolation==='repeatable read'&&
    observation.replicationRole==='origin'&&iso(observation.observedAt),
    'READ_ONLY_PREFLIGHT_REQUIRED');
  check(isDeepStrictEqual(Object.keys(observation.foundation??{}).sort(),Object.keys(tables).sort())&&
    Object.keys(tables).every(k=>Array.isArray(observation.foundation[k])&&sameRows(observation.foundation[k],inputs.baseline[k])),
    'FROZEN_FOUNDATION_BASELINE_CHANGED');
  check(isDeepStrictEqual(Object.keys(observation.protected??{}).sort(),[...protectedNames].sort())&&
    Object.values(observation.protected).every(v=>Number.isSafeInteger(v.count)&&v.count>=0&&/^[a-f0-9]{32}$/.test(v.md5)),
    'PROTECTED_FINGERPRINTS_REQUIRED');
  check(schemaReview?.status==='REVIEWED_REHEARSAL_SCHEMA_ONLY'&&schemaReview.projectId==='fkfzuvuiqlvioamcnyqe'&&
    schemaReview.schemaSha256==='05121bcd66b3d61af79939b44848edfbba07834c72f7102d07c9fcd06c1d84e3'&&
    schemaReview.schemaSha256===foundationDigest(observation.schema)&&schemaReview.canCommit===false&&
    schemaReview.noExternalInsertHooks===true&&schemaReview.noSequenceDefaults===true,'REVIEWED_SCHEMA_REQUIRED');
  const s=observation.schema;
  check(s.indexes.length>0&&s.indexes.every(i=>i.method==='btree'&&i.valid&&i.ready&&i.live&&i.expression===null&&i.predicate===null)&&
    s.internalTriggers.length>0&&s.internalTriggers.every(t=>t.enabled==='O'&&t.functionSchema==='pg_catalog'&&/^RI_FKey_/.test(t.function)),
    'UNSAFE_INDEX_OR_INTERNAL_TRIGGER');
  check(s.relations.length===13&&s.relations.every(r=>r.kind==='r')&&s.rules.length===0&&
    s.columns.length>0&&s.columns.every(c=>c.default===null&&c.identity===''&&c.generated==='')&&
    s.constraints.every(c=>c.validated)&&s.incomingForeignKeys.every(c=>c.validated),'UNSAFE_RELATION_RULE_OR_DEFAULT');
  const allowed=['gm13_edition_coverage','gm13_participant_coverage','gm14_edition_scope'];
  check(s.triggers.length===3&&s.triggers.every(t=>allowed.includes(t.name)&&t.enabled==='O'&&t.functionSchema==='public')&&
    new Set(s.triggers.map(t=>t.name)).size===3,'UNREVIEWED_DML_HOOK');
  return true;
}

export function renderFoundationRehearsalSql(inputs,preflight,schemaReview) {
  validateFoundationPreflight(inputs,preflight,schemaReview);
  // Do not expose an executor accepting arbitrary rows: match the exact frozen loader output.
  check(inputs.plan.status==='OFFLINE_FOUNDATION_DELTA_NOT_APPROVAL'&&inputs.plan.canImport===false&&
    inputs.plan.summary.replay==='ABSENT_DELTA'&&inputs.plan.summary.insertRows===66&&inputs.plan.conflicts.length===0,
    'INVALID_REHEARSAL_PLAN');
  const candidates=inputs.plan.insertRows;
  check(isDeepStrictEqual(Object.keys(candidates).sort(),Object.keys(tables).sort())&&
    Object.values(candidates).reduce((n,r)=>n+r.length,0)===66,'BOUNDED_CANDIDATE_TABLES_REQUIRED');
  const order=['sourceRecords','evidence','footballSeasons','competitionSeasons','editionDetails','clubs','clubDetails','clubAliases','participants','participantEvidence'];
  const inserts=order.map(k=>{
    const columns=Object.keys(candidates[k][0]);
    check(columns.every(c=>/^[a-z_]+$/.test(c)),'INVALID_COLUMN_IDENTIFIER');
    return `EXECUTE 'INSERT INTO ${target(tables[k])} (${columns.join(',')}) SELECT ${columns.join(',')} FROM jsonb_populate_recordset(NULL::${target(tables[k])},$1)' USING candidate->'${k}';
GET DIAGNOSTICS affected=ROW_COUNT;
IF affected<>${candidates[k].length} THEN RAISE EXCEPTION 'Unexpected insert count: ${k}'; END IF;
inserted:=inserted+affected;`;
  }).join('\n');
  const beforeChecks=Object.entries(tables).map(([k,t])=>`IF ${records(t)} IS DISTINCT FROM (SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY to_jsonb(e)::text),'[]'::jsonb) FROM jsonb_populate_recordset(NULL::${target(t)},baseline->'${k}') e) THEN RAISE EXCEPTION 'Foundation changed before insert: ${k}'; END IF;`).join('\n');
  const afterChecks=Object.entries(tables).map(([k,t])=>{
    // Cast both arrays through the actual row type; timestamps and nulls follow Postgres semantics.
    const expected=`(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY to_jsonb(e)::text),'[]'::jsonb) FROM jsonb_populate_recordset(NULL::${target(t)},(baseline->'${k}')||(candidate->'${k}')) e)`;
    return `IF ${records(t)} IS DISTINCT FROM ${expected} THEN RAISE EXCEPTION 'Foundation changed outside proposed delta: ${k}'; END IF;`;
  }).join('\n');
  return `-- Fixed validation rehearsal: fkfzuvuiqlvioamcnyqe. No commit or durable cleanup path.
${header(false)}LOCK TABLE ${targets.join(',')} IN SHARE ROW EXCLUSIVE MODE;
DO $foundation_rehearsal$
DECLARE baseline jsonb:=${json(preflight.foundation)}; candidate jsonb:=${json(candidates)};
expected_schema jsonb:=${json(preflight.schema)}; expected_protected jsonb:=${json(preflight.protected)};
affected integer; inserted integer:=0; result jsonb;
BEGIN
IF current_setting('session_replication_role')<>'origin' THEN RAISE EXCEPTION 'Constraint triggers disabled by replication role'; END IF;
IF ${schemaSql} IS DISTINCT FROM expected_schema THEN RAISE EXCEPTION 'Schema or DML hooks changed'; END IF;
${beforeChecks}
IF ${protectedSql} IS DISTINCT FROM expected_protected THEN RAISE EXCEPTION 'Protected records changed before insert'; END IF;
${inserts}
SET CONSTRAINTS ALL IMMEDIATE;
${afterChecks}
IF ${protectedSql} IS DISTINCT FROM expected_protected THEN RAISE EXCEPTION 'Protected records changed during rehearsal'; END IF;
IF inserted<>66 THEN RAISE EXCEPTION 'Incomplete foundation rehearsal'; END IF;
result:=jsonb_build_object('status','IN_TRANSACTION_CHECKS_PASSED_NOT_COMMITTED','insertedRows',inserted,
 'constraintsForced',true,'foundationExactDelta',true,'protectedUnchanged',true,'projectId','fkfzuvuiqlvioamcnyqe',
 'preflightAt','${preflight.observedAt}','observedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
PERFORM set_config('project_gm.foundation_rehearsal',result::text,true);
END $foundation_rehearsal$;
SELECT current_setting('project_gm.foundation_rehearsal')::jsonb AS rehearsal;
ROLLBACK;
`;
}

export function verifyFoundationRehearsal(inputs,before,inside,after,schemaReview) {
  validateFoundationPreflight(inputs,before,schemaReview);
  validateFoundationPreflight(inputs,after,schemaReview);
  check(inside?.status==='IN_TRANSACTION_CHECKS_PASSED_NOT_COMMITTED'&&inside.insertedRows===66&&
    iso(inside.observedAt)&&
    inside.constraintsForced===true&&inside.foundationExactDelta===true&&inside.protectedUnchanged===true&&
    inside.projectId==='fkfzuvuiqlvioamcnyqe'&&inside.preflightAt===before.observedAt&&
    Date.parse(before.observedAt)<=Date.parse(inside.observedAt)&&Date.parse(inside.observedAt)<=Date.parse(after.observedAt),
    'IN_TRANSACTION_EVIDENCE_REQUIRED');
  check(isDeepStrictEqual(before.protected,after.protected),'POST_ROLLBACK_PROTECTED_DRIFT');
  return {schemaVersion:1,status:'VALIDATION_FOUNDATION_REHEARSAL_ROLLED_BACK',projectId:'fkfzuvuiqlvioamcnyqe',
    canCommit:false,committedRows:0,tentativeInsertRows:66,independentReadback:true,
    beforeAt:before.observedAt,insideAt:inside.observedAt,afterAt:after.observedAt,
    foundationRestored:true,protectedRestored:true,schemaUnchanged:true,
    foundationTables:13,protectedTables:protectedNames.length,inputSha256:inputs.plan.inputSha256,
    beforeSha256:foundationDigest(before),insideSha256:foundationDigest(inside),afterSha256:foundationDigest(after),
    schemaSha256:foundationDigest(before.schema)};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    check(process.argv.length===3&&process.argv[2]==='--observation-sql','USAGE_OBSERVATION_SQL_ONLY');
    console.log(renderFoundationObservationSql());
  }catch(error){console.error(error.message);process.exitCode=1;}
}
