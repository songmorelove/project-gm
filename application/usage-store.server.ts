/**
 * Where usage events are kept: an Upstash Redis database the owner connects to the Vercel project (Vercel ›
 * Storage › Upstash). Reached over its REST API with the variables the integration sets (KV_REST_API_URL and
 * KV_REST_API_TOKEN, or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN). Without them nothing is stored and the
 * back office says how to connect it. One list of events per Bangkok day, kept 180 days, at most 20,000 a day.
 */
import {bangkokDay,type UsageEvent} from './usage';

const KEEP_SECONDS=180*86400,MAX_PER_DAY=20000;
const dayKey=(d:string)=>`gm:usage:ev:${d}`;
const LABELS='gm:usage:labels';

export function usageStore(env:Record<string,string|undefined>=process.env){
 const url=env.KV_REST_API_URL??env.UPSTASH_REDIS_REST_URL,token=env.KV_REST_API_TOKEN??env.UPSTASH_REDIS_REST_TOKEN;
 return url&&token?{url:url.replace(/\/$/,''),token}:null;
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
 if(cmds.length)await pipeline(cmds);
}

/** The events of the given days (newest day first) and the owner's labels for visitors. */
export async function loadUsage(days:readonly string[]):Promise<{events:UsageEvent[];labels:Record<string,string>}>{
 const res=await pipeline([...days.map(d=>['LRANGE',dayKey(d),0,-1]),['HGETALL',LABELS]]);
 const events:UsageEvent[]=[];
 for(const list of res.slice(0,days.length))for(const s of (list as string[]|null)??[]){try{events.push(JSON.parse(s))}catch{/* skip a damaged line */}}
 const flat=(res[days.length] as string[]|null)??[],labels:Record<string,string>={};
 for(let i=0;i+1<flat.length;i+=2)labels[flat[i]]=flat[i+1];
 return {events,labels};
}

export async function setVisitorLabel(visitor:string,label:string){
 await pipeline(label?[['HSET',LABELS,visitor,label]]:[['HDEL',LABELS,visitor]]);
}
