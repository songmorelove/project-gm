/**
 * The morning summary and the 24-month account clean-up (public launch, 1 Dec 2026). Called once a day by the Vercel
 * cron (vercel.json → /api/cron/daily-summary); does its work at most once per Bangkok day however often it is called,
 * so the open route cannot be used to send pushes.
 */
import {bangkokDay,type DaySummary} from './usage';
import {storeMeter} from './usage-store.server';
import {finalizeDay,storedUsageBytes,sweepOldRaw} from './usage-summary.server';
import {listMembers,deleteMember} from './membership-store.server';
import {memberSpace} from './membership';
import {mailWaiting} from './players-network-mail.server';
import {notesOf} from './players-network-social.server';
import {networkConsole} from './players-network-admin.server';
import {alertTopic,redis,summaryText} from './visit-alert.server';

const DAY_MS=86_400_000;
/** Accounts not used for this long are deleted (privacy policy: 24 months). */
export const INACTIVE_MS=730*DAY_MS;
export const inactive=(m:{lastSeen:number;createdAt:number},now:number)=>now-Math.max(m.lastSeen,m.createdAt)>INACTIVE_MS;

/**
 * Yesterday's numbers kept (Back office › Usage reads them after its raw events are gone), raw events older than 30
 * days deleted, accounts unused for 24 months deleted, and yesterday in one push with a warning when the free database
 * is getting full.
 */
export async function dailySummary(origin:string,now=Date.now()):Promise<{sent:boolean;day:string;deleted:number}>{
 const day=bangkokDay(now-DAY_MS);
 // One per host environment, so a call on the dev link never uses up the live site's summary.
 const [first]=await redis([['SET',`gm:summary:${memberSpace()}:${day}`,'1','NX','EX',3*86400]]);
 if(first!=='OK')return {sent:false,day,deleted:0};
 let deleted=0,members=0,newMembers=0;
 try{
  const all=await listMembers();
  for(const m of all){if(inactive(m,now)){await deleteMember(m.id);deleted++}}
  const kept=all.filter(m=>!inactive(m,now));
  members=kept.length;newMembers=kept.filter(m=>bangkokDay(m.createdAt)===day).length;
 }catch{/* no member store: counts stay 0 */}
 let sum:DaySummary|null=null;
 try{sum=await finalizeDay(day)}catch{/* the Usage page makes it later */}
 try{await sweepOldRaw(now)}catch{/* tomorrow */}
 // Emails about interest that had to wait yesterday (players-network-mail.server.ts).
 try{await mailWaiting(notesOf,now)}catch{/* still on the site */}
 const target=alertTopic();
 if(!target||!sum)return {sent:false,day,deleted};
 const meter=await storeMeter(now).catch(()=>null);
 // The store's size: Upstash's own figure when it gives one, else the usage records' (most of what it holds).
 if(meter&&meter.bytes==null)meter.bytes=await storedUsageBytes(now).catch(()=>null);
 // The console as of that day: its "today" is the day in the summary.
 const net=await networkConsole(now-DAY_MS).then(c=>{const g=(id:string)=>c.growth.find(x=>x.id===id)?.today??0;
  return {visitors:sum.groups?.['g:network']??0,players:g('players'),teams:g('teams'),listings:g('listings'),waiting:c.queue.length}}).catch(()=>null);
 try{
  const text=summaryText(day,{visitors:sum.visitors,sessions:sum.sessions,views:sum.views,top:sum.pages.map(p=>({section:p.section,views:p.views})),newMembers,members},origin,meter,net);
  await fetch(target.server,{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(5000),
   body:JSON.stringify({topic:target.topic,title:text.title,message:text.message,click:text.click,tags:['bar_chart'],priority:3})});
  return {sent:true,day,deleted};
 }catch{return {sent:false,day,deleted}}
}
