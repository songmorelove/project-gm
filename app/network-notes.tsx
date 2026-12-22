"use client";
/* แจ้งเตือน (LinkedIn's Notifications), players network sprint 4: who followed me, liked or commented on my posts.
   Opening the page marks them read. The bell's red count comes from useUnread (app/network-frame.tsx). */
import {useEffect,useState} from 'react';
import {BadgeCheck,Bell,Hand,Heart,KeyRound,MessageCircle,Phone,ShieldCheck,UserPlus,Users} from 'lucide-react';
import {MailSetting} from './network-mail';
import {loadMemberStatus,useMemberStatus} from './membership';

type Kind='follow'|'like'|'comment'|'view'|'interest'|'ask'|'ask-ok'|'ask-no'|'roster'|'roster-ok'|'admin'|'contact'|'verified'|'verify-no';
type Note={id:string;at:number;kind:Kind;from:string;fromHandle:string|null;post?:string;link?:string;detail?:string;read?:boolean};
let unread:number|null=null;const subs=new Set<(n:number)=>void>();
export function useUnread(){
 const st=useMemberStatus();const [n,setN]=useState(unread??0);
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 useEffect(()=>{subs.add(setN);return()=>{subs.delete(setN)}},[]);
 useEffect(()=>{if(!st?.email||unread!==null)return;unread=0;
  fetch('/api/network/social',{cache:'no-store'}).then(r=>r.json()).then(j=>{unread=j.ok?j.unread:0;subs.forEach(f=>f(unread!))}).catch(()=>{})},[st?.email]);
 return n;
}
const TEXT:Record<Kind,string>={follow:'เริ่มติดตามคุณ',like:'ถูกใจโพสต์ของคุณ',comment:'แสดงความคิดเห็นในโพสต์ของคุณ',view:'ดูโปรไฟล์ของคุณ',
 interest:'กดสนใจประกาศของทีมคุณ',ask:'ขอติดต่อเรื่องลูกของคุณ รอคุณอนุมัติ','ask-ok':'อนุมัติให้คุณติดต่อแล้ว','ask-no':'ยังไม่อนุมัติคำขอติดต่อ',
 roster:'ขอขึ้นรายชื่อนักเตะในทีม','roster-ok':'ยืนยันว่าคุณเล่นให้ทีมแล้ว',admin:'เข้าร่วมเป็นแอดมินทีม',contact:'เปิดดูช่องทางติดต่อของคุณ',verified:'ได้รับการยืนยัน (ติ๊กฟ้า) แล้ว','verify-no':'ยังไม่ได้ติ๊กฟ้า'};
const ICON:Record<Kind,typeof Bell>={follow:UserPlus,like:Heart,comment:MessageCircle,view:Bell,interest:Hand,ask:KeyRound,'ask-ok':ShieldCheck,'ask-no':KeyRound,roster:Users,'roster-ok':Users,admin:Users,contact:Phone,verified:BadgeCheck,'verify-no':BadgeCheck};
const LINK_LABEL:Partial<Record<Kind,string>>={interest:'ดูคนสนใจ',ask:'ตอบคำขอ','ask-ok':'ดูช่องทางติดต่อ',roster:'อนุมัติ',admin:'ดูทีม','roster-ok':'ดูทีม',contact:'ดูโปรไฟล์',verified:'ดูทีม','verify-no':'ดูทีม'};
const when=(ms:number)=>new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}).format(ms);

export function NotesPage(){
 const st=useMemberStatus();
 const [notes,setNotes]=useState<Note[]|null>(null);
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 useEffect(()=>{if(!st)return;if(!st.email){setNotes([]);return}
  fetch('/api/network/social',{cache:'no-store'}).then(r=>r.json()).then(j=>{setNotes(j.ok?j.notes:[]);
   if(j.ok&&j.unread){void fetch('/api/network/social',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'read'})});unread=0;subs.forEach(f=>f(0))}}).catch(()=>setNotes([]))},[st]);
 return <main className="me-page"><section className="ls-card nt-card" aria-labelledby="nt-h"><h1 id="nt-h">แจ้งเตือน</h1>
  {!st||notes===null?<p className="ls-empty">กำลังโหลด…</p>
   :!st.email?<div className="ls-empty"><p>เข้าสู่ระบบเพื่อดูว่าใครติดตามคุณ ถูกใจ หรือแสดงความคิดเห็นในโพสต์ของคุณ</p><a className="me-btn" href="/api/member/google?next=%2Fnotifications">เข้าสู่ระบบด้วย Google</a></div>
   :!notes.length?<p className="ls-empty">ยังไม่มีแจ้งเตือน เมื่อมีคนติดตามหรือตอบโพสต์ของคุณจะขึ้นที่นี่</p>
   :<ul className="nt-list">{notes.map(n=>{const I=ICON[n.kind];return <li key={n.id} className={n.read?'':'new'}><span className="nt-ic"><I size={18} aria-hidden/></span>
    <div><p><b>{n.fromHandle&&n.kind!=='ask-ok'&&n.kind!=='ask-no'?<a href={`/p/${n.fromHandle}`}>{n.from}</a>:n.from}</b> {TEXT[n.kind]??''}</p>{n.detail?<p className="nt-detail">{n.kind==='ask'?`“${n.detail}”`:n.detail}</p>:null}<span>{when(n.at)}</span></div>
    {n.link?<a className="ls-btn" href={n.link}>{LINK_LABEL[n.kind]??'ดู'}</a>:n.post?<a className="ls-btn" href="/feed">ดูโพสต์</a>:n.fromHandle?<a className="ls-btn" href={`/p/${n.fromHandle}`}>ดูโปรไฟล์</a>:null}</li>})}</ul>}
 </section>{st?.email?<MailSetting/>:null}</main>;
}
