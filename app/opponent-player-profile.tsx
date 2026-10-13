"use client";
import {useLayoutEffect,useRef,type RefObject} from 'react';
import {PlayerMatchHistory} from './player-match-history';
import type {TeamPlayer} from '@/application/team-players';
import {getPublishedRosterIdentity} from '@/application/published-roster-identities.mjs';
import {observeProfileCanvasFit} from '@/application/profile-canvas-fit.mjs';
import './player-profile-review.css';

function Detail({label,value='—'}:{label:string;value?:string}){
 return <div className="detail-line"><span>{label}</span><strong>{value}</strong></div>;
}
// Uses the approved Squad dossier's layout classes and typography. Opponents
// have no internal player actions and missing facts never become invented data.
export function OpponentPlayerProfile({player,club,titleRef}:{player:TeamPlayer;club:string;titleRef:RefObject<HTMLHeadingElement|null>}){
 const identity=getPublishedRosterIdentity(club,player);
 const playerId=typeof identity?.canonicalPlayerId==='string'?identity.canonicalPlayerId:undefined;
 const viewport=useRef<HTMLDivElement>(null),canvas=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const box=viewport.current,content=canvas.current;if(!box||!content)return;
  return observeProfileCanvasFit(box,content);
 },[player]);
 return <div ref={viewport} className="player-dossier opponent-dossier"><div ref={canvas} className="profile-canvas" data-fit="true">
 <header className="dossier-header"><div className="portrait-placeholder large" aria-label="Player portrait placeholder"><span className="portrait-position">{player.position}</span><strong>{player.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</strong></div><div><p>{club} · 2026/27 · #{player.shirtNumber}</p><h1 ref={titleRef} tabIndex={-1}>{player.name}</h1><p>{player.position} · {player.country}</p></div></header>
 <div className="profile-overview-label">PLAYER OVERVIEW <span>Thai League 2 · 2026/27</span></div>
 <section className="dossier-season"><h2>Current season · 2026/27</h2><dl>{['Appearances','Goals','Assists','Average rating'].map(label=><div key={label}><dt>{label}</dt><dd>—</dd></div>)}</dl><p>Season totals are not available.</p></section>
 <section className="dossier-positions"><h2>Playing positions</h2><div><span className="position-chip" data-position-group={player.position==='GK'?'GK':player.position==='DF'?'DEF':player.position==='FW'?'ATT':'MID'}>{player.position}</span></div><p>Recorded position group. Specific playing roles are not available.</p></section>
 <div className="dossier-grid"><section><h2>Personal details</h2><Detail label="Position" value={player.position}/><Detail label="Nationality" value={player.country}/><Detail label="Date of birth"/><Detail label="Height"/><Detail label="Preferred foot"/></section><section><h2>Squad & contract</h2><Detail label="Shirt number" value={String(player.shirtNumber)}/><Detail label="Joined"/><Detail label="Contract expires"/><Detail label="Loan status"/></section></div>
 <PlayerMatchHistory playerId={playerId}/></div></div>;
}
