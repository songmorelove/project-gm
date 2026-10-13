// One explicitly owner-approved validation batch. Pure preparation/verifier; no executor.
// The rollback-only renderer and its retained evidence remain unchanged.
import {isDeepStrictEqual} from 'node:util';
import {foundationDigest} from './rehearse-edition-foundation.mjs';
import {buildHistoricalEventDelta,renderHistoricalEventRehearsalSql,
  validateHistoricalEventPreflight} from './rehearse-historical-events.mjs';

const check=(ok,code)=>{if(!ok)throw Error(code);};
const same=(a,b)=>isDeepStrictEqual(a,b);
const projectId='fkfzuvuiqlvioamcnyqe';
const approvalHash='0b0ee6c80201fd5477b6fd6499d4f9303ac7e7aaa3e9c0edd0d68d08f87f515b';
const rehearsalHash='8155030907e8826139feaeec6c13665b0491b68aa04ee32b34077787b15d5952';
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&
  Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const replaceOnce=(sql,from,to)=>{
  check(sql.split(from).length===2,'REHEARSAL_TEMPLATE_CHANGED');return sql.replace(from,to);
};
// Preserve PostgreSQL microseconds when comparing equivalent UTC/offset renderings.
// Millisecond-only Date normalization would hide a same-millisecond metadata change.
const canonicalTime=v=>{
  if(v===null)return null;
  check(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(v)&&
    Number.isFinite(Date.parse(v))&&new Date(v.slice(0,10)).toISOString().slice(0,10)===v.slice(0,10),
  'INVALID_READBACK_TIMESTAMP');
  const extra=(v.match(/\.(\d+)/)?.[1]??'').padEnd(6,'0').slice(3);
  return new Date(v).toISOString().replace(/Z$/,extra+'Z');
};
const typed=row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,
  ['created_at','kickoff_at'].includes(k)?canonicalTime(v):v]));
const rowKeys=rows=>rows.map(r=>foundationDigest(typed(r))).sort();

function authorize(inputs,before,approval,rehearsalReceipt,options){
  check(foundationDigest(approval)===approvalHash,'EXACT_OWNER_APPROVAL_REQUIRED');
  check(foundationDigest(rehearsalReceipt)===rehearsalHash,'EXACT_SUCCESSFUL_REHEARSAL_REQUIRED');
  check(approval.projectId===projectId&&approval.status==='OWNER_APPROVED_HISTORICAL_EVENT_COMMIT'&&
    approval.inputSha256===foundationDigest(inputs)&&approval.rehearsalReceiptSha256===rehearsalHash&&
    approval.scope.insertRows===6&&approval.scope.events===3&&approval.scope.revisions===3&&
    approval.scope.updatedRows===0&&approval.scope.deletedRows===0&&iso(approval.recordedAt),
  'APPROVAL_SCOPE_MISMATCH');
  const plan=buildHistoricalEventDelta(inputs,before,options);
  check(plan.summary.replay==='ABSENT_DELTA','ABSENT_SIX_ROW_DELTA_REQUIRED');
  check(approval.rowFactsSha256===foundationDigest(plan.rows)&&
    approval.sourceCrosswalkSha256===plan.sourceCrosswalkSha256&&approval.schemaSha256===plan.schemaSha256,
  'APPROVED_EVENT_ROWS_REQUIRED');
  check(Date.parse(before.context.observedAt)>=Date.parse(approval.recordedAt)&&
    Date.parse(approval.recordedAt)>=Date.parse(rehearsalReceipt.afterAt),'FRESH_POST_APPROVAL_PREFLIGHT_REQUIRED');
  return plan;
}

export function renderHistoricalEventCommitSql(inputs,preflight,approval,rehearsalReceipt,options){
  authorize(inputs,preflight,approval,rehearsalReceipt,options);
  let sql=renderHistoricalEventRehearsalSql(inputs,preflight,options);
  sql=replaceOnce(sql,'-- Fixed validation-only three-event rehearsal; terminal rollback is mandatory.',
    '-- Owner-approved validation event commit: OWNER_APPROVED_E208_EVENTS_20261010. Exact six rows only.');
  sql=replaceOnce(sql,'SET LOCAL standard_conforming_strings=on;',
    'SET LOCAL standard_conforming_strings=on;\nSET LOCAL synchronous_commit=on;');
  sql=replaceOnce(sql,'IN_TRANSACTION_EVENT_CHECKS_PASSED_NOT_COMMITTED','IN_TRANSACTION_EVENT_COMMIT_CHECKS_PASSED');
  sql=replaceOnce(sql,"'tentativeRows',candidate",`'insertedRowsImage',candidate,
 'approvalId','${approval.approvalId}','approvalSha256','${approvalHash}',
 'inputSha256','${approval.inputSha256}','rowFactsSha256','${approval.rowFactsSha256}',
 'rehearsalReceiptSha256','${rehearsalHash}'`);
  check(sql.split('project_gm.event_rehearsal').length===3,'REHEARSAL_TEMPLATE_CHANGED');
  sql=sql.replaceAll('project_gm.event_rehearsal','project_gm.event_commit');
  sql=replaceOnce(sql,"SELECT current_setting('project_gm.event_commit')::jsonb AS rehearsal;\nROLLBACK;\n",
    "SELECT current_setting('project_gm.event_commit')::jsonb AS event_commit;\nCOMMIT;\n");
  check(!/\bROLLBACK\s*;/.test(sql)&&sql.match(/\bCOMMIT\s*;/g)?.length===1&&sql.endsWith('COMMIT;\n'),
    'COMMIT_TEMPLATE_INVALID');
  return sql;
}

