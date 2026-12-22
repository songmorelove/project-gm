"use client";
/**
 * About (26 Oct, owner: "staff opening the site on their own can't tell who made it"): who built Project GM, what it
 * is for, where the data comes from and how to get in touch. Name and contact details as given by the owner.
 * 18 Nov 2026 (owner, free public launch on 1 Dec): no longer a demo for one club; written for fans and analysts, and
 * the phone number is off the page (LINE and "Report a problem / suggestion" stay).
 * 23 Dec 2026 (last check before real people arrive): the players network comes first; the page spoke of league data only.
 * 28 Nov 2026 (owner: "ไลน์ กับเมล"): the brand email beside LINE, the same address as on the privacy and terms pages.
 */
import {useState} from 'react';
import {ArrowUpRight,CalendarDays,Check,Copy,FileSearch,ListOrdered,Mail,MessageCircle,School,Shield,Shirt,Star,Trophy,UserPlus,UserSearch,UsersRound} from 'lucide-react';
import {clubNames,seasonData,seasonLoadState} from '@/application/football-store';
import {usePublicFootballContext} from './public-football-context';
import {displayLocale,useI18n} from './i18n';
import {CONTACT_EMAIL} from './legal-page';

const MAKER='WingZab';
// The site names its maker as the brand only (owner, 11 Nov 2026: "เว็บเดโมโดย WingZab ใช้ชื่อนี้ทุกที่ในเว็บ"; until then
// the real name stood beside it, 4 Nov 2026).
const LINE_ID='poohmeee';
const LINE_LINK=`https://line.me/ti/p/~${LINE_ID}`;

function CopyButton({value,label}:{value:string;label:string}){
 const {t}=useI18n();
 const [done,setDone]=useState(false);
 return <button type="button" className="ab-copy" aria-label={t('Copy {what}',{what:label})} title={t('Copy {what}',{what:label})}
  onClick={async()=>{try{await navigator.clipboard.writeText(value);setDone(true);setTimeout(()=>setDone(false),1600)}catch{/* clipboard blocked: nothing to do */}}}>
  {done?<Check size={14} aria-hidden/>:<Copy size={14} aria-hidden/>}<span>{done?t('Copied'):t('Copy')}</span></button>;
}

