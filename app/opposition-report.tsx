"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,CalendarDays,Check,ChevronRight,MapPin,RefreshCw,Search,UsersRound} from 'lucide-react';
import {buildOppositionReport} from '../application/opposition-report';
import {oppositionUrl,readOppositionRoute,type OppositionPanel} from '../application/opposition-route';
import {getTeamPlayers,teamPlayerUrl,type TeamPlayer} from '../application/team-players';
import {getArchivedReportByReference,type MatchReport} from '../application/match-report';
import {teamScore,type TeamMatch} from '../application/team-overview';
import {fixtureDateLabel as dateLabel} from '../application/matchday-fixture-state.mjs';
import snapshot from '@/data-staging/thai-league-2/2026-27/official-snapshot.json';
import {ClubCrest} from './club-crest';
import {TeamPlayers} from './team-players';
import {PublishedMatchReport} from './published-match-report';
import {useFixtureCatalog,type CatalogFixture} from './use-fixture-catalog';
import './matchday-hub.css';
import './team-overview.css';
import './opposition-report.css';

const panels:Record<OppositionPanel,string>={briefing:'Briefing',lineups:'Lineups',players:'Players',matches:'Matches'};
const clubs=snapshot.standings.map(row=>String(row[1]));
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

function ResultList({matches,opponent,onOpen}:{matches:TeamMatch[];opponent:string;onOpen:(match:TeamMatch)=>void}){
 return <div className="or-result-scroll" tabIndex={0} role="region" aria-label="Recent opponent results">
  {matches.length?<table className="or-results"><thead><tr><th>Date</th><th>Opponent</th><th>H/A</th><th>Score</th><th>Form</th><th><span className="sr-only">Report</span></th></tr></thead><tbody>
   {matches.map(match=>{const score=teamScore(match,opponent)!;const other=match.home===opponent?match.away:match.home;return <tr key={match.fixtureKey??[match.date,match.home,match.away].join('|')}>
    <td>{dateLabel(match.date,{day:'numeric',month:'short'})}</td><td><ClubCrest name={other}/><span>{other}</span></td><td>{match.home===opponent?'H':'A'}</td>
    <td><strong>{score.scored} – {score.conceded}</strong></td><td><span className="or-result" data-result={score.result} aria-label={score.result==='W'?'Win':score.result==='D'?'Draw':'Loss'}>{score.result}</span></td>
    <td><button type="button" data-report-key={match.fixtureKey} aria-label={`Open report: ${match.home} vs ${match.away}, ${match.date}`} onClick={()=>onOpen(match)}><ChevronRight size={18}/></button></td>
   </tr>;})}
  </tbody></table>:<div className="or-empty"><p>No completed matches available for this opponent.</p></div>}
 </div>;
}

function OpponentLineup({report,opponent,refreshing,onRefresh}:{report:MatchReport;opponent:string;refreshing:boolean;onRefresh?:()=>void}){
 const side=report.home===opponent?'home':report.away===opponent?'away':null;
 if(!side)return <p>Lineup unavailable for this opponent.</p>;
 const players=report.lineups[side],starters=players.filter(player=>player.starter);
 return <article className="or-lineup" aria-label="Opponent match lineup" aria-busy={refreshing}>
  <header><div><p className="or-eyebrow">ACTUAL MATCH LINEUP</p><h2>{opponent}</h2><p>{dateLabel(report.date)} · {report.home} {report.homeScore} – {report.awayScore} {report.away}</p></div>{onRefresh&&<button type="button" disabled={refreshing} onClick={onRefresh}><RefreshCw size={15}/>{refreshing?'Checking…':'Refresh'}</button>}</header>
  <div className="or-lineup-columns">{[true,false].map(starter=><section key={String(starter)}><h3>{starter?'Starting XI':'Substitutes'} <span>{players.filter(player=>player.starter===starter).length}</span></h3>
   <div className="or-lineup-scroll" tabIndex={0} role="region" aria-label={starter?'Starting XI players':'Substitute players'}><table><thead><tr><th>No.</th><th>Player</th><th>Position</th></tr></thead><tbody>{players.filter(player=>player.starter===starter).map(player=><tr key={player.number}><td>{player.number}</td><td>{player.name}{player.captain&&<b className="or-captain" title="Captain" aria-label="Captain">C</b>}</td><td>{player.position??'—'}</td></tr>)}</tbody></table></div>
  </section>)}</div>
  <p className="or-note"><Check size={14}/> {starters.length} recorded starters · Actual lineup, not a predicted formation.</p>
 </article>;
}

