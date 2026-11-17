/**
 * The morning summary and the 24-month account clean-up (public launch, 1 Dec 2026). Called once a day by the Vercel
 * cron (vercel.json → /api/cron/daily-summary); does its work at most once per Bangkok day however often it is called,
 * so the open route cannot be used to send pushes.
 */
import {bangkokDay,summarizeUsage} from './usage';
import {loadUsage} from './usage-store.server';
import {listMembers,deleteMember} from './membership-store.server';
import {memberSpace} from './membership';
import {alertTopic,redis,summaryText} from './visit-alert.server';

const DAY_MS=86_400_000;
/** Accounts not used for this long are deleted (privacy policy: 24 months). */
export const INACTIVE_MS=730*DAY_MS;
export const inactive=(m:{lastSeen:number;createdAt:number},now:number)=>now-Math.max(m.lastSeen,m.createdAt)>INACTIVE_MS;

/** Yesterday's visitors, pages and new members in one push, and accounts unused for 24 months deleted. */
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
 const target=alertTopic();
 if(!target)return {sent:false,day,deleted};
 try{
  const {events,labels}=await loadUsage([day]);
  const sum=summarizeUsage(events,labels,[day]);
  const text=summaryText(day,{visitors:sum.visitors.length,sessions:sum.sessions,views:sum.views,top:[...sum.pages].sort((a,b)=>b.views-a.views),newMembers,members},origin);
  await fetch(target.server,{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(5000),
   body:JSON.stringify({topic:target.topic,title:text.title,message:text.message,click:text.click,tags:['bar_chart'],priority:3})});
  return {sent:true,day,deleted};
 }catch{return {sent:false,day,deleted}}
}
