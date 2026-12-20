"use client";
/* The feed's buttons (players network sprint 4): write a post, like, comment, share, report, delete. LinkedIn's
   row under each post: ถูกใจ · ความคิดเห็น · แชร์. A child's post shows no comment box. */
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Flag,MessageCircle,Send,Share2,ThumbsUp,Trash2,Film} from 'lucide-react';
import type {PublicComment} from '@/application/players-network';
import {useMemberStatus} from './membership';

const ERR:Record<string,string>={signin:'เข้าสู่ระบบก่อน',profile:'สร้างโปรไฟล์ก่อนจึงจะโพสต์ได้',empty:'ยังไม่ได้พิมพ์อะไร',busy:'ทำถี่เกินไป ลองใหม่อีกสักครู่',banned:'บัญชีนี้โพสต์ไม่ได้',minor:'โพสต์ของน้องปิดความคิดเห็นไว้',full:'ความคิดเห็นเต็มแล้ว',gone:'โพสต์นี้ไม่มีแล้ว',store:'ทำไม่สำเร็จ ลองใหม่อีกครั้ง'};
async function act(body:Record<string,unknown>){
 const r=await fetch('/api/network/social',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).catch(()=>null);
 const j=await r?.json().catch(()=>null);return j??{ok:false,error:'store'};
}
const signIn=()=>location.assign(`/api/member/google?next=${encodeURIComponent(location.pathname+location.search)}`);

export function Composer({hasProfile}:{hasProfile:boolean|null}){
 const st=useMemberStatus(),router=useRouter();
 const [open,setOpen]=useState(false),[body,setBody]=useState(''),[clip,setClip]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const signedIn=!!st?.email;
 if(!open)return <div className="pn-compose"><button type="button" className="pn-in" onClick={()=>{if(!signedIn){signIn();return}if(hasProfile===false){location.assign('/me');return}setOpen(true)}}>แชร์ผลงาน คลิป หรือข่าวของคุณ…</button>
  <div><button type="button" onClick={()=>signedIn?setOpen(true):signIn()}><Film size={15} aria-hidden/>คลิป</button><a href="/me">● เปิดหาทีม</a><a href="/me">ผลงาน</a></div></div>;
 const post=async()=>{if(busy)return;setBusy(true);setErr('');
  const j=await act({action:'post',body,clipUrl:clip});setBusy(false);
  if(j.ok){setBody('');setClip('');setOpen(false);router.refresh()}else setErr(ERR[j.error]??ERR.store)};
 return <div className="pn-compose pn-compose-open">
  <textarea value={body} maxLength={600} rows={4} placeholder="เล่าผลงาน การซ้อม หรือข่าวของคุณ…" onChange={e=>setBody(e.target.value)} autoFocus/>
  <input type="url" value={clip} maxLength={300} placeholder="ลิงก์คลิป YouTube, TikTok หรือ Facebook (ถ้ามี)" onChange={e=>setClip(e.target.value)}/>
  {err?<p className="pn-err" role="alert">{err}</p>:null}
  <div className="pn-compose-acts"><span>{body.length}/600</span><button type="button" className="ghost" onClick={()=>setOpen(false)} disabled={busy}>ยกเลิก</button><button type="button" onClick={()=>void post()} disabled={busy||(!body.trim()&&!clip.trim())}>{busy?'กำลังโพสต์…':'โพสต์'}</button></div>
  <p className="pn-muted">โพสต์ทุกคนเห็นได้ ห้ามลงเบอร์โทรหรือข้อมูลส่วนตัวของเด็ก</p>
 </div>;
}

