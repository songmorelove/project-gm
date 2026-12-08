"use client";
// Team › Overview, second design (26 Oct, WingZab: "upgrade"): one strip with the season in numbers and form, the league
// position after every matchday, all results in one list (each opens the match report page), the next match with the
// opponent's place and form, the fixtures after it, and the club's top scorers.
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,ChevronRight} from 'lucide-react';
import type {PublicDataset,StandingsRow} from '@/application/public-dataset';
import {tableZones} from '@/application/discipline';
import {hasZones,isNationalStage} from '@/application/league-zones';
import {competitionById,competitionKind,competitionShort,seasonData} from '@/application/football-store';
import {getMatchReport} from '@/application/match-report';
import {MatchLink,PlayerLink} from './app-links';
import {ClubCoaches} from './coaches-page';
import {positionHistory,type PositionPoint} from '@/application/position-history';
import {teamScore,matchKey,type TeamMatch} from '@/application/team-overview';
import type {TeamPlayer} from '@/application/team-players';
import {fixtureDateLabel as date,fixtureStatusLabel,isFixtureUpcoming} from '../application/matchday-fixture-state.mjs';
import {ClubCrest} from './club-crest';
import {roundText} from './round-label';
import {usePublicFootballContext} from './public-football-context';
import {tr,teamTr,personTr,callName} from './i18n';

type Model={row:readonly (string|number|null)[];fixtures:TeamMatch[];results:TeamMatch[];upcoming:TeamMatch[]};
const sign=(n:number)=>n>0?`+${n}`:String(n);

