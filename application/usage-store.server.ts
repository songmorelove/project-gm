/**
 * Where usage events are kept: an Upstash Redis database the owner connects to the Vercel project (Vercel ›
 * Storage › Upstash). Reached over its REST API with the variables the integration sets (KV_REST_API_URL and
 * KV_REST_API_TOKEN, or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN). Without them nothing is stored and the
 * back office says how to connect it. One list of events per Bangkok day, kept 180 days, at most 20,000 a day.
 *
 * Local trial only (5 Nov 2026): when no store is connected and the code is not running on Vercel, commands go to a
 * small in-memory stand-in instead (lost on restart), so usage and personal links can be tried on a laptop. On
 * Vercel without a store nothing changes: nothing is recorded and the back office says how to connect it.
 *
 * Public launch (owner, 23 Nov 2026: "ดำเนินการได้เลย"): the store is Upstash's free plan (250 MB, 500,000 commands a
 * month) and also keeps members, their saved teams and feedback, so usage must never fill it. Raw events are kept 30
 * days (privacy policy), one LPUSH per batch (the expiry is set once, when a day's list is created; trimming only past
 * the cap); application/usage-summary.server.ts keeps each day's numbers after that. Every command this site sends
 * is counted (storeMeter) so the back office can show how much of the month's allowance is used.
 */
import {bangkokDay,type UsageEvent} from './usage';

/** Raw events: 30 days (privacy policy), kept one day longer from the day's first event so its last ones get 30 days. */
export const RAW_DAYS=30;
const RAW_SECONDS=(RAW_DAYS+1)*86400;
/** At most this many events a day (about 4–5 MB; 30 days of it leave room for members and feedback in 250 MB). */
export const MAX_PER_DAY=30000;
export const dayKey=(d:string)=>`gm:usage:ev:${d}`;
/** Events dropped on a day past MAX_PER_DAY (the day's numbers say they are incomplete). */
export const droppedKey=(d:string)=>`gm:usage:dropped:${d}`;
const LABELS='gm:usage:labels';


export function usageStore(env:Record<string,string|undefined>=process.env){
 const url=env.KV_REST_API_URL??env.UPSTASH_REDIS_REST_URL,token=env.KV_REST_API_TOKEN??env.UPSTASH_REDIS_REST_TOKEN;
 return url&&token?{url:url.replace(/\/$/,''),token}:null;
}

/** In-memory stand-in allowed: no store connected and not on Vercel (local trial only). */
export function memoryStoreAllowed(env:Record<string,string|undefined>=process.env){return !usageStore(env)&&!env.VERCEL}
/** Something can be stored: a connected store, or the local in-memory stand-in. */
export function usageReady(env:Record<string,string|undefined>=process.env){return Boolean(usageStore(env))||memoryStoreAllowed(env)}

