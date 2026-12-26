"use client";
/* Players network chrome, LinkedIn as the model (owner 20 Dec 2026: "ต้นแบบคือ LinkedIn ทั้งคอมและมือถือ"; roadmap
   https://claude.ai/artifact/T6D2SXEfsvzbTJjGc8vWvg, mockup design-directions/player-profiles/desktop-linkedin-layout.jpg).
   Desktop: one white top bar (mark, search, icon nav with labels under, "ข้อมูลไทยลีก" at the end). Phone: a slim top
   bar (mark, search, account) and a 5-button bottom bar. The Thai league data pages keep their own shell
   (club-workspace.tsx); this one has no club picker. Thai first; English comes with phase 1. */
/* eslint-disable @next/next/no-html-link-for-pages */
import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {ThemeProvider} from 'next-themes';
import {Bell,Home,UsersRound,UserRound,Search,Trophy,Shield,Plus,PenLine,Megaphone} from 'lucide-react';
import {LocaleProvider} from './i18n';
import {UsageTracker} from './usage-tracker';
import {AccountMenu} from './network-account';
import {SiteFooter} from './legal-page';
import {FeedbackButton,FeedbackDialog} from './feedback';
import {useUnread} from './network-notes';
import {PublicFootballProvider} from './public-football-context';
import {FootballDataProvider} from './football-data';
import {SimBar} from './network-sim-bar';

type Item={href:string;label:string;icon:typeof Home;match:(p:string)=>boolean;soon?:boolean;short?:string};
const ITEMS:Item[]=[
 {href:'/feed',label:'หน้าแรก',icon:Home,match:p=>p==='/feed'||p==='/'},
 {href:'/people',label:'หานักเตะ',icon:UsersRound,match:p=>p.startsWith('/people')||p.startsWith('/network')||p.startsWith('/players-seeking')||p.startsWith('/p/')},
 {href:'/jobs',label:'หาทีม',icon:Shield,match:p=>p.startsWith('/jobs')||p.startsWith('/teams')||p.startsWith('/o/')},
 {href:'/notifications',label:'แจ้งเตือน',icon:Bell,match:p=>p.startsWith('/notifications')},
 {href:'/me',label:'โปรไฟล์ฉัน',short:'ฉัน',icon:UserRound,match:p=>p.startsWith('/me')||p.startsWith('/find-team')},
];
const DATA:Item={href:'/home',label:'ข้อมูลไทยลีก',short:'ไทยลีก',icon:Trophy,match:()=>false};

function NavLink({it,path,bar}:{it:Item;path:string;bar?:boolean}){
 const Icon=it.icon,active=it.match(path);
 if(it.soon)return <span className="nf-item soon" title={`${it.label} (เร็วๆ นี้)`} aria-disabled="true"><Icon size={bar?22:20} aria-hidden/><span>{bar?it.short??it.label:it.label}</span></span>;
 return <a className={'nf-item'+(active?' on':'')} href={it.href} aria-current={active?'page':undefined}><span className="nf-ic"><Icon size={bar?22:20} aria-hidden/>{it.href==='/notifications'?<Badge/>:null}</span><span>{bar?it.short??it.label:it.label}</span></a>;
}

function Badge(){const n=useUnread();return n?<b className="nf-badge" aria-label={`${n} แจ้งเตือนใหม่`}>{n>9?'9+':n}</b>:null}