export function PostActions({id,likes,liked,comments,commentsOff,mine,shareUrl}:{id:string;likes:number;liked:boolean;comments:PublicComment[];commentsOff:boolean;mine:boolean;shareUrl:string}){
 const st=useMemberStatus(),router=useRouter();
 const [n,setN]=useState(likes),[on,setOn]=useState(liked),[list,setList]=useState(comments),[show,setShow]=useState(false),[text,setText]=useState(''),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 const need=()=>{if(st?.email)return false;signIn();return true};
 const like=async()=>{if(busy||need())return;setBusy(true);const next=!on;setOn(next);setN(x=>x+(next?1:-1));
  const j=await act({action:'like',post:id,on:next});setBusy(false);if(j.ok){setN(j.likes);setOn(j.liked)}else{setOn(!next);setN(x=>x-(next?1:-1));setNote(ERR[j.error]??ERR.store)}};
 const comment=async()=>{if(busy||need()||!text.trim())return;setBusy(true);setNote('');const j=await act({action:'comment',post:id,body:text});setBusy(false);
  if(j.ok){setList(j.comments);setText('')}else setNote(ERR[j.error]??ERR.store)};
 const uncomment=async(cid:string)=>{if(busy)return;setBusy(true);const j=await act({action:'uncomment',post:id,comment:cid});setBusy(false);if(j.ok)setList(j.comments);else setNote(ERR[j.error]??ERR.store)};
 const report=async(cid?:string)=>{if(need())return;const reason=window.prompt('รายงานเพราะอะไร (เช่น หลอกเก็บเงิน, ข้อมูลเด็ก, คำหยาบ)');if(reason===null)return;
  const j=await act({action:'report',post:id,comment:cid,reason});setNote(j.ok?'ส่งรายงานแล้ว ขอบคุณครับ':ERR[j.error]??ERR.store)};
 const remove=async()=>{if(!window.confirm('ลบโพสต์นี้?'))return;const j=await act({action:'delete',post:id});if(j.ok)router.refresh();else setNote(ERR[j.error]??ERR.store)};
 const share=async()=>{try{if(navigator.share){await navigator.share({url:shareUrl});return}await navigator.clipboard.writeText(shareUrl);setNote('คัดลอกลิงก์แล้ว')}catch{/* closed */}};
 return <>
  {n||list.length?<div className="pn-counts">{n?<span>👍 {n}</span>:<span/>}{list.length?<button type="button" onClick={()=>setShow(true)}>{list.length} ความคิดเห็น</button>:null}</div>:null}
  <footer className="pn-acts2">
   <button type="button" aria-pressed={on} className={on?'on':''} onClick={()=>void like()}><ThumbsUp size={17} aria-hidden/>ถูกใจ</button>
   {commentsOff?<span className="off" title="โพสต์ของน้องปิดความคิดเห็นไว้"><MessageCircle size={17} aria-hidden/>ปิดคอมเมนต์</span>:<button type="button" onClick={()=>setShow(s=>!s)}><MessageCircle size={17} aria-hidden/>ความคิดเห็น</button>}
   <button type="button" onClick={()=>void share()}><Share2 size={17} aria-hidden/>แชร์</button>
   {mine?<button type="button" onClick={()=>void remove()} title="ลบโพสต์"><Trash2 size={17} aria-hidden/><span className="sr-only">ลบ</span></button>
    :<button type="button" onClick={()=>void report()} title="รายงานโพสต์"><Flag size={16} aria-hidden/><span className="sr-only">รายงาน</span></button>}
  </footer>
  {note?<p className="pn-err" role="status">{note}</p>:null}
  {show&&!commentsOff?<div className="pn-comments">
   <div className="pn-cbox"><input value={text} maxLength={300} placeholder={st?.email?'เขียนความคิดเห็น…':'เข้าสู่ระบบเพื่อแสดงความคิดเห็น'} onFocus={()=>need()} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void comment()}}}/><button type="button" onClick={()=>void comment()} disabled={busy||!text.trim()} aria-label="ส่ง"><Send size={16} aria-hidden/></button></div>
   {list.map(c=><div key={c.id} className="pn-c"><b>{c.handle?<a href={`/p/${c.handle}`}>{c.name}</a>:c.name}</b><p>{c.body}</p>
    <span>{c.mine?<button type="button" onClick={()=>void uncomment(c.id)}>ลบ</button>:mine?<button type="button" onClick={()=>void uncomment(c.id)}>ลบออกจากโพสต์ฉัน</button>:<button type="button" onClick={()=>void report(c.id)}>รายงาน</button>}</span></div>)}
  </div>:null}
 </>;
}
