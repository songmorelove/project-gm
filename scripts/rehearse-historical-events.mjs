// Fixed three-event preparation and rollback-only rehearsal. No executor/commit mode.
import {readFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {foundationDigest} from './rehearse-edition-foundation.mjs';
import {historicalEventObservationValueSql} from './preview-historical-event-crosswalk.mjs';
import {prepareCompetitionEventPublication} from '../application/competition-event-publication.mjs';

const check=(ok,code)=>{if(!ok)throw Error(code);};
const same=(a,b)=>isDeepStrictEqual(a,b);
const projectId='fkfzuvuiqlvioamcnyqe';
const frozenCrosswalk='9fd1295c8ed50e49d83ad804588ab91bb121a47da01153eddfdd19565c4b4c08';
const frozenContext='aae41d86be9bd51034b59564b6812bd27dbb7a3b463325b666d294f8b5885e29';
const reviewedSchema='68a4c0be951e6f27a52ccf237a3dd61614dde4ece03e517a352b1a43ea458354';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
// Postgres returns timestamptz with optional microseconds and an explicit offset.
// Date.parse alone also accepts date-only strings and normalizes impossible days.
const timestamp=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(s.slice(0,10)).toISOString().slice(0,10)===s.slice(0,10);
const stableRows=rows=>rows.map(r=>foundationDigest(r)).sort();
const tables={events:'project_gm_competition_events',eventRevisions:'project_gm_competition_event_revisions'};
const names=Object.values(tables).map(n=>`'${n}'`).join(',');
// Match normal writers: parent event before child revision, not alphabetic order.
const targets=Object.values(tables).map(n=>'public.'+n);
const protectedNames=['players','player_aliases','player_positions','player_source_identities','player_observations',
  'player_fact_evidence','player_membership_evidence','squad_memberships','matches','edition_audiences',
  'event_report_links','club_event_links','public_match_revisions','public_match_performances','club_memberships',
  'role_assignments','competition_stages','competition_groups','group_memberships'];
const records=table=>`(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb) FROM public.${table} r)`;
const protectedSql=`jsonb_build_object(${protectedNames.map(n=>`'${n}',(SELECT jsonb_build_object('count',count(*),'md5',md5(coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb)::text)) FROM public.project_gm_${n} r)`).join(',')})`;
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
const header=readOnly=>`BEGIN ISOLATION LEVEL REPEATABLE READ${readOnly?' READ ONLY':''};
SET LOCAL statement_timeout='10s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='30s';
SET LOCAL timezone='UTC';
SET LOCAL search_path=pg_catalog,public;
SET LOCAL standard_conforming_strings=on;
`;

export function renderHistoricalEventPreflightSql(){
  return header(true)+`SELECT jsonb_build_object('context',${historicalEventObservationValueSql()},
 'replicationRole',current_setting('session_replication_role'),'schema',${schemaSql},'protected',${protectedSql}) AS observation;
ROLLBACK;
`;
}

