"use client";
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react';
import {allMatches,leagueOf,standingsGroups,seasonData} from '@/application/football-store';
import {tr,teamTr,useI18n} from './i18n';
import {isResult,matchKey,teamOverview,teamScore,type TeamMatch} from '@/application/team-overview';
import {ClubCrest} from './club-crest';
import './team-overview.css';
import {getTeamPlayers} from '@/application/team-players';
import {TeamPlayers} from './team-players';
import {useFitCount} from './use-shrink-rows';
import {roundText} from './round-label';
import {fixtureDateLabel as date,fixtureStatusLabel,isFixtureUpcoming,bangkokToday} from '../application/matchday-fixture-state.mjs';
const show=(v:string|number|null|undefined)=>v===null||v===undefined?'—':v;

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
export function TeamOverview({name,onBack,onTeam,renderMatch,matches=allMatches()}:{name:string;onBack:()=>void;onTeam:(name:string)=>void;renderMatch:(m:TeamMatch)=>ReactNode;matches?:TeamMatch[]}){
 // The club's own league table (its group, for regional leagues); cups have no table.
 const {locale}=useI18n();
 const league=leagueOf(name);
 const group=league?standingsGroups(league).find(g=>g.rows.some(r=>r[1]===name))??null:null;
 const table=group?.rows??[];
 const model=teamOverview(name,table,matches,bangkokToday());
 const players=getTeamPlayers(name);
 const [tab,setTab]=useState('Overview');
 useEffect(()=>{const read=()=>{if(new URLSearchParams(location.search).has('opponentPlayer'))setTab('Squad')};read();addEventListener('popstate',read);return()=>removeEventListener('popstate',read)},[]);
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
 const back=<button className="to-back" onClick={onBack}><ArrowLeft size={16}/>{tr('League & Stats')}</button>;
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
  <header className="to-heading">{back}<ClubCrest name={name}/><div><h1 ref={title} tabIndex={-1}>{teamTr(name)}</h1><p>{league?((locale==='th'?league.competition?.nameTh:null)??league.competition?.name):'—'}{group?.group&&standingsGroups(league!).length>1?` · ${tr(group.group.charAt(0)+group.group.slice(1).toLowerCase())}`:''} · {seasonData().seasonLabel}</p></div>
   <select aria-label={tr('Select team')} value={name} onChange={e=>onTeam(e.target.value)}>{table.map(r=><option key={r[1]} value={r[1]}>{teamTr(r[1])}</option>)}</select>
  </header>
  <nav className="to-tabs" aria-label={tr('Team views')}>{(players?['Overview','Fixtures & results','Squad']:['Overview','Fixtures & results']).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{if(t===tab)return;const url=new URL(location.href);url.searchParams.delete('opponentPlayer');history.replaceState(null,'',url);returnContext.current=null;setTab(t);setMatch(null)}}>{tr(t)}</button>)}</nav>
  {match?<article className="to-panel to-match-detail"><button className="to-back" onClick={()=>setMatch(null)}><ArrowLeft size={16}/>{tr('Back to {view}',{view:tr(tab)})}</button><div className="to-scroll" tabIndex={0}>{renderMatch(model.fixtures.find(m=>matchKey(m)===matchKey(match))??match)}</div></article>:
  tab==='Squad'&&players?<TeamPlayers players={players} club={name}/>:tab==='Overview'?<div className="to-grid">
   <div className="to-main">
    <section className="to-statistics" aria-label={tr('Season statistics')}>
     <div><small>{tr('LEAGUE POSITION')}</small><strong>{show(model.row[0])}<em> / {table.length}</em></strong></div><div><small>{tr('POINTS')}</small><strong>{show(model.row[9])}</strong></div><div><small>{tr('PLAYED')}</small><strong>{show(model.row[2])}</strong></div>
     <p><span>{tr('Won')} <b>{show(model.row[3])}</b></span><span>{tr('Drawn')} <b>{show(model.row[4])}</b></span><span>{tr('Lost')} <b>{show(model.row[5])}</b></span><span>{tr('Goals')} <b>{show(model.row[6])} : {show(model.row[7])}</b></span><span>{tr('GD')} <b>{Number(model.row[8])>0?'+':''}{show(model.row[8])}</b></span></p>
    </section>
    <article className="to-panel to-results"><header><h2>{tr('Recent results')}</h2><small>{tr('Latest first · team score first')}</small>{(()=>{const r=pageOf(model.results,resPer,resPage);return pager(r.pages,r.pg,setResPage)})()}</header><div className="to-scroll" ref={resultsBox} tabIndex={0} aria-label={tr('Recent team results')}>{rows(pageOf(model.results,resPer,resPage).items)}</div></article>
   </div>
   <aside className="to-side">
    <article className="to-next"><small>{tr('NEXT MATCH')}</small>{next?<><div className="to-next-clubs"><div><ClubCrest name={next.home}/><strong>{teamTr(next.home)}</strong></div><span>{tr('vs')}</span><div><ClubCrest name={next.away}/><strong>{teamTr(next.away)}</strong></div></div><p>{date(next.date)} · {next.kickoffAsDisplayed} · {next.home===name?tr('Home'):tr('Away')}</p><p>{next.venue??tr('Venue to be confirmed')}</p><button onClick={()=>openMatch(next)}>{tr('View fixture')} <ArrowUpRight size={16}/></button></>:<p>{tr('No upcoming fixture available.')}</p>}</article>
    <article className="to-panel to-upcoming"><header><h2>{tr('Upcoming')}</h2></header><div className="to-scroll" ref={upBox} tabIndex={0}>{model.upcoming.slice(1,1+Math.min(5,upPer??5)).map(m=><button key={matchKey(m)} onClick={()=>openMatch(m)}><small>{date(m.date)} · {m.home===name?tr('Home'):tr('Away')}</small><strong>{teamTr(m.home===name?m.away:m.home)}</strong><ChevronRight size={14}/></button>)}</div></article>
   </aside>
  </div>:<article className="to-panel to-fixtures"><header><h2>{tr('Fixtures & results')} <small>{tr('{n} matches',{n:list.length})}</small></h2>{(()=>{const r=pageOf(list,fixPer,fixPage);return pager(r.pages,r.pg,setFixPage)})()}<select aria-label={tr('Team match filter')} value={filter} onChange={e=>setFilter(e.target.value)}>{['All','Results','Upcoming','Other statuses'].map(f=><option key={f} value={f}>{tr(f)}</option>)}</select></header><div className="to-scroll" ref={fixturesBox} tabIndex={0} aria-label={tr('Team fixtures')}>{rows(pageOf(list,fixPer,fixPage).items)}</div></article>}
 </section>;
}
