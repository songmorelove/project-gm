"use client";

import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, List, MapPin, ShieldCheck, Trophy} from 'lucide-react';
import snapshot from '@/data-staging/thai-league-2/2026-27/official-snapshot.json';
import {thaiLeague2} from '@/application/public-dataset';
const schedule={matches:thaiLeague2.matches};
import './matchday-hub.css';
import {ClubCrest as Crest} from './club-crest';
import {TeamOverview,useTeamRoute} from './team-overview';
import {archivedMatchReports,getArchivedReportByReference,type MatchReport} from '../application/match-report';
import {createFixtureCatalog,applyPublishedFixture} from '../application/matchday-catalog.mjs';
import {PublishedMatchReport} from './published-match-report';
import {reconcileReviewedEvents as projectReviewedEvents} from '../application/reviewed-event-projection.mjs';
import reviewedFixtures from '../application/reviewed-event-fixtures.json';
import {isFixtureResult as played,isFixtureUpcoming,fixtureDateLabel as dateLabel,fixtureStatusLabel,fixtureScoreLabel,compareFixtureDates} from '../application/matchday-fixture-state.mjs';
import {useEventCatalog} from './use-event-catalog';
import {usePublicFootballContext} from './public-football-context';

type Game = Omit<typeof schedule.matches[number],'venue'|'date'> & {date:string|null;venue:string|null;fixtureKey:string;sourceReference:string|null;reportRevision:number|null;eventAvailability?:'available'|'unavailable';eventStatus?:'SCHEDULED'|'FINISHED'|'POSTPONED'|'CANCELLED'|'ABANDONED'};
const initialGames:Game[] = createFixtureCatalog(schedule.matches,archivedMatchReports);
const clubs = snapshot.standings.map(r=>String(r[1]));
const keyOf = (m:Game)=>m.fixtureKey;
function Score({game}:{game:Pick<Game,'homeScore'|'awayScore'|'kickoffAsDisplayed'|'eventStatus'>}){return <strong className={'md-score '+(played(game)?'completed':isFixtureUpcoming(game)?'':'status')}>{fixtureScoreLabel(game)}</strong>;}
function Form({name}:{name:string}){const row=snapshot.standings.find(r=>r[1]===name);return <span className="md-form" aria-label={`Recent form: ${row?.[10]??'unknown'}`}>{String(row?.[10]??'').split('').map((v,i)=><i key={i} data-result={v}>{v}</i>)}</span>;}

