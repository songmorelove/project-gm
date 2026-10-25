"use client";
/**
 * League & Stats (owner chose design B, 19 Oct 2026): competition picker, sub-tabs Table · Player stats · Team stats.
 * Every figure comes from the competition's official data (see application/competition-stats.ts).
 */
import {useMemo,useRef,useState} from 'react';
import {useShrinkRows} from './use-shrink-rows';
import type {PublicDataset,PublicPlayer,StandingsRow} from '@/application/public-dataset';
import {allMatches,competitionKind,competitionShort,standingsGroups} from '@/application/football-store';
import {positionHistory,movement} from '@/application/position-history';
import {archivedMatchReports} from '@/application/match-report';
import {leagueRules} from '@/application/discipline';
import {competitionTotals,playerLeaders,teamStats,venueTable,type PlayerLeader,type TeamStats} from '@/application/competition-stats';
import {ClubCrest as Crest} from './club-crest';
import {tr,teamTr,personTr,useI18n} from './i18n';
import './league-stats.css';

const ZONE_SHORT:Record<string,string>={champion:'Champion',promotion:'Promoted',playoff:'Play-off',relegation:'Relegated'};
export type LeagueTab='table'|'players'|'teams';
const show=(v:number|string|null|undefined)=>v===null||v===undefined?'—':v;
const pct=(a:number,b:number)=>b?`${Math.round(a/b*100)}%`:'—';
const num=(v:number|null,locale:string)=>v===null?'—':v.toLocaleString(locale==='th'?'th-TH':'en-GB');

function Form({value}:{value:string}){
 return <span className="ls-form" aria-label={`${tr('Recent form')}: ${value||'—'}`}>{value?value.split('').map((v,i)=><i key={i} data-result={v}>{tr(v)}</i>):'—'}</span>;
}

