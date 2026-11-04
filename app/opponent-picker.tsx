"use client";
/**
 * Opposition › choose an opponent (26 Oct, Film: "still hard to pick"): the long alphabetical select becomes the same
 * searchable panel as the header club picker — search in English or Thai, the next opponents first, then the clubs of
 * our own league in table order (place and points shown), then the other leagues and cup-only clubs.
 */
import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,ChevronDown,Search,X} from 'lucide-react';
import {competitionShort,leagueOf,standingsGroups,teamThai} from '@/application/football-store';
import {crestSrc} from '@/application/club-crests';
import {useI18n} from './i18n';
import './club-picker.css';

const norm=(s:string)=>s.normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[\s.\-']/g,'');
function Crest({name}:{name:string}){
 const src=crestSrc(name);
 // eslint-disable-next-line @next/next/no-img-element
 return src?<img className="cp-crest" src={src} alt="" width={24} height={24} loading="lazy"/>:<span className="cp-crest cp-crest-none" aria-hidden>{name.slice(0,2)}</span>;
}

export function OpponentPicker({value,options,mainClub,upcoming,onChoose,label}:{value:string|null;options:string[];mainClub:string;upcoming:{name:string;date:string}[];onChoose:(name:string)=>void;
 /** Button text instead of the chosen club (the team header already names it, 3 Nov). */label?:string}){
 const {t,teamName}=useI18n();
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[league,setLeague]=useState('all');
 const box=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(!open)return;setTimeout(()=>input.current?.focus(),0);
  const away=(e:MouseEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false)};
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};
  document.addEventListener('mousedown',away);document.addEventListener('keydown',esc);
  return()=>{document.removeEventListener('mousedown',away);document.removeEventListener('keydown',esc)}},[open]);
 // Each club with its league (and place in it); our own league first, cup-only clubs last.
 const groups=useMemo(()=>{
  const own=leagueOf(mainClub);
  const by=new Map<string,{key:string;label:string;own:boolean;clubs:{name:string;rank:number|null;points:number|null}[]}>();
  for(const name of options){if(name===mainClub)continue;const d=leagueOf(name);
   const row=d?standingsGroups(d).flatMap(g=>g.rows.map(r=>({r,group:g.group}))).find(x=>x.r[1]===name):null;
   const key=d?`${d.tournament}|${row?.group??''}`:'other';
   const label=d?`${t(competitionShort(d))}${row?.group&&standingsGroups(d).length>1?` · ${t(row.group.charAt(0)+row.group.slice(1).toLowerCase())}`:''}`:t('Cups only');
   const g=by.get(key)??{key,label,own:!!own&&d?.tournament===own.tournament,clubs:[]};g.clubs.push({name,rank:(row?.r[0] as number|null)??null,points:(row?.r[9] as number|null)??null});by.set(key,g);}
  return [...by.values()].map(g=>({...g,clubs:g.clubs.sort((a,b)=>(a.rank??99)-(b.rank??99)||a.name.localeCompare(b.name))}))
   .sort((a,b)=>Number(b.own)-Number(a.own)||(a.key==='other'?1:0)-(b.key==='other'?1:0)||a.label.localeCompare(b.label));
 },[options,mainClub,t]);
 const q=norm(query);
 const matches=(n:string)=>!q||norm(n).includes(q)||norm(teamName(n)).includes(q)||norm(teamThai(n)??'').includes(q);
 const shown=groups.filter(g=>league==='all'||g.key===league).map(g=>({...g,clubs:g.clubs.filter(c=>matches(c.name))})).filter(g=>g.clubs.length);
 const next=upcoming.filter(u=>u.name!==mainClub&&options.includes(u.name)&&matches(u.name)).slice(0,4);
 const first=next[0]?.name??shown[0]?.clubs[0]?.name;
 const choose=(n:string)=>{setOpen(false);setQuery('');if(n!==value)onChoose(n)};
 const tile=(n:string,extra?:string)=><li key={n+(extra??'')}><button type="button" className="cp-club" aria-current={n===value||undefined} onClick={()=>choose(n)}>
  <Crest name={n}/><span>{teamName(n)}{extra&&<small className="op-extra">{extra}</small>}</span>{n===value&&<Check size={15} aria-label={t('Selected')}/>}</button></li>;
 return <div className="cp op-picker" ref={box}>
  <button type="button" className="op-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(o=>!o)} aria-label={t('Choose opponent')}>
   <Search size={15} aria-hidden/>{label?<span>{label}</span>:<>{value?<Crest name={value}/>:null}<span>{value?teamName(value):t('Choose an opponent')}</span></>}<ChevronDown size={16} aria-hidden/>
  </button>
  {open&&<div className="cp-panel op-panel" role="dialog" aria-label={t('Choose opponent')}>
   <div className="cp-top">
    <label className="cp-search"><Search size={16} aria-hidden/><input ref={input} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Search a club in English or Thai')} aria-label={t('Search a club in English or Thai')}
     onKeyDown={e=>{if(e.key==='Enter'&&first){e.preventDefault();choose(first)}}}/>{query&&<button type="button" className="cp-clear" aria-label={t('Clear')} onClick={()=>{setQuery('');input.current?.focus()}}><X size={14}/></button>}</label>
   </div>
   <div className="cp-leagues" role="group" aria-label={t('League')}>
    <button type="button" aria-pressed={league==='all'} onClick={()=>setLeague('all')}>{t('All')}</button>
    {groups.map(g=><button type="button" key={g.key} aria-pressed={league===g.key} onClick={()=>setLeague(g.key)}>{g.label} <small>{g.clubs.length}</small></button>)}
   </div>
   <div className="cp-list">
    {league==='all'&&next.length>0&&<section><h3>{t('Next opponents')}</h3><ul>{next.map(u=>tile(u.name,u.date))}</ul></section>}
    {shown.map(g=><section key={g.key}><h3>{g.own?`${g.label} · ${t('our league')}`:g.label}<small>{g.clubs.length}</small></h3><ul>{g.clubs.map(c=>tile(c.name,c.rank?`#${c.rank} · ${c.points??0} ${t('pts')}`:undefined))}</ul></section>)}
    {!shown.length&&!next.length&&<p className="cp-empty">{t('No club matches “{q}”',{q:query})}</p>}
   </div>
   <p className="cp-hint">{t('Enter picks the first club · Esc closes')}</p>
  </div>}
 </div>;
}