export function AboutPage(){
 const {t,locale}=useI18n();
 const ctx=usePublicFootballContext();
 const href=(h:string)=>ctx?.href(h)??h;
 const data=seasonData();
 // Until the whole season has arrived only the bundled Thai League 2 file is present: no partial counts.
 const ready=seasonLoadState()==='loaded';
 const finished=data.competitions.reduce((n,c)=>n+c.matches.filter(m=>m.eventStatus==='FINISHED').length,0);
 const players=new Set(data.competitions.flatMap(c=>Object.values(c.squads??{}).flat().map(p=>p.providerPersonId??`${p.teamId}:${p.name}`))).size;
 const built=data.generatedAt?new Date(data.generatedAt):null;
 const updated=built&&!Number.isNaN(built.getTime())?new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(built):null;
 const network=[
  {icon:UserPlus,label:'Put up a player profile',note:'Free: yourself, your child or your player',to:'/find-team'},
  {icon:UsersRound,label:'Find players',note:'By position, age and province',to:'/people'},
  {icon:Shield,label:'Find a team',note:'Trials and teams that need players',to:'/jobs'},
  {icon:MessageCircle,label:'Make a team page',note:'Post trials and see who is interested',to:'/o/new'},
 ];
 const features=[
  {icon:Trophy,label:'League & Stats',note:'Table, leaders and team stats',to:'/#competitions'},
  {icon:ListOrdered,label:'Match results',note:'Post-match reports with highlights',to:'/#fixtures'},
  {icon:UserSearch,label:'Players & transfers',note:'Every player and every move',to:'/#players'},
  {icon:School,label:'Schools 7-a-side',note:'The Channel 7 schools competition, round by round',to:'/champ7'},
  {icon:Star,label:'Dream team',note:'Pick your XI from this season’s players and share it',to:'/dream-team'},
  {icon:FileSearch,label:'Opposition Report',note:'How the next opponent plays',to:'/#opposition'},
  {icon:Shirt,label:'Line Up & Tactical Board',note:'Plan the starting XI and the shape',to:'/tactics'},
  {icon:CalendarDays,label:'Match calendar',note:'League and cup in one calendar',to:'/#calendar'},
 ];
 const counts=[
  {n:data.competitions.length,label:'competitions'},
  {n:clubNames().length,label:'clubs'},
  {n:finished,label:'matches played'},
  {n:players,label:'registered players'},
 ];
 return <div className="ab-page">
  <section className="ab-hero">
   <div className="ab-hero-text">
    <p className="ab-eyebrow">{t('About this site')}</p>
    <h1>Project GM</h1>
    <p className="ab-lead">{t('Footballers of every age and level put up a free profile; teams and coaches find them and post trials. Beside it, Thai football data from the official Thai League records, free for everyone.')}</p>
   </div>
   <div className="ab-maker" aria-label={t('Made by {name}',{name:MAKER})}>
    <span className="ab-avatar" aria-hidden>WZ</span>
    <span><small>{t('Made by')}</small><strong>{MAKER}</strong></span>
   </div>
  </section>

  <div className="ab-grid">
   <section className="ab-card ab-who" aria-labelledby="ab-who">
    <h2 id="ab-who">{t('Who made it')}</h2>
    <div className="ab-person"><span className="ab-avatar ab-avatar-lg" aria-hidden>WZ</span><div><strong>{MAKER}</strong><small>{t('Data engineer · football data')}</small></div></div>
    <p>{t('I work with data and want to bring that work into professional football. I developed this site from collecting the data and analysing it to designing the pages, to show what a football department can do with the data that already exists.')}</p>
    <p className="ab-note">{t('An independent site: not an official site of Thai League or of any club.')}</p>
   </section>

   <section className="ab-card ab-why" aria-labelledby="ab-why">
    <h2 id="ab-why">{t('What it is for')}</h2>
    <p>{t('For players looking for a team, parents, coaches and teams:')}</p>
    <ul className="ab-features">{network.map(f=>{const Icon=f.icon;return <li key={f.label}><a href={f.to} title={t(f.note)}><Icon size={16} aria-hidden/><span><b>{t(f.label)}</b><small>{t(f.note)}</small></span><ArrowUpRight size={14} aria-hidden className="ab-go"/></a></li>})}</ul>
    <p>{t('The numbers before and after every match, in one place:')}</p>
    <ul className="ab-features">{features.map(f=>{const Icon=f.icon;return <li key={f.label}><a href={href(f.to)} title={t(f.note)}><Icon size={16} aria-hidden/><span><b>{t(f.label)}</b><small>{t(f.note)}</small></span><ArrowUpRight size={14} aria-hidden className="ab-go"/></a></li>})}</ul>
   </section>

   <section className="ab-card ab-contact" aria-labelledby="ab-contact">
    <h2 id="ab-contact">{t('Contact')}</h2>
    <p>{t('Questions, feedback or a correction: add me on LINE or send an email, or press “Report a problem / suggestion” on any page.')}</p>
    <div className="ab-channel">
     <span className="ab-ch-icon ab-line" aria-hidden><MessageCircle size={18}/></span>
     <span className="ab-ch-text"><small>LINE ID</small><strong>{LINE_ID}</strong></span>
     <a className="ab-act" href={LINE_LINK} target="_blank" rel="noopener noreferrer">{t('Add on LINE')}</a>
     <CopyButton value={LINE_ID} label="LINE ID"/>
    </div>
    <div className="ab-channel">
     <span className="ab-ch-icon ab-mail" aria-hidden><Mail size={18}/></span>
     <span className="ab-ch-text"><small>{t('Email')}</small><strong className="ab-ch-mail">{CONTACT_EMAIL.split('@')[0]}@<wbr/>{CONTACT_EMAIL.split('@')[1]}</strong></span>
     <a className="ab-act" href={`mailto:${CONTACT_EMAIL}`}>{t('Send email')}</a>
     <CopyButton value={CONTACT_EMAIL} label={t('Email')}/>
    </div>
    <p className="ab-sign">— {MAKER}</p>
   </section>
  </div>

  <section className="ab-source" aria-labelledby="ab-source">
   <div className="ab-source-text">
    <h2 id="ab-source">{t('Where the data comes from')}</h2>
    <p>{t('Official Thai League data from thaileague.co.th — fixtures, results, line-ups, match events and registrations — refreshed automatically twice a day. Goal locations are read from the official highlight clips.')}{ready&&updated&&<> <b>{t('Latest update {time}',{time:updated})}</b></>}</p>
   </div>
   <dl className="ab-counts">{counts.map(c=><div key={c.label}><dt>{t(c.label)}</dt><dd>{ready?c.n.toLocaleString('en-US'):'–'}</dd></div>)}</dl>
  </section>

  {/* The copyright box (4 Nov 2026) was taken off this page by the owner on 20 Nov 2026; the rights are still in the
      terms of use (/terms), the footer and /llms.txt. */}
  {/* 12 Nov 2026 (developer review: the notice said "anonymous" while a visit can carry the name of a personal link and
      the city): what the usage log really keeps, in plain words, where every visitor can read it. 16 Nov 2026 (owner
      asked to take it off the page; he chose to keep it as one line that opens on tap, since visits are still recorded). */}
  <details className="ab-usage">
   <summary><span id="ab-usage">{t('This site keeps a record of visits, used only to improve the site.')}</span> <b>{t('Read more')}</b></summary>
   <p>{t('Pages opened, buttons pressed and time on each page; the kind of device, screen width, browser and language; and the approximate city and country your connection comes from. Each browser gets a random code, not your name.')}</p>
   <p>{t('If you opened the site through a personal link from the maker, your visits show under the name given to that link. The maker may get a notification when someone opens the site. Records are kept for 180 days, are used only to improve this site, and are not sold or shared.')} <a href="/privacy">{t('Privacy policy')}</a></p>
  </details>
 </div>;
}
