"use client";
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,ArrowUpRight,ChevronRight} from 'lucide-react';
import snapshot from '@/data-staging/thai-league-2/2026-27/official-snapshot.json';
import {thaiLeague2} from '@/application/public-dataset';
const schedule={matches:thaiLeague2.matches};
import {isResult,matchKey,teamOverview,teamScore,type TeamMatch} from '@/application/team-overview';
import {ClubCrest} from './club-crest';
import './team-overview.css';
import {getTeamPlayers} from '@/application/team-players';
import {TeamPlayers} from './team-players';
import {fixtureDateLabel as date,fixtureStatusLabel,isFixtureUpcoming} from '../application/matchday-fixture-state.mjs';

export function useTeamRoute(){
 // Public History API calls must not echo framework-internal history markers.
 // Otherwise the address changes without updating the router's canonical URL.
 const [name,setName]=useState<string|null>(null);
 const wasOpen=useRef(false);
 useEffect(()=>{const read=()=>setName(new URLSearchParams(location.search).get('team'));read();addEventListener('popstate',read);addEventListener('hashchange',read);return()=>{removeEventListener('popstate',read);removeEventListener('hashchange',read)}},[]);
 useLayoutEffect(()=>{if(name===null&&wasOpen.current){document.querySelector<HTMLButtonElement>('.md-hub tr.selected .md-club-button')?.focus({preventScroll:true})}wasOpen.current=name!==null},[name]);
 function open(name:string|null){const url=new URL(location.href);url.searchParams.delete('opponentPlayer');if(name)url.searchParams.set('team',name);else url.searchParams.delete('team');history.pushState(null,'',url.toString());setName(name)}
 return {name,open};
}
export function TeamOverview({name,onBack,onTeam,renderMatch,matches=schedule.matches}:{name:string;onBack:()=>void;onTeam:(name:string)=>void;renderMatch:(m:TeamMatch)=>ReactNode;matches?:TeamMatch[]}){
 const model=teamOverview(name,snapshot.standings,matches,snapshot.observedOn);
 const players=getTeamPlayers(name);
 const [tab,setTab]=useState('Overview');
 useEffect(()=>{const read=()=>{if(new URLSearchParams(location.search).has('opponentPlayer'))setTab('Squad')};read();addEventListener('popstate',read);return()=>removeEventListener('popstate',read)},[]);
 const [filter,setFilter]=useState('All');
 const [match,setMatch]=useState<TeamMatch|null>(null);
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
 const back=<button className="to-back" onClick={onBack}><ArrowLeft size={16}/>Competitions</button>;
 if(!model)return <section className="to-page">{back}<h1 ref={title} tabIndex={-1}>Team not found</h1></section>;
 const next=model.upcoming[0];
 function rows(list:TeamMatch[]){return list.length?list.map(m=>{
  const opponent=m.home===name?m.away:m.home, score=teamScore(m,name);
  return <button className="to-match-row" key={matchKey(m)} onClick={()=>openMatch(m)}>
   <time>{date(m.date)}<small>MW {m.round}</small></time>
   <ClubCrest name={opponent}/><strong>{opponent}</strong><span className="to-venue">{m.home===name?'Home':'Away'}</span>
   <b>{score?score.scored+' – '+score.conceded:isFixtureUpcoming(m)?m.kickoffAsDisplayed:fixtureStatusLabel(m)}</b>
   <span className="to-result" data-result={score?.result}>{score?.result??'–'}</span><ChevronRight size={15}/>
  </button>
 }):<p className="to-empty">No matches available.</p>}
 const list=filter==='Results'?model.results:filter==='Upcoming'?model.fixtures.filter(isFixtureUpcoming):filter==='Other statuses'?model.fixtures.filter(m=>!isResult(m)&&!isFixtureUpcoming(m)):model.fixtures;
 return <section className="to-page" ref={page} aria-label="Team overview">
  <header className="to-heading">{back}<ClubCrest name={name}/><div><h1 ref={title} tabIndex={-1}>{name}</h1><p title={'Updated '+snapshot.observedOn}>Thai League 2 · 2026/27</p></div>
   <select aria-label="Select team" value={name} onChange={e=>onTeam(e.target.value)}>{snapshot.standings.map(r=><option key={String(r[1])}>{r[1]}</option>)}</select>
  </header>
  <nav className="to-tabs" aria-label="Team views">{(players?['Overview','Fixtures & results','Squad']:['Overview','Fixtures & results']).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{if(t===tab)return;const url=new URL(location.href);url.searchParams.delete('opponentPlayer');history.replaceState(null,'',url);returnContext.current=null;setTab(t);setMatch(null)}}>{t}</button>)}</nav>
  {match?<article className="to-panel to-match-detail"><button className="to-back" onClick={()=>setMatch(null)}><ArrowLeft size={16}/>Back to {tab.toLowerCase()}</button><div className="to-scroll" tabIndex={0}>{renderMatch(model.fixtures.find(m=>matchKey(m)===matchKey(match))??match)}</div></article>:
  tab==='Squad'&&players?<TeamPlayers players={players} club={name}/>:tab==='Overview'?<div className="to-grid">
   <div className="to-main">
    <section className="to-statistics" aria-label="Season statistics">
     <div><small>LEAGUE POSITION</small><strong>{model.row[0]}<em> / 18</em></strong></div><div><small>POINTS</small><strong>{model.row[9]}</strong></div><div><small>PLAYED</small><strong>{model.row[2]}</strong></div>
     <p><span>Won <b>{model.row[3]}</b></span><span>Drawn <b>{model.row[4]}</b></span><span>Lost <b>{model.row[5]}</b></span><span>Goals <b>{model.row[6]} : {model.row[7]}</b></span><span>GD <b>{Number(model.row[8])>0?'+':''}{model.row[8]}</b></span></p>
    </section>
    <article className="to-panel to-results"><header><h2>Recent results</h2><small>Latest first · team score first</small></header><div className="to-scroll" tabIndex={0} aria-label="Recent team results">{rows(model.results)}</div></article>
   </div>
   <aside className="to-side">
    <article className="to-next"><small>NEXT MATCH</small>{next?<><div className="to-next-clubs"><div><ClubCrest name={next.home}/><strong>{next.home}</strong></div><span>vs</span><div><ClubCrest name={next.away}/><strong>{next.away}</strong></div></div><p>{date(next.date)} · {next.kickoffAsDisplayed} · {next.home===name?'Home':'Away'}</p><p>{next.venue??'Venue to be confirmed'}</p><button onClick={()=>openMatch(next)}>View fixture <ArrowUpRight size={16}/></button></>:<p>No upcoming fixture available.</p>}</article>
    <article className="to-panel to-upcoming"><header><h2>Upcoming</h2></header><div className="to-scroll" tabIndex={0}>{model.upcoming.slice(1,6).map(m=><button key={matchKey(m)} onClick={()=>openMatch(m)}><small>{date(m.date)} · {m.home===name?'Home':'Away'}</small><strong>{m.home===name?m.away:m.home}</strong><ChevronRight size={14}/></button>)}</div></article>
   </aside>
  </div>:<article className="to-panel to-fixtures"><header><h2>Fixtures & results <small>{list.length} matches</small></h2><select aria-label="Team match filter" value={filter} onChange={e=>setFilter(e.target.value)}>{['All','Results','Upcoming','Other statuses'].map(f=><option key={f}>{f}</option>)}</select></header><div className="to-scroll" tabIndex={0} aria-label="Team fixtures">{rows(list)}</div></article>}
 </section>;
}
