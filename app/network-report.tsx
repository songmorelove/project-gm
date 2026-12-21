"use client";
/* "รายงานโปรไฟล์นี้" on /p/<handle> (review before promotion, 21 Dec 2026: the page told people to press report, but only
   the old หาทีม page had the button). Same route and same reasons: /api/seeking/report, shown in Back office › Players
   seeking a team. Anyone may report, signed in or not. */
import {useState,type FormEvent} from 'react';
import {Flag} from 'lucide-react';

const KINDS=[['fee','เรียกเก็บค่าคัดตัวหรือค่าดำเนินการ'],['fake','ไม่ใช่นักเตะตัวจริง หรือแอบอ้าง'],['wrong','ข้อมูลหรือรูปไม่ถูกต้อง'],['other','เรื่องอื่น']] as const;
const ERR:Record<string,string>={busy:'วันนี้ส่งรายงานครบ 10 ครั้งแล้ว ลองใหม่พรุ่งนี้',gone:'โปรไฟล์นี้ถูกลบไปแล้ว'};

export function ReportProfile({handle,demo=false}:{handle:string;demo?:boolean}){
 const [open,setOpen]=useState(false),[kind,setKind]=useState<string>('fee'),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[err,setErr]=useState('');
 const send=async(e:FormEvent)=>{e.preventDefault();if(busy)return;setErr('');
  if(demo){setDone(true);return}
  setBusy(true);
  const r=await fetch('/api/seeking/report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:handle,kind,note})}).catch(()=>null);
  const j=r?await r.json().catch(()=>null) as {ok?:boolean;error?:string}|null:null;setBusy(false);
  if(j?.ok)setDone(true);else setErr(ERR[j?.error??'']??'ส่งไม่สำเร็จ ลองอีกครั้ง')};
 if(done)return <p className="pn-report-done" role="status">{demo?'โปรไฟล์ตัวอย่าง: ไม่ได้ส่งรายงานจริง':'ส่งรายงานแล้ว ขอบคุณครับ Project GM จะตรวจโปรไฟล์นี้'}</p>;
 if(!open)return <button type="button" className="pn-report" onClick={()=>setOpen(true)}><Flag size={15} aria-hidden/>รายงานโปรไฟล์นี้</button>;
 return <form className="pn-card pn-reportform" onSubmit={e=>void send(e)}><h2>รายงานโปรไฟล์นี้</h2>
  <label className="me-field"><span>เพราะอะไร</span><select value={kind} onChange={e=>setKind(e.target.value)}>{KINDS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
  <label className="me-field"><span>รายละเอียด (ไม่ใส่ก็ได้)</span><textarea rows={3} maxLength={300} value={note} onChange={e=>setNote(e.target.value)}/></label>
  {err?<p className="pn-err" role="alert">{err}</p>:null}
  <div className="me-two"><button type="submit" className="me-btn" disabled={busy}>{busy?'กำลังส่ง…':'ส่งรายงาน'}</button><button type="button" className="me-btn ghost" onClick={()=>setOpen(false)}>ยกเลิก</button></div></form>;
}