// This is a fixed, already-regenerated crosswalk artifact, not a generic loader
// accepting a newly rehashed extraction candidate. Every retained byte is checked.
export function loadHistoricalEventRehearsalInputs(root=process.cwd()){
  root=realpathSync(root);
  const pathOf=path=>{
    check(typeof path==='string'&&!isAbsolute(path),'RELATIVE_INPUT_REQUIRED');
    const absolute=realpathSync(resolve(root,path)),rel=relative(root,absolute);
    check(rel&&!rel.startsWith('..')&&!isAbsolute(rel),'INPUT_OUTSIDE_ROOT');return absolute;
  };
  const verified=({path,sha256})=>{
    const bytes=readFileSync(pathOf(path));check(sha(bytes)===sha256,'FROZEN_INPUT_BYTES_CHANGED');
    return JSON.parse(bytes.toString('utf8'));
  };
  const base='data-staging/thai-league-2/2025-26/';
  const review=verified({path:base+'edition-208-event-crosswalk-review-20261010.json',
    sha256:'266203c62ffecd984fa369f05511a401f385e11dec6e990a5159b7fddf22665f'});
  const crosswalk=verified({path:base+'edition-208-event-crosswalk-preview-20261010.json',
    sha256:'5251742554093a2f52a7d6627b71f5d835703dce20c9cbde8515c43210a1a1fb'});
  const input=Object.fromEntries(Object.entries(review.inputs).map(([k,v])=>[k,verified(v)]));
  check(same(crosswalk.inputFiles,review.inputs),'CROSSWALK_INPUT_MANIFEST_CHANGED');
  for(const spec of Object.values(input.foundationReview.inputs))verified(spec);
  for(const match of crosswalk.matches)for(const doc of match.documents){
    const bytes=readFileSync(pathOf(relative(root,resolve(root,dirname(review.inputs.candidate.path),doc.filename))));
    check(bytes.length===doc.bytes&&sha(bytes)===doc.sha256,'ARCHIVED_PDF_CHANGED');
  }
  return {crosswalk,baselineContext:input.observation};
}

export function validateHistoricalEventPreflight(inputs,preflight,{asOf=new Date().toISOString()}={}){
  check(foundationDigest(inputs.crosswalk)===frozenCrosswalk&&foundationDigest(inputs.baselineContext)===frozenContext,
    'FROZEN_CROSSWALK_INPUTS_REQUIRED');
  const c=preflight?.context;
  check(c?.schemaVersion===1&&c.projectId===projectId&&c.readOnly==='on'&&c.isolation==='repeatable read'&&
    c.bypassRls===true&&c.scope==='ALL_FOUNDATION_AND_SHARED_IDENTITIES_INCLUDING_UNPUBLISHED'&&
    preflight.replicationRole==='origin','READ_ONLY_VALIDATION_PREFLIGHT_REQUIRED');
  check(iso(asOf)&&iso(c.observedAt)&&Date.parse(c.observedAt)>=Date.parse(inputs.crosswalk.observation.asOf)&&
    Date.parse(c.observedAt)<=Date.parse(asOf)&&Date.parse(asOf)-Date.parse(c.observedAt)<=6*3600000,
    'FRESH_PREFLIGHT_REQUIRED');
  check(same(Object.keys(c.foundation??{}).sort(),Object.keys(inputs.baselineContext.foundation).sort())&&
    Object.keys(c.foundation).every(k=>Array.isArray(c.foundation[k])&&
      same(stableRows(c.foundation[k]),stableRows(inputs.baselineContext.foundation[k]))),'FOUNDATION_BASELINE_CHANGED');
  const old=inputs.baselineContext.collisions;
  const rowKeys={events:['id','edition_id','provider_namespace','provider_event_key'],eventRevisions:['event_id','revision'],
    reportLinks:['event_id','source_reference','event_revision','report_revision'],privateLinks:['event_id','match_id'],
    audiences:['edition_id','reader_club_id'],reports:['source_reference','revision']};
  check(same(Object.keys(c.collisions??{}).sort(),Object.keys(old).sort())&&
    same(Object.keys(c.collisionCounts??{}).sort(),Object.keys(old).sort())&&Object.keys(old).every(k=>
      Array.isArray(c.collisions[k])&&c.collisionCounts[k]===c.collisions[k].length),'COMPLETE_COLLISION_STATE_REQUIRED');
  for(const k of Object.keys(old)){
    const rows=c.collisions[k];
    check(rows.every(r=>r&&typeof r==='object'&&!Array.isArray(r)&&rowKeys[k].every(field=>field.endsWith('revision')?
      Number.isSafeInteger(r[field])&&r[field]>0:typeof r[field]==='string'&&r[field].trim().length>0)&&
      (!['events','eventRevisions','reports'].includes(k)||typeof r.published==='boolean')&&
      (k!=='audiences'||typeof r.active==='boolean'))&&
      new Set(rows.map(r=>JSON.stringify(rowKeys[k].map(field=>r[field])))).size===rows.length,
      'INVALID_COLLISION_ROW');
    for(const row of old[k])check(rows.some(r=>same(r,row)),'EXISTING_SHARED_STATE_CHANGED');
  }
  check(c.collisions.audiences.every(r=>r.edition_id!=='CPS_PIPE03_T2_2025_26'),'HISTORICAL_AUDIENCE_REQUIRES_REVIEW');
  check(same(Object.keys(preflight.protected??{}).sort(),[...protectedNames].sort())&&
    Object.values(preflight.protected).every(v=>Number.isSafeInteger(v.count)&&v.count>=0&&/^[a-f0-9]{32}$/.test(v.md5)),
    'PROTECTED_FINGERPRINTS_REQUIRED');
  check(foundationDigest(preflight.schema)===reviewedSchema,'REVIEWED_SCHEMA_REQUIRED');
  return true;
}