type Memory={hashes:Map<string,Map<string,string>>;lists:Map<string,string[]>;values:Map<string,{v:string;until:number}>;sets:Map<string,Set<string>>};
const memory=():Memory=>{const g=globalThis as {__gmMemoryStore?:Memory};const m=g.__gmMemoryStore??={hashes:new Map(),lists:new Map(),values:new Map(),sets:new Map()};m.sets??=new Map();return m};
/** The few Redis commands this site uses, with Redis's replies (local trial only). */
export function memoryCommand(c:(string|number)[],now=Date.now()):unknown{
 const m=memory(),[cmd,key,...a]=[String(c[0]).toUpperCase(),String(c[1]),...c.slice(2).map(String)];
 const hash=(make=false)=>{let h=m.hashes.get(key);if(!h&&make){h=new Map();m.hashes.set(key,h)}return h};
 const value=()=>{const x=m.values.get(key);if(x&&x.until&&x.until<=now){m.values.delete(key);return undefined}return x};
 switch(cmd){
  case 'HGET':return hash()?.get(a[0])??null;
  case 'HMGET':return a.map(f=>hash()?.get(f)??null);
  // The players network's feed list (gm:net:…:feed): nothing writes one yet, so the laptop has none.
  case 'ZREVRANGE':return [];
  case 'HGETALL':return [...(hash()??new Map()).entries()].flat();
  case 'HSET':{const h=hash(true)!;let n=0;for(let i=0;i+1<a.length;i+=2){if(!h.has(a[i]))n++;h.set(a[i],a[i+1])}return n}
  case 'HSETNX':{const h=hash(true)!;if(h.has(a[0]))return 0;h.set(a[0],a[1]);return 1}
  case 'HDEL':{const h=hash();let n=0;for(const f of a)if(h?.delete(f))n++;return n}
  case 'HINCRBY':{const h=hash(true)!;const n=(Number(h.get(a[0]))||0)+Number(a[1]);h.set(a[0],String(n));return n}
  case 'GET':return value()?.v??null;
  case 'SET':{const nx=a.some(x=>x.toUpperCase()==='NX'),ex=a.findIndex(x=>x.toUpperCase()==='EX');
   if(nx&&value())return null;m.values.set(key,{v:a[0],until:ex>=0?now+Number(a[ex+1])*1000:0});return 'OK'}
  case 'INCR':case 'INCRBY':{const x=value(),n=(Number(x?.v)||0)+(cmd==='INCR'?1:Number(a[0]));m.values.set(key,{v:String(n),until:x?.until??0});return n}
  case 'LLEN':return m.lists.get(key)?.length??0;
  case 'LREM':{const l=m.lists.get(key)??[];let left=Number(a[0])||l.length,n=0;m.lists.set(key,l.filter(x=>{if(left>0&&x===a[1]){left--;n++;return false}return true}));return n}
  // HyperLogLog: exact sets on a laptop (Upstash estimates; within about 1%).
  case 'PFADD':{let st=m.sets.get(key);const made=!st;st??=new Set();m.sets.set(key,st);const before=st.size;for(const x of a)st.add(x);return made||st.size>before?1:0}
  case 'PFCOUNT':{const all=new Set<string>();for(const k of [key,...a])for(const x of m.sets.get(k)??[])all.add(x);return all.size}
  case 'DBSIZE':return m.hashes.size+m.lists.size+m.values.size+m.sets.size;
  case 'INFO':return '';
  case 'LPUSH':{const l=m.lists.get(key)??[];l.unshift(...a.reverse());m.lists.set(key,l);return l.length}
  case 'LTRIM':{const l=m.lists.get(key)??[];m.lists.set(key,l.slice(Number(a[0]),Number(a[1])+1));return 'OK'}
  case 'LRANGE':{const l=m.lists.get(key)??[];return Number(a[1])<0?l.slice(Number(a[0])):l.slice(Number(a[0]),Number(a[1])+1)}
  case 'EXPIRE':{const x=value();if(x)x.until=now+Number(a[0])*1000;return 1}
  case 'DEL':{let n=0;for(const k of [key,...a]){if(m.values.delete(k))n++;if(m.hashes.delete(k))n++;if(m.lists.delete(k))n++;if(m.sets.delete(k))n++}return n}
  default:throw new Error(`USAGE_STORE: ${cmd} is not in the local stand-in`);
 }
}

/**
 * The lists the public pages show (application/shared-reads.server.ts keeps their replies in memory). A write to one also
 * moves its number on in gm:rev:<space>, so every running copy of the server knows to read that list again.
 */
const SHARED=/^gm:(?:seek:[^:]+:(?:profiles|owners)|net:[^:]+:(?:profiles|extras|photos|teams|listings|joblist|interest|posts|feedlist|likes|comments|followers))$/;
const READS=new Set(['HGET','HMGET','HGETALL','LRANGE','LLEN','GET']);
export const revKey=(key:string)=>`gm:rev:${key.split(':')[2]}`;
type SharedWrite=(key:string,rev:number|null)=>void;
const sharedWrite=()=>globalThis as {__gmSharedWrite?:SharedWrite};
export function onSharedWrite(f:SharedWrite){sharedWrite().__gmSharedWrite=f}
const writtenKeys=(commands:(string|number)[][])=>[...new Set(commands.filter(c=>!READS.has(String(c[0]).toUpperCase())&&SHARED.test(String(c[1]))).map(c=>String(c[1])))];

