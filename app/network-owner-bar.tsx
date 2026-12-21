"use client";
/* On a profile page, its owner sees "แก้โปรไฟล์" (LinkedIn's pencil). Asked only when someone is signed in. */
import {useEffect,useState} from 'react';
import {Pencil} from 'lucide-react';
import {loadMemberStatus,useMemberStatus} from './membership';

export function OwnerBar({handle}:{handle:string}){
 const st=useMemberStatus();
 const [mine,setMine]=useState(false);
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 useEffect(()=>{if(!st?.email)return;let live=true;
  fetch('/api/network/profile',{cache:'no-store'}).then(r=>r.json()).then(j=>{if(live)setMine(!!j.ok&&j.core?.id===handle)}).catch(()=>{});
  return()=>{live=false}},[st?.email,handle]);
 if(!mine)return null;
 return <div className="pn-owner"><span>นี่คือโปรไฟล์ของคุณ</span><a href="/me"><Pencil size={15} aria-hidden/>แก้โปรไฟล์</a></div>;
}
