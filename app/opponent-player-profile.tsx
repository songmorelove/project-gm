"use client";
import {useMemo,useState,useSyncExternalStore,type RefObject} from 'react';
import {PlayerMatchHistory} from './player-match-history';
import {ageOn,clipAssistsOf,countryShort,getTeamPlayers,type TeamPlayer} from '@/application/team-players';
import {squadRoles} from '@/application/squad-roles';
import {PLAYING_TIME_LABEL} from '@/application/playing-time';
import {onReportScope,reportScope} from '@/application/report-scope';
import {Flag} from './flag';
import {getPublishedRosterIdentity} from '@/application/published-roster-identities.mjs';
import {Champ7Badge} from './champ7-alumni-tab';
import './player-profile-review.css';
import {useI18n} from './i18n';
import {displayLocale} from '../application/display-locale.mjs';
import {seasonData} from '../application/football-store';
import {PlayerCareer,PlayerTeamSplit,usePerson} from './player-career';
import {PlayerGoalVideos} from './goal-videos';
import {TeamLink} from './app-links';
import {CompareFromProfile} from './player-compare';

const KPIS=[['appearances','Apps'],['starts','Starts'],['minutes','Min'],['goals','Goals'],['assists','Ast'],['yellowCards','YC']] as const;

// Player profile (design A, 18 Oct 2026): one slim identity card with this season's numbers, then the season by
// competition and earlier seasons on the left and the official match log on the right. Only official facts;
// anything unknown is left out or shown as "—", never 0.
export function OpponentPlayerProfile({player,club,titleRef,youth=false}:{player:TeamPlayer;club:string;titleRef:RefObject<HTMLHeadingElement|null>;
 /** Opened from the U-21 league (7–8 Nov 2026): the player's U-21 registration; the numbers are U-21 games. */ youth?:boolean}){
 const identity=getPublishedRosterIdentity(club,player);
 const playerId=typeof identity?.canonicalPlayerId==='string'?identity.canonicalPlayerId:undefined;
 const {t,teamName,personName}=useI18n();
 const season=seasonData().seasonLabel;
 // Facts missing from a squad rebuilt from team sheets come from the same person's official record.
 const career=usePerson(player.personKey),known=career.person;
 const country=player.country!=='—'?player.country:known?.nationality??'—',born=player.dateOfBirth??known?.dateOfBirth??null,height=player.heightCm??known?.heightCm??null;
 const photoUrl=player.photo??known?.photo??null;
 const [failed,setFailed]=useState<string|null>(null);
 const photo=photoUrl&&failed!==photoUrl?photoUrl:null;
 const age=ageOn(born,new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date()));
 const bornText=born?new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(born+'T12:00:00Z')):null;
 const other=player.nameTh&&/[฀-๿]/.test(player.nameTh)?(personName(player.name,player.nameTh)===player.name?player.nameTh:player.name):null;
 const clipAst=youth?null:clipAssistsOf(club,player);
 const stats={...(player.seasonTotals??player.stats),...(clipAst!==null?{assists:clipAst}:{})};
 const code=countryShort(player.countryCode??known?.nationalityCode);
 // Playing time from the official reports (13 Nov 2026).
 // Same matches as the squad table's choice (league only by default), so the label agrees with the row the coach
 // came from (QC 14 Nov 2026: the profile counted every competition while the table counted the league).
 const scopeChoice=useSyncExternalStore(onReportScope,reportScope,()=>'league' as const);
 const squadRows=getTeamPlayers(club)??[player];
 const multiComp=squadRows.some(p=>p.seasonCompetitions.length>1);
 const roles=useMemo(()=>youth?null:squadRoles(club,squadRows,scopeChoice==='league'?'competition':'all'),[club,squadRows,youth,scopeChoice]);
 const pt=roles?.playingTime.get(player.rowKey)??null;
 return <div className="player-dossier opponent-dossier pp" data-position={player.position}>
  <header className="dossier-hero pp-hero">
   <span className="pp-photo" data-position={player.position}>{photo?<>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photo} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(photo)}/></>:<svg viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="14" r="8"/><path d="M5 38c2-9 8-13 15-13s13 4 15 13z"/></svg>}
    <b aria-label={player.shirtNumber!==null?`${t('Shirt number')} ${player.shirtNumber}`:undefined}>{player.shirtNumber??'—'}</b></span>
   <div className="pp-who"><h1 ref={titleRef} tabIndex={-1}>{personName(player.name,player.nameTh)}</h1>
    <p>{other?<>{other} · </>:null}<TeamLink name={club}>{teamName(club)}</TeamLink>{youth?' U-21':''}</p>
    <ul className="pp-chips"><li className="pp-pos" data-position={player.position}>{player.position}</li>{country!=='—'&&<li title={t(country)} className="pp-nation"><Flag code={player.countryCode??known?.nationalityCode}/>{t(country)}{code&&code!==t(country)?<small> {code}</small>:null}</li>}{pt&&<li className="pp-pt" data-pt={pt.label} title={t('{label}: started {s} of the club’s {n} matches, {a} appearances, {m}′ = {p}% of the club’s minutes (official match reports).',{label:t(PLAYING_TIME_LABEL[pt.label]),s:pt.starts??'—',n:pt.matches,a:pt.appearances,m:pt.minutes??'—',p:pt.minutes===null?'—':Math.round(100*pt.minutes/(pt.matches*90))})}>{t(PLAYING_TIME_LABEL[pt.label])}{multiComp?<small> · {t(scopeChoice==='league'?'League only':'All competitions')}</small>:null}</li>}
     {age!==null&&<li>{t('{n} yrs',{n:age})}{bornText?` · ${bornText}`:''}</li>}{age===null&&bornText&&<li className="pp-bad-dob" title={t('The official record gives this birth date, which cannot be right for a league player.')}>{t('Age —')} · {t('official birth date {d} looks wrong',{d:bornText})}</li>}{height?<li>{height} cm</li>:null}<Champ7Badge nameTh={player.nameTh??known?.nameTh??null} dateOfBirth={born}/></ul>
    {!youth&&<CompareFromProfile player={player}/>}</div>
   <div className="pp-kpis"><dl>{KPIS.map(([k,label])=><div key={k}><dd data-zero={stats[k]===0||undefined}>{stats[k]??'—'}{k==='assists'&&clipAst!==null?<sup>*</sup>:null}</dd><dt>{t(label)}</dt></div>)}</dl>
    <p>{season} · {youth?t('U-21 League'):player.seasonTotals?t('All competitions'):t('This competition')}{clipAst!==null?<> · * {t('assists: league matches, read from the official highlights')}</>:null}</p></div>
  </header>
  <div className="pp-body">
   <div className="pp-col pp-left"><PlayerCareer player={player} club={club} state={career} part="tables"/><PlayerTeamSplit club={club} state={career}/><PlayerGoalVideos club={club} player={{providerPersonId:player.providerPersonId,name:player.name}}/></div>
   <div className="pp-col pp-right"><PlayerCareer player={player} club={club} state={career} part="log"/>
    {playerId&&<PlayerMatchHistory playerId={playerId}/>}</div>
  </div>
 </div>;
}
