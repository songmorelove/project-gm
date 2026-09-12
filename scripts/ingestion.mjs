// No scheduler, provider fetch, browser route or implicit execution.
import {readFile} from 'node:fs/promises';
import {LocalFixtureAdapter,normalizeInput,fingerprint,runIngestion,SystemIngestionAdapter} from '../application/ingestion.mjs';
const [mode,file,source,version,priorRun]=process.argv.slice(2);
try{
 if(mode==='preview'){const input=normalizeInput(await readFile(file,'utf8'));console.log(JSON.stringify({items:input.length,rejected:input.filter(x=>x.issue).length,normalizedInputSha256:fingerprint(input)}));}
 else if(['run','replay','health','expire'].includes(mode)){
  if(process.env.PROJECT_GM_ALLOW_DATA_OPS!=='approved')throw Error('EXPLICIT_SYSTEM_APPROVAL_REQUIRED');
  const repo=new SystemIngestionAdapter(process.env.PROJECT_GM_SUPABASE_URL,process.env.PROJECT_GM_SUPABASE_SECRET_KEY);
  if(mode==='replay'&&!/^[a-f0-9-]{36}$/.test(priorRun??''))throw Error('PRIOR_RUN_REQUIRED');
  const result=['run','replay'].includes(mode)?await runIngestion(new LocalFixtureAdapter(source,version,await readFile(file,'utf8')),repo,{replayOf:mode==='replay'?priorRun:null,trigger:mode==='replay'?'REPLAY':'MANUAL'}):mode==='expire'?await repo.expire():await repo.health();
  // RPC result is a closed safe diagnostic envelope, never exception/raw input.
  console.log(JSON.stringify(result));
 }else throw Error('Use preview FILE; approved system run FILE SOURCE VERSION; health; expire');
}catch{console.error('INGESTION_COMMAND_FAILED: inspect configuration and Data Health; details suppressed');process.exitCode=1;}