function MatchdayViewport({children}:{children:ReactNode}){
 const host=useRef<HTMLDivElement>(null);
 const [size,setSize]=useState({width:1100,height:720});
 useEffect(()=>{const el=host.current;if(!el)return;const measure=()=>{const r=el.getBoundingClientRect();setSize({width:r.width,height:Math.max(200,window.innerHeight-r.top-12)})};measure();const ro=new ResizeObserver(measure);ro.observe(el);window.addEventListener('resize',measure);return()=>{ro.disconnect();window.removeEventListener('resize',measure)}},[]);
 const zoom=Math.min(1,size.width/1100);
 return <div className="md-viewport" ref={host} style={{height:size.height}}><div className="md-canvas-viewport"><div className="md-canvas" style={{zoom,width:Math.max(1100,size.width/zoom),height:size.height/zoom}}>{children}</div></div></div>;
}
type MatchdayMode='calendar'|'fixtures'|'competitions';
function MatchdayNavigation({mode}:{mode:MatchdayMode}){
 const context=usePublicFootballContext();
 const href=(target:string)=>context?.href(target)??target;
 return <nav className="md-tabs" aria-label="Matchday views"><a className={mode==='calendar'?'active':''} href={href('/#calendar')}><CalendarDays size={16}/>Calendar</a><a className={mode==='fixtures'?'active':''} href={href('/#fixtures')}><List size={16}/>Fixtures & reports</a><a className={mode==='competitions'?'active':''} href={href('/#competitions')}><Trophy size={16}/>Competitions</a></nav>;
}
export function MatchdayHub({mode,clubName='Police Tero FC',season='2026/27'}:{mode:MatchdayMode;clubName?:string;season?:string}){
 if(season!=='2026/27')return <section className="md-hub" aria-label={mode==='competitions'?'Competitions workspace':'Matchday workspace'}><header className="md-heading"><h1>{mode==='competitions'?'Competitions':'Matchday'}</h1><p>{clubName} · {season}</p></header><MatchdayNavigation mode={mode}/><div className="md-data-gap" role="status"><h2>No match list available for {season}</h2><p>Choose 2026/27 to view the available Thai League 2 matches.</p></div></section>;
 return <MatchdayViewport><MatchdayContent key={JSON.stringify([clubName,season])} mode={mode} clubName={clubName}/></MatchdayViewport>;
}
function MatchdayContent({mode,clubName='Police Tero FC'}:{mode:'calendar'|'fixtures'|'competitions';clubName?:string}){
  const teamRoute=useTeamRoute();
  const catalog=useEventCatalog();
  const workspaceId=catalog.workspaceId??catalog.readerClubId??'';
  const [saved,setSaved]=useState<{workspaceId:string;data:unknown;games:Game[]}>({workspaceId,data:null,games:initialGames});
  const savedGames=saved.workspaceId===workspaceId?saved.games:initialGames;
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
  const [club,setClub]=useState(clubs.includes(clubName)?clubName:'All clubs');
  const [status,setStatus]=useState('All matches');
  const [month,setMonth]=useState('2026-10');
  const [round,setRound]=useState(4);
  const [selected,setSelected]=useState<Game>(()=>[...games].filter(m=>(m.home===clubName||m.away===clubName)&&isFixtureUpcoming(m)&&m.date!==null&&m.date>snapshot.observedOn).sort(compareFixtureDates)[0]??games[0]);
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
  useEffect(()=>{if(mode==='fixtures'&&new URLSearchParams(window.location.search).get('matchday')==='reports'){setStatus('Results');const recent=initialGames.filter(m=>played(m)&&(m.home===clubName||m.away===clubName)).sort((a,b)=>compareFixtureDates(b,a))[0];if(recent){setSelected(recent);setDetail('report')}}},[mode,clubName]);
  const isLeague=mode==='competitions';
  const filtered=useMemo(()=>games.filter(m=>(club==='All clubs'||m.home===club||m.away===club)&&(status==='All matches'||(status==='Results'?played(m):status==='Upcoming'?isFixtureUpcoming(m):!played(m)&&!isFixtureUpcoming(m)))).sort(compareFixtureDates),[games,club,status]);
  const monthGames=filtered.filter(m=>m.date?.startsWith(month));
  const undatedGames=filtered.filter(m=>m.date===null);
  const leagueRound=games.filter(m=>m.round===round);
  const focus=snapshot.standings.find(r=>r[1]===focusClub)??snapshot.standings[0];
  const rows=[...snapshot.standings].sort((a,b)=>sort==='goals'?Number(b[6])-Number(a[6])||Number(a[0])-Number(b[0]):sort==='points'?Number(b[9])-Number(a[9])||Number(a[0])-Number(b[0]):Number(a[0])-Number(b[0]));
  function choose(m:Game){setSelected(m);setDetail(isLeague?'report':played(m)?'report':'overview');}
  function shiftMonth(delta:number){const [y,m]=month.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+delta,1));setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`);}
  const start=new Date(month+'-01T12:00:00Z');
  const offset=(start.getUTCDay()+6)%7;
  const days=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  return <>{mode==='competitions'&&teamRoute.name!==null&&<TeamOverview key={teamRoute.name} name={teamRoute.name} matches={games} onBack={()=>teamRoute.open(null)} onTeam={teamRoute.open} renderMatch={m=><MatchDetail game={m as Game} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/>}/>}<section style={mode==='competitions'&&teamRoute.name!==null?{display:'none'}:undefined} className="md-hub" aria-label={isLeague?'Competitions workspace':'Matchday workspace'}>
    <header className="md-heading" data-catalog-state={projection.error?'error':catalog.status} data-catalog-count={catalog.count} data-catalog-edition={catalog.editionId}><h1>{isLeague?'Competitions':'Matchday'}</h1><p title="Updated 25 September 2026">Thai League 2 · 2026/27</p><button className="md-reset" type="button" aria-label="Refresh matches" disabled={catalog.status==='loading'} onClick={catalog.retry}>{catalog.status==='loading'?'Checking…':'Refresh'}</button>{(projection.error||catalog.status==='error')&&<p role="status">Couldn’t refresh matches. <button type="button" onClick={catalog.retry}>Retry</button></p>}</header>
    <MatchdayNavigation mode={mode}/>
    {isLeague?<>
      <div className="md-league-summary"><div><small>COMPETITION</small><strong>BYD SEAL 5 LEAGUE II</strong><span>2026/27 · Thailand</span></div><div><small>PLAYED</small><strong>36 <em>/ 306</em></strong><span>4 rounds completed</span></div><div><small>GOALS SCORED</small><strong>91</strong><span>{(91/36).toFixed(2)} per completed match · calculated</span></div><div><small>SELECTED CLUB</small><strong>{focus[0]}<em> / 18</em></strong><span>{focus[1]} · {focus[9]} points</span></div></div>
      <div className="md-league-layout"><article className="md-table-panel"><header><div><span className="md-eyebrow">SEASON STANDINGS</span><h2>League table</h2></div><label>Order <select value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="rank">Official rank</option><option value="points">Points</option><option value="goals">Goals scored</option></select></label></header><div className="md-scroll" tabIndex={0} aria-label="League standings table"><table><thead><tr>{['#','Club','P','W','D','L','GF','GA','GD','Pts','Form'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={String(r[1])} className={r[1]===focusClub?'selected':''}><td>{r[0]}</td><td><button className="md-club-button" onClick={()=>{setFocusClub(String(r[1]));teamRoute.open(String(r[1]))}}><Crest name={String(r[1])}/><span>{r[1]}{r[1]===clubName&&<small>YOUR CLUB</small>}</span></button></td>{r.slice(2,10).map((v,i)=><td className={i===7?'md-points':''} key={i}>{v}</td>)}<td><Form name={String(r[1])}/></td></tr>)}</tbody></table></div></article>
      <aside className="md-round-panel"><header><span className="md-eyebrow">AROUND THE GROUNDS</span><h2>Matchweek {round}</h2><div className="md-round-controls"><button aria-label="Previous matchweek" disabled={round===1} onClick={()=>setRound(r=>r-1)}><ChevronLeft size={16}/></button><select aria-label="Matchweek" value={round} onChange={e=>setRound(Number(e.target.value))}>{Array.from({length:34},(_,i)=><option key={i} value={i+1}>Matchweek {i+1}</option>)}</select><button aria-label="Next matchweek" disabled={round===34} onClick={()=>setRound(r=>r+1)}><ChevronRight size={16}/></button></div></header><div className="md-scroll">{leagueRound.map(m=><button className="md-mini-match" key={keyOf(m)} onClick={()=>choose(m)}><small>{dateLabel(m.date)} · {fixtureStatusLabel(m).toUpperCase()}</small><span><span>{m.home}</span><b>{m.homeScore??'–'}</b></span><span><span>{m.away}</span><b>{m.awayScore??'–'}</b></span><small>{played(m)?'View report →':m.kickoffAsDisplayed+' · View fixture →'}</small></button>)}</div></aside></div>
      {detail==='report'&&<details className="md-league-detail" open><summary onClick={e=>{e.preventDefault();setDetail(d=>d==='report'?'overview':'report')}}>Selected match: {selected.home} vs {selected.away} · {played(displayed)?`${displayed.homeScore}–${displayed.awayScore}`:dateLabel(displayed.date)}</summary>{detail==='report'&&<MatchDetail game={displayed} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/>}</details>}
    </>:<>
      <div className="md-controls"><label>Club<select aria-label="Filter club" value={club} onChange={e=>setClub(e.target.value)}><option>All clubs</option>{clubs.map(c=><option key={c}>{c}</option>)}</select></label><label>Status<select aria-label="Filter match status" value={status} onChange={e=>setStatus(e.target.value)}>{['All matches','Results','Upcoming','Other statuses'].map(s=><option key={s}>{s}</option>)}</select></label><button className="md-reset" onClick={()=>{setClub(clubs.includes(clubName)?clubName:'All clubs');setStatus('All matches');setMonth('2026-10')}}>Reset filters</button><span>{filtered.length} matches <i/> 2026/27</span></div>
      <div className="md-main-layout"><article className="md-schedule-panel"><header><div><span className="md-eyebrow">{mode==='calendar'?'YOUR FOOTBALL CALENDAR':'THE SEASON JOURNEY'}</span><h2>{mode==='calendar'?dateLabel(month+'-01',{month:'long',year:'numeric'}):'Fixtures & results'}</h2></div>{mode==='calendar'&&<div className="md-month-controls"><button aria-label="Previous month" onClick={()=>shiftMonth(-1)}><ChevronLeft size={17}/></button><input aria-label="Calendar month" type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)}/><button aria-label="Next month" onClick={()=>shiftMonth(1)}><ChevronRight size={17}/></button></div>}</header>
      <div className="md-scroll" tabIndex={0} aria-label={mode==='calendar'?'Calendar matches':'Fixture list'}>{mode==='calendar'?<><div className="md-weekdays">{['MON','TUE','WED','THU','FRI','SAT','SUN'].map(d=><span key={d}>{d}</span>)}</div><div className="md-calendar">{Array.from({length:Math.ceil((offset+days)/7)*7},(_,i)=>{const day=i-offset+1;const date=`${month}-${String(day).padStart(2,'0')}`;return <div className={'md-day'+(day<1||day>days?' outside':'')} key={i}>{day>=1&&day<=days&&<><span>{day}</span>{monthGames.filter(m=>m.date===date).map(m=><button aria-pressed={keyOf(m)===keyOf(selected)} className={played(m)?'result':''} key={keyOf(m)} onClick={()=>choose(m)}><small>{isFixtureUpcoming(m)||played(m)?m.kickoffAsDisplayed:fixtureStatusLabel(m)} · MD {m.round}</small><strong>{club==='All clubs'?m.home:(m.home===club?m.away:m.home)}</strong><span>{club==='All clubs'?'v '+m.away:m.home===club?'HOME':'AWAY'}{played(m)&&` · ${m.homeScore}–${m.awayScore}`}</span></button>)}</>}</div>})}</div>{undatedGames.length>0&&<section aria-label="Undated fixtures"><h3>Date to be confirmed</h3><div className="md-fixture-list">{undatedGames.map(m=><button key={keyOf(m)} onClick={()=>choose(m)}><time>MD {m.round}</time><span className="md-match-team">{m.home}</span><Score game={m}/><span className="md-match-team away">{m.away}</span><ChevronRight size={15}/></button>)}</div></section>}{monthGames.length===0&&<p className="md-empty-inline">No matches for these filters this month. Choose another month or reset filters.</p>}</>:<div className="md-fixture-list">{filtered.length===0?<p>No matches match your filters.</p>:filtered.map(m=><button className={keyOf(m)===keyOf(selected)?'selected':''} key={keyOf(m)} onClick={()=>choose(m)}><time><b>{dateLabel(m.date)}</b><small>{dateLabel(m.date,{weekday:'short'})} · MD {m.round}</small></time><span className="md-match-team"><Crest name={m.home}/><span>{m.home}</span></span><Score game={m}/><span className="md-match-team away"><span>{m.away}</span><Crest name={m.away}/></span><ChevronRight size={15}/></button>)}</div>}</div><footer>{mode==='calendar'?`${monthGames.length} matches this month`:'Select a fixture to review match facts'}</footer></article>
      <aside className="md-detail"><div className="md-detail-kicker"><span>MATCHWEEK {selected.round}</span><span>{fixtureStatusLabel(displayed).toUpperCase()}</span></div><div className="md-scoreboard"><div><Crest name={selected.home}/><strong>{selected.home}</strong><small>HOME</small></div><div><Score game={displayed}/><small>{dateLabel(displayed.date,{day:'numeric',month:'short',year:'numeric'})}</small></div><div><Crest name={selected.away}/><strong>{selected.away}</strong><small>AWAY</small></div></div><p className="md-venue"><MapPin size={14}/>{displayed.venue??'Venue to be confirmed'}</p><nav className="md-detail-tabs" aria-label="Selected match panels"><button aria-pressed={detail==='overview'} onClick={()=>setDetail('overview')}>Overview</button><button aria-pressed={detail==='report'} onClick={()=>setDetail('report')}>{played(displayed)?'Match report':'Match details'}</button></nav><div className="md-scroll">{detail==='overview'?<><div className="md-versus-form"><div><span>Home form</span><Form name={selected.home}/></div><div><span>Away form</span><Form name={selected.away}/></div></div><p className="md-caption">Form · 25 Sep 2026</p><MatchDetail game={displayed} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/></>:<MatchDetail game={displayed} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/>}</div></aside></div>
    </>}
  </section></>;
}

function MatchDetail({game,onReport,onRetry,checking=false}:{game:Game;onReport?:(report:MatchReport,revision:number)=>void;onRetry?:()=>void;checking?:boolean}){
 const context=usePublicFootballContext();
 const [panel,setPanel]=useState('Summary');
 if(game.eventAvailability==='unavailable')return <section className="md-report" aria-label="Match report"><div className="md-data-gap" role="status"><h4>Current match details unavailable.</h4><p>The fixture shows the last available details.</p>{onRetry&&<button type="button" disabled={checking} onClick={onRetry}>{checking?'Checking…':'Check again'}</button>}</div></section>;
 const reference=game.sourceReference;
 if(reference&&(!game.eventStatus||game.eventStatus==='FINISHED'))return <PublishedMatchReport key={reference} target={{reference,home:game.home,away:game.away,minimumRevision:game.reportRevision}} archive={getArchivedReportByReference(reference)} onReport={onReport}/>;
 return <section className="md-report" aria-label="Match report"><h3>{played(game)?'Match report':isFixtureUpcoming(game)?'Match preparation':'Match details'}</h3><p>{game.home} vs {game.away}</p><div className="md-report-nav">{['Summary','Lineups','Events','Statistics'].map(t=><button key={t} aria-pressed={panel===t} onClick={()=>setPanel(t)}>{t}</button>)}</div>{panel==='Summary'?<><dl><div><dt>Competition</dt><dd>Thai League 2 · 2026/27</dd></div><div><dt>Matchweek</dt><dd>{game.round}</dd></div><div><dt>Date</dt><dd>{dateLabel(game.date,{day:'numeric',month:'long',year:'numeric'})}</dd></div><div><dt>Kick-off</dt><dd>{game.kickoffAsDisplayed} </dd></div><div><dt>Venue</dt><dd>{game.venue??'To be confirmed'}</dd></div><div><dt>Result</dt><dd>{played(game)?`${game.homeScore} – ${game.awayScore}`:fixtureStatusLabel(game)}</dd></div></dl>{isFixtureUpcoming(game)&&<a className="md-primary" href={context?.href('/tactics')??'/tactics'}>Open Line Up & Tactical Board <ArrowUpRight size={16}/></a>}{isFixtureUpcoming(game)&&<p className="md-caption">Club tactics · not linked to this match</p>}</>:<div className="md-data-gap"><ShieldCheck size={23}/><h4>{panel} unavailable</h4><p>Match details will appear here when available.</p></div>}</section>;
}
