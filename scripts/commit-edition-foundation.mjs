// One owner-approved foundation batch. Pure SQL preparation/readback verification; no executor.
// Reuse every proven rollback guard. The rehearsal renderer and its dated evidence stay unchanged.
import {isDeepStrictEqual} from 'node:util';
import {foundationDigest,renderFoundationRehearsalSql,validateFoundationPreflight} from './rehearse-edition-foundation.mjs';

const check=(ok,code)=>{if(!ok)throw Error(code);};
const projectId='fkfzuvuiqlvioamcnyqe';
const approvalHash='dee96fc56cb3c73aac0342fea1d611b87317adafd2ef24cfa1c9b3423a257085';
const rehearsalHash='7188efb9cbe457ed4bf4b85c5da1bb3749896b1c5f75b700d8c2eff3d233c439';
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&
  Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const typed=row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,
  /^(retrieved_at|verified_at)$/.test(k)&&v!==null?new Date(v).toISOString():v]));
const rowKeys=rows=>rows.map(r=>foundationDigest(typed(r))).sort();
const replaceOnce=(sql,from,to)=>{
  check(sql.split(from).length===2,'REHEARSAL_TEMPLATE_CHANGED');
  return sql.replace(from,to);
};

function authorize(inputs,before,schemaReview,approval,rehearsalReceipt) {
  check(foundationDigest(approval)===approvalHash,'EXACT_OWNER_APPROVAL_REQUIRED');
  check(foundationDigest(rehearsalReceipt)===rehearsalHash,'EXACT_SUCCESSFUL_REHEARSAL_REQUIRED');
  check(approval.projectId===projectId&&approval.status==='OWNER_APPROVED_FOUNDATION_COMMIT'&&
    approval.inputSha256===foundationDigest(inputs)&&approval.rehearsalReceiptSha256===rehearsalHash&&
    approval.scope.insertRows===66&&iso(approval.recordedAt),'APPROVAL_SCOPE_MISMATCH');
  validateFoundationPreflight(inputs,before,schemaReview);
  check(Date.parse(before.observedAt)>=Date.parse(approval.recordedAt)&&
    Date.parse(approval.recordedAt)>=Date.parse(rehearsalReceipt.afterAt),'FRESH_POST_APPROVAL_PREFLIGHT_REQUIRED');
}

export function renderFoundationCommitSql(inputs,preflight,schemaReview,approval,rehearsalReceipt) {
  authorize(inputs,preflight,schemaReview,approval,rehearsalReceipt);
  let sql=renderFoundationRehearsalSql(inputs,preflight,schemaReview);
  sql=replaceOnce(sql,'-- Fixed validation rehearsal: fkfzuvuiqlvioamcnyqe. No commit or durable cleanup path.',
    '-- Owner-approved validation foundation commit: PIPE03_E208_FOUNDATION_20261010. Exact 66 rows only.');
  sql=replaceOnce(sql,"SET LOCAL standard_conforming_strings=on;","SET LOCAL standard_conforming_strings=on;\nSET LOCAL synchronous_commit=on;");
  sql=replaceOnce(sql,"IF current_setting('session_replication_role')",`IF clock_timestamp()<'${preflight.observedAt}'::timestamptz OR clock_timestamp()>'${preflight.observedAt}'::timestamptz+interval '15 minutes' THEN RAISE EXCEPTION 'Stale commit preflight'; END IF;
IF current_setting('session_replication_role')`);
  sql=replaceOnce(sql,'IN_TRANSACTION_CHECKS_PASSED_NOT_COMMITTED','IN_TRANSACTION_FOUNDATION_COMMIT_CHECKS_PASSED');
  sql=replaceOnce(sql,"PERFORM set_config('project_gm.foundation_rehearsal'",`result:=result||jsonb_build_object('approvalId','${approval.approvalId}','approvalSha256','${approvalHash}',
 'inputSha256','${approval.inputSha256}','rehearsalReceiptSha256','${rehearsalHash}');
PERFORM set_config('project_gm.foundation_rehearsal'`);
  check(sql.split('project_gm.foundation_rehearsal').length===3,'REHEARSAL_TEMPLATE_CHANGED');
  sql=sql.replaceAll('project_gm.foundation_rehearsal','project_gm.foundation_commit');
  sql=replaceOnce(sql,"SELECT current_setting('project_gm.foundation_commit')::jsonb AS rehearsal;\nROLLBACK;\n",
    "SELECT current_setting('project_gm.foundation_commit')::jsonb AS foundation_commit;\nCOMMIT;\n");
  check(!/\bROLLBACK\s*;/.test(sql)&&sql.match(/\bCOMMIT\s*;/g)?.length===1&&sql.endsWith('COMMIT;\n'),'COMMIT_TEMPLATE_INVALID');
  return sql;
}

