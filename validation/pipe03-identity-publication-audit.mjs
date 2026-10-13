// Repeatable READ ONLY audit after publication. Never reruns a baseline import.
import {readFileSync} from 'node:fs';
import {createValidationClient} from './pipe03-validation-client.mjs';
import assert from 'node:assert/strict';
import {loadIdentityPublicationEvidence} from './pipe03-identity-publication-evidence.mjs';
import {prepareBilingualIdentityPublication} from '../application/bilingual-identity-publication.mjs';
import {reconcileIdentityBatch} from '../application/identity-batch-reconcile.server.mjs';
import {projectPostMatch} from '../application/post-match-revisions.mjs';
import {fingerprint} from '../application/ingestion.mjs';
const evidence=loadIdentityPublicationEvidence(),plan=prepareBilingualIdentityPublication(evidence);
const record=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/identity-publication-record.json',import.meta.url)));
assert.equal(record.manifestHash,plan.manifestHash);assert.equal(record.receiptDigest,plan.receipt.digest);
const client=createValidationClient();
try{
 await client.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 await client.query("SET LOCAL statement_timeout='10s'");
 assert.equal((await reconcileIdentityBatch(client,plan.receipt)).status,'COMMITTED');
 const {rows}=await client.query('SELECT player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2',[plan.receipt.sourceReference,plan.receipt.revision]);
 const projected=projectPostMatch({[plan.receipt.sourceReference]:{report:evidence.report,hash:plan.receipt.reportHash,revision:plan.receipt.revision}},plan.bindings).appearances;
 assert.equal(rows.length,45);assert.equal(new Set(rows.map(r=>r.player_id)).size,45);
 const facts=p=>{const result={...p};delete result.identityReview;return result;};
 for(const row of rows){const expected=projected.find(p=>p.canonicalPlayerId===row.player_id);assert.ok(expected);assert.equal(fingerprint(facts(row.performance)),fingerprint(facts(expected)));}
 const permissions=(await client.query("SELECT relname,relrowsecurity,has_table_privilege('anon',oid,'SELECT') anon_read,has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE') client_write FROM pg_class WHERE oid IN ('public.project_gm_public_match_revisions'::regclass,'public.project_gm_public_match_performances'::regclass)")).rows;
 assert.equal(permissions.length,2);assert.ok(permissions.every(p=>p.relrowsecurity&&!p.anon_read&&!p.client_write));
 const summary={status:'READ_ONLY_AUDIT_PASSED',playersInMatch:rows.length,starters:rows.filter(r=>r.performance.starter).length,usedSubstitutes:rows.filter(r=>!r.performance.starter&&r.performance.appeared).length,unusedSubstitutes:rows.filter(r=>!r.performance.appeared).length,goals:rows.reduce((n,r)=>n+r.performance.goals,0),allFactsMatchReviewedProjection:true,rlsEnabled:true,clientWritesDenied:true,receiptDigest:plan.receipt.digest};
 await client.query('ROLLBACK');console.log(JSON.stringify(summary,null,2));
}finally{await client.query('ROLLBACK').catch(()=>{});await client.end();}
