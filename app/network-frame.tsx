"use client";
/* Players network chrome, LinkedIn as the model (owner 20 Dec 2026: "ต้นแบบคือ LinkedIn ทั้งคอมและมือถือ"; roadmap
   https://claude.ai/artifact/T6D2SXEfsvzbTJjGc8vWvg, mockup design-directions/player-profiles/desktop-linkedin-layout.jpg).
   Desktop: one white top bar (mark, search, icon nav with labels under, "ข้อมูลไทยลีก" at the end). Phone: a slim top
   bar (mark, search, account) and a 5-button bottom bar. The Thai league data pages keep their own shell
   (club-workspace.tsx); this one has no club picker. Thai first; English comes with phase 1. */
/* eslint-disable @next/next/no-html-link-for-pages */
import {usePathname} from 'next/navigation';
import {ThemeProvider} from 'next-themes';
import {Bell,BriefcaseBusiness,Home,UsersRound,UserRound,Search,Trophy} from 'lucide-react';
import {LocaleProvider} from './i18n';
import {UsageTracker} from './usage-tracker';
import {AccountChip} from './member-account';
import {SiteFooter} from './legal-page';
import {useUnread} from './network-notes';
import {PublicFootballProvider} from './public-football-context';
import {FootballDataProvider} from './football-data';
import {SimBar} from './network-sim-bar';

type Item={href:string;label:string;icon:typeof Home;match:(p:string)=>boolean;soon?:boolean;short?:string};
const ITEMS:Item[]=[
 {href:'/feed',label:'หน้าแรก',icon:Home,match:p=>p==='/feed'||p==='/'},
 {href:'/people',label:'หาคน',icon:UsersRound,match:p=>p.startsWith('/people')||p.startsWith('/network')||p.startsWith('/players-seeking')||p.startsWith('/p/')},
 {href:'/jobs',label:'หางาน',icon:BriefcaseBusiness,match:p=>p.startsWith('/jobs')},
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

function SearchBox(){
 // Searches หาคน (/people), LinkedIn's people search.
 return <form className="nf-search" action="/people" role="search"><Search size={16} aria-hidden/><input name="q" type="search" placeholder="ค้นหานักเตะ ทีม จังหวัด" aria-label="ค้นหานักเตะ"/></form>;
}

function Frame({children,sim}:{children:React.ReactNode;sim?:boolean}){
 const path=usePathname()||'/feed';
 return <div className="nf-shell">
  <header className="nf-top">
   <div className="nf-top-in">
    <a className="nf-mark" href="/feed" aria-label="Project GM หน้าแรก"><span aria-hidden>GM</span></a>
    <SearchBox/>
    <nav className="nf-nav" aria-label="เมนูหลัก">{ITEMS.map(it=><NavLink key={it.href} it={it} path={path}/>)}
     <span className="nf-me"><AccountChip/></span>
     <span className="nf-sep" aria-hidden/>
     <NavLink it={DATA} path={path}/></nav>
    <a className="nf-me-phone" href="/me" aria-label="โปรไฟล์ฉัน" aria-current={path.startsWith('/me')?'page':undefined}><UserRound size={20} aria-hidden/></a>
   </div>
  </header>
  {sim?<SimBar/>:null}
  <div className="nf-main" role="main" id="gm-main-content">{children}<SiteFooter/></div>
  <nav className="nf-bar" aria-label="เมนูหลัก">{[...ITEMS.slice(0,4),DATA].map(it=><NavLink key={it.href} it={it} path={path} bar/>)}</nav>
 </div>;
}

/** footballData: the page reads the official season (หาทีม matches official players): load it as the data pages do. */
export function NetworkFrame({children,footballData=false,sim=false}:{children:React.ReactNode;footballData?:boolean;sim?:boolean}){
 const page=<Frame sim={sim}>{children}</Frame>;
 return <ThemeProvider attribute="data-theme" defaultTheme="light" forcedTheme="light" enableSystem={false} storageKey="project-gm-appearance"><LocaleProvider><UsageTracker/>{footballData?<PublicFootballProvider><FootballDataProvider>{page}</FootballDataProvider></PublicFootballProvider>:page}</LocaleProvider></ThemeProvider>;
}