export function verifyFoundationCommit(inputs,before,inside,after,schemaReview,approval,rehearsalReceipt) {
  authorize(inputs,before,schemaReview,approval,rehearsalReceipt);
  check(inside?.status==='IN_TRANSACTION_FOUNDATION_COMMIT_CHECKS_PASSED'&&inside.projectId===projectId&&
    inside.insertedRows===66&&inside.constraintsForced===true&&inside.foundationExactDelta===true&&inside.protectedUnchanged===true&&
    inside.approvalId===approval.approvalId&&inside.approvalSha256===approvalHash&&
    inside.inputSha256===approval.inputSha256&&inside.rehearsalReceiptSha256===rehearsalHash&&
    inside.preflightAt===before.observedAt&&iso(inside.observedAt)&&iso(after?.observedAt)&&
    Date.parse(before.observedAt)<=Date.parse(inside.observedAt)&&
    Date.parse(inside.observedAt)-Date.parse(before.observedAt)<=15*60*1000&&
    Date.parse(inside.observedAt)<=Date.parse(after.observedAt),'COMMIT_TRANSACTION_EVIDENCE_REQUIRED');
  const keys=Object.keys(inputs.baseline).sort();
  check(isDeepStrictEqual(Object.keys(after.foundation??{}).sort(),keys),'POST_COMMIT_FOUNDATION_TABLES_REQUIRED');
  const insertedRows={};
  for(const key of keys) {
    check(Array.isArray(after.foundation[key]),'POST_COMMIT_EXACT_DELTA_REQUIRED');
    // Every approved column has no default; omitted nullable columns become SQL NULL.
    const columns=Object.keys(before.foundation[key][0]);
    const candidates=inputs.plan.insertRows[key].map(row=>Object.fromEntries(columns.map(c=>[c,row[c]??null])));
    check(isDeepStrictEqual(rowKeys(after.foundation[key]),rowKeys([...before.foundation[key],...candidates])),
      'POST_COMMIT_EXACT_DELTA_REQUIRED');
    const added=new Set(rowKeys(candidates));
    insertedRows[key]=after.foundation[key].filter(r=>added.has(foundationDigest(typed(r))));
    check(insertedRows[key].length===candidates.length,'POST_COMMIT_INSERT_IMAGES_REQUIRED');
  }
  // The actual after-image was checked above. Reuse metadata/schema validation without
  // misinterpreting the now-present approved delta as an absent-baseline preflight.
  validateFoundationPreflight(inputs,{...after,foundation:before.foundation},schemaReview);
  check(isDeepStrictEqual(before.protected,after.protected),'POST_COMMIT_PROTECTED_DRIFT');
  return {schemaVersion:1,status:'VALIDATION_FOUNDATION_COMMITTED_AND_READ_BACK',projectId,
    approvalId:approval.approvalId,approvalSha256:approvalHash,rehearsalReceiptSha256:rehearsalHash,
    committedRows:66,updatedRows:0,deletedRows:0,independentReadback:true,
    beforeAt:before.observedAt,insideAt:inside.observedAt,afterAt:after.observedAt,
    exactDelta:true,baselinePreserved:true,protectedUnchanged:true,schemaUnchanged:true,
    foundationTables:13,protectedTables:21,inputSha256:inputs.plan.inputSha256,
    beforeSha256:foundationDigest(before),insideSha256:foundationDigest(inside),afterSha256:foundationDigest(after),
    schemaSha256:foundationDigest(after.schema),insertedRows,
    retryPolicy:'Do not replay after unknown outcome; reconcile live complete/absent/partial state first.',
    rollbackPolicy:'No automatic delete path. Recheck exact row images and every incoming dependency before any approved reversal.'};
}