const regionLabel=(g:string|null)=>g?g.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()):'';
export function LeagueStats({competition,competitions,onCompetition,clubName,season,onTeam,roundPanel}:{
 competition:PublicDataset|null;competitions:PublicDataset[];onCompetition:(id:number)=>void;clubName:string;season:string;onTeam:(name:string)=>void;
 /** Cup competitions have no table: their results by round. */ roundPanel:React.ReactNode;
}){
 const {locale}=useI18n();
 const [tab,setTab]=useState<LeagueTab>(()=>{const t=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('stats');return t==='players'||t==='teams'?t:'table';});
 const [venue,setVenue]=useState<'all'|'home'|'away'>('all');
 const [teamSort,setTeamSort]=useState<keyof TeamStats>('goalsForPerMatch');
 const cup=competition?competitionKind(competition)==='cup':false;
 const zoneRules=competition&&!cup?leagueRules(competitionKind(competition)):null;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
 const upcoming=useMemo(()=>allMatches().filter(m=>m.date&&m.date>=today&&String(m.eventStatus??'SCHEDULED')==='SCHEDULED').sort((a,b)=>(a.date!+a.kickoffAsDisplayed).localeCompare(b.date!+b.kickoffAsDisplayed)),[today,competition]);
 const nextOf=(club:string)=>{const m=upcoming.find(x=>x.home===club||x.away===club);return m?{opp:m.home===club?m.away:m.home,home:m.home===club,date:m.date!}:null};
 const zoneOf=(rank:number|null)=>rank===null?null:zoneRules?.zones?.find(z=>rank>=z.from&&rank<=z.to)??null;
 const totals=useMemo(()=>competition?competitionTotals(competition,archivedMatchReports,season):null,[competition,season]);
 // Thai League 3: the viewed club's own region first.
 const allGroups=useMemo(()=>competition&&!cup?[...standingsGroups(competition)].sort((a,b)=>Number(b.rows.some(r=>r[1]===clubName))-Number(a.rows.some(r=>r[1]===clubName))):[],[competition,cup,clubName]);
 // Regional leagues: one region at a time (the club's own first) so the table fits one screen.
 const [groupPick,setGroupPick]=useState<string|null>(null);
 const groups=allGroups.length>1?[allGroups.find(g=>g.group===groupPick)??allGroups[0]]:allGroups;
 const tableBox=useRef<HTMLDivElement>(null);
 useShrinkRows(tableBox,{min:13,max:28,deps:[tab,venue,groups[0]?.group,competition?.tournament]});
 const leaders=useMemo(()=>competition?playerLeaders(competition):null,[competition]);
 // Player stats tab: a longer list (top 25) in each card, scrolling inside the card.
 const longLeaders=useMemo(()=>competition?playerLeaders(competition,25):null,[competition]);
 const teams=useMemo(()=>competition?teamStats(competition,archivedMatchReports,season):[],[competition,season]);
 const label=(d:PublicDataset)=>tr(competitionShort(d));
 const choose=(t:LeagueTab)=>{setTab(t);const u=new URL(location.href);if(t==='table')u.searchParams.delete('stats');else u.searchParams.set('stats',t);history.replaceState(history.state,'',u);};
 return <section className="ls" data-tab={tab} aria-label={tr('League & Stats')}>
  <header className="ls-head">
   <h1>{tr('League & Stats')}</h1>
   <div className="md-competitions ls-comps" role="group" aria-label={tr('Competition')}>{competitions.map(d=><button key={d.tournament} type="button" aria-pressed={d.tournament===competition?.tournament} onClick={()=>onCompetition(d.tournament)} title={label(d)}>{label(d).replace(/\s*\d{4}\/\d{2,4}$/,'')}</button>)}</div>
   <nav className="ls-tabs" aria-label={tr('League & Stats sections')}>{([['table','Table'],['players','Player stats'],['teams','Team stats']] as const).map(([k,l])=><button key={k} type="button" aria-pressed={tab===k} onClick={()=>choose(k)}>{tr(l)}</button>)}</nav>
  </header>
  {!competition?<p className="md-empty-inline">{tr('No competition data available yet.')}</p>:tab==='table'?<>
   {totals&&<dl className="ls-kpis">
    <div><dt>{tr('Played')}</dt><dd>{totals.played}<small> / {totals.scheduled} {tr('matches')}</small></dd></div>
    <div><dt>{tr('Goals')}</dt><dd>{totals.goals}<small> {totals.goalsPerMatch===null?'':tr('{n} per match',{n:totals.goalsPerMatch.toFixed(2)})}</small></dd></div>
    <div><dt>{tr('Home win · draw · away win')}</dt><dd>{pct(totals.homeWins,totals.played)} · {pct(totals.draws,totals.played)} · {pct(totals.awayWins,totals.played)}</dd></div>
    <div><dt>{tr('Average attendance')}</dt><dd>{num(totals.attendance,locale)}</dd></div>
    <div><dt>{tr('Yellow · red cards')}</dt><dd>{show(totals.yellow)} · {show(totals.red)}<small> {totals.eventMatches?tr('{n} match reports',{n:totals.eventMatches}):''}</small></dd></div>
   </dl>}
   <div className="ls-table-layout" data-cup={cup||undefined}>
    {cup?roundPanel:<>
    <article className="md-table-panel ls-card">
     <header><h2>{tr('League table')}</h2>{!cup&&<div className="ls-seg" role="group" aria-label={tr('Table view')}>{(['all','home','away'] as const).map(v=><button key={v} type="button" aria-pressed={venue===v} onClick={()=>setVenue(v)}>{tr(v==='all'?'Overall':v==='home'?'Home':'Away')}</button>)}</div>}<span>{venue==='all'?tr('Official rank · results to {date}',{date:competition.latestResultDate??'—'}):tr('Computed from official results · points, goal difference, goals')}</span></header>
     <div className="ls-scroll" ref={tableBox} tabIndex={0} aria-label={tr('League standings table')}>{cup?<p className="md-empty-inline">{tr('Cup competition: no league table. Results by round are on the right.')}</p>:groups.map(g=>{
      const rows:StandingsRow[]=venue==='all'?g.rows:venueTable(competition,venue,g.rows.map(r=>r[1])).map((r,i)=>[i+1,r.team,r.played,r.won,r.drawn,r.lost,r.goalsFor,r.goalsAgainst,r.goalsFor-r.goalsAgainst,r.points,''] as const);
      const hist=venue==='all'?positionHistory(competition.matches,g.rows.map(r=>r[1]),new Map(g.rows.map(r=>[r[1],r[0]]))):null;
      return <section key={g.group??'table'}>{allGroups.length>1&&<div className="ls-groups" role="group" aria-label={tr('Region')}>{allGroups.map(x=><button key={x.group} type="button" aria-pressed={x.group===g.group} onClick={()=>setGroupPick(x.group)}>{tr(regionLabel(x.group))}</button>)}</div>}<table className="ls-table"><thead><tr>{['#','Club','P','W','D','L','GF','GA','GD','Pts'].map(t=><th key={t}>{tr(t)}</th>)}{venue==='all'&&<th>{tr('Last 5')}</th>}{venue==='all'&&<th className="ls-next-h">{tr('Next')}</th>}</tr></thead>
       <tbody>{rows.map(r=>{const zone=venue==='all'&&groups.length===1?zoneOf(r[0]):null;const mv=hist?movement(hist.get(r[1])):null,nx=venue==='all'?nextOf(r[1]):null;return <tr key={r[1]} className={r[1]===clubName?'selected':''} data-zone={zone?.kind} title={zone?tr(zone.label):undefined} onClick={e=>{if(!(e.target as HTMLElement).closest('button'))onTeam(r[1])}}><td>{show(r[0])}{mv?<i className="ls-move" data-up={mv>0||undefined} title={tr('{n} places since the previous matchday',{n:(mv>0?'+':'')+mv})}>{mv>0?'▲':'▼'}{Math.abs(mv)}</i>:null}</td><td><button className="md-club-button" type="button" onClick={()=>onTeam(r[1])}><Crest name={r[1]}/><span>{teamTr(r[1])}</span></button></td>{r.slice(2,10).map((v,i)=><td key={i} className={i===7?'ls-pts':i===6&&typeof v==='number'&&v>0?'ls-plus':undefined}>{i===6&&typeof v==='number'&&v>0?'+'+v:show(v as number|null)}</td>)}{venue==='all'&&<td><Form value={r[10]}/></td>}{venue==='all'&&<td className="ls-next">{nx?<span title={`${nx.date} · ${teamTr(nx.opp)} · ${nx.home?tr('Home'):tr('Away')}`}><Crest name={nx.opp}/><small>{nx.home?tr('H'):tr('A')}</small></span>:null}</td>}</tr>;})}</tbody></table></section>;})}</div>
     {zoneRules?.zones&&venue==='all'&&groups.length===1&&<p className="ls-zones">{zoneRules.zones.map(z=><span key={z.kind} data-zone={z.kind} title={tr(z.label)}><i/>{tr(ZONE_SHORT[z.kind])}</span>)}{zoneRules.status!=='confirmed'&&<small title={zoneRules.sources.map(x=>x.title).join(' · ')}>* {tr('Format of last season')}</small>}</p>}
    </article>
    </>}
    <aside className="ls-side">
     {cup?<LeaderCard title={tr('Top scorers')} unit={tr('goals')} list={leaders?.goals.slice(0,5)??[]} line={l=>teamTr(l.team)} onMore={()=>choose('players')}/>:<>
      <LeaderCard title={tr('Top scorers')} unit={tr('goals')} list={leaders?.goals.slice(0,5)??[]} line={l=>`${teamTr(l.team)} · ${l.detail.minutes&&l.detail.goals?tr('{n} min per goal',{n:Math.round(l.detail.minutes/l.detail.goals)}):''}`} onMore={()=>choose('players')}/>
      <TeamHighlights teams={teams} onMore={()=>choose('teams')}/>
     </>}
    </aside>
   </div>
  </>:tab==='players'?<PlayerStats leaders={longLeaders}/>:<TeamTable reports={totals?.eventMatches??0} teams={teams} sort={teamSort} onSort={setTeamSort} clubName={clubName} onTeam={onTeam} locale={locale}/>}
 </section>;
}