/** Phone: the one button for everything a person can put on the site (UX refresh, 22 Dec 2026). */
function AddMenu(){
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(!open)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[open]);
 return <><button type="button" className="nf-add" aria-expanded={open} aria-controls="nf-sheet" onClick={()=>setOpen(o=>!o)}><i><Plus size={24} aria-hidden/></i><span>ลงฟรี</span></button>
  {open?<><button type="button" className="nf-shade" aria-label="ปิดเมนู" onClick={()=>setOpen(false)}/>
   <div className="nf-sheet" id="nf-sheet">
    <a href="/me"><UserRound size={22} aria-hidden/><span><b>โปรไฟล์นักเตะ</b><small>ให้ทีมและโค้ชค้นเจอคุณหรือลูกของคุณ</small></span></a>
    <a href="/o/new"><Megaphone size={22} aria-hidden/><span><b>หน้าทีมและประกาศหานักเตะ</b><small>คัดตัว รับเข้าทีม หรือหาผู้เล่นเสริม</small></span></a>
    <a href="/feed#compose" onClick={()=>setOpen(false)}><PenLine size={22} aria-hidden/><span><b>โพสต์</b><small>แชร์ผลงาน คลิป หรือข่าวของคุณ</small></span></a>
   </div></>:null}</>;
}

function SearchBox(){
 // Searches หานักเตะ (/people); that page offers the same words among the teams.
 return <form className="nf-search" action="/people" role="search"><Search size={16} aria-hidden/><input name="q" type="search" placeholder="ค้นหานักเตะ ทีม จังหวัด" aria-label="ค้นหานักเตะ ทีม หรือจังหวัด"/></form>;
}

function Frame({children,sim}:{children:React.ReactNode;sim?:boolean}){
 const path=usePathname()||'/feed';
 // หานักเตะ and ทีม have their own search box with filters: on a phone the bar shows the page's name instead of a second one.
 const [feedback,setFeedback]=useState(false);
 const own=path.startsWith('/people')||path.startsWith('/teams');
 return <div className={'nf-shell'+(own?' nf-own':'')}>
  <header className="nf-top">
   <div className="nf-top-in">
    <a className="nf-mark" href="/feed" aria-label="Project GM หน้าแรก"><span aria-hidden>GM</span></a>
    {own?<b className="nf-title">{path.startsWith('/teams')?'หาทีม':'หานักเตะ'}</b>:null}<SearchBox/>
    <nav className="nf-nav" aria-label="เมนูหลัก">{ITEMS.map(it=><NavLink key={it.href} it={it} path={path}/>)}
     <span className="nf-me"><AccountMenu/></span>
     <span className="nf-sep" aria-hidden/>
     <NavLink it={DATA} path={path}/></nav>
    <a className="nf-top-ic" href={DATA.href} aria-label={DATA.label}><Trophy size={21} aria-hidden/></a>
    <a className="nf-top-ic" href="/notifications" aria-label="แจ้งเตือน" aria-current={path.startsWith('/notifications')?'page':undefined}><span className="nf-ic"><Bell size={21} aria-hidden/><Badge/></span></a>
   </div>
  </header>
  {sim?<SimBar/>:null}
  <div className="nf-main" role="main" id="gm-main-content">{children}<div className="nf-feedback"><FeedbackButton onOpen={()=>setFeedback(true)} label="แจ้งปัญหา / เสนอแนะ"/></div><SiteFooter/></div>
  <FeedbackDialog open={feedback} onOpenChange={setFeedback}/>
  <nav className="nf-bar" aria-label="เมนูหลัก"><NavLink it={ITEMS[0]} path={path} bar/><NavLink it={ITEMS[1]} path={path} bar/><AddMenu key={path}/><NavLink it={ITEMS[2]} path={path} bar/><NavLink it={ITEMS[4]} path={path} bar/></nav>
 </div>;
}

/** footballData: the page reads the official season (หาทีม matches official players): load it as the data pages do. */
export function NetworkFrame({children,footballData=false,sim=false}:{children:React.ReactNode;footballData?:boolean;sim?:boolean}){
 const page=<Frame sim={sim}>{children}</Frame>;
 return <ThemeProvider attribute="data-theme" defaultTheme="light" forcedTheme="light" enableSystem={false} storageKey="project-gm-appearance"><LocaleProvider><UsageTracker/>{footballData?<PublicFootballProvider><FootballDataProvider keepPage>{page}</FootballDataProvider></PublicFootballProvider>:page}</LocaleProvider></ThemeProvider>;
}
