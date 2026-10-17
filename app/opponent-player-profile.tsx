"use client";
import {useLayoutEffect,useRef,type RefObject} from 'react';
import {PlayerMatchHistory} from './player-match-history';
import {ageOn,type TeamPlayer} from '@/application/team-players';
import {getPublishedRosterIdentity} from '@/application/published-roster-identities.mjs';
import {observeProfileCanvasFit} from '@/application/profile-canvas-fit.mjs';
import './player-profile-review.css';
import {useI18n} from './i18n';
import {displayLocale} from '../application/display-locale.mjs';
import {seasonData,leagueOf,competitionShort} from '../application/football-store';
import {PlayerCareer,PlayerSeasonTotals,usePerson} from './player-career';

function Detail({label,value='—'}:{label:string;value?:string}){
 return <div className="detail-line"><span>{label}</span><strong>{value}</strong></div>;
}
// Uses the approved Squad dossier's layout classes and typography. Opponents
// have no internal player actions and missing facts never become invented data.
export function OpponentPlayerProfile({player,club,titleRef}:{player:TeamPlayer;club:string;titleRef:RefObject<HTMLHeadingElement|null>}){
 const identity=getPublishedRosterIdentity(club,player);
 const playerId=typeof identity?.canonicalPlayerId==='string'?identity.canonicalPlayerId:undefined;
 const {t,teamName,personName}=useI18n();
 const season=seasonData().seasonLabel,league=competitionShort(leagueOf(club));
 // Facts missing from a squad rebuilt from team sheets come from the same person's official record.
 const career=usePerson(player.personKey),known=career.person;
 const country=player.country!=='—'?player.country:known?.nationality??'—',born=player.dateOfBirth??known?.dateOfBirth??null,height=player.heightCm??known?.heightCm??null;
 const viewport=useRef<HTMLDivElement>(null),canvas=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const box=viewport.current,content=canvas.current;if(!box||!content)return;
  return observeProfileCanvasFit(box,content,{widthOnly:true});
 },[player]);
 return <div ref={viewport} className="player-dossier opponent-dossier"><div ref={canvas} className="profile-canvas" data-fit="true">
 <header className="dossier-header dossier-hero" data-position={player.position}><span className="dossier-number" aria-label={player.shirtNumber!==null?`${t('Shirt number')} ${player.shirtNumber}`:undefined}>{player.shirtNumber??'—'}</span><div><p>{teamName(club)} · {season}</p><h1 ref={titleRef} tabIndex={-1}>{personName(player.name,player.nameTh)}</h1>{player.nameTh&&/[\u0E00-\u0E7F]/.test(player.nameTh)&&<p>{personName(player.name,player.nameTh)===player.name?player.nameTh:player.name}</p>}
  <ul className="dossier-facts"><li>{player.position}</li><li>{t(country)}</li>{(()=>{const age=ageOn(born,new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date()));return age!==null?<li>{t('{n} yrs',{n:age})}</li>:null})()}{height?<li>{height} cm</li>:null}</ul></div></header>
 <div className="profile-overview-label">{t('PLAYER OVERVIEW')} <span>{league?`${t(league)} · `:''}{season}</span></div>
 <PlayerSeasonTotals player={player} club={club}/>
 <div className="dossier-left"><section className="dossier-positions"><h2>{t('Playing positions')}</h2><div><span className="position-chip" data-position-group={player.position==='GK'?'GK':player.position==='DF'?'DEF':player.position==='FW'?'ATT':'MID'}>{player.position}</span></div><p>{t('Recorded position group. Specific playing roles are not available.')}</p></section>
 <div className="dossier-grid"><section><h2>{t('Personal details')}</h2><Detail label={t('Position')} value={player.position}/><Detail label={t('Nationality')} value={t(country)}/><Detail label={t('Date of birth')} value={born?new Intl.DateTimeFormat(displayLocale(),{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(born+'T12:00:00Z')):undefined}/><Detail label={t('Height')} value={height?`${height} cm`:undefined}/><Detail label={t('Preferred foot')}/></section><section><h2>{t('Squad & contract')}</h2><Detail label={t('Shirt number')} value={player.shirtNumber!==null?String(player.shirtNumber):undefined}/><Detail label={t('Joined')}/><Detail label={t('Contract expires')}/><Detail label={t('Loan status')}/></section></div></div>
 {/* Career and match log sit in the right column beside personal details (A3 profile layout). */}
 <div className="pc-after"><PlayerCareer player={player} club={club} state={career}/></div>
 {playerId&&<PlayerMatchHistory playerId={playerId}/>}</div></div>;
}