const playerName=(p:PublicPlayer)=>personTr(p.name,p.nameTh);
function LeaderCard({title,unit,list,line,value=l=>String(l.value),note,onMore}:{title:string;unit:string;list:PlayerLeader[];line:(l:PlayerLeader)=>string;value?:(l:PlayerLeader)=>React.ReactNode;note?:string;onMore?:()=>void}){
 const [top,...rest]=list;
 return <article className="ls-card ls-leaders" aria-label={title}><header><h2>{title}</h2>{note&&<span>{note}</span>}</header>
  {top?<><div className="ls-hero"><span className="ls-no">{top.player.shirtNumber===null?'—':'#'+top.player.shirtNumber}</span><div><b>{playerName(top.player)}</b><small>{teamTr(top.team)}</small></div><strong>{value(top)}<small>{unit}</small></strong></div>
   <ol start={2}>{rest.map((l,i)=><li key={l.player.providerPersonId??i}><span className="ls-rank">{i+2}</span><Crest name={l.team}/><span className="ls-who"><b>{playerName(l.player)}</b><small>{line(l)}</small></span><strong>{value(l)}</strong></li>)}</ol></>:<p className="md-empty-inline">{tr('Not recorded yet')}</p>}
  {onMore&&<button type="button" className="ls-more" onClick={onMore}>{tr('All player stats')} →</button>}
 </article>;
}

