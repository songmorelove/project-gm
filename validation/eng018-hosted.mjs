// Explicit approved DEV execution only. Never emits credentials or raw errors.
import assert from 'node:assert/strict';
import {SystemIngestionAdapter,normalizeInput} from '../application/ingestion.mjs';
if(process.env.PROJECT_GM_ALLOW_DATA_OPS!=='approved')throw Error('Approval required');
const repo=new SystemIngestionAdapter(process.env.PROJECT_GM_SUPABASE_URL,process.env.PROJECT_GM_SUPABASE_SECRET_KEY);
const input=normalizeInput([{kind:'CLUB',canonicalId:'CLB_POLICE_TERO',name:'Police Tero FC'},{kind:'PLAYER',canonicalId:'PLY_000001',name:'Anipong Kijkam'},{kind:'MATCH',canonicalId:'MCH_ENG008_001',homeId:'CLB_POLICE_TERO',awayId:'CLB_ENG008_001'},{kind:'PLAYER',name:'Synthetic unresolved'},{kind:'PLAYER',canonicalId:'PLY_000001',name:'SYNTHETIC conflicting name'},{kind:'CLUB',bad:'malformed'}]);
const start=(items=input,replayOf=null)=>repo.start({sourceId:'SRC_ENG018_DEV',sourceVersion:'SYNTHETIC_ENG018_V1',input:items,trigger:replayOf?'REPLAY':'TEST',replayOf});
try{
 const initial=await repo.health();assert.equal(initial.latest.length,0,'Inspect retained state; never blindly repeat validation');
 const [a,b]=await Promise.all([start(),start()]);assert.equal(a.id,b.id);assert.equal([a,b].filter(x=>!x.reused).length,1);console.log(JSON.stringify({R1:a.id,concurrency:true}));
 const r1=await repo.finish(a.id,null);assert.deepEqual(r1.counts,{MATCHED:3,NO_CHANGE:0,UNRESOLVED:1,CONFLICT:1,REJECTED:1,APPLIED:0});
 const r2=await start(input,a.id);console.log(JSON.stringify({R2:r2.id}));assert.equal((await repo.finish(r2.id,null)).counts.NO_CHANGE,3);
 const r3=await start();console.log(JSON.stringify({R3:r3.id}));assert.equal((await repo.finish(r3.id,'EXECUTION')).status,'FAILED');
 const r4=await start(input,r3.id);console.log(JSON.stringify({R4:r4.id}));assert.equal((await repo.finish(r4.id,null)).counts.NO_CHANGE,3);
 const r5=await start();console.log(JSON.stringify({R5:r5.id,leasePending:true}));
 const r6=await start(input.slice(0,3));console.log(JSON.stringify({R6:r6.id}));assert.equal((await repo.finish(r6.id,null)).status,'SUCCEEDED');
 const r7=await start([input[0],input[0]]);console.log(JSON.stringify({R7:r7.id}));assert.equal((await repo.finish(r7.id,null)).counts.NO_CHANGE,2);
 assert.equal((await repo.finish(a.id,null)).reused,true);
 const health=await repo.health();assert.equal(health.latest.length,7);assert.ok(health.quarantine.length);assert.ok(health.lastSuccessful);
 console.log(JSON.stringify({pipeline:true,health:true,leaseExpiry:'pending guarded external eligibility check'}));
}catch{console.error('ENG018_HOSTED_VALIDATION_STOPPED_INSPECT_RECORDED_STATE');process.exitCode=1;}finally{repo.key=null;}
