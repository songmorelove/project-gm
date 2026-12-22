"use client";
/* The switch for email alerts (23 Dec 2026), on แจ้งเตือน and บัญชีของฉัน. Nothing shows while the live site cannot
   send email yet; the emails themselves: application/players-network-mail.server.ts. */
import {useEffect,useState} from 'react';

export function MailSetting(){
 const [st,setSt]=useState<{ready:boolean;on:boolean}|null>(null),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{let live=true;fetch('/api/network/mail',{cache:'no-store'}).then(r=>r.json()).then(j=>{if(live&&j.ok&&j.show)setSt({ready:j.ready,on:j.on})}).catch(()=>{});return()=>{live=false}},[]);
 if(!st)return null;
 const flip=async()=>{setBusy(true);setFailed(false);
  const r=await fetch('/api/network/mail',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({on:!st.on})}).catch(()=>null);
  setBusy(false);if(r?.ok)setSt({...st,on:!st.on});else setFailed(true)};
 return <section className="me-card nm-card"><div><h2 id="nm-h">อีเมลเมื่อมีคนสนใจ</h2>
   <p className="me-muted" id="nm-d">{st.on?'เราส่งไปที่ Gmail ของคุณเมื่อมีคนสนใจโปรไฟล์หรือทีม ไม่บอกชื่อใครในอีเมล':'ปิดอยู่ คุณจะเห็นแจ้งเตือนเมื่อเปิดเว็บเท่านั้น'}</p>
   {st.ready?null:<p className="me-muted">เว็บทดลองนี้ยังไม่ส่งอีเมลจริง</p>}
   {failed?<p className="me-note" role="alert">บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง</p>:null}</div>
  <button type="button" role="switch" className="nm-switch" aria-checked={st.on} aria-labelledby="nm-h" aria-describedby="nm-d" disabled={busy} onClick={()=>void flip()}><i aria-hidden/></button>
 </section>;
}
