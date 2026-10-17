"use client";

import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, List, MapPin, ShieldCheck, Trophy} from 'lucide-react';
import type {PublicMatch,PublicDataset,StandingsRow} from '@/application/public-dataset';
import {competitions,competitionById,competitionKind,competitionShort,leagueOf,standingsGroups,seasonData} from '@/application/football-store';
import {seasonGames} from './use-fixture-catalog';
import './matchday-hub.css';
import {ClubCrest as Crest} from './club-crest';
import {TeamOverview,useTeamRoute} from './team-overview';
import {getArchivedReportByReference,type MatchReport} from '../application/match-report';
import {applyPublishedFixture} from '../application/matchday-catalog.mjs';
import {PublishedMatchReport} from './published-match-report';
import {reconcileReviewedEvents as projectReviewedEvents} from '../application/reviewed-event-projection.mjs';
import reviewedFixtures from '../application/reviewed-event-fixtures.json';
import {isFixtureResult as played,isFixtureUpcoming,fixtureDateLabel as dateLabel,fixtureStatusLabel,fixtureScoreLabel,compareFixtureDates,bangkokToday} from '../application/matchday-fixture-state.mjs';
import {useEventCatalog} from './use-event-catalog';
import {usePublicFootballContext} from './public-football-context';
import {tr,teamTr,personTr,useI18n} from './i18n';

type Game = Omit<PublicMatch,'venue'|'date'> & {date:string|null;venue:string|null;fixtureKey:string;sourceReference:string|null;reportRevision:number|null;eventAvailability?:'available'|'unavailable';eventStatus?:'SCHEDULED'|'FINISHED'|'POSTPONED'|'CANCELLED'|'ABANDONED'};
// Tables, form and totals come from the official data of the selected competition (unknown stays "—").
const show=(v:number|string|null)=>v===null?'—':v;
const isCup=(d:PublicDataset|null)=>Boolean(d&&competitionKind(d)==='cup');
/** Competition name in the current language, from the official data. */
export function competitionLabel(id:number|null|undefined,locale:string){
 const d=id?competitionById(id):null;
 if(!d)return '—';
 const th=d.competition?.nameTh&&!/\d{4}/.test(d.competition.nameTh)&&d.competition.seasonLabel?`${d.competition.nameTh} ${d.competition.seasonLabel}`:d.competition?.nameTh;
 return (locale==='th'?th:null)??d.competition?.name??String(id);
}
function competitionTotals(d:PublicDataset){
 const finished=d.matches.filter(m=>m.eventStatus==='FINISHED'&&m.homeScore!==null&&m.awayScore!==null);
 const goals=finished.reduce((n,m)=>n+m.homeScore!+m.awayScore!,0);
 const rounds=[...new Set(d.matches.map(m=>m.round))];
 const completed=rounds.filter(r=>{const list=d.matches.filter(m=>m.round===r);return list.length>0&&list.every(m=>m.eventStatus==='FINISHED'||m.eventStatus==='CANCELLED');}).length;
 return {finished,goals,rounds,completed};
}
/** Official recent form from the club's league table (cups have no form line). */
function formRow(name:string):StandingsRow|null{
 const d=leagueOf(name);
 return d?standingsGroups(d).flatMap(g=>g.rows).find(r=>r[1]===name)??null:null;
}
/** League matchday number, or the cup round name. */
const roundLabel=(round:number|string)=>typeof round==='number'?`${tr('MD')} ${round}`:round;
const keyOf = (m:Game)=>m.fixtureKey;
/** W/D/L for the chosen club in a finished match (undefined when no club is chosen or no result). */
const resultFor=(m:Game,club:string)=>!played(m)||club==='All clubs'||(m.home!==club&&m.away!==club)?undefined:(()=>{const f=(m.home===club?m.homeScore:m.awayScore)!,a=(m.home===club?m.awayScore:m.homeScore)!;return f>a?'W':f<a?'L':'D'})();
function Score({game}:{game:Pick<Game,'homeScore'|'awayScore'|'kickoffAsDisplayed'|'eventStatus'>}){return <strong className={'md-score '+(played(game)?'completed':isFixtureUpcoming(game)?'':'status')}>{fixtureScoreLabel(game)}</strong>;}
function Form({name}:{name:string}){const row=formRow(name);return <span className="md-form" aria-label={`${tr('Recent form')}: ${row?.[10]||'—'}`}>{String(row?.[10]??'').split('').map((v,i)=><i key={i} data-result={v}>{tr(v)}</i>)}</span>;}

