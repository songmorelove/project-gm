/**
 * The Usage page and the morning summary at public scale (owner, 23 Nov 2026: get the back office ready for the
 * launch). Reading every event of every day broke once a few hundred people a day came (tens of MB per page), so:
 *
 *   gm:usage:sum:<day>        STRING  the day's numbers (application/usage.ts DaySummary), no ids; kept 400 days
 *   gm:usage:u:<day>:<hash>   HLL     who was in a count that day ('all', each page section), to count visitors once
 *                                     across a range; a sketch, not a list (kept 95 days, the longest range is 90)
 *
 * A past day is summarised once (the morning cron, or the first Usage page that needs it while its raw events are
 * still there); today is worked out from its raw events on each visit to the page. The visitor list shows the newest
 * visitors only. Raw events older than 30 days are deleted (privacy policy), including lists kept 180 days before.
 */
import {EVENT_BYTES,bangkokDay,bucketHash,combineDays,daySummary,summarizeUsage,usageBuckets,type DaySummary,type UsageEvent,type UsageOverview,type UsageVisitor} from './usage';
import {RAW_DAYS,dayKey,droppedKey,loadDay,loadLabels,storePipeline} from './usage-store.server';

const DAY_MS=86_400_000;
const SUM_SECONDS=400*86400,HLL_SECONDS=95*86400;
const sumKey=(d:string)=>`gm:usage:sum:${d}`;
const hllKey=(d:string,b:string)=>`gm:usage:u:${d}:${bucketHash(b)}`;
/** Sketches made without probable bots (summaries v 2, 6 Dec 2026) have their own names; older days keep theirs. */
const humanKey=(d:string,b:string)=>hllKey(d,'h:'+b);
/** Raw events one page view reads at most to summarise past days (about 15 MB); the rest wait for the next view. */
const CATCH_UP_EVENTS=100_000;
/**
 * The visitor list: the newest visitors, from the newest events, without their events (a visitor's visits load when
 * the owner opens them; with them inside, 300 visitors already made a 1.7 MB page).
 */
export const PEOPLE_MAX=200,PEOPLE_EVENTS=6000,DETAIL_DAYS=3,DETAIL_SESSIONS=20,SESSION_EVENTS=200;
export type UsagePerson=Omit<UsageVisitor,'sessions'>&{visits:number};

export const daysBack=(now:number,count:number)=>Array.from({length:count},(_,i)=>bangkokDay(now-i*DAY_MS));
const parse=(json:unknown):DaySummary|null=>{if(typeof json!=='string')return null;try{const s=JSON.parse(json) as DaySummary;return s?.v===1||s?.v===2||s?.v===3?s:null}catch{return null}};

/** Adds the day's visitors to its sketches; sets an expiry on the sketches that this made (or changed). */
async function sketch(day:string,events:readonly UsageEvent[]){
 const buckets=[...usageBuckets(events,day)];if(!buckets.length)return;
 const changed=await storePipeline(buckets.map(([b,vs])=>['PFADD',humanKey(day,b),...vs]));
 const exp=buckets.filter((_,i)=>Number(changed[i])===1).map(([b])=>['EXPIRE',humanKey(day,b),HLL_SECONDS]);
 if(exp.length)await storePipeline(exp);
}

/** A finished day's summary, made from its raw events and kept (a day without visits keeps zeros). */
export async function finalizeDay(day:string):Promise<DaySummary>{
 const {events,dropped}=await loadDay(day);
 const sum=daySummary(events,day,dropped);
 await sketch(day,events);
 await storePipeline([['SET',sumKey(day),JSON.stringify(sum),'EX',SUM_SECONDS]]);
 return sum;
}

/** Raw events older than 30 days, gone (also the lists kept 180 days before the launch change): one command. */
export async function sweepOldRaw(now=Date.now()){
 const old=Array.from({length:181-RAW_DAYS},(_,i)=>bangkokDay(now-(RAW_DAYS+1+i)*DAY_MS));
 await storePipeline([['DEL',...old.flatMap(d=>[dayKey(d),droppedKey(d)])]]);
}

/**
 * The usage records' size in the store: the raw events kept (the last 31 days), from each day's summary (its `bytes`,
 * or its event count for older summaries; a day not summarised yet counts its list's length). They are most of what the
 * store holds; Upstash's own size figure was not usable (23 Nov 2026). `known` saves reading summaries already in hand.
 */
export async function storedUsageBytes(now=Date.now(),known:ReadonlyMap<string,DaySummary|null>=new Map()):Promise<number>{
 const days=daysBack(now,RAW_DAYS+1);
 const want=days.filter(d=>!known.has(d));
 const got=want.length?await storePipeline(want.map(d=>['GET',sumKey(d)])):[];
 const all=new Map(known);want.forEach((d,i)=>all.set(d,parse(got[i])));
 // A day not summarised yet: its raw list's length at the usual event size.
 const bare=days.filter(d=>!all.get(d));
 const lens=bare.length?await storePipeline(bare.map(d=>['LLEN',dayKey(d)])):[];
 const fromLists=bare.reduce((n,_,i)=>n+(Number(lens[i])||0)*EVENT_BYTES,0);
 return fromLists+days.reduce((n,d)=>{const s=all.get(d);return n+(s?s.bytes??s.events*EVENT_BYTES:0)},0);
}