/** League position after each matchday, with the table's zones behind the line. */
function PositionChart({points,teams,kind}:{points:PositionPoint[];teams:number;kind:string|null}){
 const zones=tableZones(kind,teams);
 // Drawn at the box's own pixel size so the line uses the whole card and the text keeps its size.
 const box=useRef<HTMLDivElement>(null),[size,setSize]=useState({w:420,h:200});
 useEffect(()=>{const el=box.current;if(!el)return;const m=()=>setSize({w:Math.max(240,el.clientWidth),h:Math.max(150,el.clientHeight)});m();const ro=new ResizeObserver(m);ro.observe(el);return()=>ro.disconnect()},[]);
 const W=size.w,H=size.h,L=26,R=14,T=16,B=22;
 const n=Math.max(points.length,2),x=(i:number)=>L+(W-L-R)*(n===1?0:i/(n-1)),y=(rank:number)=>T+(H-T-B)*((rank-1)/Math.max(1,teams-1));
 const band=(from:number,to:number)=>({y:y(from)-(H-T-B)/Math.max(1,teams-1)/2,h:(to-from+1)*(H-T-B)/Math.max(1,teams-1)});
 const path=points.map((p,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(p.rank).toFixed(1)}`).join(' ');
 const ticks=[1,Math.ceil(teams/2),teams];
 return <div className="tom-chart-box" ref={box}><svg className="tom-chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr('League position after each matchday')}>
  {zones.map(z=>{const b=band(Math.max(1,z.from),Math.min(teams,z.to));return <rect key={z.kind} x={L} width={W-L-R} y={Math.max(T-4,b.y)} height={b.h} data-zone={z.kind}/>})}
  {ticks.map(t=><g key={t}><line x1={L} x2={W-R} y1={y(t)} y2={y(t)} className="tom-grid"/><text x={L-6} y={y(t)+3.5} textAnchor="end">{t}</text></g>)}
  {points.map((p,i)=><text key={'r'+i} x={x(i)} y={H-6} textAnchor="middle" className="tom-round">{p.round}</text>)}
  <path d={path} className="tom-line"/>
  {points.map((p,i)=><g key={i}><circle cx={x(i)} cy={y(p.rank)} r={i===points.length-1?5:3.2} className={i===points.length-1?'tom-dot last':'tom-dot'}><title>{tr('Matchweek {n}',{n:p.round})}: #{p.rank} · {p.points} {tr('pts')}</title></circle>
   {i===points.length-1&&<text x={x(i)-8} y={y(p.rank)-8} textAnchor="end" className="tom-now">#{p.rank}</text>}</g>)}
 </svg></div>;
}

export function TeamOverviewMain({name,model,table,league,players,onOpen,onTeam}:{name:string;model:Model;table:readonly StandingsRow[];league:PublicDataset|null;players:TeamPlayer[]|null;onOpen:(m:TeamMatch)=>void;onTeam:(n:string)=>void}){
 const context=usePublicFootballContext();
 const row=model.row,teams=table.length;
 const history=useMemo(()=>league?positionHistory(league.matches,table.map(r=>r[1]),new Map(table.map(r=>[r[1],r[0]]))).get(name)??[]:[],[league,table,name]);
 // A zoned league's national-stage games are not part of the zone record shown here (QC 4 Nov, 2025/26 Nara United).
 const leagueResults=model.results.filter(m=>(!m.tournament||!league||m.tournament===league.tournament)&&!isNationalStage((m as {stage?:string|null}).stage));
 const split=(home:boolean)=>{const l=leagueResults.filter(m=>(m.home===name)===home).map(m=>teamScore(m,name)!);return {w:l.filter(s=>s.result==='W').length,d:l.filter(s=>s.result==='D').length,l:l.filter(s=>s.result==='L').length,n:l.length}};
 const home=split(true),away=split(false);
 const cleanSheets=leagueResults.filter(m=>teamScore(m,name)!.conceded===0).length;
 // League matches only (12 Nov 2026): the strip around it is the league table row; cups stay in the results list.
 // Shown oldest → newest, latest on the right, like Home and the opposition report.
 const form=(league?model.results.filter(m=>m.tournament===league.tournament):model.results).slice(0,5);
 const next=model.upcoming[0]??null,after=model.upcoming.slice(1,4);
 const rowOf=(club:string)=>table.find(r=>r[1]===club)??null;
 const nextOpp=next?(next.home===name?next.away:next.home):null,oppRow=nextOpp?rowOf(nextOpp):null;
 const scorers=(players??[]).filter(p=>(p.stats.goals??0)>0).sort((a,b)=>(b.stats.goals??0)-(a.stats.goals??0)||(a.stats.minutes??0)-(b.stats.minutes??0)).slice(0,5);
 const reportHref=(m:TeamMatch)=>{const u=`/match-report?match=${encodeURIComponent(m.fixtureKey??'')}`;return context?.href(u)??u};
 const cupTag=(m:TeamMatch)=>{const d=m.tournament?competitionById(m.tournament):null;return d&&competitionKind(d)==='cup'?tr(competitionShort(d)):null};
 const kind=league?competitionKind(league):null;
 const move=history.length>1?history[history.length-2].rank-history[history.length-1].rank:null;
 return <div className="tom">
  <section className="tom-strip" aria-label={tr('Season statistics')}>
   <div className="tom-big"><small>{tr(league&&hasZones(league)?'Zone position':'League position')}</small><strong>{row[0]??'—'}<em>/{teams}</em></strong>{move!==null&&move!==0&&<i data-up={move>0||undefined}>{move>0?'▲':'▼'}{Math.abs(move)}</i>}</div>
   <div className="tom-big"><small>{tr('Points')}</small><strong>{row[9]??'—'}</strong><span>{tr('{n} played',{n:row[2]??0})}</span></div>
   <dl className="tom-nums">
    <div><dt>{tr('W-D-L')}</dt><dd>{row[3]}-{row[4]}-{row[5]}</dd></div>
    <div><dt>{tr('Goals')}</dt><dd>{row[6]}:{row[7]}</dd></div>
    <div><dt>{tr('GD')}</dt><dd>{sign(Number(row[8]??0))}</dd></div>
    <div><dt>{tr('Home')}</dt><dd>{home.n?`${home.w}-${home.d}-${home.l}`:'—'}</dd></div>
    <div><dt>{tr('Away')}</dt><dd>{away.n?`${away.w}-${away.d}-${away.l}`:'—'}</dd></div>
    <div><dt>{tr('Clean sheets')}</dt><dd>{cleanSheets}</dd></div>
   </dl>
   <div className="tom-form"><small>{tr(league?'Last 5 · league matches':'Last 5 · all competitions')}</small><span>{[...form].reverse().map(m=>{const s=teamScore(m,name)!;return <MatchLink key={matchKey(m)} fixtureKey={m.fixtureKey??null} className="tom-form-link" title={`${date(m.date)} · ${teamTr(m.home===name?m.away:m.home)} ${s.scored}–${s.conceded}`}><i data-result={s.result}>{tr(s.result)}</i></MatchLink>})}</span></div>
  </section>
  <div className="tom-grid">
   <article className="to-panel tom-card"><header><h2>{tr('League position by matchday')}</h2><small>{tr('Rebuilt from official results')}</small></header>
    {history.length?<PositionChart points={history} teams={teams} kind={kind}/>:<p className="to-empty">{tr('No league matches played yet.')}</p>}
   </article>
   <article className="to-panel tom-card"><header><h2>{tr('Results')}</h2><small>{tr('{n} played · team score first',{n:model.results.length})}</small></header>
    <ol className="tom-results to-scroll" tabIndex={0} aria-label={tr('Recent team results')}>{model.results.map(m=>{const opp=m.home===name?m.away:m.home,s=teamScore(m,name)!,cup=cupTag(m);
     return <li key={matchKey(m)}><a href={m.fixtureKey?reportHref(m):undefined} onClick={m.fixtureKey?undefined:e=>{e.preventDefault();onOpen(m)}}>
      <time>{date(m.date)}</time><ClubCrest name={opp}/><span className="tom-opp"><b>{teamTr(opp)}</b><small>{m.home===name?tr('Home'):tr('Away')}{cup?` · ${cup}`:` · ${roundText(m.round)}`}</small></span>
      <strong>{s.scored}–{s.conceded}</strong><i data-result={s.result}>{tr(s.result)}</i><ChevronRight size={13}/></a></li>})}
     {!model.results.length&&<li className="to-empty">{tr('No matches available.')}</li>}</ol>
   </article>
   <div className="tom-side">
    <article className="tom-next"><header><small>{tr('Next match')}</small>{next&&<span>{date(next.date,{weekday:'short',day:'numeric',month:'short'})} · {isFixtureUpcoming(next)?next.kickoffAsDisplayed:tr(fixtureStatusLabel(next))}</span>}</header>
     {next&&nextOpp?<><button type="button" className="tom-next-opp" onClick={()=>onTeam(nextOpp)}><ClubCrest name={nextOpp}/><span><b>{teamTr(nextOpp)}</b><small>{next.home===name?tr('Home'):tr('Away')}{cupTag(next)?` · ${cupTag(next)}`:''}{oppRow?` · #${oppRow[0]} · ${oppRow[9]} ${tr('pts')}`:''}</small></span></button>
      {oppRow?.[10]&&<span className="tom-mini-form">{String(oppRow[10]).split('').slice(-5).map((r,i)=><i key={i} data-result={r}>{tr(r)}</i>)}</span>}
      <button type="button" className="tom-link" onClick={()=>onOpen(next)}>{tr('View fixture')} <ArrowUpRight size={13}/></button></>:<p className="to-empty">{tr('No upcoming fixture available.')}</p>}
     {after.length>0&&<ul className="tom-after">{after.map(m=>{const o=m.home===name?m.away:m.home,r=rowOf(o);return <li key={matchKey(m)}><button type="button" onClick={()=>onOpen(m)}><time>{date(m.date)}</time><ClubCrest name={o}/><span>{teamTr(o)}</span><small>{m.home===name?tr('H'):tr('A')}{r?` · #${r[0]}`:''}</small></button></li>})}</ul>}
    </article>
    <article className="to-panel tom-card tom-scorers"><header><h2>{tr('Top scorers')}</h2><small>{tr('This competition')}</small></header>
     {scorers.length?<ol>{scorers.map(p=><li key={p.rowKey}><b>{p.shirtNumber??''}</b><span><PlayerLink club={name} player={p}>{callName(personTr(p.name,p.nameTh))}</PlayerLink><small>{p.position}</small></span><strong>{p.stats.goals}</strong></li>)}</ol>:<p className="to-empty">{tr('No goals yet.')}</p>}
    </article>
    <ClubCoaches club={name}/>
   </div>
  </div>
 </div>;
}