export function verifyHistoricalEventCommit(inputs,before,inside,after,approval,rehearsalReceipt){
  const plan=authorize(inputs,before,approval,rehearsalReceipt,{asOf:before?.context?.observedAt});
  check(inside?.status==='IN_TRANSACTION_EVENT_COMMIT_CHECKS_PASSED'&&inside.projectId===projectId&&
    inside.insertedRows===6&&inside.constraintsForced===true&&inside.exactDelta===true&&inside.protectedUnchanged===true&&
    inside.foundationUnchanged===true&&inside.schemaUnchanged===true&&inside.approvalId===approval.approvalId&&
    inside.approvalSha256===approvalHash&&inside.inputSha256===approval.inputSha256&&
    inside.rowFactsSha256===approval.rowFactsSha256&&inside.rehearsalReceiptSha256===rehearsalHash&&
    inside.planSha256===foundationDigest(plan)&&inside.preflightSha256===foundationDigest(before)&&
    inside.preflightAt===before.context.observedAt,'COMMIT_TRANSACTION_EVIDENCE_REQUIRED');
  check(iso(inside.observedAt)&&iso(after?.context?.observedAt)&&
    Date.parse(before.context.observedAt)<=Date.parse(inside.observedAt)&&
    Date.parse(inside.observedAt)<=Date.parse(after.context.observedAt)&&
    Date.parse(inside.observedAt)-Date.parse(before.context.observedAt)<=15*60000,
  'CHRONOLOGICAL_READBACK_REQUIRED');
  const expected={events:plan.rows.events,eventRevisions:plan.rows.eventRevisions.map(r=>({...r,created_at:before.context.observedAt}))};
  check(same(inside.insertedRowsImage,expected),'EXACT_COMMIT_ROW_IMAGES_REQUIRED');
  const keys=Object.keys(before.context.collisions).sort(),actual=after.context.collisions;
  check(same(Object.keys(actual??{}).sort(),keys)&&same(Object.keys(after.context.collisionCounts??{}).sort(),keys)&&
    keys.every(k=>Array.isArray(actual[k])&&actual[k].every(r=>r&&typeof r==='object'&&!Array.isArray(r))&&
      after.context.collisionCounts[k]===actual[k].length),'COMPLETE_POST_COMMIT_COLLISIONS_REQUIRED');
  const insertedRows={};
  for(const key of keys){
    const candidates=expected[key]??[];
    check(same(rowKeys(actual[key]),rowKeys([...before.context.collisions[key],...candidates])),
      'POST_COMMIT_EXACT_DELTA_REQUIRED');
    if(Object.hasOwn(expected,key)){
      const added=new Set(rowKeys(candidates));
      insertedRows[key]=actual[key].filter(r=>added.has(foundationDigest(typed(r))));
      check(insertedRows[key].length===3,'POST_COMMIT_INSERT_IMAGES_REQUIRED');
    }
  }
  // Actual complete collision collections were checked above. Reuse the read-only
  // metadata/foundation/schema guard without treating the approved present delta
  // (or equivalent timestamptz rendering) as a changed absent-baseline snapshot.
  validateHistoricalEventPreflight(inputs,{...after,context:{...after.context,
    collisions:before.context.collisions,collisionCounts:before.context.collisionCounts}},
  {asOf:after.context.observedAt});
  check(same(before.protected,after.protected),'POST_COMMIT_PROTECTED_DRIFT');
  check(same(before.schema,after.schema),'POST_COMMIT_SCHEMA_DRIFT');
  const foundationKeys=Object.keys(before.context.foundation).sort();
  check(same(Object.keys(after.context.foundation??{}).sort(),foundationKeys)&&foundationKeys.every(k=>
    same(rowKeys(before.context.foundation[k]),rowKeys(after.context.foundation[k]))),'POST_COMMIT_FOUNDATION_DRIFT');
  return {schemaVersion:1,status:'VALIDATION_HISTORICAL_EVENTS_COMMITTED_AND_READ_BACK',projectId,
    approvalId:approval.approvalId,approvalSha256:approvalHash,rehearsalReceiptSha256:rehearsalHash,
    committedRows:6,updatedRows:0,deletedRows:0,independentReadback:true,exactDelta:true,baselinePreserved:true,
    foundationUnchanged:true,protectedUnchanged:true,schemaUnchanged:true,protectedTables:32,
    beforeAt:before.context.observedAt,insideAt:inside.observedAt,afterAt:after.context.observedAt,
    inputSha256:approval.inputSha256,rowFactsSha256:approval.rowFactsSha256,
    sourceCrosswalkSha256:approval.sourceCrosswalkSha256,planSha256:foundationDigest(plan),
    beforeSha256:foundationDigest(before),insideSha256:foundationDigest(inside),afterSha256:foundationDigest(after),
    schemaSha256:approval.schemaSha256,insertedRows,
    retryPolicy:'Do not replay after unknown outcome; reconcile live complete/absent/partial state first.',
    rollbackPolicy:'No automatic delete path. Recheck exact row images and every incoming dependency before any approved reversal.',
    visibility:'No audience, report/player publication, private fixture or runtime season changes.'};
}
