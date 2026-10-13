"use client";
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowLeft,Search,X} from 'lucide-react';
import {filterTeamPlayers,getTeamPlayer,teamPlayerUrl,type TeamPlayer} from '@/application/team-players';
import './team-players.css';
import {OpponentPlayerProfile} from './opponent-player-profile';

export function TeamPlayers({players,club,backLabel='Back to Squad',profileLabel='Opponent player profile'}:{players:TeamPlayer[];club:string;backLabel?:string;profileLabel?:string}){
 const [reference,setReference]=useState<string|null>(null);
 const openedHere=useRef(false),returnFocus=useRef<HTMLButtonElement|null>(null),savedScroll=useRef(0);
 const detailTitle=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{const read=()=>setReference(new URLSearchParams(location.search).get('opponentPlayer'));read();addEventListener('popstate',read);return()=>removeEventListener('popstate',read)},[]);
 useLayoutEffect(()=>{if(reference!==null)detailTitle.current?.focus({preventScroll:true});else if(returnFocus.current){if(scroll.current)scroll.current.scrollTop=savedScroll.current;returnFocus.current.focus({preventScroll:true})}},[reference]);
 function openPlayer(player:TeamPlayer,button:HTMLButtonElement){
  returnFocus.current=button;savedScroll.current=scroll.current?.scrollTop??0;
  const url=teamPlayerUrl(location.href,club,player),value=url.searchParams.get('opponentPlayer')!;
  // Let the framework retain its own history state and synchronize this URL.
  history.pushState(null,'',url);openedHere.current=true;setReference(value);
  if(url.hash==='#opposition')dispatchEvent(new Event('gm-opposition-navigation'));
 }
 function back(){
  if(openedHere.current){history.back();return}
  const url=new URL(location.href);url.searchParams.delete('opponentPlayer');history.replaceState(null,'',url);setReference(null);
  if(url.hash==='#opposition')dispatchEvent(new Event('gm-opposition-navigation'));
 }
 const player=reference===null?null:getTeamPlayer(club,reference);
 const [query,setQuery]=useState(''),[position,setPosition]=useState('All'),[sort,setSort]=useState('number');
 const scroll=useRef<HTMLDivElement>(null);
 const rows=filterTeamPlayers(players,query,position,sort);
 useEffect(()=>{scroll.current?.scrollTo({top:0})},[query,position,sort]);
 return <><article className="to-panel tp-panel" aria-label="Team players" style={reference!==null?{display:'none'}:undefined}>
  <header><h2>Players <small aria-live="polite">{rows.length===players.length?players.length:rows.length+' / '+players.length}</small></h2>
   <div className="tp-controls"><label className="tp-search"><Search size={16}/><input aria-label="Search team players" placeholder="Name or number" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Clear player search" onClick={()=>setQuery('')}><X size={14}/></button>}</label>
    <select aria-label="Player position" value={position} onChange={e=>setPosition(e.target.value)}><option value="All">All positions</option>{['GK','DF','MF','FW'].map(p=><option key={p}>{p}</option>)}</select>
    <select aria-label="Sort players" value={sort} onChange={e=>setSort(e.target.value)}><option value="number">Shirt number</option><option value="name">Player name</option></select>
   </div>
  </header>
  <div className="to-scroll tp-scroll" ref={scroll} tabIndex={0} aria-label="Team players table">
   <table><thead><tr><th scope="col">No.</th><th scope="col">Player</th><th scope="col">Position</th><th scope="col">Country</th></tr></thead>
    <tbody>{rows.map(p=><tr key={p.rowKey}><td>{p.shirtNumber}</td><td><button className="tp-player-link" onClick={e=>openPlayer(p,e.currentTarget)}>{p.name}</button></td><td><span className="tp-position" data-position={p.position}>{p.position}</span></td><td>{p.country}</td></tr>)}</tbody>
   </table>{rows.length===0&&<div className="tp-empty"><p>No players match these filters.</p><button className="to-back" onClick={()=>{setQuery('');setPosition('All')}}>Reset filters</button></div>}
  </div>
 </article>{reference!==null&&<article className="to-panel tp-profile-shell" aria-label={profileLabel}>
  <button className="to-back" onClick={back}><ArrowLeft size={16}/>{backLabel}</button>
  {player?<OpponentPlayerProfile player={player} club={club} titleRef={detailTitle}/>:<h2 ref={detailTitle} tabIndex={-1}>Player unavailable</h2>}
 </article>}</>;
}