export function buildHistoricalEventDelta(inputs,preflight,options){
  validateHistoricalEventPreflight(inputs,preflight,options);
  const rows={events:[],eventRevisions:[]},states=[];
  const state=preflight.context.collisions;
  for(const match of inputs.crosswalk.matches){
    const p=prepareCompetitionEventPublication({event:match.proposedEvent,facts:match.facts,
      reviewReference:match.proposedEvent.reviewReference,expectedRevision:0,expectedHash:null});
    check(p.status==='READY'&&p.command.insertEvent&&p.command.revision===1,'BOUNDED_NEW_EVENT_REQUIRED');
    const {event:e,facts:f,contentHash}=p.command;
    const event={id:e.id,edition_id:e.editionId,provider_namespace:e.providerNamespace,provider_event_key:e.providerEventKey,
      home_club_id:e.homeClubId,away_club_id:e.awayClubId,published:true,review_reference:e.reviewReference,evidence_sha256:e.evidenceSha256};
    const revision={event_id:e.id,revision:1,published:true,local_date:f.localDate,kickoff_at:f.kickoffAt,
      venue_name:f.venueName,status:f.status,home_score:f.homeScore,away_score:f.awayScore,
      content_sha256:contentHash,review_reference:e.reviewReference};
    rows.events.push(event);rows.eventRevisions.push(revision);
    const events=state.events.filter(r=>r.id===e.id||(r.edition_id===e.editionId&&
      r.provider_namespace===e.providerNamespace&&String(r.provider_event_key)===e.providerEventKey));
    const revisions=state.eventRevisions.filter(r=>r.event_id===e.id);
    const linked=state.reportLinks.some(r=>r.event_id===e.id||r.source_reference===match.sourceReference)||
      state.reports.some(r=>r.source_reference===match.sourceReference)||state.privateLinks.some(r=>r.event_id===e.id);
    const revisionFacts=revisions.length===1?{...revisions[0]}:null;
    if(revisionFacts)delete revisionFacts.created_at;
    const metadataOk=revisions.length===1&&timestamp(revisions[0].created_at)&&
      Date.parse(revisions[0].created_at)<=Date.parse(preflight.context.observedAt);
    const exact=events.length===1&&same(events[0],event)&&revisions.length===1&&metadataOk&&same(revisionFacts,revision);
    const status=linked?'LINKED_RECONCILIATION':!events.length&&!revisions.length?'ABSENT':exact?'EXACT_PRESENT':'CONFLICT';
    states.push({eventId:e.id,providerMatchId:match.providerMatchId,status});
  }
  const replay=states.every(s=>s.status==='ABSENT')?'ABSENT_DELTA':
    states.every(s=>s.status==='EXACT_PRESENT')?'ALREADY_PRESENT':
      states.every(s=>['ABSENT','EXACT_PRESENT'].includes(s.status))?'PARTIAL_REPLAY':'CONFLICT';
  return {schemaVersion:1,status:'HISTORICAL_EVENT_DELTA_NOT_COMMIT_APPROVAL',projectId,canImport:false,canCommit:false,
    writesPerformed:0,sourceCrosswalkSha256:frozenCrosswalk,preflightSha256:foundationDigest(preflight),
    preflightAt:preflight.context.observedAt,schemaSha256:reviewedSchema,
    summary:{matches:3,proposedRows:6,insertRows:replay==='ABSENT_DELTA'?6:0,replay},states,rows,
    exclusions:['players','performances','report publication','private fixtures','audiences','runtime season visibility'],
    createdAtPolicy:'Rehearsal uses explicit preflight time for created_at metadata, not a football fact or future commit time.'};
}

