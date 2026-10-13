// Failure/replay rehearsal. No changes survive this script.
import {createValidationClient} from './pipe03-validation-client.mjs';
import assert from 'node:assert/strict';
import {loadIdentityPublicationEvidence} from './pipe03-identity-publication-evidence.mjs';
import {publishBilingualIdentityBatch} from '../application/bilingual-identity-writer.server.mjs';
import {prepareBilingualIdentityPublication} from '../application/bilingual-identity-publication.mjs';
import {reconcileIdentityBatch} from '../application/identity-batch-reconcile.server.mjs';
const evidence=loadIdentityPublicationEvidence(),plan=prepareBilingualIdentityPublication(evidence);
const writer=createValidationClient(),observer=createValidationClient();
const snapshotSql=`SELECT
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.project_gm_players t) players,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.project_gm_source_records t) sources,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.project_gm_source_identity_policies t) policies,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.project_gm_player_observations t) observations,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.project_gm_player_fact_evidence t) facts,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY source_reference,revision,player_id) FROM public.project_gm_public_match_performances t) performances,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY source_reference,revision) FROM public.project_gm_public_match_revisions t) reports`;
try{
 await writer.connect();await observer.connect();
 const before=(await observer.query(snapshotSql)).rows[0];
 const initial=(await reconcileIdentityBatch(observer,plan.receipt)).status;
 if(initial==='COMMITTED'){
  assert.equal((await publishBilingualIdentityBatch(writer,evidence)).status,'NO_CHANGE');
  assert.deepEqual((await observer.query(snapshotSql)).rows[0],before);
  console.log(JSON.stringify({status:'POST_PUBLICATION_REPLAY_PASSED',baselineUnchanged:true,failureInjection:'NOT_RERUN_ON_COMMITTED_BATCH'}));
 }else{
 assert.equal(initial,'NOT_OBSERVED');
 for(let failAt=1;failAt<=6;failAt++){
  let inserted=0;
  const injected={async query(sql,args){const result=await writer.query(sql,args);if(sql.startsWith('INSERT INTO')&&++inserted===failAt)throw Error('INJECTED_FAILURE');return result;}};
  await assert.rejects(publishBilingualIdentityBatch(injected,evidence),/INJECTED_FAILURE/);
  assert.deepEqual((await observer.query(snapshotSql)).rows[0],before);
 }
 // Exercise the success and no-op paths within an outer rollback boundary.
 await writer.query('BEGIN');
 const nested={query(sql,args){if(sql==='BEGIN')return writer.query('SAVEPOINT identity_batch');if(sql==='COMMIT')return writer.query('RELEASE SAVEPOINT identity_batch');if(sql==='ROLLBACK')return writer.query('ROLLBACK TO SAVEPOINT identity_batch');return writer.query(sql,args);}};
 assert.equal((await publishBilingualIdentityBatch(nested,evidence,{dryRun:false})).status,'COMMITTED');
 assert.equal((await reconcileIdentityBatch(writer,plan.receipt)).status,'COMMITTED');
 assert.equal((await publishBilingualIdentityBatch(nested,evidence,{dryRun:false})).status,'NO_CHANGE');
 assert.deepEqual((await observer.query(snapshotSql)).rows[0],before);
 await writer.query('ROLLBACK');
 assert.deepEqual((await observer.query(snapshotSql)).rows[0],before);
 // Simulate an unavailable COMMIT acknowledgement without retaining writes.
 const uncertain={async query(sql,args){if(sql==='COMMIT'){await writer.query('ROLLBACK');throw Error('SIMULATED_ACK_LOSS');}return writer.query(sql,args);}};
 let receipt;
 await assert.rejects(publishBilingualIdentityBatch(uncertain,evidence,{dryRun:false}),e=>{receipt=e.receipt;return e.code==='IDENTITY_BATCH_COMMIT_UNKNOWN';});
 assert.equal((await reconcileIdentityBatch(observer,receipt)).status,'NOT_OBSERVED');
 assert.deepEqual((await observer.query(snapshotSql)).rows[0],before);
 console.log(JSON.stringify({status:'PASSED',insertFailureBoundaries:6,replayNoChange:true,independentIsolation:true,simulatedAckLoss:true,baselineUnchanged:true,committed:false}));
 }
}finally{await writer.query('ROLLBACK').catch(()=>{});await Promise.allSettled([writer.end(),observer.end()]);}
