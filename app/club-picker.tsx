"use client";
/**
 * Header club picker (desktop). The site name leads the header; the club being viewed is a secondary chip that opens
 * this panel: search by English or Thai name, filter by league, recently viewed clubs first, season beside it.
 * Selection goes through the public football context (URL only), like the old select.
 */
import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,ChevronDown,Search,X} from 'lucide-react';
import {usePublicFootballContext,clubGroups,regionName} from './public-football-context';
import {publicSeasons} from '@/application/public-football-context';
import {crestSrc} from '@/application/club-crests';
import {teamThai} from '@/application/football-store';
import {useI18n} from './i18n';
import './club-picker.css';

const RECENT_KEY='gm-recent-clubs';
const readRecent=():string[]=>{try{const v=JSON.parse(localStorage.getItem(RECENT_KEY)??'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,6):[]}catch{return []}};
const writeRecent=(ids:string[])=>{try{localStorage.setItem(RECENT_KEY,JSON.stringify(ids.slice(0,6)))}catch{/* private mode */}};
/** Lower case, no spaces or marks: "Police Tero" finds "POLICE TERO FC", "โปลิศ" finds the Thai name. */
const norm=(s:string)=>s.normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[\s.\-']/g,'');

type Club={id:string;name:string};
function Crest({name}:{name:string}){
 const src=crestSrc(name);
 // eslint-disable-next-line @next/next/no-img-element
 return src?<img className="cp-crest" src={src} alt="" width={24} height={24} loading="lazy"/>:<span className="cp-crest cp-crest-none" aria-hidden>{name.slice(0,2)}</span>;
}

export function ClubPicker({subtitle}:{subtitle:string}){
 const ctx=usePublicFootballContext();
 const {t,teamName}=useI18n();
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[league,setLeague]=useState('all'),[recent,setRecent]=useState<string[]>([]);
 const box=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null);
 const season=ctx?.selection.season??'2026/27',current=ctx?.selection.club??null;
 const groups=useMemo(()=>clubGroups(season),[season]);
 useEffect(()=>{if(!open)return;setRecent(readRecent());setTimeout(()=>input.current?.focus(),0);
  const away=(e:MouseEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false)};
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};
  document.addEventListener('mousedown',away);document.addEventListener('keydown',esc);
  return()=>{document.removeEventListener('mousedown',away);document.removeEventListener('keydown',esc)}},[open]);
 if(!ctx)return null;
 const leagues=[...new Set(groups.filter(g=>g.key!=='other').map(g=>g.label))].map(label=>({label,count:groups.filter(g=>g.label===label).reduce((n,g)=>n+g.clubs.length,0)}));
 const q=norm(query);
 const matches=(c:Club)=>!q||norm(c.name).includes(q)||norm(teamName(c.name)).includes(q)||norm(teamThai(c.name)??'').includes(q);
 const shown=groups.filter(g=>league==='all'||g.label===league).map(g=>({...g,clubs:g.clubs.filter(matches)})).filter(g=>g.clubs.length);
 const all=groups.flatMap(g=>g.clubs);
 const recentClubs=recent.map(id=>all.find(c=>c.id===id)).filter((c):c is typeof all[number]=>Boolean(c));
 const first=shown[0]?.clubs[0];
 const choose=(c:Club)=>{const next=[c.id,...readRecent().filter(x=>x!==c.id)];writeRecent(next);setOpen(false);setQuery('');if(c.id!==current?.id)ctx.change({clubId:c.id})};
 const tile=(c:Club)=><li key={c.id}><button type="button" className="cp-club" aria-current={c.id===current?.id||undefined} onClick={()=>choose(c)}>
  <Crest name={c.name}/><span>{teamName(c.name)}</span>{c.id===current?.id&&<Check size={15} aria-label={t('Selected')}/>}</button></li>;
 return <div className="cp" ref={box}>
  <button type="button" className="cp-trigger" aria-haspopup="dialog" aria-expanded={open} disabled={!ctx.ready} onClick={()=>setOpen(o=>!o)} title={t('Change club or season')}>
   {current?<Crest name={current.name}/>:null}
   <span className="cp-trigger-text"><strong>{current?teamName(current.name):ctx.ready?t('Choose a club'):t('Loading club…')}</strong><small>{subtitle}</small></span>
   <ChevronDown size={16} aria-hidden/>
  </button>
  {open&&<div className="cp-panel" role="dialog" aria-label={t('Choose a club')}>
   <div className="cp-top">
    <label className="cp-search"><Search size={16} aria-hidden/><input ref={input} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Search a club in English or Thai')} aria-label={t('Search a club in English or Thai')}
     onKeyDown={e=>{if(e.key==='Enter'&&first){e.preventDefault();choose(first)}}}/>{query&&<button type="button" className="cp-clear" aria-label={t('Clear')} onClick={()=>{setQuery('');input.current?.focus()}}><X size={14}/></button>}</label>
    <div className="cp-season" role="group" aria-label={t('Season')}>{publicSeasons.map(s=><button type="button" key={s.label} aria-pressed={s.label===season} disabled={!s.available} onClick={()=>ctx.change({season:s.label})}>{s.label}</button>)}</div>
   </div>
   <div className="cp-leagues" role="group" aria-label={t('League')}>
    <button type="button" aria-pressed={league==='all'} onClick={()=>setLeague('all')}>{t('All')}</button>
    {leagues.map(l=><button type="button" key={l.label} aria-pressed={league===l.label} onClick={()=>setLeague(l.label)}>{t(l.label)} <small>{l.count}</small></button>)}
   </div>
   <div className="cp-list">
    {!q&&league==='all'&&recentClubs.length>0&&<section><h3>{t('Recently viewed')}</h3><ul>{recentClubs.map(tile)}</ul></section>}
    {shown.map(g=><section key={g.key}><h3>{g.region?`${t(g.label)} · ${t(regionName(g.region))}`:t(g.label)}<small>{g.clubs.length}</small></h3><ul>{g.clubs.map(tile)}</ul></section>)}
    {!shown.length&&<p className="cp-empty">{t('No club matches “{q}”',{q:query})}</p>}
   </div>
   <p className="cp-hint">{t('Enter picks the first club · Esc closes')}</p>
  </div>}
 </div>;
}
