/**
 * Where usage events are kept: an Upstash Redis database the owner connects to the Vercel project (Vercel ›
 * Storage › Upstash). Reached over its REST API with the variables the integration sets (KV_REST_API_URL and
 * KV_REST_API_TOKEN, or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN). Without them nothing is stored and the
 * back office says how to connect it. One list of events per Bangkok day, kept 180 days, at most 20,000 a day.
 *
 * Local trial only (5 Nov 2026): when no store is connected and the code is not running on Vercel, commands go to a
 * small in-memory stand-in instead (lost on restart), so usage and personal links can be tried on a laptop. On
 * Vercel without a store nothing changes: nothing is recorded and the back office says how to connect it.
 */
import {bangkokDay,type UsageEvent} from './usage';

const KEEP_SECONDS=180*86400,MAX_PER_DAY=20000;
const dayKey=(d:string)=>`gm:usage:ev:${d}`;
const LABELS='gm:usage:labels';

export function usageStore(env:Record<string,string|undefined>=process.env){
 const url=env.KV_REST_API_URL??env.UPSTASH_REDIS_REST_URL,token=env.KV_REST_API_TOKEN??env.UPSTASH_REDIS_REST_TOKEN;
 return url&&token?{url:url.replace(/\/$/,''),token}:null;
}

/** In-memory stand-in allowed: no store connected and not on Vercel (local trial only). */
export function memoryStoreAllowed(env:Record<string,string|undefined>=process.env){return !usageStore(env)&&!env.VERCEL}
/** Something can be stored: a connected store, or the local in-memory stand-in. */
export function usageReady(env:Record<string,string|undefined>=process.env){return Boolean(usageStore(env))||memoryStoreAllowed(env)}

type Memory={hashes:Map<string,Map<string,string>>;lists:Map<string,string[]>;values:Map<string,{v:string;until:number}>};
const memory=():Memory=>{const g=globalThis as {__gmMemoryStore?:Memory};return g.__gmMemoryStore??={hashes:new Map(),lists:new Map(),values:new Map()}};
/** The few Redis commands this site uses, with Redis's replies (local trial only). */
export function memoryCommand(c:(string|number)[],now=Date.now()):unknown{
 const m=memory(),[cmd,key,...a]=[String(c[0]).toUpperCase(),String(c[1]),...c.slice(2).map(String)];
 const hash=(make=false)=>{let h=m.hashes.get(key);if(!h&&make){h=new Map();m.hashes.set(key,h)}return h};
 const value=()=>{const x=m.values.get(key);if(x&&x.until&&x.until<=now){m.values.delete(key);return undefined}return x};
 switch(cmd){
  case 'HGET':return hash()?.get(a[0])??null;
  case 'HGETALL':return [...(hash()??new Map()).entries()].flat();
  case 'HSET':{const h=hash(true)!;let n=0;for(let i=0;i+1<a.length;i+=2){if(!h.has(a[i]))n++;h.set(a[i],a[i+1])}return n}
  case 'HSETNX':{const h=hash(true)!;if(h.has(a[0]))return 0;h.set(a[0],a[1]);return 1}
  case 'HDEL':{const h=hash();let n=0;for(const f of a)if(h?.delete(f))n++;return n}
  case 'HINCRBY':{const h=hash(true)!;const n=(Number(h.get(a[0]))||0)+Number(a[1]);h.set(a[0],String(n));return n}
  case 'GET':return value()?.v??null;
  case 'SET':{const nx=a.some(x=>x.toUpperCase()==='NX'),ex=a.findIndex(x=>x.toUpperCase()==='EX');
   if(nx&&value())return null;m.values.set(key,{v:a[0],until:ex>=0?now+Number(a[ex+1])*1000:0});return 'OK'}
  case 'INCR':{const x=value(),n=(Number(x?.v)||0)+1;m.values.set(key,{v:String(n),until:x?.until??0});return n}
  case 'LPUSH':{const l=m.lists.get(key)??[];l.unshift(...a.reverse());m.lists.set(key,l);return l.length}
  case 'LTRIM':{const l=m.lists.get(key)??[];m.lists.set(key,l.slice(Number(a[0]),Number(a[1])+1));return 'OK'}
  case 'LRANGE':{const l=m.lists.get(key)??[];return Number(a[1])<0?l.slice(Number(a[0])):l.slice(Number(a[0]),Number(a[1])+1)}
  case 'EXPIRE':{const x=value();if(x)x.until=now+Number(a[0])*1000;return 1}
  case 'DEL':{let n=0;for(const k of [key,...a]){if(m.values.delete(k))n++;if(m.hashes.delete(k))n++;if(m.lists.delete(k))n++}return n}
  default:throw new Error(`USAGE_STORE: ${cmd} is not in the local stand-in`);
 }
}

/** Run commands on the connected store, or on the local in-memory stand-in (never on Vercel). */
export async function storePipeline(commands:(string|number)[][],env:Record<string,string|undefined>=process.env):Promise<unknown[]>{
 if(usageStore(env))return pipeline(commands,env);
 if(memoryStoreAllowed(env))return commands.map(c=>memoryCommand(c));
 throw new Error('USAGE_STORE_NOT_CONNECTED');
}

async function pipeline(commands:(string|number)[][],env?:Record<string,string|undefined>):Promise<unknown[]>{
 const store=usageStore(env);if(!store)throw new Error('USAGE_STORE_NOT_CONNECTED');
 const res=await fetch(`${store.url}/pipeline`,{method:'POST',headers:{authorization:`Bearer ${store.token}`,'content-type':'application/json'},body:JSON.stringify(commands),cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw new Error(`USAGE_STORE_${res.status}`);
 const out=await res.json() as {result?:unknown;error?:string}[];
 const failed=out.find(x=>x.error);if(failed)throw new Error(`USAGE_STORE: ${failed.error}`);
 return out.map(x=>x.result);
}

export async function saveUsageEvents(events:readonly UsageEvent[]){
 const byDay=new Map<string,string[]>();
 for(const e of events){const d=bangkokDay(e.at??e.t);const l=byDay.get(d)??[];l.push(JSON.stringify(e));byDay.set(d,l)}
 const cmds:(string|number)[][]=[];
 for(const [d,list] of byDay){const k=dayKey(d);cmds.push(['LPUSH',k,...list],['LTRIM',k,0,MAX_PER_DAY-1],['EXPIRE',k,KEEP_SECONDS])}
 if(cmds.length)await storePipeline(cmds);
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