/** This month's command count (Bangkok calendar month), kept 400 days. */
export const meterKey=(ms:number)=>`gm:meter:${bangkokDay(ms).slice(0,7)}`;
const METER_FLUSH=40,METER_EVERY=10*60_000;
let unmetered=0,lastFlush=Date.now();
/**
 * Commands sent by this server instance and not yet added to the month's count. They ride along with the next pipeline
 * once there are METER_FLUSH of them (one command more for every 40 or so, and two the first time in a month); an instance
 * that stops loses fewer than 40.
 */
// Also every 10 minutes when there is anything to add (23 Nov 2026: on a quiet day an instance never reached 40 and the
// back office showed no count at all), and whenever the back office asks (storeMeter).
function metered(commands:(string|number)[][],now:number,force=false):(string|number)[][]{
 unmetered+=commands.length;
 if(!force&&unmetered<METER_FLUSH&&!(unmetered>0&&now-lastFlush>=METER_EVERY))return commands;
 const k=meterKey(now),n=unmetered+1;unmetered=0;lastFlush=now;
 return [...commands,['HINCRBY',k,'cmds',n]];
}

/** Run commands on the connected store, or on the local in-memory stand-in (never on Vercel). */
export async function storePipeline(commands:(string|number)[][],env:Record<string,string|undefined>=process.env,opts:{flushMeter?:boolean}={}):Promise<unknown[]>{
 if(!usageStore(env)&&!memoryStoreAllowed(env))throw new Error('USAGE_STORE_NOT_CONNECTED');
 const now=Date.now(),written=writtenKeys(commands);
 const own=written.length?[...commands,...written.map(k=>['HINCRBY',revKey(k),k,1])]:commands;
 const sent=metered(own,now,opts.flushMeter);
 let out:unknown[]=[];
 try{out=usageStore(env)?await pipeline(sent,env,commands.length):sent.map(c=>memoryCommand(c))}
 // Also after an error: a write that timed out may still have happened.
 finally{written.forEach((k,i)=>sharedWrite().__gmSharedWrite?.(k,Number(out[commands.length+i])||null))}
 // The month's first count (its answer is what was just added): when it began, and how long it is kept.
 const count=sent.length>own.length?sent[own.length]:null;
 if(count&&Number(out[own.length])===count[3]){
  const start=[['HSETNX',String(count[1]),'since',String(now)],['EXPIRE',String(count[1]),400*86400]];unmetered+=start.length;
  try{if(usageStore(env))await pipeline(start,env);else start.forEach(c=>memoryCommand(c))}catch{/* the count itself is kept */}
 }
 return out.slice(0,commands.length);
}

/** The month so far (this site's own count) and the store's size, for the back office and the morning summary. */
export type StoreMeter={month:string;commands:number|null;since:number|null;bytes:number|null;keys:number|null};
export async function storeMeter(now=Date.now(),env:Record<string,string|undefined>=process.env):Promise<StoreMeter>{
 const month=bangkokDay(now).slice(0,7);
 // This instance's commands counted first, so the figure includes them.
 await storePipeline([],env,{flushMeter:true}).catch(()=>[]);
 const [flat,keys]=await storePipeline([['HGETALL',meterKey(now)],['DBSIZE']],env);
 const h=new Map<string,string>();const list=Array.isArray(flat)?flat.map(String):[];for(let i=0;i+1<list.length;i+=2)h.set(list[i],list[i+1]);
 // Upstash's INFO memory answered 0 on the live store (23 Nov 2026), so a size of 0 counts as unknown; the back office
 // then shows the usage records' own size (application/usage-summary.server.ts storedUsageBytes).
 let bytes:number|null=null;
 try{const [info]=await storePipeline([['INFO','memory']],env);const m=/used_memory:(\d+)/.exec(String(info??''));bytes=m&&Number(m[1])>0?Number(m[1]):null}catch{/* size unknown */}
 return {month,commands:h.has('cmds')?Number(h.get('cmds'))+unmetered:null,since:h.has('since')?Number(h.get('since')):null,bytes,keys:typeof keys==='number'?keys:Number(keys)||null};
}

