"use client";
/* The account inside the players network (owner 22 Dec 2026: "กดปุ่มนี้ก็ต้องอยู่หน้านี้ก่อนครับ ไม่ต้องลิงค์ไปข้อมูลไทยลีก"):
   the name button in the top bar opens a small menu on the same page, and /me/account holds sign-out and delete.
   The Thai league pages keep their own account page (/member, app/member-account.tsx). */
import {useEffect,useRef,useState} from 'react';
import {ChevronDown,ChevronRight,LogIn,LogOut,Settings,Trash2,UserRound} from 'lucide-react';
import {MailSetting} from './network-mail';
import {forgetData} from './member-account';
import {loadMemberStatus,SignIn,useMemberStatus} from './membership';
import {isNetworkPath} from '@/application/signin-problem';

/** Why a Google sign-in did not finish (?signin=, application/signin-problem.ts). */
const PROBLEM:Record<string,string>={off:'ตอนนี้เว็บนี้ยังเข้าสู่ระบบไม่ได้',setup:'ตอนนี้เว็บนี้ยังเข้าสู่ระบบไม่ได้',cancelled:'ยกเลิกการเข้าสู่ระบบแล้ว',expired:'การเข้าสู่ระบบใช้เวลานานเกินไปหรือเปิดซ้ำ ลองใหม่อีกครั้ง',google:'Google ยังไม่ยืนยันการเข้าสู่ระบบ ลองใหม่อีกครั้ง',store:'บันทึกบัญชีไม่สำเร็จ ลองใหม่ในอีกสักครู่'};

/** Who is signed in. The things kept for the Thai league pages (dream teams, club) are not loaded here. */
function useAccount(){
 const st=useMemberStatus();
 useEffect(()=>{void loadMemberStatus()},[]);
 const free=!!st&&st.enabled&&st.mode==='free';
 return {status:st,free,signedIn:free&&st.state==='member'&&!!st.email};
}

async function signOut(){
 const r=await fetch('/api/member/logout',{method:'POST'}).catch(()=>null);
 if(!r?.ok)return false;
 forgetData();window.location.reload();return true;
}

export function AccountMenu(){
 const {status:st,free,signedIn}=useAccount();
 const [open,setOpen]=useState(false),[failed,setFailed]=useState(false);
 const box=useRef<HTMLSpanElement>(null);
 useEffect(()=>{if(!open)return;
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);box.current?.querySelector('button')?.focus()}};
  const away=(e:PointerEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false)};
  window.addEventListener('keydown',key);window.addEventListener('pointerdown',away);
  return()=>{window.removeEventListener('keydown',key);window.removeEventListener('pointerdown',away)}},[open]);
 if(!st||!free)return null;
 if(!signedIn)return <button type="button" className="na-chip" onClick={()=>window.location.assign(`/api/member/google?next=${encodeURIComponent(location.pathname+location.search)}`)}><LogIn size={15} aria-hidden/><span>เข้าสู่ระบบ</span></button>;
 return <span className="na-box" ref={box}>
  <button type="button" className="na-chip" aria-expanded={open} aria-controls="na-menu" onClick={()=>{setOpen(o=>!o);setFailed(false)}}><UserRound size={15} aria-hidden/><span>{(st.name||st.email||'').split(/[\s@]/)[0]}</span><ChevronDown size={14} aria-hidden/></button>
  {open?<div className="na-menu" id="na-menu">
   <p><b>{st.name||st.email}</b><small>{st.email}</small></p>
   <a href="/me"><UserRound size={18} aria-hidden/>โปรไฟล์ของฉัน</a>
   <a href="/me/account"><Settings size={18} aria-hidden/>จัดการบัญชี</a>
   <button type="button" onClick={()=>void signOut().then(ok=>setFailed(!ok))}><LogOut size={18} aria-hidden/>ออกจากระบบ</button>
   {failed?<p role="alert">ออกจากระบบไม่สำเร็จ ลองใหม่อีกครั้ง</p>:null}
  </div>:null}
 </span>;
}

/** The way to the account page from "ฉัน"; on a phone it is the only one (the top bar has no name button there). */
export function AccountLink(){
 return <a className="me-back" href="/me/account">จัดการบัญชีและออกจากระบบ <ChevronRight size={15} aria-hidden/></a>;
}

export function NetworkAccount({signin,next}:{signin?:string;next?:string}){
 const {status:st,free,signedIn}=useAccount();
 const [asking,setAsking]=useState(false),[busy,setBusy]=useState(false),[note,setNote]=useState(PROBLEM[signin??'']??'');
 const back=next&&isNetworkPath(next)?next:null;
 const remove=async()=>{setBusy(true);setNote('');
  const r=await fetch('/api/member/delete',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({confirm:'delete'})}).catch(()=>null);
  setBusy(false);setAsking(false);
  if(!r?.ok){setNote('ลบบัญชีไม่สำเร็จ ลองใหม่ในอีกสักครู่');return}
  forgetData();await loadMemberStatus(true);setNote('ลบบัญชีและข้อมูลที่เก็บไว้แล้ว')};
 const say=note?<p className="me-note" role="status">{note}</p>:null;
 if(!st)return <main className="me-page"><p className="me-muted">กำลังโหลด…</p></main>;
 if(!free)return <main className="me-page"><section className="me-card"><h1>บัญชีของฉัน</h1><p className="me-muted">ตอนนี้เว็บนี้ยังเข้าสู่ระบบไม่ได้</p></section></main>;
 if(!signedIn)return <main className="me-page"><section className="me-card"><h1>บัญชีของฉัน</h1>{say}<SignIn st={st} next={back??'/me/account'}/><a className="me-back" href={back??'/feed'}>{back&&back!=='/feed'?'กลับไปหน้าเดิม':'กลับไปหน้าแรก'} <ChevronRight size={15} aria-hidden/></a></section></main>;
 return <main className="me-page">
  <section className="me-card"><h1>บัญชีของฉัน</h1><p><b>{st.name||st.email}</b></p><p className="me-muted">เข้าสู่ระบบด้วย Google: {st.email}</p>{say}
   <div className="me-two"><a className="me-btn" href="/me">โปรไฟล์ของฉัน</a><button type="button" className="me-btn ghost" onClick={()=>void signOut().then(ok=>{if(!ok)setNote('ออกจากระบบไม่สำเร็จ ลองใหม่อีกครั้ง')})}><LogOut size={15} aria-hidden/>ออกจากระบบ</button></div></section>
  <MailSetting/>
  <section className="me-card"><h2>ลบบัญชี</h2><p className="me-muted">ลบบัญชี โปรไฟล์นักเตะ และสิ่งที่เก็บไว้ในบัญชีนี้ทันที กู้คืนไม่ได้</p>
   {asking?<div className="me-two" role="alert"><button type="button" className="me-btn" disabled={busy} onClick={()=>void remove()}>{busy?'กำลังลบ…':'ยืนยันลบบัญชี'}</button><button type="button" className="me-btn ghost" disabled={busy} onClick={()=>setAsking(false)}>ไม่ลบ</button></div>
    :<div className="me-two"><button type="button" className="me-btn ghost" onClick={()=>setAsking(true)}><Trash2 size={15} aria-hidden/>ลบบัญชี</button></div>}
   <p className="me-muted"><a href="/privacy">นโยบายความเป็นส่วนตัว</a> · <a href="/terms">ข้อตกลงการใช้งาน</a></p></section>
 </main>;
}
