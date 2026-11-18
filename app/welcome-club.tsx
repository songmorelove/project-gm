"use client";
/* "Which club do you support?" (owner, 18 Nov 2026, for the free public launch on 1 Dec: first-time visitors landed on
   Police Tero, a Thai League 2 club most fans don't follow). Shown once on Home to a browser that has no club of its own
   yet: no club in the address, none remembered (gm-main-club), no account club (gm-fav-club), and not skipped before.
   Picking a club opens its Home, and the site remembers it from then on (public-football-context.tsx); "Not now"
   keeps the default club and the prompt does not come back. */
import {useEffect,useMemo,useState} from 'react';
import {Search,X} from 'lucide-react';
import {crestSrc} from '@/application/club-crests';
import {DEFAULT_PUBLIC_CLUB_ID} from '@/application/public-football-context';
import {clubGroups,usePublicFootballContext} from './public-football-context';
import {useI18n} from './i18n';
import './welcome-club.css';

const ASKED='gm-club-asked';
const norm=(s:string)=>s.toLowerCase().replace(/[\s.'’()-]/g,'');

function firstVisit(){
 try{
  if(new URL(window.location.href).searchParams.has('mainClub'))return false;
  return !localStorage.getItem('gm-main-club')&&!localStorage.getItem('gm-fav-club')&&!localStorage.getItem(ASKED);
 }catch{return false}
}

export function WelcomeClub(){
 const ctx=usePublicFootballContext();
 const {t,teamName}=useI18n();
 const [show,setShow]=useState(false),[query,setQuery]=useState(''),[league,setLeague]=useState('Thai League 1');
 useEffect(()=>{setShow(firstVisit())},[]);
 const season=ctx?.selection.season??'2026/27';
 const groups=useMemo(()=>clubGroups(season).filter(g=>g.key!=='other'),[season]);
 if(!show||!ctx?.ready||ctx.selection.club?.id!==DEFAULT_PUBLIC_CLUB_ID)return null;
 const leagues=[...new Set(groups.map(g=>g.label))];
 const q=norm(query);
 const clubs=groups.filter(g=>q||g.label===league).flatMap(g=>g.clubs)
  .filter(c=>!q||norm(c.name).includes(q)||norm(teamName(c.name)).includes(q));
 const done=()=>{try{localStorage.setItem(ASKED,'1')}catch{/* private window */}setShow(false)};
 const pick=(id:string)=>{done();if(id!==ctx.selection.club?.id)void ctx.change({clubId:id})};
 return <section className="wc" aria-labelledby="wc-title">
  <div className="wc-head">
   <div><h2 id="wc-title">{t('Which club do you support?')}</h2><p>{t('Pick your club and the site opens on it every time you come back. You can change it any time at the top of the page.')}</p></div>
   <button type="button" className="wc-skip" onClick={done}>{t('Not now')}<X size={15} aria-hidden/></button>
  </div>
  <div className="wc-tools">
   <label className="wc-search"><Search size={16} aria-hidden/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Search a club in English or Thai')} aria-label={t('Search a club in English or Thai')}/></label>
   {!q&&<div className="wc-leagues" role="group" aria-label={t('League')}>{leagues.map(l=><button type="button" key={l} aria-pressed={league===l} onClick={()=>setLeague(l)}>{t(l)}</button>)}</div>}
  </div>
  <ul className="wc-clubs">{clubs.map(c=>{const src=crestSrc(c.name);return <li key={c.id}><button type="button" onClick={()=>pick(c.id)}>
   {/* eslint-disable-next-line @next/next/no-img-element */}
   {src?<img src={src} alt="" width={28} height={28} loading="lazy"/>:<span className="wc-crest" aria-hidden>{c.name.slice(0,2)}</span>}
   <span>{teamName(c.name)}</span></button></li>})}
   {!clubs.length&&<li className="wc-empty">{t('No club matches “{q}”',{q:query})}</li>}
  </ul>
 </section>;
}
