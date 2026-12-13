"use client";
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react';
import {allMatches,competitionShort,leagueOf,standingsGroups,seasonData} from '@/application/football-store';
import {tr,teamTr,useI18n} from './i18n';
import {isResult,matchKey,teamOverview,teamScore,type TeamMatch} from '@/application/team-overview';
import {ClubCrest} from './club-crest';
import {getTeamPlayers} from '@/application/team-players';
import {TeamPlayers} from './team-players';
import {TeamOverviewMain,TeamFixturesView} from './team-overview-main';
import {Glance} from './public-squad';
import {PositionDepthView} from './position-depth';
import {ScopeSwitch} from './opposition-briefing';
import {useFitCount} from './use-shrink-rows';
import {goBack,useCanGoBack} from './nav-trail';
import {CompetitionLink} from './app-links';
import {zoneName} from '@/application/league-zones';
import {CoachLine} from './coaches-page';
import {OppositionTabLink} from './team-tabs';
import {roundText} from './round-label';
import {fixtureDateLabel as date,fixtureStatusLabel,isFixtureUpcoming,bangkokToday} from '../application/matchday-fixture-state.mjs';
const show=(v:string|number|null|undefined)=>v===null||v===undefined?'—':v;

export function useTeamRoute(){
 // Public History API calls must not echo framework-internal history markers.
 // Otherwise the address changes without updating the router's canonical URL.
 const [name,setName]=useState<string|null>(null);
 // The section the team page was opened from (calendar or results, 26 Oct): Back returns there.
 const [from,setFrom]=useState<string|null>(null);
 const wasOpen=useRef(false);
 useEffect(()=>{const read=()=>{const q=new URLSearchParams(location.search);setName(q.get('team'));setFrom(q.get('from'))};read();addEventListener('popstate',read);addEventListener('hashchange',read);return()=>{removeEventListener('popstate',read);removeEventListener('hashchange',read)}},[]);
 useLayoutEffect(()=>{if(name===null&&wasOpen.current){document.querySelector<HTMLButtonElement>('.md-hub tr.selected .md-club-button')?.focus({preventScroll:true})}wasOpen.current=name!==null},[name]);
 function open(name:string|null){const url=new URL(location.href);url.searchParams.delete('opponentPlayer');url.searchParams.delete('from');if(name)url.searchParams.set('team',name);else url.searchParams.delete('team');history.pushState(null,'',url.toString());setName(name);setFrom(null)}
 function back(){if(!from)return open(null);if(from==='lineup'){history.back();return;}
  // Opened from a link elsewhere on the site (3 Nov): Back returns to that page.
  if(from==='link'){const u=new URL(location.href);for(const k of ['team','from','opponentPlayer'])u.searchParams.delete(k);u.hash='competitions';goBack(u.pathname+u.search+u.hash);return;}const url=new URL(location.href);for(const k of ['team','from','opponentPlayer'])url.searchParams.delete(k);url.hash=from;history.pushState(null,'',url.toString());dispatchEvent(new PopStateEvent('popstate'))}
 return {name,from,open,back};
}
/** Opens a club's team page (League & Stats › team) from another section; its Back button returns to that section. */
export function openTeamPage(name:string,from?:string){
 const url=new URL(location.href);url.searchParams.delete('opponentPlayer');url.searchParams.set('team',name);
 if(from)url.searchParams.set('from',from);else url.searchParams.delete('from');
 url.hash='competitions';history.pushState(null,'',url.toString());dispatchEvent(new PopStateEvent('popstate'));
}
export function TeamOverview({name,onBack,backLabel='League & Stats',onTeam,renderMatch,matches=allMatches()}:{name:string;onBack:()=>void;backLabel?:string;onTeam:(name:string)=>void;renderMatch:(m:TeamMatch)=>ReactNode;matches?:TeamMatch[]}){
 // The club's own league table (its group, for regional leagues); cups have no table.
 const {locale}=useI18n();
 const league=leagueOf(name);
 const group=league?standingsGroups(league).find(g=>g.rows.some(r=>r[1]===name))??null:null;
 const table=group?.rows??[];
 const model=teamOverview(name,table,matches,bangkokToday());
 const players=getTeamPlayers(name);
 const [tab,setTab]=useState('Overview');
 // view=fixtures|squad: a tab opened from the team tabs on the Opposition report (one team page, 3 Nov).
 useEffect(()=>{const read=()=>{const q=new URLSearchParams(location.search);if(q.has('opponentPlayer')||q.get('view')==='squad')setTab('Squad');else if(q.get('view')==='positions')setTab('Depth chart');else if(q.get('view')==='fixtures')setTab('Fixtures & results')};read();addEventListener('popstate',read);return()=>removeEventListener('popstate',read)},[]);
 const [filter,setFilter]=useState('All');
 const [match,setMatch]=useState<TeamMatch|null>(null);
 // One screen (21 Oct): match lists show the rows that fit and page with ‹ ›.
 const resultsBox=useRef<HTMLDivElement>(null),fixturesBox=useRef<HTMLDivElement>(null);
 const resPer=useFitCount(resultsBox,'.to-match-row',{deps:[tab,name,match]}),fixPer=useFitCount(fixturesBox,'.to-match-row',{deps:[tab,name,filter,match]});
 const upBox=useRef<HTMLDivElement>(null),upPer=useFitCount(upBox,'button',{deps:[tab,name,match]});
 const [resPage,setResPage]=useState(0),[fixPage,setFixPage]=useState(0);
 useEffect(()=>{setResPage(0);setFixPage(0)},[name,filter]);
 const pageOf=(list:TeamMatch[],per:number|null,p:number)=>{const pages=per?Math.max(1,Math.ceil(list.length/per)):1,pg=Math.min(p,pages-1);return {pages,pg,items:per?list.slice(pg*per,pg*per+per):list}};
 const pager=(pages:number,pg:number,set:(n:number)=>void)=>pages>1?<span className="to-pager"><button type="button" aria-label={tr('Previous page')} disabled={pg===0} onClick={()=>set(pg-1)}><ChevronLeft size={14}/></button><b>{pg+1} / {pages}</b><button type="button" aria-label={tr('Next page')} disabled={pg>=pages-1} onClick={()=>set(pg+1)}><ChevronRight size={14}/></button></span>:null;
 const title=useRef<HTMLHeadingElement>(null);
 const page=useRef<HTMLElement>(null);
 const returnContext=useRef<{scroll:number[];button:number}|null>(null);
 useLayoutEffect(()=>{
  if(match){page.current?.querySelector<HTMLButtonElement>('.to-match-detail .to-back')?.focus({preventScroll:true});return}
  const saved=returnContext.current;
  if(!saved||!page.current)return;
  page.current.querySelectorAll<HTMLElement>('.to-scroll').forEach((el,i)=>{el.scrollTop=saved.scroll[i]??0});
  page.current.querySelectorAll<HTMLButtonElement>('button')[saved.button]?.focus({preventScroll:true});
  returnContext.current=null;
 },[match]);
 function openMatch(m:TeamMatch){
  const el=page.current;
  if(el)returnContext.current={scroll:Array.from(el.querySelectorAll('.to-scroll'),node=>node.scrollTop),button:Array.from(el.querySelectorAll('button')).indexOf(document.activeElement as HTMLButtonElement)};
  setMatch(m);
 }
 useEffect(()=>{title.current?.focus()},[]);
 // Opened from a link: the top bar's Back does the same, so the page's own plain "Back" is left out (4 Nov walkthrough).
 const canGoBack=useCanGoBack();
 const back=backLabel==='Back'&&canGoBack?null:<button className="to-back" onClick={onBack}><ArrowLeft size={16}/>{tr(backLabel)}</button>;
 if(!model)return <section className="to-page">{back}<h1 ref={title} tabIndex={-1}>Team not found</h1></section>;
 const next=model.upcoming[0];
 function rows(list:TeamMatch[]){return list.length?list.map(m=>{
  const opponent=m.home===name?m.away:m.home, score=teamScore(m,name);
  return <button className="to-match-row" key={matchKey(m)} onClick={()=>openMatch(m)}>
   <time>{date(m.date)}<small>{roundText(m.round)}</small></time>
   <ClubCrest name={opponent}/><strong>{teamTr(opponent)}</strong><span className="to-venue">{m.home===name?tr('Home'):tr('Away')}</span>
   <b>{score?score.scored+' – '+score.conceded:isFixtureUpcoming(m)?m.kickoffAsDisplayed:tr(fixtureStatusLabel(m))}</b>
   <span className="to-result" data-result={score?.result}>{score?tr(score.result):'–'}</span><ChevronRight size={15}/>
  </button>
 }):<p className="to-empty">{tr('No matches available.')}</p>}
 const list=filter==='Results'?model.results:filter==='Upcoming'?model.fixtures.filter(isFixtureUpcoming):filter==='Other statuses'?model.fixtures.filter(m=>!isResult(m)&&!isFixtureUpcoming(m)):model.fixtures;
 return <section className="to-page" ref={page} aria-label={tr('Team overview')}>
  <header className="to-heading">{back}<ClubCrest name={name}/><div><h1 ref={title} tabIndex={-1}>{teamTr(name)}</h1><p>{league?<CompetitionLink tournament={league.tournament}>{tr(competitionShort(league))}</CompetitionLink>:'—'}{group?.group&&standingsGroups(league!).length>1?<> · <CompetitionLink tournament={league!.tournament} zone={group.group}>{tr(zoneName(group.group))}</CompetitionLink></>:null} · {seasonData().seasonLabel}<CoachLine club={name}/></p></div>
   <select aria-label={tr('Select team')} value={name} onChange={e=>onTeam(e.target.value)}>{table.map(r=><option key={r[1]} value={r[1]}>{teamTr(r[1])}</option>)}</select>
  </header>
  <nav className="to-tabs" aria-label={tr('Team views')}>{(players?['Overview','Fixtures & results','Squad','Depth chart']:['Overview','Fixtures & results']).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{if(t===tab)return;const url=new URL(location.href);url.searchParams.delete('opponentPlayer');if(url.searchParams.get('view')==='positions')url.searchParams.delete('view');history.replaceState(null,'',url);returnContext.current=null;setTab(t);setMatch(null)}}>{tr(t)}</button>)}<OppositionTabLink club={name}/>{tab==='Squad'&&players&&!match&&<Glance players={players} club={name}/>}</nav>
  {match?<article className="to-panel to-match-detail"><button className="to-back" onClick={()=>setMatch(null)}><ArrowLeft size={16}/>{tr('Back to {view}',{view:tr(tab)})}</button><div className="to-scroll" tabIndex={0}>{renderMatch(model.fixtures.find(m=>matchKey(m)===matchKey(match))??match)}</div></article>:
  tab==='Depth chart'&&players?<div className="to-panel to-positions"><ScopeSwitch/><PositionDepthView club={name} season={seasonData().seasonLabel} players={players}/></div>:tab==='Squad'&&players?<div className="to-squad"><TeamPlayers players={players} club={name} paged={false} backLabel={tr('Back to {view}',{view:tr('Squad')})}/></div>:tab==='Overview'?<TeamOverviewMain name={name} model={model} table={table} league={league} players={players} onOpen={openMatch} onTeam={onTeam}/>:<TeamFixturesView name={name} model={model} table={table} onOpen={openMatch} onTeam={onTeam}/>}
 </section>;
}
