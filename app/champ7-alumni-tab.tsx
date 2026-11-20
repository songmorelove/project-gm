"use client";
/**
 * "Now in the Thai League" (launch plan, 18 Nov 2026): บอล 7 สี award winners found in this season's Thai League
 * registrations, adults only (application/champ7-alumni.ts says how they are matched and why it is not proof).
 * Also the small badge on a Thai League player's profile when he is one of them.
 */
import {useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {GraduationCap} from 'lucide-react';
import {competitionKind,competitions,dataVersion,onSeasonData,seasonData} from '@/application/football-store';
import {toTeamPlayer} from '@/application/team-players';
import {ADULT,awardWinners,awardsOf,matchAlumni,type Champ7Alumnus,type Champ7Award,type LeagueRegistration} from '@/application/champ7-alumni';
import type {Champ7Data} from '@/application/champ7';
import {loadChamp7} from './champ7-data';
import {ClubCrest} from './club-crest';
import {useI18n} from './i18n';
import './champ7-alumni.css';

const bangkokDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());

/** This season's registrations (league and cups) from the loaded season data. */
function registrations():LeagueRegistration[]{
 const out:LeagueRegistration[]=[];
 for(const d of competitions()){const kind=competitionKind(d);
  for(const team of d.teams)for(const raw of d.squads[String(team.id)]??[]){const p=toTeamPlayer(raw);
   out.push({nameTh:p.nameTh,dateOfBirth:p.dateOfBirth,club:team.name,league:kind,tournament:d.tournament,
    searchKey:kind==='cup'?null:`${d.tournament}|${team.name}|${p.rowKey}`});}}
 return out;
}

function useSeasonReady(){
 useSyncExternalStore(onSeasonData,dataVersion,dataVersion);
 const s=seasonData();
 return {ready:!!s.seasonLabel&&competitions().length>0,season:s.seasonLabel??null,version:dataVersion()};
}

/** The player's own profile in the player search (league registrations). */
const profileHref=(key:string)=>`/?dbPlayer=${encodeURIComponent(key)}#players`;

function awardText(a:Champ7Award,t:ReturnType<typeof useI18n>['t']){
 return `${a.award==='best'?t('Best player award'):t('Competition top scorer')} ${a.year}`;
}

export function Champ7Alumni({data}:{data:Champ7Data}){
 const {t,teamName}=useI18n();
 const {ready,season,version}=useSeasonReady();
 const awards=useMemo(()=>awardsOf(data.champions),[data]);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const alumni=useMemo(()=>ready?matchAlumni(awards,registrations(),bangkokDay()):[],[awards,ready,version]);
 if(!ready)return <div className="c7-tab"><div className="c7-loading" role="status" aria-busy="true">{t('Loading…')}</div></div>;
 const level=(l:LeagueRegistration['league'])=>l==='cup'?t('Cup'):t(l==='T1'?'Thai League 1':l==='T2'?'Thai League 2':'Thai League 3');
 return <div className="c7-tab c7a">
  <header className="c7a-head">
   <h2><GraduationCap size={18} aria-hidden/>{t('Schools 7-a-side award winners now in the Thai League')}</h2>
   <p className="c7a-count">{t('{n} of the {m} best players and top scorers in the roll of honour are registered with a Thai League club in {season}.',{n:alumni.length,m:awardWinners(awards),season:season??''})}</p>
   <p className="c7a-how">{t('Matched by exactly the same Thai first name and surname, and an age that fits school age in the award year. That is a strong sign, not a confirmation from the club or the player. Only players aged {adult} or over are shown; a name spelt differently is not found.',{adult:ADULT})}</p>
  </header>
  {alumni.length?<ol className="c7a-list">{alumni.map(a=><AlumnusRow key={a.name+a.dateOfBirth} a={a} level={level} teamName={teamName}/>)}</ol>
   :<p className="c7-empty">{t('No award winner found in this season’s registrations.')}</p>}
 </div>;
}

function AlumnusRow({a,level,teamName}:{a:Champ7Alumnus;level:(l:LeagueRegistration['league'])=>string;teamName:(n:string)=>string}){
 const {t}=useI18n();
 // One line per club: the league registration if there is one, else the cup.
 const clubs=[...new Map(a.clubs.map(c=>[c.club,c])).values()].map(c=>a.clubs.find(x=>x.club===c.club&&x.league!=='cup')??c);
 const link=clubs.find(c=>c.searchKey)?.searchKey??null;
 return <li className="c7-card c7a-row">
  <div className="c7a-who">
   {link?<a className="c7a-name" href={profileHref(link)}>{a.name}</a>:<span className="c7a-name">{a.name}</span>}
   <span className="c7a-awards">{a.awards.map(x=>awardText(x,t)).join(' · ')}{a.schools.length?` · ${a.schools.join(', ')}`:''}</span>
  </div>
  <ul className="c7a-clubs">{clubs.map(c=><li key={c.club}><ClubCrest name={c.club}/><span>{teamName(c.club)}</span><small data-level={c.league}>{level(c.league)}</small></li>)}</ul>
 </li>;
}

/** On a Thai League player's profile: "บอล 7 สี · Top scorer 2019 · school", adults only, same match as the list. */
export function Champ7Badge({nameTh,dateOfBirth}:{nameTh:string|null;dateOfBirth:string|null}){
 const {t}=useI18n();
 const [data,setData]=useState<Champ7Data|null>(null);
 useEffect(()=>{if(!nameTh||!dateOfBirth)return;let live=true;loadChamp7().then(d=>{if(live)setData(d)},()=>{});return()=>{live=false}},[nameTh,dateOfBirth]);
 const hit=useMemo(()=>{if(!data||!nameTh||!dateOfBirth)return null;
  return matchAlumni(awardsOf(data.champions),[{nameTh,dateOfBirth,club:'',league:'T1',tournament:0,searchKey:null}],bangkokDay())[0]??null},[data,nameTh,dateOfBirth]);
 if(!hit)return null;
 return <li className="pp-c7" title={t('Matched by name and age with the Schools 7-a-side roll of honour; not confirmed.')}>
  <a href="/champ7?tab=alumni"><GraduationCap size={13} aria-hidden/>{t('Schools 7-a-side')} · {hit.awards.map(x=>awardText(x,t)).join(' · ')}{hit.schools.length?` · ${hit.schools[0]}`:''}</a></li>;
}