function PlayerStats({leaders}:{leaders:ReturnType<typeof playerLeaders>|null}){
 if(!leaders)return null;
 const cards=(l:PlayerLeader)=><>{l.detail.yellow}<i className="ls-yc" aria-label={tr('Yellow cards')}/>{l.detail.red?<> {l.detail.red}<i className="ls-rc" aria-label={tr('Red cards')}/></>:null}</>;
 return <><div className="ls-grid4">
  <LeaderCard title={tr('Top scorers')} unit={tr('goals')} list={leaders.goals} note={tr('Goals')} line={l=>[teamTr(l.team),l.detail.minutes&&l.detail.goals?tr('{n} min per goal',{n:Math.round(l.detail.minutes/l.detail.goals)}):null].filter(Boolean).join(' · ')}/>
  <LeaderCard title={tr('Clean sheets')} unit={tr('matches')} list={leaders.cleanSheets} note={tr('Goalkeepers')} line={l=>[teamTr(l.team),l.detail.apps!==null&&l.detail.apps!==undefined?tr('{n} apps',{n:l.detail.apps}):null].filter(Boolean).join(' · ')}/>
  <LeaderCard title={tr('Minutes per goal')} unit={tr('min')} list={leaders.minutesPerGoal} note={tr('At least 2 goals')} line={l=>`${teamTr(l.team)} · ${tr('{g} goals in {m} min',{g:l.detail.goals??0,m:l.detail.minutes??0})}`}/>
  <LeaderCard title={tr('Yellow · red cards')} unit="" list={leaders.cards} value={cards} note={tr('Red first')} line={l=>[teamTr(l.team),l.player.position,l.detail.apps!==null&&l.detail.apps!==undefined?tr('{n} apps',{n:l.detail.apps}):null].filter(Boolean).join(' · ')}/>
 </div>
 {leaders.assists===null?<p className="ls-note"><b>{tr('Assists')}</b> {tr('The official data records {a} assists for the {g} goals credited to players (own goals aside), so assists are not ranked to avoid a wrong order.',{a:leaders.assistsRecorded,g:leaders.goalsRecorded})}</p>:null}</>;
}

function TeamHighlights({teams,onMore}:{teams:TeamStats[];onMore:()=>void}){
 const best=(k:keyof TeamStats,asc=false)=>[...teams].filter(t=>typeof t[k]==='number').sort((a,b)=>asc?(a[k] as number)-(b[k] as number):(b[k] as number)-(a[k] as number)).slice(0,3);
 const rows:[string,keyof TeamStats,boolean][]=[['Most goals','goalsFor',false],['Fewest conceded','goalsAgainst',true],['Clean sheets','cleanSheets',false],['Home attendance','homeAttendance',false]];
 return <article className="ls-card ls-highlights" aria-label={tr('Team stats')}><header><h2>{tr('Team stats')}</h2></header>
  {rows.map(([label,k,asc])=><section key={label}><h3>{tr(label)}</h3><ol>{best(k,asc).map((t,i)=><li key={t.team} className={i===0?'first':undefined}><Crest name={t.team}/><span>{teamTr(t.team)}</span><b>{typeof t[k]==='number'?(t[k] as number).toLocaleString():'—'}</b></li>)}</ol></section>)}
  <button type="button" className="ls-more" onClick={onMore}>{tr('All team stats')} →</button>
 </article>;
}

