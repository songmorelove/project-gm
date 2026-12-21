"use client";
/* The link in a box with a copy button (/open-browser). Built-in browsers may refuse the clipboard: then the text is selected. */
import {useRef,useState} from 'react';
import {Copy} from 'lucide-react';

export function CopyLink({url}:{url:string}){
 const box=useRef<HTMLInputElement>(null),[note,setNote]=useState('');
 const copy=async()=>{
  try{await navigator.clipboard.writeText(url);setNote('คัดลอกแล้ว')}
  catch{const b=box.current;b?.focus();b?.setSelectionRange(0,url.length);let ok=false;try{ok=document.execCommand('copy')}catch{/* not allowed */}setNote(ok?'คัดลอกแล้ว':'กดค้างที่ลิงก์แล้วเลือกคัดลอก')}
 };
 return <div className="ob-copy"><input ref={box} readOnly value={url} aria-label="ลิงก์" onFocus={e=>e.currentTarget.select()}/><button type="button" className="me-btn ghost" onClick={()=>void copy()}><Copy size={15} aria-hidden/>คัดลอก</button>{note?<p className="me-muted" role="status">{note}</p>:null}</div>;
}
