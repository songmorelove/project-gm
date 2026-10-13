"use client";
import {useEffect,useRef,useState} from 'react';
import {getTeamPlayers} from '../application/team-players';
import {TeamPlayers} from './team-players';
import {PublicContextUnavailable} from './public-football-context';
import './team-overview.css';

export function PublicSquad({club,season}:{club:string;season:string}){
 const page=useRef<HTMLElement>(null),[height,setHeight]=useState<number>();
 useEffect(()=>{const element=page.current;if(!element)return;const measure=()=>setHeight(Math.max(320,innerHeight-(element.getBoundingClientRect().top+scrollY)-24));measure();const observer=new ResizeObserver(measure);observer.observe(element);addEventListener('resize',measure);return()=>{observer.disconnect();removeEventListener('resize',measure)};},[]);
 const players=season==='2026/27'?getTeamPlayers(club):null;
 return <section ref={page} className="gm-public-squad" style={{height}} aria-label={`${club} squad`}>
  <header><h1>Squad</h1><p>{club} · {season} · Thai League 2</p></header>
  {players?<TeamPlayers key={club+':'+season} players={players} club={club} profileLabel="Player profile"/>:<PublicContextUnavailable title="Squad unavailable" message="The squad for this club and season is not available yet."/>}
 </section>;
}
