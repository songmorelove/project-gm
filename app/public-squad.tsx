"use client";
import {useEffect,useRef,useState} from 'react';
import {getTeamPlayers} from '../application/team-players';
import {seasonData,leagueOf} from '../application/football-store';
import {TeamPlayers} from './team-players';
import {PublicContextUnavailable} from './public-football-context';
import './team-overview.css';
import {useI18n} from './i18n';

export function PublicSquad({club,season}:{club:string;season:string}){
 const page=useRef<HTMLElement>(null),[height,setHeight]=useState<number>();
 useEffect(()=>{const element=page.current;if(!element)return;const measure=()=>setHeight(Math.max(320,innerHeight-(element.getBoundingClientRect().top+scrollY)-24));measure();const observer=new ResizeObserver(measure);observer.observe(element);addEventListener('resize',measure);return()=>{observer.disconnect();removeEventListener('resize',measure)};},[]);
 const players=seasonData().seasonLabel===season?getTeamPlayers(club):null;
 const league=leagueOf(club);
 const {t,teamName,locale}=useI18n();
 const leagueName=(locale==='th'?league?.competition?.nameTh:null)??league?.competition?.name;
 return <section ref={page} className="gm-public-squad" style={{height}} aria-label={`${club} squad`}>
  <header><h1>{t('Squad')}</h1><p>{teamName(club)} · {season}{leagueName?` · ${leagueName}`:''}</p></header>
  {players?<TeamPlayers key={club+':'+season} players={players} club={club} profileLabel={t('Player profile')} backLabel={t('Back to Squad')}/>:<PublicContextUnavailable title={t('Squad unavailable')} message={t('The squad for this club and season is not available yet.')}/>}
 </section>;
}