// Below this the calendar and match panels become unusable boxes; shorter windows scroll the page instead.
const MIN_MATCHDAY_HEIGHT=1000;
function MatchdayViewport({children,minHeight=MIN_MATCHDAY_HEIGHT}:{children:ReactNode;minHeight?:number}){
 const host=useRef<HTMLDivElement>(null);
 const [size,setSize]=useState({width:typeof window==='undefined'?1100:Math.min(1100,window.innerWidth),height:720});
 useEffect(()=>{const el=host.current;if(!el)return;const measure=()=>{const r=el.getBoundingClientRect();
  // One-screen layout (a4-fit.css): use exactly the room left in the window.
  const fit=window.matchMedia('(min-width: 761px) and (min-height: 480px)').matches;
  setSize({width:r.width,height:fit?Math.max(300,Math.floor(window.innerHeight-r.top-14)):Math.max(minHeight,window.innerHeight-(r.top+window.scrollY)-12)})};measure();const ro=new ResizeObserver(measure);ro.observe(el);window.addEventListener('resize',measure);return()=>{ro.disconnect();window.removeEventListener('resize',measure)}},[minHeight]);
 // Phones get a stacked, scrolling layout instead of a scaled-down desktop canvas.
 if(size.width<760)return <div className="md-compact" ref={host}>{children}</div>;
 const zoom=Math.min(1,size.width/1100);
 return <div className="md-viewport" ref={host} style={{height:size.height}}><div className="md-canvas-viewport"><div className="md-canvas" style={{zoom,width:Math.max(1100,size.width/zoom),height:size.height/zoom}}>{children}</div></div></div>;
}
type MatchdayMode='calendar'|'fixtures'|'competitions';
function MatchdayNavigation({mode}:{mode:MatchdayMode}){
 const context=usePublicFootballContext();
 const href=(target:string)=>context?.href(target)??target;
 return <nav className="md-tabs" aria-label={tr('Matchday views')}><a className={mode==='calendar'?'active':''} href={href('/#calendar')}><CalendarDays size={16}/>{tr('Calendar')}</a><a className={mode==='fixtures'?'active':''} href={href('/#fixtures')}><List size={16}/>{tr('Fixtures & reports')}</a><a className={mode==='competitions'?'active':''} href={href('/#competitions')}><Trophy size={16}/>{tr('Competitions')}</a></nav>;
}
export function MatchdayHub({mode,clubName='Police Tero FC',season='2026/27'}:{mode:MatchdayMode;clubName?:string;season?:string}){
 if(seasonData().seasonLabel!==season)return <section className="md-hub" aria-label={mode==='competitions'?tr('Competitions workspace'):tr('Matchday workspace')}><header className="md-heading"><h1>{mode==='competitions'?tr('Competitions'):tr('Matchday')}</h1><p>{teamTr(clubName)} · {season}</p></header><MatchdayNavigation mode={mode}/><div className="md-data-gap" role="status"><h2>{tr('Loading {season}…',{season})}</h2><p>{tr('If this does not finish, no official data has been downloaded for this season yet.')}</p></div></section>;
 // The league table needs room for a full 18-team table without an inner scroll box.
 return <MatchdayViewport minHeight={mode==='competitions'?1220:MIN_MATCHDAY_HEIGHT}><MatchdayContent key={JSON.stringify([clubName,season])} mode={mode} clubName={clubName}/></MatchdayViewport>;
}
function MatchdayContent({mode,clubName='Police Tero FC'}:{mode:'calendar'|'fixtures'|'competitions';clubName?:string}){
 const {locale}=useI18n();
  const teamRoute=useTeamRoute();
  const catalog=useEventCatalog();
  const workspaceId=catalog.workspaceId??catalog.readerClubId??'';
  const [saved,setSaved]=useState<{workspaceId:string;data:unknown;games:Game[]}>(()=>({workspaceId,data:null,games:seasonGames() as Game[]}));
  const savedGames=saved.workspaceId===workspaceId?saved.games:seasonGames() as Game[];
  const projection=useMemo(()=>{
    try{return {games:catalog.data?projectReviewedEvents(savedGames,catalog.data,catalog.readerClubId,reviewedFixtures):savedGames,error:false}}
    catch{return {games:savedGames,error:true}}
  },[savedGames,catalog.data,catalog.readerClubId]);
  const games:Game[]=projection.games;
  // Persist accepted read facts before rendering children. This conditional
  // adjustment avoids an effect's one-frame rollback and cannot loop on a render.
  if(saved.workspaceId!==workspaceId||saved.data!==catalog.data){
    setSaved({workspaceId,data:catalog.data,games});
  }
  // Competition: 'all' for the calendar and fixture list; the Competitions view defaults to the club's league.
  const comps=competitions();
  const [competition,setCompetition]=useState<number|'all'>(()=>mode==='competitions'?(leagueOf(clubName)?.tournament??comps[0]?.tournament??'all'):'all');
  const shownComp=competition==='all'?null:competitionById(competition);
  const tableComp=shownComp??leagueOf(clubName)??comps[0]??null;
  const groups=useMemo(()=>tableComp&&!isCup(tableComp)?standingsGroups(tableComp):[],[tableComp]);
  const table=useMemo(()=>groups.flatMap(g=>g.rows),[groups]);
  const totals=useMemo(()=>tableComp?competitionTotals(tableComp):null,[tableComp]);
  const clubs=useMemo(()=>[...new Set((competition==='all'?games:games.filter(m=>m.tournament===competition)).flatMap(m=>[m.home,m.away]))].sort((a,b)=>a.localeCompare(b,'en')),[games,competition]);
  const [club,setClub]=useState(()=>games.some(m=>m.home===clubName||m.away===clubName)?clubName:'All clubs');
  const [status,setStatus]=useState('All matches');
  const [month,setMonth]=useState(()=>bangkokToday().slice(0,7));
  const rounds=totals?.rounds??[];
  const [roundChoice,setRound]=useState<number|string|null>(null);
  // Default: the latest round with a finished match.
  const finishedRounds=(tableComp?.matches??[]).filter(m=>m.eventStatus==='FINISHED').map(m=>m.round);
  const defaultRound=finishedRounds.length?(finishedRounds.every(r=>typeof r==='number')?Math.max(...finishedRounds as number[]):finishedRounds[finishedRounds.length-1]):rounds[0];
  const round=roundChoice!==null&&rounds.includes(roundChoice)?roundChoice:defaultRound;
  const roundIndex=rounds.indexOf(round as never);
  const [selected,setSelected]=useState<Game>(()=>[...games].filter(m=>(m.home===clubName||m.away===clubName)&&isFixtureUpcoming(m)&&m.date!==null&&m.date>=bangkokToday()).sort(compareFixtureDates)[0]??games[0]);
  const acceptReport=useCallback((report:MatchReport,revision:number)=>setSaved(current=>{
    if(current.workspaceId!==workspaceId||current.data!==catalog.data)return current;
    let base=current.games;
    try{if(catalog.data)base=projectReviewedEvents(base,catalog.data,catalog.readerClubId,reviewedFixtures)}catch{return current}
    const next=applyPublishedFixture(base,report,revision);
    return next===current.games?current:{...current,games:next};
  }),[catalog.data,catalog.readerClubId,workspaceId]);
  const displayed=games.find(m=>keyOf(m)===keyOf(selected))??selected;
  const [detail,setDetail]=useState<'overview'|'report'>('overview');
  const [sort,setSort]=useState<'rank'|'points'|'goals'>('rank');
  const [focusClub,setFocusClub]=useState(clubName);
  useEffect(()=>{if(mode==='fixtures'&&new URLSearchParams(window.location.search).get('matchday')==='reports'){setStatus('Results');const recent=(seasonGames() as Game[]).filter(m=>played(m)&&(m.home===clubName||m.away===clubName)).sort((a,b)=>compareFixtureDates(b,a))[0];if(recent){setSelected(recent);setDetail('report')}}},[mode,clubName]);
  const isLeague=mode==='competitions';
  const filtered=useMemo(()=>games.filter(m=>(competition==='all'||m.tournament===competition)&&(club==='All clubs'||m.home===club||m.away===club)&&(status==='All matches'||(status==='Results'?played(m):status==='Upcoming'?isFixtureUpcoming(m):!played(m)&&!isFixtureUpcoming(m)))).sort(compareFixtureDates),[games,club,status,competition]);
  const monthGames=filtered.filter(m=>m.date?.startsWith(month));
  const undatedGames=filtered.filter(m=>m.date===null);
  const leagueRound=games.filter(m=>m.tournament===tableComp?.tournament&&m.round===round);
  const focus=table.find(r=>r[1]===focusClub)??table[0];
  function choose(m:Game){setSelected(m);setDetail(isLeague?'report':played(m)?'report':'overview');}
  function shiftMonth(delta:number){const [y,m]=month.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+delta,1));setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`);}
  const start=new Date(month+'-01T12:00:00Z');
  const offset=(start.getUTCDay()+6)%7;
  const days=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  return <>{mode==='competitions'&&teamRoute.name!==null&&<TeamOverview key={teamRoute.name} name={teamRoute.name} matches={games} onBack={()=>teamRoute.open(null)} onTeam={teamRoute.open} renderMatch={m=><MatchDetail game={m as Game} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/>}/>}<section style={mode==='competitions'&&teamRoute.name!==null?{display:'none'}:undefined} className="md-hub" aria-label={isLeague?tr('Competitions workspace'):tr('Matchday workspace')}>
    <header className="md-heading" data-catalog-state={projection.error?'error':catalog.status} data-catalog-count={catalog.count} data-catalog-edition={catalog.editionId}><h1>{isLeague?tr('Competitions'):tr('Matchday')}</h1><p>{seasonData().seasonLabel}</p><button className="md-reset" type="button" aria-label={tr('Refresh matches')} disabled={catalog.status==='loading'} onClick={catalog.retry}>{catalog.status==='loading'?tr('Checking…'):tr('Refresh')}</button>{(projection.error||catalog.status==='error')&&<p role="status">{tr('Couldn’t refresh matches.')} <button type="button" onClick={catalog.retry}>{tr('Retry')}</button></p>}</header>
    <MatchdayNavigation mode={mode}/>
    {isLeague?<>
      <div className="md-competitions" role="group" aria-label={tr('Competition')}>{comps.map(d=><button key={d.tournament} type="button" aria-pressed={d.tournament===tableComp?.tournament} onClick={()=>{setCompetition(d.tournament);setRound(null);}}>{competitionLabel(d.tournament,locale)}</button>)}</div>
      <div className="md-league-summary"><div><small>{tr('COMPETITION')}</small><strong>{competitionLabel(tableComp?.tournament,locale)}</strong><span>{tr('Results to {date}',{date:dateLabel(tableComp?.latestResultDate??null,{day:'numeric',month:'short',year:'numeric'})})}</span></div><div><small>{tr('PLAYED')}</small><strong>{totals?.finished.length??'—'} <em>/ {tableComp?.matches.length??'—'}</em></strong><span>{isCup(tableComp)?tr('{n} teams',{n:tableComp?.teams.length??0}):tr('{n} rounds completed',{n:totals?.completed??0})}</span></div><div><small>{tr('GOALS SCORED')}</small><strong>{totals?.goals??'—'}</strong><span>{totals?.finished.length?tr('{n} per completed match',{n:(totals.goals/totals.finished.length).toFixed(2)}):'—'}</span></div><div><small>{tr('SELECTED CLUB')}</small><strong>{show(focus?.[0]??null)}<em> / {table.length||'—'}</em></strong><span>{focus?teamTr(focus[1]):'—'} · {tr('{n} points',{n:show(focus?.[9]??null)})}</span></div></div>
      <div className="md-league-layout"><article className="md-table-panel"><header><div><span className="md-eyebrow">{tr('SEASON STANDINGS')}</span><h2>{tr('League table')}</h2></div><label>{tr('Order')} <select value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="rank">{tr('Official rank')}</option><option value="points">{tr('Points')}</option><option value="goals">{tr('Goals scored')}</option></select></label></header><div className="md-scroll" tabIndex={0} aria-label={tr('League standings table')}>{isCup(tableComp)?<p className="md-empty-inline">{tr('Cup competition: no league table. Results by round are on the right.')}</p>:groups.map(g=>{const sorted=[...g.rows].sort((a,b)=>sort==='goals'?Number(b[6])-Number(a[6])||Number(a[0])-Number(b[0]):sort==='points'?Number(b[9])-Number(a[9])||Number(a[0])-Number(b[0]):Number(a[0])-Number(b[0]));return <section key={g.group??'table'} className="md-table-group">{groups.length>1&&<h3>{(locale==='th'?g.groupTh:null)??g.group}</h3>}<table><thead><tr>{['#','Club','P','W','D','L','GF','GA','GD','Pts','Form'].map(t=><th key={t}>{tr(t)}</th>)}</tr></thead><tbody>{sorted.map(r=><tr key={String(r[1])} className={r[1]===focusClub?'selected':''}><td>{show(r[0])}</td><td><button className="md-club-button" onClick={()=>{setFocusClub(String(r[1]));teamRoute.open(String(r[1]))}}><Crest name={String(r[1])}/><span>{teamTr(r[1])}{r[1]===clubName&&<small>{tr('YOUR CLUB')}</small>}</span></button></td>{r.slice(2,10).map((v,i)=><td className={i===7?'md-points':''} key={i}>{show(v as number|null)}</td>)}<td><Form name={String(r[1])}/></td></tr>)}</tbody></table></section>;})}</div></article>
      <aside className="md-round-panel"><header><span className="md-eyebrow">{tr('AROUND THE GROUNDS')}</span><h2>{typeof round==='number'?tr('Matchweek {n}',{n:round}):round}</h2><div className="md-round-controls"><button aria-label={tr('Previous matchweek')} disabled={roundIndex<=0} onClick={()=>setRound(rounds[roundIndex-1])}><ChevronLeft size={16}/></button><select aria-label={tr('Matchweek')} value={String(round)} onChange={e=>setRound(rounds.find(r=>String(r)===e.target.value)??null)}>{rounds.map(r=><option key={String(r)} value={String(r)}>{typeof r==='number'?tr('Matchweek {n}',{n:r}):r}</option>)}</select><button aria-label={tr('Next matchweek')} disabled={roundIndex<0||roundIndex>=rounds.length-1} onClick={()=>setRound(rounds[roundIndex+1])}><ChevronRight size={16}/></button></div></header><div className="md-scroll">{leagueRound.map(m=><button className="md-mini-match" key={keyOf(m)} onClick={()=>choose(m)}><small>{dateLabel(m.date)} · {tr(fixtureStatusLabel(m)).toUpperCase()}</small><span><span>{teamTr(m.home)}</span><b>{m.homeScore??'–'}</b></span><span><span>{teamTr(m.away)}</span><b>{m.awayScore??'–'}</b></span><small>{played(m)?tr('View report')+' →':m.kickoffAsDisplayed+' · '+tr('View fixture')+' →'}</small></button>)}</div></aside></div>
      {detail==='report'&&<details className="md-league-detail" open><summary onClick={e=>{e.preventDefault();setDetail(d=>d==='report'?'overview':'report')}}>{tr('Selected match')}: {teamTr(selected.home)} {tr('vs')} {teamTr(selected.away)} · {played(displayed)?`${displayed.homeScore}–${displayed.awayScore}`:dateLabel(displayed.date)}</summary>{detail==='report'&&<MatchDetail game={displayed} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/>}</details>}
    </>:<>
      <div className="md-controls"><label>{tr('Competition')}<select aria-label={tr('Filter competition')} value={String(competition)} onChange={e=>setCompetition(e.target.value==='all'?'all':Number(e.target.value))}><option value="all">{tr('All competitions')}</option>{comps.map(d=><option key={d.tournament} value={d.tournament}>{competitionLabel(d.tournament,locale)}</option>)}</select></label><label>{tr('Club')}<select aria-label={tr('Filter club')} value={club} onChange={e=>setClub(e.target.value)}><option value="All clubs">{tr('All clubs')}</option>{clubs.map(c=><option key={c} value={c}>{teamTr(c)}</option>)}</select></label><label>{tr('Status')}<select aria-label={tr('Filter match status')} value={status} onChange={e=>setStatus(e.target.value)}>{['All matches','Results','Upcoming','Other statuses'].map(s=><option key={s} value={s}>{tr(s)}</option>)}</select></label><button className="md-reset" onClick={()=>{setClub(clubs.includes(clubName)?clubName:'All clubs');setCompetition('all');setStatus('All matches');setMonth(bangkokToday().slice(0,7))}}>{tr('Reset filters')}</button><span>{tr('{n} matches',{n:filtered.length})} <i/> {seasonData().seasonLabel}</span></div>
      <div className="md-main-layout"><article className="md-schedule-panel"><header><div><span className="md-eyebrow">{mode==='calendar'?tr('YOUR FOOTBALL CALENDAR'):tr('THE SEASON JOURNEY')}</span><h2>{mode==='calendar'?dateLabel(month+'-01',{month:'long',year:'numeric'}):tr('Fixtures & results')}</h2></div>{mode==='calendar'&&<div className="md-month-controls"><button aria-label={tr('Previous month')} onClick={()=>shiftMonth(-1)}><ChevronLeft size={17}/></button><input aria-label={tr('Calendar month')} type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)}/><button aria-label={tr('Next month')} onClick={()=>shiftMonth(1)}><ChevronRight size={17}/></button></div>}</header>
      <div className="md-scroll" tabIndex={0} aria-label={mode==='calendar'?tr('Calendar matches'):tr('Fixture list')}>{mode==='calendar'?<><div className="md-weekdays">{['MON','TUE','WED','THU','FRI','SAT','SUN'].map(d=><span key={d}>{tr(d)}</span>)}</div><div className="md-calendar">{Array.from({length:Math.ceil((offset+days)/7)*7},(_,i)=>{const day=i-offset+1;const date=`${month}-${String(day).padStart(2,'0')}`;return <div className={'md-day'+(day<1||day>days?' outside':'')} key={i}>{day>=1&&day<=days&&<><span>{day}</span>{monthGames.filter(m=>m.date===date).map(m=><button aria-pressed={keyOf(m)===keyOf(selected)} className={played(m)?'result':''} data-result={resultFor(m,club)} data-own={club!=='All clubs'||undefined} key={keyOf(m)} onClick={()=>choose(m)}><small>{isFixtureUpcoming(m)||played(m)?m.kickoffAsDisplayed:tr(fixtureStatusLabel(m))} · {roundLabel(m.round)}</small><strong>{club==='All clubs'?teamTr(m.home):teamTr(m.home===club?m.away:m.home)}</strong><span>{club==='All clubs'?tr('vs')+' '+teamTr(m.away):m.home===club?tr('HOME'):tr('AWAY')}{played(m)&&` · ${m.homeScore}–${m.awayScore}`}</span></button>)}</>}</div>})}</div>{undatedGames.length>0&&<section aria-label={tr('Undated fixtures')}><h3>{tr('Date to be confirmed')}</h3><div className="md-fixture-list">{undatedGames.map(m=><button key={keyOf(m)} onClick={()=>choose(m)}><time>{roundLabel(m.round)}</time><span className="md-match-team">{teamTr(m.home)}</span><Score game={m}/><span className="md-match-team away">{teamTr(m.away)}</span><ChevronRight size={15}/></button>)}</div></section>}{monthGames.length===0&&<p className="md-empty-inline">{tr('No matches for these filters this month. Choose another month or reset filters.')}</p>}</>:<div className="md-fixture-list">{filtered.length===0?<p>{tr('No matches match your filters.')}</p>:filtered.map(m=><button className={keyOf(m)===keyOf(selected)?'selected':''} data-result={resultFor(m,club)} key={keyOf(m)} onClick={()=>choose(m)}><time><b>{dateLabel(m.date)}</b><small>{dateLabel(m.date,{weekday:'short'})} · {roundLabel(m.round)}{competition==='all'&&comps.length>1?` · ${tr(competitionShort(competitionById(m.tournament)))}`:''}</small></time><span className="md-match-team"><Crest name={m.home}/><span>{teamTr(m.home)}</span></span><Score game={m}/><span className="md-match-team away"><span>{teamTr(m.away)}</span><Crest name={m.away}/></span><ChevronRight size={15}/></button>)}</div>}</div><footer>{mode==='calendar'?tr('{n} matches this month',{n:monthGames.length}):tr('Select a fixture to review match facts')}</footer></article>
      <aside className="md-detail"><div className="md-detail-kicker"><span>{competitionLabel(selected.tournament,locale)} · {typeof selected.round==='number'?tr('MATCHWEEK {n}',{n:selected.round}):selected.round}</span><span>{tr(fixtureStatusLabel(displayed)).toUpperCase()}</span></div><div className="md-scoreboard"><div><Crest name={selected.home}/><strong>{teamTr(selected.home)}</strong><small>{tr('HOME')}</small></div><div><Score game={displayed}/><small>{dateLabel(displayed.date,{day:'numeric',month:'short',year:'numeric'})}</small></div><div><Crest name={selected.away}/><strong>{teamTr(selected.away)}</strong><small>{tr('AWAY')}</small></div></div><p className="md-venue"><MapPin size={14}/>{displayed.venue??tr('Venue to be confirmed')}</p><nav className="md-detail-tabs" aria-label={tr('Selected match panels')}><button aria-pressed={detail==='overview'} onClick={()=>setDetail('overview')}>{tr('Overview')}</button><button aria-pressed={detail==='report'} onClick={()=>setDetail('report')}>{played(displayed)?tr('Match report'):tr('Match details')}</button></nav><div className="md-scroll">{detail==='overview'?<><div className="md-versus-form"><div><span>{tr('Home form')}</span><Form name={selected.home}/></div><div><span>{tr('Away form')}</span><Form name={selected.away}/></div></div><p className="md-caption">{tr('Official league table form · results to {date}',{date:dateLabel(leagueOf(selected.home)?.latestResultDate??leagueOf(selected.away)?.latestResultDate??null,{day:'numeric',month:'short',year:'numeric'})})}</p><MatchDetail game={displayed} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/></>:<MatchDetail game={displayed} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/>}</div></aside></div>
    </>}
  </section></>;
}

function MatchDetail({game,onReport,onRetry,checking=false}:{game:Game;onReport?:(report:MatchReport,revision:number)=>void;onRetry?:()=>void;checking?:boolean}){
 const context=usePublicFootballContext();
 const {locale}=useI18n();
 const [panel,setPanel]=useState('Summary');
 if(game.eventAvailability==='unavailable')return <section className="md-report" aria-label={tr('Match report')}><div className="md-data-gap" role="status"><h4>{tr('Current match details unavailable.')}</h4><p>{tr('The fixture shows the last available details.')}</p>{onRetry&&<button type="button" disabled={checking} onClick={onRetry}>{checking?tr('Checking…'):tr('Check again')}</button>}</div></section>;
 const reference=game.sourceReference;
 if(reference&&(!game.eventStatus||game.eventStatus==='FINISHED'))return <PublishedMatchReport key={reference} target={{reference,home:game.home,away:game.away,minimumRevision:game.reportRevision}} archive={getArchivedReportByReference(reference)} onReport={onReport}/>;
 return <section className="md-report" aria-label={tr('Match report')}><h3>{played(game)?tr('Match report'):isFixtureUpcoming(game)?tr('Match preparation'):tr('Match details')}</h3><p>{teamTr(game.home)} {tr('vs')} {teamTr(game.away)}</p><div className="md-report-nav">{(['Summary','Lineups','Events','Statistics'] as const).map(t=><button key={t} aria-pressed={panel===t} onClick={()=>setPanel(t)}>{tr(t)}</button>)}</div>{panel==='Summary'?<><dl><div><dt>{tr('Competition')}</dt><dd>{competitionLabel(game.tournament,locale)}</dd></div><div><dt>{tr('Matchweek')}</dt><dd>{game.round}</dd></div><div><dt>{tr('Date')}</dt><dd>{dateLabel(game.date,{day:'numeric',month:'long',year:'numeric'})}</dd></div><div><dt>{tr('Kick-off')}</dt><dd>{game.kickoffAsDisplayed} </dd></div><div><dt>{tr('Venue')}</dt><dd>{game.venue??tr('To be confirmed')}</dd></div><div><dt>{tr('Result')}</dt><dd>{played(game)?`${game.homeScore} – ${game.awayScore}`:tr(fixtureStatusLabel(game))}</dd></div></dl>{isFixtureUpcoming(game)&&<a className="md-primary" href={context?.href('/tactics')??'/tactics'}>{tr('Open Line Up & Tactical Board')} <ArrowUpRight size={16}/></a>}{isFixtureUpcoming(game)&&<p className="md-caption">{tr('Club tactics · not linked to this match')}</p>}</>:<div className="md-data-gap"><ShieldCheck size={23}/><h4>{tr('{panel} unavailable',{panel:tr(panel)})}</h4><p>{tr('Match details will appear here when available.')}</p></div>}</section>;
}