function KeyPlayers({players,club,nextOpponent}:{players:TeamPlayer[]|null;club:string;nextOpponent:boolean}){
 if(!players?.length)return null;
 // Keep 'Next opponent' mode: the opponent is implied, so do not turn it into an explicit exploration.
 const open=(player:TeamPlayer)=>{const url=teamPlayerUrl(location.href,club,player);if(nextOpponent)url.searchParams.delete('opponent');history.pushState(null,'',url);dispatchEvent(new Event('gm-opposition-navigation'));};
 const top=(value:(p:TeamPlayer)=>number|null,min=1)=>players.filter(p=>(value(p)??0)>=min).sort((a,b)=>(value(b)??0)-(value(a)??0)||(b.stats.minutes??0)-(a.stats.minutes??0)).slice(0,3);
 const groups:[string,TeamPlayer[],(p:TeamPlayer)=>string,string][]=[
  ['Goals',top(p=>p.stats.goals),p=>String(p.stats.goals),'No goals recorded yet.'],
  ['Most minutes',top(p=>p.stats.minutes),p=>`${p.stats.minutes}′`,'No minutes recorded yet.'],
  ['Cards',top(p=>(p.stats.yellowCards??0)+(p.stats.redCards??0)),p=>`${p.stats.yellowCards??0}Y${p.stats.redCards?` ${p.stats.redCards}R`:''}`,'No cards recorded yet.'],
 ];
 return <article className="or-card or-key-players"><header><h2>Key players</h2><span>Official season totals</span></header>
  <div className="or-key-grid">{groups.map(([title,list,label,empty])=><section key={title}><h3>{title}</h3>{list.length?<ol>{list.map(p=><li key={p.rowKey}><button type="button" onClick={()=>open(p)}><span className="or-key-number">{p.shirtNumber??'—'}</span><span className="or-key-name">{p.name}<small>{p.position}</small></span><strong>{label(p)}</strong></button></li>)}</ol>:<p>{empty}</p>}</section>)}</div>
 </article>;
}

