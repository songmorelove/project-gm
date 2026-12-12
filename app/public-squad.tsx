"use client";
import {useEffect,useRef,useState} from 'react';
import {navigate} from './nav-trail';
import {getTeamPlayers,squadGlance} from '../application/team-players';
import {departedFor} from '../application/departed-players';
import {ScopeSwitch,useReportScope} from './opposition-briefing';
import {seasonData,leagueOf,competitionShort} from '../application/football-store';
import {TeamPlayers} from './team-players';
import {TeamAnalysisView} from './team-analysis-view';
import {PositionDepthView} from './position-depth';
import {PublicContextUnavailable,usePublicFootballContext} from './public-football-context';
import {GoalAnalysis} from './goal-analysis';
import type {ClubGoalVideo} from '@/application/goal-videos';
import {seasonGames} from './use-fixture-catalog';
import {useI18n} from './i18n';

/** Long names (e.g. "Pedro Henrique Cortes Oliveira Gois") use the shirt name and number so the header isn't cut with "…". */
function shortName(p:{shirtName?:string|null;shirtNumber?:number|null},full:string){
 if(full.length<=20)return full;
 const words=full.split(/\s+/);
 const shirt=p.shirtName?p.shirtName.toLowerCase().replace(/(^|[\s-])\p{L}/gu,m=>m.toUpperCase()):`${words[0]} ${words[words.length-1]}`;
 return p.shirtNumber!=null?`#${p.shirtNumber} ${shirt}`:shirt;
}
export function Glance({players,club}:{players:NonNullable<ReturnType<typeof getTeamPlayers>>;club?:string}){
 const {t,personName}=useI18n();
 // League by default, like the table under it (12 Nov 2026); a club with only league matches reads the same either way.
 const league=useReportScope()==='league';
 const g=squadGlance(players,new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date()),league?'competition':'all');
 // Players who played and have left count as used (12 Nov 2026); the registered number stays the official list.
 const left=club?departedFor(club,players,league).filter(p=>(p.stats.appearances??0)>0).length:0;
 const top=g.topScorer;
 return <section className="sq-glance" aria-label={t('Squad at a glance')}>
  <div><span>{t('Players used')}</span><strong>{g.used+left}<small> / {g.registered}</small></strong><p>{left?t('played this season, {n} of them not in the squad list',{n:left}):t('played at least one minute this season')}</p></div>
  <div><span>{t('Age by minutes played')}</span><strong>{g.minutesAge??'—'}</strong><p>{t('average age, weighted by minutes')}</p></div>
  <div><span>{t('Foreign players')}</span><strong>{g.foreign}</strong><p>{t('in the registered squad')}</p></div>
  <div><span>{t('Top scorer')}</span><strong className="sq-name" title={top&&g.topCount<=1?personName(top.name,top.nameTh):undefined}>{!top?'—':g.topCount>1?t('{n} players',{n:g.topCount}):<>{shortName(top,personName(top.name,top.nameTh))}<small> · {t('{n} goals',{n:g.topGoals})}</small></>}</strong><p>{!top?t('No goals recorded yet.'):g.topCount>1?t(league?'{n} goal each · league matches':'{n} goal each · all competitions',{n:g.topGoals}):t(league?'League matches':'All competitions')}</p></div>
 </section>;
}

export function PublicSquad({club,season}:{club:string;season:string}){
 const page=useRef<HTMLElement>(null),[height,setHeight]=useState<number>();
 useEffect(()=>{const element=page.current;if(!element)return;// Fill the window when there is room for a usable table; on short windows let the whole page scroll instead.
 const measure=()=>{// One-screen layout (a4-fit.css): CSS sizes the page; only phones flow.
if(matchMedia('(min-width: 761px) and (min-height: 480px)').matches){setHeight(0);return;}
const room=innerHeight-(element.getBoundingClientRect().top+scrollY)-24;setHeight(room>=700&&matchMedia('(min-width: 1101px)').matches?room:undefined);};measure();const observer=new ResizeObserver(measure);observer.observe(element);addEventListener('resize',measure);return()=>{observer.disconnect();removeEventListener('resize',measure)};},[]);
 const players=seasonData().seasonLabel===season?getTeamPlayers(club):null;
 // Players | Our team (?squadTab=analysis), kept in the URL so Home can link straight to the analysis.
 // Goals (?squadTab=goals, owner 25 Oct): our goals scored and conceded with the clip readings, as for opponents.
 type Tab='players'|'analysis'|'goals'|'positions';
 const [tab,setTab]=useState<Tab>('players');
 useEffect(()=>{const read=()=>{const v=new URLSearchParams(location.search).get('squadTab');setTab(v==='analysis'||v==='goals'||v==='positions'?v:'players')};read();addEventListener('popstate',read);return()=>removeEventListener('popstate',read);},[]);
 const choose=(next:Tab)=>{setTab(next);const u=new URL(location.href);if(next!=='players')u.searchParams.set('squadTab',next);else u.searchParams.delete('squadTab');history.pushState(history.state,'',u);};
 const openReport=(g:ClubGoalVideo)=>{const m=seasonGames().find(x=>x.date===g.match.date&&x.home===g.match.home&&x.away===g.match.away);const h=m?`/match-report?match=${encodeURIComponent(m.fixtureKey)}`:'/#fixtures';navigate(publicContext?.href(h)??h)};
 const publicContext=usePublicFootballContext();
 const league=leagueOf(club);
 const {t,teamName}=useI18n();
 const leagueName=league?t(competitionShort(league)):null;
 return <section ref={page} className="gm-public-squad" data-flow={height===undefined?'page':'fit'} style={height?{height}:undefined} aria-label={`${club} squad`}>
  <header><h1>{t('Squad')}</h1><p>{teamName(club)} · {leagueName?`${leagueName} · `:''}{season}</p>{players&&<nav className="sq-tabs" aria-label={t('Squad sections')}><button type="button" aria-pressed={tab==='players'} onClick={()=>choose('players')}>{t('Players')}</button><button type="button" aria-pressed={tab==='analysis'} onClick={()=>choose('analysis')}>{t('Our team')}</button><button type="button" aria-pressed={tab==='goals'} onClick={()=>choose('goals')}>{t('Goals')}</button><button type="button" aria-pressed={tab==='positions'} onClick={()=>choose('positions')}>{t('Depth chart')}</button></nav>}{players&&tab!=='players'&&<ScopeSwitch/>}</header>
  {players&&tab==='positions'?<div className="sq-positions"><PositionDepthView club={club} season={season} players={players}/></div>:players&&tab==='goals'?<div className="sq-goals"><GoalAnalysis key={club+':'+season} club={club} onReport={openReport} scoped/></div>:players&&tab==='analysis'?<TeamAnalysisView club={club} season={season} players={players}/>:<>{players&&<Glance players={players} club={club}/>}
  {players?<TeamPlayers key={club+':'+season} players={players} club={club} paged={false} profileLabel={t('Player profile')} backLabel={t('Back to Squad')}/>:<PublicContextUnavailable title={t('Squad unavailable')} message={t('The squad for this club and season is not available yet.')}/>}</>}
 </section>;
}
