"use client";
/* "ติดตาม" (LinkedIn's Follow), players network sprint 3. One copy of whom I follow for the whole tab, loaded
   once; a guest who presses it goes to sign in and comes back. */
import {useEffect,useState,useSyncExternalStore} from 'react';
import {Check,Plus} from 'lucide-react';

let following:Set<string>|null=null,signedIn=false,loading:Promise<void>|null=null;
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(l=>l());
const subscribe=(l:()=>void)=>{listeners.add(l);return()=>{listeners.delete(l)}};
function load(){
 loading??=fetch('/api/network/follow',{cache:'no-store'}).then(r=>r.json()).then(j=>{following=new Set(j.ok?j.following:[]);signedIn=!!j.signedIn;emit()}).catch(()=>{following=new Set();emit()});
 return loading;
}
export function useFollowing(){
 const f=useSyncExternalStore(subscribe,()=>following,()=>null);
 useEffect(()=>{void load()},[]);
 return f;
}

export function FollowButton({handle,compact=false,onChange}:{handle:string;compact?:boolean;onChange?:(on:boolean)=>void}){
 const f=useFollowing();
 const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 if(handle.startsWith('demo-'))return null;
 const on=!!f?.has(handle);
 const press=async()=>{
  if(busy||!f)return;
  if(!signedIn){location.assign(`/api/member/google?next=${encodeURIComponent(location.pathname+location.search)}`);return}
  setBusy(true);setFailed(false);
  try{const r=await fetch('/api/network/follow',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({handle,on:!on})});const j=await r.json().catch(()=>({}));
   if(j.ok){following=new Set(j.following);emit();onChange?.(!on)}else setFailed(true)}
  catch{setFailed(true)}finally{setBusy(false)}
 };
 return <button type="button" className={'nf-follow'+(on?' on':'')+(compact?' compact':'')} aria-pressed={on} disabled={busy||!f} onClick={()=>void press()} title={failed?'ลองใหม่อีกครั้ง':undefined}>
  {on?<Check size={15} aria-hidden/>:<Plus size={15} aria-hidden/>}{on?'ติดตามแล้ว':'ติดตาม'}</button>;
}

/** A follower count that moves when this person presses follow on the same page. */
export function FollowStat({handle,count}:{handle:string;count:number}){
 const f=useFollowing();
 const [base]=useState(()=>count);
 const [startedOn,setStartedOn]=useState<boolean|null>(null);
 useEffect(()=>{if(f&&startedOn===null)setStartedOn(f.has(handle))},[f,handle,startedOn]);
 const now=f?.has(handle)??false;
 const n=Math.max(0,base+(startedOn===null?0:(now?1:0)-(startedOn?1:0)));
 return <span className="pn-followers">ผู้ติดตาม {n.toLocaleString('en-US')} คน</span>;
}
