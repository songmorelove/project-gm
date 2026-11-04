"use client";
/**
 * About (26 Oct, owner: "staff opening the site on their own can't tell who made it"): who built Project GM, what it
 * is for, where the data comes from and how to get in touch. Name and contact details as given by the owner.
 */
import {useState} from 'react';
import {ArrowUpRight,CalendarDays,Check,Copy,FileSearch,ListOrdered,MessageCircle,Phone,Shirt,Trophy,UserSearch} from 'lucide-react';
import {clubNames,seasonData,seasonLoadState} from '@/application/football-store';
import {usePublicFootballContext} from './public-football-context';
import {displayLocale,useI18n} from './i18n';
import './about-page.css';

const MAKER='WingZab';
/** The maker's real name beside the brand (owner, 4 Nov 2026: "WingZab · วนากร เชื้อเมืองแสน (หมีพูห์)"), so the site and
 *  the CV read as the same person. English pages use the CV's spelling. */
const REAL_NAME:Record<string,string>={th:'วนากร เชื้อเมืองแสน (หมีพูห์)',en:'Wanakorn C.'};
const LINE_ID='poohmeee';
const PHONE='094-141-6482';
const PHONE_LINK='tel:+66941416482';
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
 const realName=REAL_NAME[locale]??REAL_NAME.en;
 const ctx=usePublicFootballContext();
 const href=(h:string)=>ctx?.href(h)??h;
 const data=seasonData();
 // Until the whole season has arrived only the bundled Thai League 2 file is present: no partial counts.
 const ready=seasonLoadState()==='loaded';
 const finished=data.competitions.reduce((n,c)=>n+c.matches.filter(m=>m.eventStatus==='FINISHED').length,0);
 const players=new Set(data.competitions.flatMap(c=>Object.values(c.squads??{}).flat().map(p=>p.providerPersonId??`${p.teamId}:${p.name}`))).size;
 const built=data.generatedAt?new Date(data.generatedAt):null;
 const updated=built&&!Number.isNaN(built.getTime())?new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(built):null;
 const features=[
  {icon:FileSearch,label:'Opposition Report',note:'How the next opponent plays',to:'/#opposition'},
  {icon:Shirt,label:'Line Up & Tactical Board',note:'Plan the starting XI and the shape',to:'/tactics'},
  {icon:ListOrdered,label:'Match results',note:'Post-match reports with highlights',to:'/#fixtures'},
  {icon:Trophy,label:'League & Stats',note:'Table, leaders and team stats',to:'/#competitions'},
  {icon:UserSearch,label:'Players & transfers',note:'Every player and every move',to:'/#players'},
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
    <p className="ab-lead">{t('A football-department workspace built on official Thai League data — made as a working demo for Police Tero FC.')}</p>
   </div>
   <div className="ab-maker" aria-label={t('Made by {name}',{name:MAKER})}>
    <span className="ab-avatar" aria-hidden>WZ</span>
    <span><small>{t('Made by')}</small><strong>{MAKER}</strong><small className="ab-realname">{realName}</small></span>
   </div>
  </section>

  <div className="ab-grid">
   <section className="ab-card ab-who" aria-labelledby="ab-who">
    <h2 id="ab-who">{t('Who made it')}</h2>
    <div className="ab-person"><span className="ab-avatar ab-avatar-lg" aria-hidden>WZ</span><div><strong>{MAKER}</strong><small className="ab-person-name">{realName}</small><small>{t('Data engineer · football data')}</small></div></div>
    <p>{t('I work with data and want to bring that work into professional football. I developed this site from collecting the data and analysing it to designing the pages, to show what a football department can do with the data that already exists.')}</p>
    <p className="ab-note">{t('An independent demo: not an official site of the club or of Thai League.')}</p>
   </section>

   <section className="ab-card ab-why" aria-labelledby="ab-why">
    <h2 id="ab-why">{t('What it is for')}</h2>
    <p>{t('To give coaches and staff the numbers before and after every match, in one place:')}</p>
    <ul className="ab-features">{features.map(f=>{const Icon=f.icon;return <li key={f.label}><a href={href(f.to)} title={t(f.note)}><Icon size={16} aria-hidden/><span><b>{t(f.label)}</b><small>{t(f.note)}</small></span><ArrowUpRight size={14} aria-hidden className="ab-go"/></a></li>})}</ul>
   </section>

   <section className="ab-card ab-contact" aria-labelledby="ab-contact">
    <h2 id="ab-contact">{t('Contact')}</h2>
    <p>{t('Questions, feedback, or a full walkthrough of the demo — get in touch any time.')}</p>
    <div className="ab-channel">
     <span className="ab-ch-icon ab-line" aria-hidden><MessageCircle size={18}/></span>
     <span className="ab-ch-text"><small>LINE ID</small><strong>{LINE_ID}</strong></span>
     <a className="ab-act" href={LINE_LINK} target="_blank" rel="noopener noreferrer">{t('Add on LINE')}</a>
     <CopyButton value={LINE_ID} label="LINE ID"/>
    </div>
    <div className="ab-channel">
     <span className="ab-ch-icon" aria-hidden><Phone size={17}/></span>
     <span className="ab-ch-text"><small>{t('Phone')}</small><strong>{PHONE}</strong></span>
     <a className="ab-act" href={PHONE_LINK}>{t('Call')}</a>
     <CopyButton value={PHONE} label={t('phone number')}/>
    </div>
    <p className="ab-sign">— {MAKER} · {realName}</p>
   </section>
  </div>

  <section className="ab-source" aria-labelledby="ab-source">
   <div className="ab-source-text">
    <h2 id="ab-source">{t('Where the data comes from')}</h2>
    <p>{t('Official Thai League data from thaileague.co.th — fixtures, results, line-ups, match events and registrations — refreshed automatically twice a day. Goal locations are read from the official highlight clips.')}{ready&&updated&&<> <b>{t('Latest update {time}',{time:updated})}</b></>}</p>
   </div>
   <dl className="ab-counts">{counts.map(c=><div key={c.label}><dt>{t(c.label)}</dt><dd>{ready?c.n.toLocaleString('en-US'):'–'}</dd></div>)}</dl>
  </section>

  {/* Owner, 4 Nov 2026: copyright and terms of use, in plain words. */}
  <section className="ab-card ab-rights" aria-labelledby="ab-rights">
   <h2 id="ab-rights">{t('Copyright and use')}</h2>
   <p>{t('© 2026 {maker}. All rights reserved. The design, code, analyses and the data read from match video (goals, formations, head coaches) are the maker’s own work; official league data belongs to Thai League.',{maker:`${MAKER} · ${realName}`})}</p>
   <p>{t('No copying, adapting, reproducing or rebuilding this site or its data — by hand, by bots or with AI — and no use of it to train or build other systems, without written permission.')}</p>
  </section>
 </div>;
}
