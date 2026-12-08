"use client";
/**
 * Matches (8 Dec 2026, owner: phones lose people on the first page — "ต้นแบบเราจะเป็น fotmob"). One page for every
 * Thai League 1/2/3 and cup match of a day, FotMob-style: a strip of match days, then each competition's matches as
 * compact rows (kick-off or full time, both clubs, the score), the viewed club's match first, a ▶ mark when the goals
 * have official highlight clips. A row opens the match report; a club name opens the team page. Official data only.
 */
import {useMemo,useState,useSyncExternalStore} from 'react';
import {ChevronRight,Play} from 'lucide-react';
import {competitionById,competitionShort,seasonData,seasonLoadState} from '@/application/football-store';
import {isFixtureResult,isFixtureUpcoming,fixtureStatusLabel,fixtureDateLabel,bangkokToday} from '../application/matchday-fixture-state.mjs';
import {goalClipCount} from '@/application/goal-videos';
import {seasonGames,type CatalogFixture} from './use-fixture-catalog';
import {ClubCrest} from './club-crest';
import {ScrollRow} from './scroll-row';
import {usePublicFootballContext} from './public-football-context';
import {useI18n,tr} from './i18n';
import {roundText} from './round-label';

const onAddress=(cb:()=>void)=>{window.addEventListener('popstate',cb);return()=>window.removeEventListener('popstate',cb)};
const addDays=(day:string,n:number)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400_000).toISOString().slice(0,10);

/** The day to open on: today when it has matches, else the next match day, else the last one. */
export function openingDay(days:readonly string[],today:string):string|null{
 if(!days.length)return null;
 return days.find(d=>d>=today)??days[days.length-1];
}

function dayLabel(day:string,today:string){
 if(day===today)return tr('Today');
 if(day===addDays(today,-1))return tr('Yesterday');
 if(day===addDays(today,1))return tr('Tomorrow');
 return fixtureDateLabel(day,{weekday:'short',day:'numeric',month:'short'});
}

export function MatchesRoute(){
 const context=usePublicFootballContext();
 const {t,teamName}=useI18n();
 const asked=useSyncExternalStore<string|null|undefined>(onAddress,()=>new URLSearchParams(window.location.search).get('day'),()=>undefined);
 const today=bangkokToday();
 const games=useMemo(()=>seasonGames().filter(g=>g.date),[]);
 const days=useMemo(()=>[...new Set(games.map(g=>g.date!))].sort(),[games]);
 const [picked,setPicked]=useState<string|null>(null);
 const loading=asked===undefined||(context&&!context.ready)||seasonLoadState()==='pending';
 if(loading)return <section className="mx"><div className="mx-state" role="status" aria-busy="true">{t('Loading matches…')}</div></section>;
 const day=picked??(asked&&days.includes(asked)?asked:openingDay(days,today));
 const club=context?.selection.club?.name??null;
 const href=(path:string)=>context?.href(path)??path;
 const choose=(d:string)=>{setPicked(d);const u=new URL(window.location.href);u.searchParams.set('day',d);window.history.replaceState(window.history.state,'',u)};
 const onDay=games.filter(g=>g.date===day);
 // Competitions in the site's usual order (leagues, then cups); the viewed club's competition first.
 const groups=[...new Set(onDay.map(g=>g.tournament??0))].map(id=>({id,d:competitionById(id),list:onDay.filter(g=>(g.tournament??0)===id)
  .sort((a,b)=>Number(b.home===club||b.away===club)-Number(a.home===club||a.away===club)||a.kickoffAsDisplayed.localeCompare(b.kickoffAsDisplayed)||a.home.localeCompare(b.home))}))
  .sort((a,b)=>Number(b.list.some(g=>g.home===club||g.away===club))-Number(a.list.some(g=>g.home===club||g.away===club)));
 const near=days.indexOf(day??'');
 return <section className="mx" aria-labelledby="mx-title">
  <header className="mx-head">
   <h1 id="mx-title">{t('Scores')}</h1>
   <p>{t('Thai League 1–3 and cups · {season} · official results and fixtures',{season:seasonData().seasonLabel})}</p>
  </header>
  <ScrollRow className="mx-days" label={t('Match days')}>
   {days.map((d,i)=>Math.abs(i-near)>40?null:<button key={d} type="button" aria-pressed={d===day} data-today={d===today||undefined} onClick={()=>choose(d)}>
    <b>{dayLabel(d,today)}</b><small>{t('{n} matches',{n:games.filter(g=>g.date===d).length})}</small></button>)}
  </ScrollRow>
  {!day||!onDay.length?<p className="mx-state">{t('No matches on this day.')}</p>:
   <div className="mx-groups">
    <p className="mx-date">{fixtureDateLabel(day,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>
    {groups.map(({id,d,list})=><section key={id} className="mx-group" aria-label={d?tr(competitionShort(d)):String(id)}>
     <h2><span>{d?tr(competitionShort(d)):'—'}</span><small>{list[0]?roundText(list[0].round):''}</small><em>{t('{n} matches',{n:list.length})}</em></h2>
     <ul>{list.map(g=><MatchRow key={g.fixtureKey} game={g} club={club} today={today} href={href} teamName={teamName}/>)}</ul>
    </section>)}
   </div>}
  <p className="mx-foot">{t('A finished match opens its report: goals, line-ups and the goal clips (▶) where the official highlight shows them. Before kick-off, a club name opens its team page.')}</p>
 </section>;
}

export function MatchRow({game:g,club,today,href,teamName}:{game:CatalogFixture;club:string|null;today:string;href:(p:string)=>string;teamName:(n:string)=>string}){
 const done=isFixtureResult(g),upcoming=isFixtureUpcoming(g,today);
 const clips=done?goalClipCount(g):0;
 const mine=g.home===club||g.away===club;
 const winner=done?(g.homeScore!>g.awayScore!?'home':g.homeScore!<g.awayScore!?'away':null):null;
 const status=done?tr('FT'):upcoming?g.kickoffAsDisplayed||'—':tr(fixtureStatusLabel(g,today));
 // A finished match opens its report. Before kick-off there is no report yet (QC 8 Dec 2026: the row led to "no match
 // report"): the club's own match opens the opposition report, and in other matches each club name opens its team page.
 const link=done?href(`/match-report?match=${encodeURIComponent(g.fixtureKey)}`):mine?href('/#opposition'):null;
 const team=(name:string)=>link?<span>{teamName(name)}</span>:<a href={href(`/?team=${encodeURIComponent(name)}#competitions`)}>{teamName(name)}</a>;
 const body=<>
   <span className="mx-time" data-done={done||undefined}>{status}</span>
   <span className="mx-team mx-home" data-win={winner==='home'||undefined}>{team(g.home)}<ClubCrest name={g.home}/></span>
   <span className="mx-score" data-done={done||undefined}>{done?<>{g.homeScore}<i>–</i>{g.awayScore}</>:<i>{tr('vs')}</i>}</span>
   <span className="mx-team mx-away" data-win={winner==='away'||undefined}><ClubCrest name={g.away}/>{team(g.away)}</span>
   <span className="mx-end">{clips>0?<span className="mx-clips" title={tr('{n} goal clips',{n:clips})}><Play size={11} aria-hidden/>{clips}</span>:link?<ChevronRight size={15} aria-hidden/>:null}</span></>;
 return <li data-mine={mine||undefined}>
  {link?<a className="mx-row" href={link} aria-label={`${teamName(g.home)} ${done?`${g.homeScore}–${g.awayScore}`:tr('vs')} ${teamName(g.away)}`}>{body}</a>:<div className="mx-row">{body}</div>}
 </li>;
}
