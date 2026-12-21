"use client";
/* Profile photo on /me (owner 21 Dec 2026): pick a picture, the browser crops it to a centred square and shrinks it to a
   480 px JPEG, then /api/network/photo stores it (Vercel Blob). Until a Blob store is connected the card says so. */
import {useRef,useState} from 'react';
import {Camera,Trash2} from 'lucide-react';
import {initials} from '@/application/players-network';

const ERR:Record<string,string>={storage:'ระบบเก็บรูปยังไม่เปิด ลองใหม่ภายหลัง',size:'รูปใหญ่เกินไป',type:'ใช้ได้เฉพาะไฟล์รูป JPG PNG หรือ WebP',busy:'เปลี่ยนรูปถี่เกินไป ลองใหม่ในอีกสักครู่',signin:'กรุณาเข้าสู่ระบบก่อน',read:'เปิดรูปนี้ไม่ได้ ลองรูปอื่น'};

/** Centre-crop to a square and shrink to 480 px, as JPEG (also drops the camera's location data). */
async function shrink(file:File):Promise<Blob>{
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const side=Math.min(img.naturalWidth,img.naturalHeight),size=Math.min(480,side);
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d');if(!g)throw new Error('canvas');
  g.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);
  return await new Promise<Blob>((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('blob')),'image/jpeg',0.86));
 }finally{URL.revokeObjectURL(url)}
}

export function MePhoto({name,initial,ready,kid}:{name:string;initial:string|null;ready:boolean;kid:boolean}){
 const [photo,setPhoto]=useState(initial),[busy,setBusy]=useState(false),[msg,setMsg]=useState<string|null>(null),[ok,setOk]=useState(false);
 const input=useRef<HTMLInputElement>(null);
 async function send(file:File){
  setBusy(true);setMsg(null);
  try{
   let body:Blob;try{body=await shrink(file)}catch{setOk(false);setMsg(ERR.read);return}
   const r=await fetch('/api/network/photo',{method:'POST',headers:{'content-type':'image/jpeg'},body});
   const j=await r.json().catch(()=>({ok:false,error:'store'}));
   if(j.ok){setPhoto(j.photo);setOk(true);setMsg('เปลี่ยนรูปแล้ว')}else{setOk(false);setMsg(ERR[j.error]??'อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง')}
  }finally{setBusy(false);if(input.current)input.current.value=''}
 }
 async function remove(){
  setBusy(true);setMsg(null);
  try{const j=await fetch('/api/network/photo',{method:'DELETE'}).then(r=>r.json()).catch(()=>({ok:false}));if(j.ok){setPhoto(null);setOk(true);setMsg('ลบรูปแล้ว')}else{setOk(false);setMsg(ERR[j.error]??'ลบไม่สำเร็จ')}}
  finally{setBusy(false)}
 }
 return <div className="me-photo">
  <span className="me-photo-av" aria-hidden>{photo?<img src={photo} alt="" width={96} height={96}/>:initials(name)}</span>
  <div>
   {ready?<>
    <div className="me-two"><button type="button" className="me-btn" disabled={busy} onClick={()=>input.current?.click()}><Camera size={15} aria-hidden/>{busy?'กำลังอัปโหลด…':photo?'เปลี่ยนรูป':'ใส่รูปโปรไฟล์'}</button>
     {photo?<button type="button" className="me-btn ghost" disabled={busy} onClick={remove}><Trash2 size={15} aria-hidden/>ลบรูป</button>:null}</div>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic" hidden onChange={e=>{const f=e.target.files?.[0];if(f)send(f)}}/>
    <p className="me-muted">{kid?'ผู้ปกครองเป็นคนเลือกรูป ใช้รูปน้องเองเท่านั้น':'ใช้รูปตัวเองที่เห็นหน้าชัด'} ทุกคนที่เปิดโปรไฟล์จะเห็นรูปนี้ รูปที่ไม่เหมาะสมจะถูกลบ</p></>
    :<p className="me-muted">ใส่รูปโปรไฟล์ได้เร็วๆ นี้</p>}
   {msg?<p className={'me-note'+(ok?' ok':'')} role="status">{msg}</p>:null}
  </div>
 </div>;
}