const json=value=>`convert_from(decode('${Buffer.from(JSON.stringify(value),'utf8').toString('hex')}','hex'),'UTF8')::jsonb`;
const typedRows=(table,value)=>`(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb) FROM jsonb_populate_recordset(NULL::public.${table},${value}) r)`;

export function renderHistoricalEventRehearsalSql(inputs,preflight,options){
  const plan=buildHistoricalEventDelta(inputs,preflight,options);
  check(plan.summary.replay==='ABSENT_DELTA','ABSENT_SIX_ROW_DELTA_REQUIRED');
  const candidate={events:plan.rows.events,eventRevisions:plan.rows.eventRevisions.map(r=>({...r,created_at:preflight.context.observedAt}))};
  const baseline=Object.fromEntries(Object.keys(tables).map(k=>[k,preflight.context.collisions[k]]));
  const checks=suffix=>Object.entries(tables).map(([k,t])=>`IF ${records(t)} IS DISTINCT FROM ${typedRows(t,`(baseline->'${k}')${suffix?` || (candidate->'${k}')`:''}`)} THEN RAISE EXCEPTION 'Event exact ${suffix?'delta':'baseline'} mismatch: ${k}'; END IF;`).join('\n');
  const inserts=Object.entries(tables).map(([k,t])=>{
    const columns=Object.keys(candidate[k][0]).join(',');
    return `INSERT INTO public.${t} (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::public.${t},candidate->'${k}');
GET DIAGNOSTICS affected=ROW_COUNT;
IF affected<>3 THEN RAISE EXCEPTION 'Expected three ${k} rows'; END IF;
inserted:=inserted+affected;`;
  }).join('\n');
  return `-- Fixed validation-only three-event rehearsal; terminal rollback is mandatory.
${header(false)}LOCK TABLE ${targets.join(',')} IN SHARE ROW EXCLUSIVE MODE;
DO $event_rehearsal$
DECLARE baseline jsonb:=${json(baseline)}; candidate jsonb:=${json(candidate)};
expected_schema jsonb:=${json(preflight.schema)}; expected_foundation jsonb:=${json(preflight.context.foundation)};
expected_protected jsonb:=${json(preflight.protected)}; observed jsonb; affected integer; inserted integer:=0;
BEGIN
IF current_setting('session_replication_role')<>'origin' THEN RAISE EXCEPTION 'Replication role changed'; END IF;
IF clock_timestamp()<'${preflight.context.observedAt}'::timestamptz OR clock_timestamp()>'${preflight.context.observedAt}'::timestamptz+interval '15 minutes' THEN RAISE EXCEPTION 'Stale event preflight'; END IF;
IF ${schemaSql} IS DISTINCT FROM expected_schema THEN RAISE EXCEPTION 'Event schema changed'; END IF;
observed:=${historicalEventObservationValueSql()};
IF observed->'foundation' IS DISTINCT FROM expected_foundation THEN RAISE EXCEPTION 'Foundation changed'; END IF;
IF ${protectedSql} IS DISTINCT FROM expected_protected THEN RAISE EXCEPTION 'Protected records changed before rehearsal'; END IF;
${checks(false)}
${inserts}
SET CONSTRAINTS ALL IMMEDIATE;
${checks(true)}
observed:=${historicalEventObservationValueSql()};
IF observed->'foundation' IS DISTINCT FROM expected_foundation THEN RAISE EXCEPTION 'Foundation changed during rehearsal'; END IF;
IF ${protectedSql} IS DISTINCT FROM expected_protected THEN RAISE EXCEPTION 'Protected records changed during rehearsal'; END IF;
IF ${schemaSql} IS DISTINCT FROM expected_schema THEN RAISE EXCEPTION 'Event schema changed during rehearsal'; END IF;
IF inserted<>6 THEN RAISE EXCEPTION 'Incomplete event rehearsal'; END IF;
PERFORM set_config('project_gm.event_rehearsal',jsonb_build_object('status','IN_TRANSACTION_EVENT_CHECKS_PASSED_NOT_COMMITTED',
 'projectId','${projectId}','insertedRows',inserted,'constraintsForced',true,'exactDelta',true,'protectedUnchanged',true,
 'foundationUnchanged',true,'schemaUnchanged',true,'preflightAt','${preflight.context.observedAt}',
 'preflightSha256','${foundationDigest(preflight)}','planSha256','${foundationDigest(plan)}',
 'observedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'tentativeRows',candidate)::text,true);
END $event_rehearsal$;
SELECT current_setting('project_gm.event_rehearsal')::jsonb AS rehearsal;
ROLLBACK;
`;
}

