"use client";
/**
 * Anonymous usage tracking for the back office (27 Oct, owner). Sends, in small batches: each page or section opened,
 * each button / tab / link pressed (its visible label only — never anything typed), and how long a page stayed open.
 * A random id kept in this browser tells visitors apart; a session ends after 30 idle minutes. A browser can be left
 * out (the owner's own) from the back office: localStorage 'gm-no-track' = '1'.
 */
import {useEffect} from 'react';
import {BOT_UA,keyPath,type UsageDevice} from '@/application/usage';

type Ev={t:number;type:'view'|'click'|'leave';v:string;s:string;path:string;label?:string;dur?:number;dev?:UsageDevice};
const IDLE=30*60000;
let started=false;

const rid=()=>(typeof crypto!=='undefined'&&'randomUUID' in crypto?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now().toString(36)).slice(0,36);
function store(kind:'local'|'session',key:string,make?:()=>string):string|null{
 try{const s=kind==='local'?localStorage:sessionStorage;let v=s.getItem(key);if(!v&&make){v=make();s.setItem(key,v)}return v}catch{return make?make():null}
}
function device():UsageDevice{
 const ua=navigator.userAgent;
 const browser=/Edg\//.test(ua)?'Edge':/LINE\//.test(ua)?'LINE':/FBAN|FBAV/.test(ua)?'Facebook':/CriOS|Chrome\//.test(ua)?'Chrome':/FxiOS|Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Other';
 const os=/iPhone|iPad|iPod/.test(ua)?'iOS':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Mac OS X/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'Other';
 return {mobile:/Mobi|Android|iPhone/.test(ua)||innerWidth<760,width:innerWidth,browser,os,lang:(document.documentElement.lang||navigator.language||'').slice(0,5)};
}
/** The visible name of what was pressed: its aria-label, else its text, short. */
function labelOf(el:Element):string{
 const aria=el.getAttribute('aria-label')||el.getAttribute('title');
 const raw=(el as HTMLElement).innerText??el.textContent??'';
 const text=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean).join(' · ').replace(/\s+/g,' ');
 return (text&&text.length<=48?text:aria||text).slice(0,60);
}

export function UsageTracker(){
 useEffect(()=>{
  if(started)return;started=true;
  if(store('local','gm-no-track')==='1'||/^\/admin/.test(location.pathname))return;
  // Automated browsers are not people (6 Dec 2026): the host's checks after each update, crawlers, test scripts.
  if(navigator.webdriver||BOT_UA.test(navigator.userAgent))return;
  const v=store('local','gm-vid',rid)!;
  const session=()=>{const now=Date.now(),last=Number(store('session','gm-slast')||0);let s=store('session','gm-sid');
   if(!s||now-last>IDLE){s=rid();fresh=true;try{sessionStorage.setItem('gm-sid',s)}catch{}}try{sessionStorage.setItem('gm-slast',String(now))}catch{}return s};
  // fresh: this batch starts a visit (the server checks for a new-visit push only then; public launch, 1 Dec 2026).
  // Later events wait up to a minute (or 30 events, or the tab being hidden or closed): fewer store writes per visit.
  const queue:Ev[]=[];let fresh=false,sentDevice=false,current='',since=Date.now(),timer:ReturnType<typeof setTimeout>|null=null;
  const send=(beacon:boolean)=>{if(!queue.length)return;const body=JSON.stringify({events:queue.splice(0,60),...(fresh?{fresh:true}:{})});fresh=false;
   try{if(beacon&&navigator.sendBeacon?.('/api/track',new Blob([body],{type:'application/json'})))return;
    void fetch('/api/track',{method:'POST',body,headers:{'content-type':'application/json'},keepalive:true}).catch(()=>{})}catch{/* never break the page */}};
  const push=(e:Omit<Ev,'t'|'v'|'s'>)=>{const ev:Ev={...e,t:Date.now(),v,s:session()};if(!sentDevice){ev.dev=device();sentDevice=true}queue.push(ev);
   if(queue.length>=30)send(false);else if(!timer)timer=setTimeout(()=>{timer=null;send(false)},fresh?3000:60000)};
  const leave=()=>{if(current){const dur=(Date.now()-since)/1000;if(dur>=1)push({type:'leave',path:current,dur})}};
  const look=()=>{const p=keyPath(location.href);if(p===current||/^\/admin/.test(location.pathname))return;leave();current=p;since=Date.now();push({type:'view',path:p})};
  const onClick=(e:MouseEvent)=>{const el=(e.target as Element|null)?.closest?.('button,a[href],[role=tab],[role=link],[role=button],summary');if(!el)return;
   const label=labelOf(el);if(label)push({type:'click',path:keyPath(location.href),label});setTimeout(look,60)};
  const onChange=(e:Event)=>{const el=e.target as HTMLSelectElement;if(el?.tagName!=='SELECT')return;
   const name=el.getAttribute('aria-label')||'';const opt=el.selectedOptions?.[0]?.textContent?.trim()||'';push({type:'click',path:keyPath(location.href),label:(name?name+': ':'')+opt})};
  const onHide=()=>{if(document.visibilityState==='hidden'){leave();current='';send(true)}else look()};
  look();
  addEventListener('popstate',look);addEventListener('hashchange',look);addEventListener('gm-navigation',look);
  document.addEventListener('click',onClick,true);document.addEventListener('change',onChange,true);
  document.addEventListener('visibilitychange',onHide);addEventListener('pagehide',()=>{leave();send(true)});
 },[]);
 return null;
}
