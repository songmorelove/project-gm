"use client";
import {useState} from 'react';
import {RotateCw,X} from 'lucide-react';
import './tablet-orientation-hint.css';

export function TabletOrientationHint(){
 const [dismissed,setDismissed]=useState(false);
 if(dismissed)return null;
 return <aside className="tablet-orientation-hint" aria-label="Display recommendation">
  <RotateCw size={18} aria-hidden="true"/>
  <span>หมุนจอแนวนอนเพื่อดูสนามและข้อมูลได้เต็มขึ้น <small>ยังใช้งานแนวตั้งได้ตามปกติ</small></span>
  <button type="button" aria-label="Dismiss landscape recommendation" onClick={()=>setDismissed(true)}><X size={18}/></button>
 </aside>;
}
