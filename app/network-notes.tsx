"use client";
/* แจ้งเตือน (LinkedIn's Notifications), players network sprint 4: who followed me, liked or commented on my posts.
   Opening the page marks them read. The bell's red count comes from useUnread (app/network-frame.tsx). */
import {useEffect,useState} from 'react';
import {Bell,Heart,MessageCircle,UserPlus} from 'lucide-react';
import {loadMemberStatus,useMemberStatus} from './membership';

type Note={id:string;at:number;kind:'follow'|'like'|'comment'|'view';from:string;fromHandle:string|null;post?:string;read?:boolean};
let unread:number|null=null;const subs=new Set<(n:number)=>void>();
export function useUnread(){
 const st=useMemberStatus();const [n,setN]=useState(unread??0);
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 useEffect(()=>{subs.add(setN);return()=>{subs.delete(setN)}},[]);
 useEffect(()=>{if(!st?.email||unread!==null)return;unread=0;
  fetch('/api/network/social',{cache:'no-store'}).then(r=>r.json()).then(j=>{unread=j.ok?j.unread:0;subs.forEach(f=>f(unread!))}).catch(()=>{})},[st?.email]);
 return n;
}
const TEXT={follow:'เริ่มติดตามคุณ',like:'ถูกใจโพสต์ของคุณ',comment:'แสดงความคิดเห็นในโพสต์ของคุณ',view:'ดูโปรไฟล์ของคุณ'};
const ICON={follow:UserPlus,like:Heart,comment:MessageCircle,view:Bell};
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
    <div><p><b>{n.fromHandle?<a href={`/p/${n.fromHandle}`}>{n.from}</a>:n.from}</b> {TEXT[n.kind]}</p><span>{when(n.at)}</span></div>
    {n.post?<a className="ls-btn" href="/feed">ดูโพสต์</a>:n.fromHandle?<a className="ls-btn" href={`/p/${n.fromHandle}`}>ดูโปรไฟล์</a>:null}</li>})}</ul>}
 </section></main>;
}
