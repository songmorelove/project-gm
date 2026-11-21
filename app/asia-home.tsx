"use client";
/**
 * Home card "Thai clubs in Asia" (22 Nov 2026): the next Asian matches of the Thai clubs, the viewed club's first when it
 * plays in Asia. Same fixtures list look as "After the next match"; opens the Asia page.
 */
import {useEffect,useState} from 'react';
import {ChevronRight} from 'lucide-react';
import {useI18n} from './i18n';
import {ClubCrest} from './club-crest';
import {displayLocale} from '@/application/display-locale.mjs';
import {type AsiaData,type AsiaMatch,isThaiMatch,sideOfClub,upcoming} from '@/application/asia';
import {loadAsia} from './asia-data';

const bangkokDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());

export function AsiaHomeCard({club}:{club:string|null}){
 const {t,teamName}=useI18n();
 const [data,setData]=useState<AsiaData|null>(null);
 useEffect(()=>{let live=true;loadAsia().then(d=>{if(live)setData(d)},()=>{});return()=>{live=false}},[]);
 if(!data)return null;
 const today=bangkokDay();
 const all=upcoming(data.competitions.flatMap(c=>c.matches.filter(isThaiMatch)),today);
 const mine=club?all.filter(m=>sideOfClub(m,club)):[];
 const list:AsiaMatch[]=[...mine.slice(0,2),...all.filter(m=>!mine.slice(0,2).includes(m))].slice(0,4);
 if(!list.length)return null;
 const short=(id:string)=>data.competitions.find(c=>c.id===id)?.short??id;
 const date=(d:string,o:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
 return <section className="hm-card hm-fixtures hm-asia" aria-label={t('Thai clubs in Asia')}>
  <header><h2>{t('Thai clubs in Asia')}</h2><a className="hm-more" href="/asia">{t('Asia')}<ChevronRight size={14} aria-hidden/></a></header>
  <ul>{list.map(m=>{const thai=m.home.club??m.away.club!,other=m.home.club===thai?m.away:m.home;
   return <li key={m.id}>
    <span className="hm-fx-date"><b>{date(m.date!,{day:'numeric'})}</b><small>{date(m.date!,{month:'short'})}</small></span>
    <ClubCrest name={thai}/>
    <span className="hm-fx-text"><strong>{teamName(thai)} – {teamName(other.club??other.name)}</strong><small>{m.time?`${m.time} · `:''}{short(m.competition)}</small></span>
    <span className="hm-fx-ha" data-home={m.home.club===thai||undefined}>{m.home.club===thai?t('Home'):t('Away')}</span></li>})}</ul>
 </section>;
}