export function OppositionReport({mainClub,season='2026/27'}:{mainClub:string;season?:string}){
 const catalog=useFixtureCatalog();
 const [route,setRoute]=useState<ReturnType<typeof readOppositionRoute>|null>(null);
 const [asOf,setAsOf]=useState(today);
 const [lineupSelection,setLineupSelection]=useState<{opponent:string;key:string}|null>(null);
 const [availableHeight,setAvailableHeight]=useState<number>();
 const page=useRef<HTMLElement>(null);
 const region=useRef<HTMLDivElement>(null),returnFocus=useRef<{opponent:string;key:string}|null>(null);
 useEffect(()=>{const read=()=>setRoute(readOppositionRoute(location.href));read();addEventListener('popstate',read);addEventListener('hashchange',read);addEventListener('gm-opposition-navigation',read);return()=>{removeEventListener('popstate',read);removeEventListener('hashchange',read);removeEventListener('gm-opposition-navigation',read);};},[]);
 useEffect(()=>{const element=page.current;if(!element)return;const measure=()=>setAvailableHeight(Math.max(320,innerHeight-(element.getBoundingClientRect().top+scrollY)-24));measure();const observer=new ResizeObserver(measure);observer.observe(element);addEventListener('resize',measure);return()=>{observer.disconnect();removeEventListener('resize',measure);};},[]);
 // Re-evaluate a day boundary on focus, without polling or moving the user's tab.
 useEffect(()=>{const update=()=>setAsOf(today());addEventListener('focus',update);return()=>removeEventListener('focus',update);},[]);
 const change=useCallback((update:Parameters<typeof oppositionUrl>[1])=>{const url=oppositionUrl(location.href,update);history.pushState(null,'',url);setRoute(readOppositionRoute(url));},[]);
 const availableSeason=season==='2026/27';
 const model=useMemo(()=>buildOppositionReport({mainClub,selectedOpponent:route?.selectedOpponent,matches:availableSeason?catalog.games:[],asOf,clubNames:availableSeason?clubs:[]}),[mainClub,route?.selectedOpponent,catalog.games,asOf,availableSeason]);
 const opponent=model.opponentName,fixture=model.mode==='next'?model.nextFixture:null;
 const panel=route?.panel??'briefing';
 const players=opponent?getTeamPlayers(opponent):null;
 const allResults=useMemo(()=>buildOppositionReport({mainClub,selectedOpponent:opponent??'',matches:availableSeason?catalog.games:[],asOf,recentLimit:catalog.games.length}).recentResults,[mainClub,opponent,availableSeason,catalog.games,asOf]);
 const requestedMatch=route?.matchKey?allResults.find(match=>match.fixtureKey===route.matchKey):null;
 const latest=model.latestResult;
 const lineupMatch=lineupSelection?.opponent===opponent?allResults.find(game=>game.fixtureKey===lineupSelection.key)??latest:latest;
 const lineupGame=lineupMatch?catalog.games.find(game=>game.fixtureKey===lineupMatch.fixtureKey):null;
 const openMatch=(match:TeamMatch)=>{change({panel:'matches',matchKey:match.fixtureKey??null});};
 const leaveMatch=()=>{returnFocus.current=opponent&&route?.matchKey?{opponent,key:route.matchKey}:null;change({panel:'matches',matchKey:null});};
 useEffect(()=>{region.current?.scrollTo({top:0});},[opponent,panel,route?.matchKey]);
 useEffect(()=>{
  const target=returnFocus.current;
  if(!target||panel!=='matches'||route?.matchKey)return;
  returnFocus.current=null;
  if(target.opponent!==opponent)return;
  Array.from(region.current?.querySelectorAll<HTMLButtonElement>('button[data-report-key]')??[])
   .find(button=>button.dataset.reportKey===target.key)?.focus();
 },[opponent,panel,route?.matchKey]);
 const renderLineup=useCallback((report:MatchReport,options:{refreshing:boolean;onRefresh?:()=>void})=><OpponentLineup report={report} opponent={opponent??''} {...options}/>,[opponent]);
 const reportFor=(game:CatalogFixture,onlyLineup=false)=>game.eventAvailability==='unavailable'?<div className="or-empty" role="status"><h2>Match details temporarily unavailable</h2><button onClick={catalog.retry} disabled={catalog.status==='loading'}>Check again</button></div>:game.sourceReference?<PublishedMatchReport key={game.fixtureKey} target={{reference:game.sourceReference,home:game.home,away:game.away,minimumRevision:game.reportRevision}} archive={getArchivedReportByReference(game.sourceReference)} onReport={catalog.acceptReport} renderReport={onlyLineup?renderLineup:undefined}/>:<div className="or-empty"><h2>{onlyLineup?'Lineup':'Match report'} not available yet</h2><p>The recorded result is available in Matches.</p></div>;
 return <section className="or-page" aria-labelledby="opposition-title" ref={page} style={availableHeight?{height:availableHeight}:undefined}>
  <header className="or-heading"><div><p className="or-eyebrow">PREPARE FOR THE OPPOSITION</p><h1 id="opposition-title">Opposition Report</h1><p className="or-profile-context"><span>Your club: {mainClub}</span><span>{model.mode==='next'?'Next opponent':'Exploring'}: {opponent}</span></p></div><button className="or-refresh" type="button" aria-label="Refresh opposition report" disabled={catalog.status==='loading'} onClick={()=>{setAsOf(today());catalog.retry();}}><RefreshCw size={16}/><span>{catalog.status==='loading'?'Checking…':'Refresh'}</span></button></header>
  <div className="or-controls"><div className="or-mode" role="group" aria-label="Opponent selection mode"><button type="button" aria-pressed={model.mode==='next'} onClick={()=>change({selectedOpponent:null})}>Next opponent</button><button type="button" aria-pressed={model.mode==='explore'} onClick={()=>change({selectedOpponent:opponent??''})}>Explore opponent</button></div>
   <label className="or-select"><Search size={16}/><span className="sr-only">Choose opponent</span><select aria-label="Choose opponent" value={opponent??''} onChange={event=>change({selectedOpponent:event.target.value})}><option value="" disabled>Choose an opponent</option>{model.opponentOptions.map(name=><option key={name} value={name}>{name}</option>)}</select></label>
  </div>
  {catalog.status==='error'&&<p className="or-load-note" role="status">Could not check for updates. Showing the last available match list. <button type="button" onClick={catalog.retry}>Try again</button></p>}
  {!route?<div className="or-empty" role="status">Opening opposition report…</div>:!availableSeason?<div className="or-empty"><h2>No match list available for {season}</h2><p>Opponent preparation is currently available for Thai League 2 · 2026/27.</p></div>:!opponent?<div className="or-empty" role="status"><UsersRound size={28}/><h2>{model.mode==='explore'?'Choose an opponent':catalog.status==='loading'?'Checking the next match…':catalog.status==='error'?'Next match could not be confirmed':'No upcoming fixture available'}</h2><p>{model.selectionError==='own-club'?'Choose a different club to prepare against.':model.mode==='explore'?'Select a team above to explore a possible matchup.':'You can still explore another opponent using the selector above.'}</p></div>:<>
   <article className="or-hero" data-compact={panel!=='briefing'}><div className="or-match-label"><span>{fixture?'NEXT SCHEDULED MATCH':'EXPLORING AN OPPONENT'}</span><span>{fixture?'Thai League 2 · '+season:'Your club stays '+mainClub}</span></div><div className="or-matchup"><div className="or-club"><ClubCrest name={mainClub}/><div><small>YOUR CLUB</small><h2>{mainClub}</h2></div></div><span className="or-versus">vs</span><div className="or-club or-opponent"><ClubCrest name={opponent}/><div><small>OPPONENT</small><h2>{opponent}</h2></div></div></div>
    <div className="or-fixture-meta">{fixture?<><span><CalendarDays size={16}/>{dateLabel(fixture.date,{day:'numeric',month:'long',year:'numeric'})}</span><span><MapPin size={16}/>{fixture.venue??'Venue to be confirmed'}</span><b>{fixture.home===mainClub?'HOME':'AWAY'}</b></>:<><span><Search size={16}/>Explore their recent matches and players.</span>{model.nextOpponent&&<button type="button" onClick={()=>change({selectedOpponent:null})}>Back to next opponent <ArrowRight size={15}/></button>}</>}</div>
   </article>
   <nav className="or-tabs" aria-label="Opposition report sections">{(Object.keys(panels) as OppositionPanel[]).map(key=><button type="button" key={key} aria-current={panel===key?'page':undefined} onClick={()=>change({panel:key,matchKey:null})}>{panels[key]}</button>)}</nav>
   <div className="or-content" ref={region}>
    {panel==='briefing'?<><div className="or-brief-heading"><h2>Recent form</h2><p>{model.form.played?`Last ${model.form.played} available matches · Latest first`:'No completed matches available'}</p></div><dl className="or-stats"><div><dt>Wins</dt><dd>{model.form.played?model.form.won:'—'}<span>/ {model.form.played} matches</span></dd></div><div><dt>Draws / losses</dt><dd>{model.form.played?`${model.form.drawn} / ${model.form.lost}`:'—'}</dd></div><div><dt>Goals scored</dt><dd>{model.form.played?model.form.scored:'—'}</dd></div><div><dt>Goals conceded</dt><dd>{model.form.played?model.form.conceded:'—'}</dd></div></dl>
     <div className="or-brief-grid"><article className="or-card"><header><h2>Results at a glance</h2><button type="button" onClick={()=>change({panel:'matches'})}>All matches <ArrowRight size={15}/></button></header><ResultList matches={model.recentResults} opponent={opponent} onOpen={openMatch}/></article><aside className="or-card or-prepare"><p className="or-eyebrow">GET TO KNOW THE OPPONENT</p><h2>Who took the field?</h2><p>Review the actual selection from their latest completed match.</p>{latest&&<div className="or-latest"><small>{dateLabel(latest.date)}</small><strong>{latest.home} <span>{latest.homeScore} – {latest.awayScore}</span> {latest.away}</strong></div>}<button className="or-primary" type="button" onClick={()=>{setLineupSelection(null);change({panel:'lineups'});}}>View latest lineup <ArrowRight size={16}/></button><button className="or-player-shortcut" type="button" onClick={()=>change({panel:'players'})}><UsersRound size={17}/><span>Explore their players{players&&<small>{players.length} players in the available squad</small>}</span><ChevronRight size={17}/></button></aside></div><KeyPlayers players={players} club={opponent} nextOpponent={model.mode==='next'}/>
    </>:panel==='players'?players?<TeamPlayers key={opponent} club={opponent} players={players} backLabel="Back to Players"/>:<div className="or-empty"><h2>Player list not available yet</h2></div>:panel==='lineups'?<>
     {allResults.length>0&&<label className="or-lineup-picker">Lineup match<select aria-label="Lineup match" value={lineupGame?.fixtureKey??''} onChange={event=>setLineupSelection({opponent,key:event.target.value})}>{allResults.map((game,index)=><option key={game.fixtureKey} value={game.fixtureKey}>{dateLabel(game.date)} · {game.home} vs {game.away}{index===0?' · Latest result':''}</option>)}</select></label>}
     {lineupGame?reportFor(lineupGame,true):<div className="or-empty"><h2>No completed match lineup available</h2></div>}
    </>:route.matchKey?<><button className="or-back" type="button" onClick={leaveMatch}><ArrowLeft size={16}/>Back to opponent matches</button>{requestedMatch?reportFor(catalog.games.find(game=>game.fixtureKey===requestedMatch.fixtureKey)!):<div className="or-empty"><h2>This match is not in this opponent’s completed matches</h2><p>Return to the match list to choose another report.</p></div>}</>:<article className="or-card"><header><h2>Completed matches</h2><span>{allResults.length} available</span></header><ResultList matches={allResults} opponent={opponent} onOpen={openMatch}/></article>}
   </div>
  </>}
 </section>;
}