/** Team › Fixtures & results (26 Oct): results on the left (each opens the match report page) and the matches still
 *  to play on the right, both grouped by month — instead of one long paged list. */
/** Who scored for the team in a match ("Rivaldo 45′, 78′ · Kei Sano 32′"), from the official report; null when its events were not read. */
function scorersFor(m:TeamMatch,club:string):string|null{
 if(!m.date||m.homeScore===null||m.awayScore===null)return null;
 const r=getMatchReport({date:m.date,home:m.home,away:m.away,homeScore:m.homeScore,awayScore:m.awayScore},seasonData().seasonLabel);
 if(!r||r.eventsAvailable===false)return null;
 const side=m.home===club?'home':'away',other=side==='home'?'away':'home';
 const by=new Map<string,string[]>();
 for(const e of r.events){const own=e.type==='own_goal';if(!((e.type==='goal'||e.type==='penalty_goal')&&e.side===side)&&!(own&&e.side===other))continue;
  const p=r.lineups[e.side as 'home'|'away'].find(x=>x.number===e.player);const n=(p?callName(personTr(p.name,p.nameTh??null)):`#${e.player}`)+(own?` (${tr('OG')})`:e.type==='penalty_goal'?` (${tr('pen.')})`:'');
  by.set(n,[...(by.get(n)??[]),`${e.minute}′`]);}
 return by.size?[...by].map(([n,ms])=>`${n} ${ms.join(', ')}`).join(' · '):null;
}
type ResultFilter='all'|'league'|'cup'|'home'|'away';
const RESULT_FILTERS:[ResultFilter,string][]=[['all','All'],['league','League'],['cup','Cups'],['home','Home'],['away','Away']];
export function TeamFixturesView({name,model,table,onOpen,onTeam}:{name:string;model:Model;table:readonly StandingsRow[];onOpen:(m:TeamMatch)=>void;onTeam:(n:string)=>void}){
 const context=usePublicFootballContext();
 // Filters and scorers moved here from the Opposition report's old Matches tab (one team page, 3 Nov).
 const [filter,setFilter]=useState<ResultFilter>('all');
 const reportHref=(m:TeamMatch)=>{const u=`/match-report?match=${encodeURIComponent(m.fixtureKey??'')}`;return context?.href(u)??u};
 const cupTag=(m:TeamMatch)=>{const d=m.tournament?competitionById(m.tournament):null;return d&&competitionKind(d)==='cup'?tr(competitionShort(d)):null};
 const rowOf=(club:string)=>table.find(r=>r[1]===club)??null;
 const month=(m:TeamMatch)=>m.date?date(m.date,{month:'long',year:'numeric'}):tr('Date to be confirmed');
 const byMonth=(list:TeamMatch[])=>{const out:{label:string;items:TeamMatch[]}[]=[];for(const m of list){const l=month(m);const last=out[out.length-1];if(last&&last.label===l)last.items.push(m);else out.push({label:l,items:[m]})}return out};
 const isCup=(m:TeamMatch)=>{const d=m.tournament?competitionById(m.tournament):null;return !!d&&competitionKind(d)==='cup'};
 const keep:Record<ResultFilter,(m:TeamMatch)=>boolean>={all:()=>true,league:m=>!isCup(m),cup:isCup,home:m=>m.home===name,away:m=>m.away===name};
 const results=model.results.filter(keep[filter]),rest=model.fixtures.filter(m=>!teamScore(m,name)).sort((a,b)=>(a.date??'9999').localeCompare(b.date??'9999'));
 const sc=results.map(m=>teamScore(m,name)!);
 const w=sc.filter(s=>s.result==='W').length,d=sc.filter(s=>s.result==='D').length,l=sc.filter(s=>s.result==='L').length,gf=sc.reduce((t,s)=>t+s.scored,0),ga=sc.reduce((t,s)=>t+s.conceded,0);
 const tough=rest.map(m=>rowOf(m.home===name?m.away:m.home)?.[0]).filter((x):x is number=>typeof x==='number');
 const avgRank=tough.length?(tough.reduce((t,x)=>t+x,0)/tough.length).toFixed(1):null;
 return <div className="tof">
  <article className="to-panel tom-card"><header><h2>{tr('Results')}</h2><small>{tr('{n} played',{n:results.length})} · {w}-{d}-{l} · {tr('Goals')} {gf}:{ga}</small></header>
   <div className="tof-filters" role="group" aria-label={tr('Filter results')}>{RESULT_FILTERS.map(([k,label])=>{const n=model.results.filter(keep[k]).length;return n||k==='all'?<button type="button" key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{tr(label)}<em>{n}</em></button>:null})}</div>
   <div className="tof-list to-scroll" tabIndex={0} aria-label={tr('Recent team results')}>{byMonth(results).map(g=><section key={g.label}><h3>{g.label}</h3><ol className="tom-results">{g.items.map(m=>{const opp=m.home===name?m.away:m.home,s=teamScore(m,name)!,cup=cupTag(m);
    return <li key={matchKey(m)}><a href={m.fixtureKey?reportHref(m):undefined} onClick={m.fixtureKey?undefined:e=>{e.preventDefault();onOpen(m)}}>
     <time>{date(m.date,{weekday:'short',day:'numeric'})}</time><ClubCrest name={opp}/><span className="tom-opp"><b>{teamTr(opp)}</b><small>{m.home===name?tr('Home'):tr('Away')}{cup?` · ${cup}`:` · ${roundText(m.round)}`}</small>{(()=>{const sc=scorersFor(m,name);return sc?<small className="tof-sc">⚽ {sc}</small>:null})()}</span>
     <strong>{s.scored}–{s.conceded}</strong><i data-result={s.result}>{tr(s.result)}</i><ChevronRight size={13}/></a></li>})}</ol></section>)}
    {!results.length&&<p className="to-empty">{tr('No matches available.')}</p>}</div>
  </article>
  <article className="to-panel tom-card"><header><h2>{tr('Still to play')}</h2><small>{tr('{n} matches',{n:rest.length})}{avgRank?` · ${tr('opponents average #{n}',{n:avgRank})}`:''}</small></header>
   <div className="tof-list to-scroll" tabIndex={0} aria-label={tr('Team fixtures')}>{byMonth(rest).map(g=><section key={g.label}><h3>{g.label}</h3><ol className="tof-upcoming">{g.items.map(m=>{const opp=m.home===name?m.away:m.home,r=rowOf(opp),cup=cupTag(m);
    return <li key={matchKey(m)}><button type="button" onClick={()=>onOpen(m)}>
     <time>{date(m.date,{weekday:'short',day:'numeric'})}</time><ClubCrest name={opp}/><span className="tom-opp"><b>{teamTr(opp)}</b><small>{m.home===name?tr('Home'):tr('Away')}{cup?` · ${cup}`:` · ${roundText(m.round)}`}</small></span>
     <span className="tof-rank">{r?`#${r[0]}`:''}</span><strong>{isFixtureUpcoming(m)?m.kickoffAsDisplayed:tr(fixtureStatusLabel(m))}</strong><ChevronRight size={13}/></button>
</li>})}</ol></section>)}
    {!rest.length&&<p className="to-empty">{tr('No upcoming fixture available.')}</p>}</div>
  </article>
 </div>;
}