/** `check`: how many of the commands must succeed (the meter's own commands riding along may fail quietly). */
async function pipeline(commands:(string|number)[][],env?:Record<string,string|undefined>,check=commands.length):Promise<unknown[]>{
 const store=usageStore(env);if(!store)throw new Error('USAGE_STORE_NOT_CONNECTED');
 const res=await fetch(`${store.url}/pipeline`,{method:'POST',headers:{authorization:`Bearer ${store.token}`,'content-type':'application/json'},body:JSON.stringify(commands),cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw new Error(`USAGE_STORE_${res.status}`);
 const out=await res.json() as {result?:unknown;error?:string}[];
 const failed=out.slice(0,check).find(x=>x.error);if(failed)throw new Error(`USAGE_STORE: ${failed.error}`);
 return out.map(x=>x.result);
}

/** One LPUSH per day in the batch; the expiry only when that made a new list; a trim only past the day's cap. */
export async function saveUsageEvents(events:readonly UsageEvent[]){
 const byDay=new Map<string,string[]>();
 for(const e of events){const d=bangkokDay(e.at??e.t);const l=byDay.get(d)??[];l.push(JSON.stringify(e));byDay.set(d,l)}
 const days=[...byDay];if(!days.length)return;
 const lengths=await storePipeline(days.map(([d,list])=>['LPUSH',dayKey(d),...list]));
 const more:(string|number)[][]=[];
 days.forEach(([d,list],i)=>{const n=Number(lengths[i])||0;
  if(n===list.length)more.push(['EXPIRE',dayKey(d),RAW_SECONDS]);
  if(n>MAX_PER_DAY)more.push(['LTRIM',dayKey(d),0,MAX_PER_DAY-1],['INCRBY',droppedKey(d),n-MAX_PER_DAY],['EXPIRE',droppedKey(d),RAW_SECONDS])});
 if(more.length)await storePipeline(more);
}

/** The newest events of one day (all of them by default), newest first. */
export async function loadDay(day:string,limit=0):Promise<{events:UsageEvent[];dropped:number}>{
 const [list,dropped]=await storePipeline([['LRANGE',dayKey(day),0,limit>0?limit-1:-1],['GET',droppedKey(day)]]);
 const events:UsageEvent[]=[];
 for(const s of (list as string[]|null)??[]){try{events.push(JSON.parse(s))}catch{/* skip a damaged line */}}
 return {events,dropped:Number(dropped)||0};
}

/** The owner's names for visitors (Back office › Usage, personal links). */
export async function loadLabels():Promise<Record<string,string>>{
 const [flat]=await storePipeline([['HGETALL',LABELS]]);
 const list=Array.isArray(flat)?flat.map(String):[],labels:Record<string,string>={};
 for(let i=0;i+1<list.length;i+=2)labels[list[i]]=list[i+1];
 return labels;
}

/** The events of the given days (newest day first) and the owner's labels for visitors. */
export async function loadUsage(days:readonly string[]):Promise<{events:UsageEvent[];labels:Record<string,string>}>{
 const res=await storePipeline([...days.map(d=>['LRANGE',dayKey(d),0,-1]),['HGETALL',LABELS]]);
 const events:UsageEvent[]=[];
 for(const list of res.slice(0,days.length))for(const s of (list as string[]|null)??[]){try{events.push(JSON.parse(s))}catch{/* skip a damaged line */}}
 const flat=(res[days.length] as string[]|null)??[],labels:Record<string,string>={};
 for(let i=0;i+1<flat.length;i+=2)labels[flat[i]]=flat[i+1];
 return {events,labels};
}

export async function setVisitorLabel(visitor:string,label:string){
 await storePipeline(label?[['HSET',LABELS,visitor,label]]:[['HDEL',LABELS,visitor]]);
}

/** Names a visitor after their personal link unless the owner already named them (HSETNX keeps an existing label). */
export async function labelVisitorsIfUnnamed(visitors:readonly string[],label:string){
 if(visitors.length&&label)await storePipeline(visitors.map(v=>['HSETNX',LABELS,v,label]));
}