export type UsagePageData={range:number;overview:UsageOverview;people:UsagePerson[];peopleTotal:number;
 /** probable bots left out of the visitor list */ peopleBots:number;
 /** the usage records' size in the store (storedUsageBytes) */ usageBytes:number|null;
 /** the oldest event the visitor list was made from */ peopleFrom:number|null};

/** The numbers of the last `range` days (today first), without the visitor list. */
async function rangeOverview(range:number,now:number){
 const days=daysBack(now,range),today=days[0],past=days.slice(1);
 const [stored,todayRaw]=await Promise.all([
  past.length?storePipeline(past.map(d=>['GET',sumKey(d)])):Promise.resolve([] as unknown[]),loadDay(today)]);
 const sums=new Map<string,DaySummary|null>([[today,daySummary(todayRaw.events,today,todayRaw.dropped)]]);
 past.forEach((d,i)=>sums.set(d,parse(stored[i])));
 // Past days not summarised yet: the most recent few, while their raw events are still kept.
 const oldest=bangkokDay(now-RAW_DAYS*DAY_MS);
 // Days summarised before the current version (DaySummary.v) are made again while their raw events are kept.
 const todo=past.filter(d=>sums.get(d)?.v!==3&&d>=oldest);
 const missing:string[]=[];let read=0;
 for(const d of todo){if(read>=CATCH_UP_EVENTS){if(!sums.get(d))missing.push(d);continue}const sum=await finalizeDay(d);sums.set(d,sum);read+=sum.events+sum.dropped}
 // Visitors counted once across the range (sketches); one day needs none.
 let unique:Map<string,number>|null=null;
 if(range>1){
  try{
   await sketch(today,todayRaw.events);
   const names=['all','g:network','g:profile',...new Set([...sums.values()].flatMap(s=>s?.pages.map(p=>'p:'+p.section)??[]))];
   const counts=await storePipeline(names.map(b=>['PFCOUNT',...days.map(d=>d===today||(sums.get(d)?.v??0)>=2?humanKey(d,b):hllKey(d,b))]));
   unique=new Map(names.map((b,i)=>[b,Number(counts[i])||0]));
  }catch{unique=null}
 }
 return {overview:combineDays(days,sums,unique,missing),sums,todayRaw,today,past};
}
/** Back office › Overview: the same numbers as the Usage page, without who the visitors were. */
export const usageOverview=async(range:number,now=Date.now()):Promise<UsageOverview>=>(await rangeOverview(range,now)).overview;

/** Everything the Usage page shows for the last `range` days (today first). */
export async function usagePage(range:number,now=Date.now()):Promise<UsagePageData>{
 const [{overview,sums,todayRaw,today,past},labels]=await Promise.all([rangeOverview(range,now),loadLabels()]);
 // The newest visitors: today's events, then earlier days' newest ones, up to PEOPLE_EVENTS.
 const events:UsageEvent[]=todayRaw.events.slice(0,PEOPLE_EVENTS);const used=[today];
 for(const d of past.slice(0,2)){if(events.length>=PEOPLE_EVENTS)break;const {events:more}=await loadDay(d,PEOPLE_EVENTS-events.length);events.push(...more);used.push(d)}
 const s=summarizeUsage(events,labels,used,{hideBots:true});
 const people:UsagePerson[]=s.visitors.slice(0,PEOPLE_MAX).map(({sessions,...v})=>({...v,visits:sessions.length}));
 const first=events.reduce<number|null>((m,e)=>{const t=e.at??e.t;return m===null||t<m?t:m},null);
 const usageBytes=await storedUsageBytes(now,sums).catch(()=>null);
 return {range,overview,people,peopleTotal:s.visitors.length,peopleBots:s.bots,peopleFrom:first,usageBytes};
}

/** One visitor's visits between two times (at most DETAIL_DAYS days, newest first), for Back office › Usage. */
export async function visitorVisits(visitor:string,first:number,last:number):Promise<UsageVisitor['sessions']>{
 const days:string[]=[];for(let t=last;days.length<DETAIL_DAYS;t-=DAY_MS){const d=bangkokDay(t);if(d<bangkokDay(first))break;days.push(d)}
 const events:UsageEvent[]=[];
 for(const d of days){const {events:list}=await loadDay(d);for(const e of list)if(e.v===visitor)events.push(e)}
 const v=summarizeUsage(events,{},days).visitors[0];
 return (v?.sessions??[]).slice(0,DETAIL_SESSIONS).map(x=>({...x,events:x.events.slice(-SESSION_EVENTS)}));
}
