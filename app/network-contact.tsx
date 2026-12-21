"use client";
/* Contact right on the profile (21 Dec 2026, after the owner's two test stories: a school coach contacting a parent,
   a บอลเดินสาย owner contacting a player): one press shows the phone/LINE in place, no detour through the old หาทีม
   page. Same rule as before: signed-in members only, at most 40 profiles a day, each look noted (/api/seeking/contact). */
import {useState} from 'react';
import {useMemberStatus} from './membership';

type Item={kind:string;label:string;value:string};
const LABEL:Record<string,string>={phone:'โทร',line:'LINE',facebook:'Facebook',instagram:'Instagram',email:'อีเมล',agent:'เอเยนต์'};
function href(kind:string,value:string){const d=value.replace(/[^\d+]/g,'');
 if((kind==='phone'||kind==='guardian')&&d.length>=8)return `tel:${d}`;if(kind==='email'&&value.includes('@'))return `mailto:${value}`;
 if(kind==='line'&&/^[\w.@-]{3,}$/.test(value))return `https://line.me/R/ti/p/~${encodeURIComponent(value.replace(/^@/,''))}`;return /^https?:\/\//.test(value)?value:null}

export function ContactButton({handle,kid}:{handle:string;kid:boolean}){
 const st=useMemberStatus();
 const [items,setItems]=useState<Item[]|null>(null),[err,setErr]=useState<string|null>(null),[busy,setBusy]=useState(false);
 const label=kid?'ติดต่อผู้ปกครอง':'ติดต่อนักเตะ';
 if(st&&!st.email)return <a className="pn-btn w" href={`/api/member/google?next=${encodeURIComponent(`/p/${handle}`)}`}>{label}</a>;
 const open=async()=>{if(items){setItems(null);return}setBusy(true);setErr(null);
  const r=await fetch('/api/seeking/contact',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:handle})}).catch(()=>null);
  const j=r?await r.json().catch(()=>null):null;setBusy(false);
  if(j?.error==='signin'){location.href=`/api/member/google?next=${encodeURIComponent(`/p/${handle}`)}`;return}
  if(j?.ok)setItems(j.items??[]);else setErr(j?.error==='busy'?'วันนี้เปิดดูช่องทางติดต่อครบ 40 คนแล้ว ลองใหม่พรุ่งนี้':j?.error==='gone'?'นักเตะปิดการหาทีมแล้ว':'โหลดไม่สำเร็จ ลองอีกครั้ง')};
 return <><button type="button" className="pn-btn w" onClick={open} disabled={busy} aria-expanded={!!items}>{busy?'กำลังโหลด…':label}</button>
  {items||err?<div className="pn-contact" role="status">{err?<p>{err}</p>:!items!.length?<p>นักเตะยังไม่ได้เปิดช่องทางติดต่อ</p>:
   <ul>{items!.map((c,i)=>{const h=href(c.kind,c.value);return <li key={i}><span>{c.kind==='guardian'?c.label:LABEL[c.kind]??c.kind}</span>{h?<a href={h} target={h.startsWith('http')?'_blank':undefined} rel="noopener noreferrer nofollow">{c.value}</a>:<b>{c.value}</b>}</li>})}</ul>}
   <small>⚠️ ทีมจริงไม่เรียกเก็บเงินค่าคัดตัว ถ้าเจอคนขอเงิน กดรายงานได้</small></div>:null}</>;
}