const COLS:[keyof TeamStats|'scoredFirstRecord',string][]=[['played','P'],['goalsForPerMatch','Scored per match'],['goalsAgainstPerMatch','Conceded per match'],['cleanSheets','Clean sheets'],['failedToScore','Failed to score'],['scoredFirstRecord','Scored first → won'],['lateGoals','Goals 76′+'],['yellow','Yellow'],['red','Red'],['homePoints','Home pts'],['awayPoints','Away pts'],['homeAttendance','Avg home crowd']];
const LOW_FIRST=new Set<string>(['goalsAgainstPerMatch','failedToScore','yellow','red']);
function TeamTable({reports,teams,sort,onSort,clubName,onTeam,locale}:{reports:number;teams:TeamStats[];sort:keyof TeamStats;onSort:(k:keyof TeamStats)=>void;clubName:string;onTeam:(n:string)=>void;locale:string}){
 const teamBox=useRef<HTMLDivElement>(null);
 useShrinkRows(teamBox,{min:13,max:28,deps:[sort,teams.length]});
 const sorted=[...teams].sort((a,b)=>{const x=a[sort],y=b[sort];if(typeof x!=='number')return 1;if(typeof y!=='number')return -1;return LOW_FIRST.has(sort)?x-y:y-x;});
 const max=(k:'goalsForPerMatch'|'goalsAgainstPerMatch')=>Math.max(0.01,...teams.map(t=>t[k]??0));
 const top=(k:keyof TeamStats,asc=false)=>[...teams].filter(t=>typeof t[k]==='number').sort((a,b)=>asc?(a[k] as number)-(b[k] as number):(b[k] as number)-(a[k] as number))[0];
 const cards:[string,keyof TeamStats,boolean,(t:TeamStats)=>string][]=[['Most goals','goalsFor',false,t=>tr('{n} goals',{n:t.goalsFor})],['Fewest conceded','goalsAgainst',true,t=>tr('{n} conceded',{n:t.goalsAgainst})],['Most clean sheets','cleanSheets',false,t=>tr('{n} matches',{n:t.cleanSheets})],['Biggest home crowd','homeAttendance',false,t=>num(t.homeAttendance,locale)]];
 return <><div className="ls-tops">{cards.map(([label,k,asc,fmt])=>{const t=top(k,asc);return t?<div key={label}><Crest name={t.team}/><span><small>{tr(label)}</small><b>{teamTr(t.team)}</b></span><strong>{fmt(t)}</strong></div>:null;})}</div>
 <article className="ls-card ls-teams"><header><h2>{tr('All teams')}</h2><span>{tr('Click a column to sort · goals, cards and first goals from official match reports')}</span></header>
  <div className="ls-scroll" ref={teamBox} tabIndex={0} aria-label={tr('Team statistics table')}><table className="ls-team-table"><thead><tr><th>{tr('Club')}</th>{COLS.map(([k,l])=><th key={k}>{k==='scoredFirstRecord'?tr(l):<button type="button" aria-pressed={sort===k} onClick={()=>onSort(k as keyof TeamStats)}>{tr(l)}</button>}</th>)}</tr></thead>
   <tbody>{sorted.map(t=><tr key={t.team} className={t.team===clubName?'selected':''}><td><button className="md-club-button" type="button" onClick={()=>onTeam(t.team)}><Crest name={t.team}/><span>{teamTr(t.team)}</span></button></td>
    {COLS.map(([k])=>{if(k==='scoredFirstRecord')return <td key={k}>{t.scoredFirst===null?'—':`${t.scoredFirstWon}/${t.scoredFirst}`}</td>;
     const v=t[k];if(k==='goalsForPerMatch'||k==='goalsAgainstPerMatch')return <td key={k} className="ls-bar" data-k={k}><span style={{'--w':`${Math.round(((v as number|null)??0)/max(k)*100)}%`} as React.CSSProperties}>{v===null?'—':(v as number).toFixed(2)}</span></td>;
     if(k==='homeAttendance')return <td key={k}>{num(v as number|null,locale)}</td>;
     return <td key={k} data-zero={v===0||undefined}>{show(v as number|null)}</td>;})}</tr>)}</tbody></table></div>
  <p className="ls-foot">{tr('{n} official match reports with events read for this competition.',{n:reports})}</p>
 </article></>;
}
