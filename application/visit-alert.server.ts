/**
 * A push to the owner's phone when someone opens the demo (owner, 4 Nov 2026: "มีคนมาเปิดตอนไหนผมจะได้รู้").
 * Sent through ntfy (https://ntfy.sh, free, no account): the owner installs the ntfy app, subscribes to a topic of his
 * own and puts that topic in the host's environment as NTFY_TOPIC (never committed). Without it nothing is sent.
 * One push per visit (session), at most every 12 hours for the same visit; the owner's own browser is not counted
 * (it sends no usage events), nor are dev links (countsUsage). The push says who (the label the owner gave that
 * visitor in Back office › Usage, else "new visitor" / "returning visitor"), the first page, device, city and time.
 */
import {describePage,type UsageEvent} from './usage';
import {usageStore} from './usage-store.server';

const SECTION_TH:Record<string,string>={'Home':'หน้าหลัก','Squad':'ทีม','Line Up':'จัดตัวผู้เล่น','Tactical Board':'กระดานแทคติก','Opposition Report':'รายงานคู่แข่ง',
 'Match calendar':'ตารางแข่ง','Match results':'ผลการแข่งขัน','League & Stats':'ลีก & สถิติ','Player search':'ค้นหานักเตะ','Coaches':'โค้ช','Transfers':'ตลาดซื้อขาย',
 'Team page':'หน้าทีม','About':'เกี่ยวกับ','Match report':'รายงานแมตช์'};
const ALERT_SECONDS=12*3600;

export function alertTopic(env:Record<string,string|undefined>=process.env){
 const topic=env.NTFY_TOPIC?.trim();
 return topic&&/^[A-Za-z0-9_-]{6,64}$/.test(topic)?{topic,server:(env.NTFY_SERVER?.trim()||'https://ntfy.sh').replace(/\/$/,'')}:null;
}

async function redis(commands:(string|number)[][]):Promise<unknown[]>{
 const store=usageStore();if(!store)return [];
 const res=await fetch(`${store.url}/pipeline`,{method:'POST',headers:{authorization:`Bearer ${store.token}`,'content-type':'application/json'},body:JSON.stringify(commands),cache:'no-store',signal:AbortSignal.timeout(5000)});
 if(!res.ok)return [];
 return ((await res.json()) as {result?:unknown}[]).map(x=>x.result);
}

/** The text of one push (pure, for tests). */
export function alertText(first:UsageEvent,label:string|null,returning:boolean,origin:string){
 const page=describePage(first.path);
 const where=[SECTION_TH[page.section]??page.section,page.detail].filter(Boolean).join(' · ');
 const device=first.dev?(first.dev.mobile?'มือถือ':'คอม')+(first.dev.browser?` · ${first.dev.browser}`:''):null;
 const time=new Intl.DateTimeFormat('th-TH',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'short',timeZone:'Asia/Bangkok'}).format(new Date(first.at??first.t));
 const who=label??(returning?'ผู้เข้าชมที่เคยมาแล้ว':'ผู้เข้าชมใหม่');
 return {title:`มีคนเปิด Project GM: ${who}`,message:[`เปิดหน้า ${where}`,[device,first.city,time].filter(Boolean).join(' · ')].join('\n'),click:`${origin}/admin/usage?days=1`};
}

/** Called after usage events are saved; never throws (a failed push must not lose the visit). */
export async function alertNewVisits(events:readonly UsageEvent[],origin:string){
 const target=alertTopic();if(!target)return;
 try{
  const firsts=new Map<string,UsageEvent>();
  for(const e of events)if(e.type==='view'&&!firsts.has(e.s))firsts.set(e.s,e);
  for(const first of [...firsts.values()].slice(0,5)){
   const [isNew,label,seen]=await redis([['SET',`gm:alert:s:${first.s}`,'1','NX','EX',ALERT_SECONDS],['HGET','gm:usage:labels',first.v],['SET',`gm:alert:v:${first.v}`,'1','NX','EX',180*86400]]);
   if(isNew!=='OK')continue;
   const text=alertText(first,typeof label==='string'&&label?label:null,seen!=='OK',origin);
   await fetch(target.server,{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(5000),
    body:JSON.stringify({topic:target.topic,title:text.title,message:text.message,click:text.click,tags:['soccer'],priority:4})}).catch(()=>null);
  }
 }catch{/* the visit is already saved */}
}
