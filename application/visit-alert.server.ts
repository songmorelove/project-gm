/**
 * A push to the owner's phone when someone opens the demo (owner, 4 Nov 2026: "มีคนมาเปิดตอนไหนผมจะได้รู้").
 * Sent through ntfy (https://ntfy.sh, free, no account): the owner installs the ntfy app, subscribes to a topic of his
 * own and puts that topic in the host's environment as NTFY_TOPIC (never committed). Without it nothing is sent.
 * One push per visit (session), at most every 12 hours for the same visit; the owner's own browser is not counted
 * (it sends no usage events), nor are dev links (countsUsage). The push says who (the label the owner gave that
 * visitor in Back office › Usage, else "new visitor" / "returning visitor"), the first page, device, city and time.
 */
import {QUOTA_WARN,bangkokDay,describePage,quotaShare,type UsageEvent} from './usage';
import {loadLabels,storePipeline} from './usage-store.server';

const SECTION_TH:Record<string,string>={'Players feed':'ฟีดเว็บหาทีม','Find players':'หานักเตะ','Player profile page':'โปรไฟล์นักเตะ','Trials and openings':'หาทีม','Opening page':'ประกาศหานักเตะ','All team pages':'รวมหน้าทีม','Create a team page':'สร้างหน้าทีม',
 'Team page (network)':'หน้าทีม (เว็บหาทีม)','Profile form':'ฟอร์มลงโปรไฟล์','My profile':'โปรไฟล์ฉัน','Notifications':'แจ้งเตือน','Thailand national team':'ทีมชาติไทย',
 'Home':'หน้าหลัก','Squad':'ทีม','Line Up':'จัดตัวผู้เล่น','Tactical Board':'กระดานแทคติก','Opposition Report':'รายงานคู่แข่ง',
 'Match calendar':'ตารางแข่ง','Match results':'ผลการแข่งขัน','League & Stats':'ลีก & สถิติ','Player search':'ค้นหานักเตะ','Coaches':'โค้ช','Transfers':'ตลาดซื้อขาย',
 'Team page':'หน้าทีม','About':'เกี่ยวกับ','Match report':'รายงานแมตช์','Schools 7-a-side':'บอล 7 สี','Dream team':'ทีมในฝัน','Privacy policy':'นโยบายความเป็นส่วนตัว','Terms of use':'ข้อตกลงการใช้งาน','Account':'บัญชีของฉัน'};
const ALERT_SECONDS=12*3600;

export function alertTopic(env:Record<string,string|undefined>=process.env){
 const topic=env.NTFY_TOPIC?.trim();
 return topic&&/^[A-Za-z0-9_-]{6,64}$/.test(topic)?{topic,server:(env.NTFY_SERVER?.trim()||'https://ntfy.sh').replace(/\/$/,'')}:null;
}

