import {createValidationClient} from './pipe03-validation-client.mjs';
import assert from 'node:assert/strict';
import {loadIdentityPublicationEvidence} from './pipe03-identity-publication-evidence.mjs';
import {publishBilingualIdentityBatch} from '../application/bilingual-identity-writer.server.mjs';
import {prepareBilingualIdentityPublication} from '../application/bilingual-identity-publication.mjs';
import {reconcileIdentityBatch} from '../application/identity-batch-reconcile.server.mjs';

const args=process.argv.slice(2);
if(args.some(a=>a!=='--commit-validation'))throw Error('UNKNOWN_ARGUMENT');
const commit=args.includes('--commit-validation');
const evidence=loadIdentityPublicationEvidence(),plan=prepareBilingualIdentityPublication(evidence);
const writer=createValidationClient(),observer=createValidationClient();
try{
 await writer.connect();await observer.connect();
 const before=await reconcileIdentityBatch(observer,plan.receipt);
 const result=await publishBilingualIdentityBatch(writer,evidence,{dryRun:!commit});
 const after=await reconcileIdentityBatch(observer,plan.receipt);
 if(result.status==='DRY_RUN')assert.deepEqual(after,before);
 if(result.status==='COMMITTED'||result.status==='NO_CHANGE')assert.equal(after.status,'COMMITTED');
 console.log(JSON.stringify({status:result.status,batchId:plan.receipt.batchId,receiptDigest:plan.receipt.digest,insertedPlayers:result.insertedPlayers??0,insertedPerformances:result.insertedPerformances??0,independentReadback:after.status,committed:after.status==='COMMITTED'},null,2));
}catch(error){
 if(error.code!=='IDENTITY_BATCH_COMMIT_UNKNOWN')throw error;
 // Never automatically retry an uncertain COMMIT. Inspect the independently
 // connected observer; NOT_OBSERVED is not permission to retry immediately.
 const observed=await reconcileIdentityBatch(observer,error.receipt);
 console.log(JSON.stringify({status:'COMMIT_ACKNOWLEDGEMENT_UNKNOWN',batchId:error.receipt.batchId,receiptDigest:error.receipt.digest,independentReadback:observed.status,retryPerformed:false}));
 process.exitCode=observed.status==='COMMITTED'?0:2;
}finally{await Promise.allSettled([writer.end(),observer.end()]);}