export function verifyHistoricalEventRehearsal(inputs,before,inside,after){
  const plan=buildHistoricalEventDelta(inputs,before,{asOf:before.context.observedAt});
  check(plan.summary.replay==='ABSENT_DELTA','ABSENT_SIX_ROW_DELTA_REQUIRED');
  validateHistoricalEventPreflight(inputs,after,{asOf:after.context.observedAt});
  check(inside?.status==='IN_TRANSACTION_EVENT_CHECKS_PASSED_NOT_COMMITTED'&&inside.projectId===projectId&&
    inside.insertedRows===6&&inside.constraintsForced===true&&inside.exactDelta===true&&inside.protectedUnchanged===true&&
    inside.foundationUnchanged===true&&inside.schemaUnchanged===true&&inside.preflightAt===before.context.observedAt&&
    inside.preflightSha256===foundationDigest(before)&&inside.planSha256===foundationDigest(plan),'INSIDE_RECEIPT_REQUIRED');
  check(iso(inside.observedAt)&&Date.parse(before.context.observedAt)<=Date.parse(inside.observedAt)&&
    Date.parse(inside.observedAt)<=Date.parse(after.context.observedAt)&&
    Date.parse(inside.observedAt)-Date.parse(before.context.observedAt)<=15*60000,'CHRONOLOGICAL_READBACK_REQUIRED');
  const expected={events:plan.rows.events,eventRevisions:plan.rows.eventRevisions.map(r=>({...r,created_at:before.context.observedAt}))};
  check(same(inside.tentativeRows,expected),'EXACT_TENTATIVE_ROWS_REQUIRED');
  check(same(before.context.foundation,after.context.foundation)&&same(before.context.collisions,after.context.collisions)&&
    same(before.context.collisionCounts,after.context.collisionCounts)&&same(before.protected,after.protected)&&
    same(before.schema,after.schema),'POST_ROLLBACK_STATE_CHANGED');
  return {schemaVersion:1,status:'VALIDATION_EVENT_REHEARSAL_ROLLED_BACK',projectId,canCommit:false,
    tentativeInsertRows:6,committedRows:0,independentReadback:true,eventsRestored:true,foundationRestored:true,
    protectedRestored:true,schemaUnchanged:true,protectedTables:32,beforeAt:before.context.observedAt,
    insideAt:inside.observedAt,afterAt:after.context.observedAt,planSha256:foundationDigest(plan),
    beforeSha256:foundationDigest(before),insideSha256:foundationDigest(inside),afterSha256:foundationDigest(after),
    schemaSha256:reviewedSchema,sourceCrosswalkSha256:frozenCrosswalk};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  check(process.argv.length===3&&process.argv[2]==='--observation-sql','OBSERVATION_SQL_ONLY');
  process.stdout.write(renderHistoricalEventPreflightSql());
}