// The usage store (or, on a laptop, its in-memory stand-in); nothing when neither is there.
export async function redis(commands:(string|number)[][]):Promise<unknown[]>{
 try{return await storePipeline(commands)}catch{return []}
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

/**
 * Public launch (1 Dec 2026): a push for every visit would never stop once the site is shared. So: a visitor the
 * owner named (or who came through a personal link) always gives a push; anyone else does only for the first
 * DAILY_PUSHES new visits of the Bangkok day, and the last of those says so. Everything is in the daily summary
 * (dailySummary below) the next morning.
 */
export const DAILY_PUSHES=20;
export function shouldPush(named:boolean,todayCount:number){return named||todayCount<=DAILY_PUSHES}

/** The owner's names for visitors, read at most every five minutes by each running copy of the server. */
let names:{at:number;labels:Record<string,string>}|null=null;
async function labelOf(visitor:string,now:number){
 if(!names||now-names.at>5*60_000)names={at:now,labels:await loadLabels().catch(()=>names?.labels??{})};
 return names.labels[visitor]??null;
}
/** The day whose pushes for unnamed visitors are used up, so later visits need no count. */
let full='';

/** Called after usage events are saved; never throws (a failed push must not lose the visit). */
export async function alertNewVisits(events:readonly UsageEvent[],origin:string){
 const target=alertTopic();if(!target)return;
 try{
  const firsts=new Map<string,UsageEvent>();
  for(const e of events)if(e.type==='view'&&!firsts.has(e.s))firsts.set(e.s,e);
  for(const first of [...firsts.values()].slice(0,5)){
   // Nothing is read for a visit that gets no push once this server knows the day's 20 are used up.
   const now=Date.now(),today=bangkokDay(now),label=await labelOf(first.v,now),named=!!label;
   if(!named&&full===today)continue;
   let count=0;
   if(!named){const day=`gm:alert:day:${today}`;const [n]=await redis([['INCR',day]]);count=Number(n)||0;if(count===1)await redis([['EXPIRE',day,2*86400]]);if(count>=DAILY_PUSHES)full=today}
   if(!shouldPush(named,count))continue;
   // A returning browser is remembered 30 days, like the raw visit records (privacy policy).
   const [isNew,seen]=await redis([['SET',`gm:alert:s:${first.s}`,'1','NX','EX',ALERT_SECONDS],['SET',`gm:alert:v:${first.v}`,'1','NX','EX',30*86400]]);
   if(isNew!=='OK')continue;
   const text=alertText(first,label,seen!=='OK',origin);
   if(!named&&count===DAILY_PUSHES)text.message+=`\nครบ ${DAILY_PUSHES} คนของวันนี้แล้ว คนต่อไปดูในสรุปพรุ่งนี้เช้า`;
   await fetch(target.server,{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(5000),
    body:JSON.stringify({topic:target.topic,title:text.title,message:text.message,click:text.click,tags:['soccer'],priority:4})}).catch(()=>null);
  }
 }catch{/* the visit is already saved */}
}


/** The players network in the morning summary (22 Dec 2026): what was new that day, and what waits for the owner now. */
export type NetworkDay={visitors:number;players:number;teams:number;listings:number;waiting:number};
/** The morning summary's text (pure, for tests). */
export function summaryText(day:string,s:{visitors:number;sessions:number;views:number;top:{section:string;views:number}[];newMembers:number;members:number},origin:string,quota?:{commands:number|null;bytes:number|null}|null,net?:NetworkDay|null){
 const top=s.top.slice(0,3).map(x=>`${SECTION_TH[x.section]??x.section} ${x.views}`).join(' · ');
 const d=new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',timeZone:'Asia/Bangkok'}).format(new Date(`${day}T12:00:00+07:00`));
 // Public launch (23 Nov 2026): a line when the free database is getting full, so it never surprises the owner.
 const q=quota?quotaShare(quota):null;
 const warn=q&&((q.commands??0)>=QUOTA_WARN||(q.bytes??0)>=QUOTA_WARN)?`เตือน: ฐานข้อมูลฟรี (Upstash) ใช้คำสั่งเดือนนี้ไป ${q.commands??'—'}% · พื้นที่ ${q.bytes??'—'}%`:null;
 return {title:`สรุป Project GM ${d}: ${s.visitors} คน`,
  message:[`ผู้เข้าชม ${s.visitors} คน · ${s.sessions} ครั้ง · เปิด ${s.views} หน้า`,top?`หน้ายอดนิยม: ${top}`:null,`สมาชิกใหม่ ${s.newMembers} คน (รวม ${s.members})`,
   net?`เว็บหาทีม: คนเข้า ${net.visitors} · โปรไฟล์ใหม่ ${net.players} · ทีมใหม่ ${net.teams} · ประกาศใหม่ ${net.listings}`:null,net?.waiting?`รอจัดการ ${net.waiting} รายการในหลังบ้าน`:null,warn].filter(Boolean).join('\n'),
  click:`${origin}/admin/usage?days=1`};
}

