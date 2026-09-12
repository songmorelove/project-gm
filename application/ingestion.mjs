import {createHash} from 'node:crypto';
import {z} from 'zod';

export const policyVersion='ENG018_MATCH_ONLY_V1';
export const outcomes=['MATCHED','NO_CHANGE','UNRESOLVED','CONFLICT','REJECTED'];
export const categories=['IDENTITY','REQUIRED_DATA','RELATIONSHIP','CONFLICT','DUPLICATE','FRESHNESS','PARSING'];
export const severities=['INFO','WARNING','ERROR','BLOCKING'];
const dangerous=/eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]+\.|sb_secret_|sbp_|-----BEGIN|https?:\/\/|postgres(?:ql)?:\/\/|password|access_token|refresh_token|api[_ -]?key/i;
const atom=z.string().trim().min(1).max(120).refine(s=>!dangerous.test(s));
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s);
const row=z.object({kind:z.enum(['CLUB','PLAYER','MATCH']),canonicalId:atom.nullable().optional(),providerId:atom.nullable().optional(),name:atom.nullable().optional(),date:date.nullable().optional(),clubId:atom.nullable().optional(),seasonId:atom.nullable().optional(),editionId:atom.nullable().optional(),homeId:atom.nullable().optional(),awayId:atom.nullable().optional(),observedOn:date.nullable().optional(),retrievedAt:z.string().optional()}).strict();
const fields=['canonicalId','providerId','name','date','clubId','seasonId','editionId','homeId','awayId','observedOn'];
const rejected=()=>({kind:'INVALID',...Object.fromEntries(fields.map(k=>[k,null])),issue:'PARSING'});
// Never store raw failed payloads, signed URLs, unknown keys, credentials or exception strings.
export function normalizeInput(raw){
 if(typeof raw==='string'&&Buffer.byteLength(raw,'utf8')>262144)throw Error('INPUT_BOUND_EXCEEDED');
 let values;try{values=typeof raw==='string'?JSON.parse(raw):raw;}catch{return [rejected()];}
 if(!Array.isArray(values)||values.length<1||values.length>100)throw Error('INPUT_BOUND_EXCEEDED');
 return values.map(value=>{const parsed=row.safeParse(value);if(!parsed.success)return rejected();return {kind:parsed.data.kind,...Object.fromEntries(fields.map(k=>[k,parsed.data[k]??null])),issue:null};});
}
export function stableJson(value){return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);}
export function fingerprint(value){return createHash('sha256').update(stableJson(value)).digest('hex');}
/** @typedef {{sourceId:string,version:string,read:()=>Promise<unknown>}} SourceAdapter */
export class LocalFixtureAdapter{constructor(sourceId,version,payload){this.sourceId=sourceId;this.version=version;this.payload=payload;}async read(){return this.payload;}}
/** Repository is system-only; adapters never carry credentials inside input/metadata. */
export async function runIngestion(adapter,repository,{replayOf=null,trigger='MANUAL',failAfterStart=false}={}){
 if(!/^SRC_[A-Z0-9_]+$/.test(adapter.sourceId)||!atom.safeParse(adapter.version).success)throw Error('CONFIGURATION');
 // Source failure becomes a bounded rejected observation rather than a secret-bearing log.
 let input,sourceFailure=false;try{input=normalizeInput(await adapter.read());}catch{input=[rejected()];sourceFailure=true;}
 const run=await repository.start({sourceId:adapter.sourceId,sourceVersion:adapter.version,input,trigger,replayOf});
 if(run.reused)return run;
 try{if(sourceFailure||failAfterStart)return await repository.finish(run.id,sourceFailure?'SOURCE':'EXECUTION');return await repository.finish(run.id,null);}
 catch{try{await repository.finish(run.id,'DATABASE');}catch{/* Lease expiry remains visible; never label successful. */}throw Error('EXECUTION_FAILED_SEE_DATA_HEALTH');}
}

export class SystemIngestionAdapter{
 constructor(url,key,fetcher=fetch){this.url=url;this.key=key;this.fetcher=fetcher;}
 async rpc(name,body){if(!this.url||!this.key)throw Error('CONFIGURATION');const r=await this.fetcher(this.url.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:this.key,'Content-Type':'application/json',...(this.key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+this.key})},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(r.status===409?'CONFLICT':r.status===401||r.status===403?'AUTHORIZATION':'DATABASE');return r.json();}
 start(c){return this.rpc('project_gm_start_ingestion',{p_source:c.sourceId,p_version:c.sourceVersion,p_input:c.input,p_trigger:c.trigger,p_replay:c.replayOf});}
 finish(id,error){return this.rpc('project_gm_finish_ingestion',{p_run:id,p_error:error});}
 health(){return this.rpc('project_gm_ingestion_health',{});}
 expire(){return this.rpc('project_gm_expire_ingestion',{});}
}
