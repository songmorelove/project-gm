"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,CalendarDays,Check,ChevronRight,MapPin,RefreshCw,Search,UsersRound} from 'lucide-react';
import {buildOppositionReport} from '../application/opposition-report';
import {oppositionUrl,readOppositionRoute,type OppositionPanel} from '../application/opposition-route';
import {getTeamPlayers,teamPlayerUrl,withScope,type TeamPlayer} from '../application/team-players';
import {getArchivedReportByReference,type MatchReport} from '../application/match-report';
import {teamScore,type TeamMatch} from '../application/team-overview';
import {fixtureDateLabel as dateLabel} from '../application/matchday-fixture-state.mjs';
import {clubNames,seasonData,seasonLoadState,competitionById,competitionShort,competitionKind as kindOfDataset} from '@/application/football-store';
const competitionKind=(d:ReturnType<typeof competitionById>)=>d?kindOfDataset(d):null;
/** Short cup name for result rows (league rows need no tag). */
const cupLabel=(id:number)=>tr(competitionShort(competitionById(id)));
import {ClubCrest} from './club-crest';
import {TeamPlayers} from './team-players';
import {PublishedMatchReport} from './published-match-report';
import {OpponentPatternsCard} from './opponent-patterns-card';
import {Takeaways,TaleOfTheTape,FormChips,headCoachOf,countdownLabel,daysUntil,standingOf} from './opposition-briefing';
import {useFixtureCatalog,type CatalogFixture} from './use-fixture-catalog';
import './matchday-hub.css';
import './team-overview.css';
import './opposition-report.css';
import {tr,teamTr,personTr,useI18n,currentLocale} from './i18n';

const panels=():Record<OppositionPanel,string>=>({briefing:tr('Briefing'),lineups:tr('Lineups'),players:tr('Players'),matches:tr('Matches')});
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

function RankLine({club,venue}:{club:string;venue:string|null}){
 const s=standingOf(club);
 const parts=[s?.rank?(s.table?tr('#{n} in {league}',{n:s.rank,league:s.table}):tr('#{n} in the table',{n:s.rank})):null,s?.points!==null&&s?.points!==undefined?tr('{n} pts',{n:s.points}):null,venue].filter(Boolean);
 return parts.length?<p className="or-rank">{parts.join(' · ')}</p>:null;
}

function ResultList({matches,opponent,onOpen}:{matches:TeamMatch[];opponent:string;onOpen:(match:TeamMatch)=>void}){
 return <div className="or-result-scroll" tabIndex={0} role="region" aria-label="Recent opponent results">
  {matches.length?<table className="or-results"><thead><tr><th>{tr('Date')}</th><th>{tr('Opponent')}</th><th>{tr('H/A')}</th><th>{tr('Score')}</th><th>{tr('Form')}</th><th><span className="sr-only">{tr('Report')}</span></th></tr></thead><tbody>
   {matches.map(match=>{const score=teamScore(match,opponent)!;const other=match.home===opponent?match.away:match.home;return <tr key={match.fixtureKey??[match.date,match.home,match.away].join('|')} className="or-result-row" onClick={event=>{if(!(event.target as HTMLElement).closest('button'))onOpen(match);}}>
    <td>{dateLabel(match.date,{day:'numeric',month:'short'})}</td><td><ClubCrest name={other}/><span>{teamTr(other)}{match.tournament&&competitionKind(competitionById(match.tournament))==='cup'&&<small className="or-comp-tag">{cupLabel(match.tournament)}</small>}</span></td><td>{match.home===opponent?tr('H'):tr('A')}</td>
    <td><strong>{score.scored} – {score.conceded}</strong></td><td><span className="or-result" data-result={score.result} aria-label={score.result==='W'?tr('Win'):score.result==='D'?tr('Draw'):tr('Loss')}>{tr(score.result)}</span></td>
    <td><button type="button" data-report-key={match.fixtureKey} aria-label={`${tr('Match report')}: ${teamTr(match.home)} ${tr('vs')} ${teamTr(match.away)}, ${match.date}`} onClick={()=>onOpen(match)}><ChevronRight size={18}/></button></td>
   </tr>;})}
  </tbody></table>:<div className="or-empty"><p>{tr('No completed matches available for this opponent.')}</p></div>}
 </div>;
}

function OpponentLineup({report,opponent,refreshing,onRefresh}:{report:MatchReport;opponent:string;refreshing:boolean;onRefresh?:()=>void}){
 const side=report.home===opponent?'home':report.away===opponent?'away':null;
 if(!side)return <p>{tr('Lineup unavailable for this opponent.')}</p>;
 const players=report.lineups[side],starters=players.filter(player=>player.starter);
 return <article className="or-lineup" aria-label="Opponent match lineup" aria-busy={refreshing}>
  <header><div><p className="or-eyebrow">{tr('ACTUAL MATCH LINEUP')}</p><h2>{teamTr(opponent)}</h2><p>{dateLabel(report.date)} · {teamTr(report.home)} {report.homeScore} – {report.awayScore} {teamTr(report.away)}</p></div>{onRefresh&&<button type="button" disabled={refreshing} onClick={onRefresh}><RefreshCw size={15}/>{refreshing?tr('Checking…'):tr('Refresh')}</button>}</header>
  <div className="or-lineup-columns">{[true,false].map(starter=><section key={String(starter)}><h3>{starter?tr('Starting XI'):tr('Substitutes')} <span>{players.filter(player=>player.starter===starter).length}</span></h3>
   <div className="or-lineup-scroll" tabIndex={0} role="region" aria-label={starter?'Starting XI players':'Substitute players'}><table><thead><tr><th>{tr('No.')}</th><th>{tr('Player')}</th><th>{tr('Position')}</th></tr></thead><tbody>{players.filter(player=>player.starter===starter).map(player=><tr key={player.number}><td>{player.number}</td><td>{personTr(player.name,player.nameTh)}{player.captain&&<b className="or-captain" title={tr('Captain')} aria-label={tr('Captain')}>C</b>}</td><td>{player.position??'—'}</td></tr>)}</tbody></table></div>
  </section>)}</div>
  <p className="or-note"><Check size={14}/> {tr('{n} recorded starters · Actual lineup, not a predicted formation.',{n:starters.length})}</p>
 </article>;
}

function KeyPlayers({players,club,nextOpponent}:{players:TeamPlayer[]|null;club:string;nextOpponent:boolean}){
 if(!players?.length)return null;
 // Keep 'Next opponent' mode: the opponent is implied, so do not turn it into an explicit exploration.
 const open=(player:TeamPlayer)=>{const url=teamPlayerUrl(location.href,club,player);if(nextOpponent)url.searchParams.delete('opponent');history.pushState(null,'',url);dispatchEvent(new Event('gm-opposition-navigation'));};
 const top=(value:(p:TeamPlayer)=>number|null,min=1)=>players.filter(p=>(value(p)??0)>=min).sort((a,b)=>(value(b)??0)-(value(a)??0)||(b.stats.minutes??0)-(a.stats.minutes??0)).slice(0,3);
 const groups:[string,TeamPlayer[],(p:TeamPlayer)=>string,string][]=[
  [tr('Goals'),top(p=>p.stats.goals),p=>String(p.stats.goals),tr('No goals recorded yet.')],
  [tr('Most minutes'),top(p=>p.stats.minutes),p=>`${p.stats.minutes}′`,tr('No minutes recorded yet.')],
  [tr('Cards'),top(p=>(p.stats.yellowCards??0)+(p.stats.redCards??0)),p=>`${p.stats.yellowCards??0}Y${p.stats.redCards?` ${p.stats.redCards}R`:''}`,tr('No cards recorded yet.')],
 ];
 return <article className="or-card or-key-players"><header><h2>{tr('Key players')}</h2><span>{tr('Official season totals · all competitions')}</span></header>
  <div className="or-key-grid">{groups.map(([title,list,label,empty])=><section key={title}><h3>{title}</h3>{list.length?<ol>{list.map(p=><li key={p.rowKey}><button type="button" onClick={()=>open(p)}><span className="or-key-number">{p.shirtNumber??'—'}</span><span className="or-key-name">{personTr(p.name,p.nameTh)}<small>{p.position}</small></span><strong>{label(p)}</strong></button></li>)}</ol>:<p>{empty}</p>}</section>)}</div>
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
 // Every competition of the season: the next opponent may come from the league or a cup.
 const availableSeason=seasonData().seasonLabel===season&&seasonLoadState()!=='pending';
 const clubs=clubNames();
 const {locale}=useI18n();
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
 const reportFor=(game:CatalogFixture,onlyLineup=false)=>game.eventAvailability==='unavailable'?<div className="or-empty" role="status"><h2>{tr('Match details temporarily unavailable')}</h2><button onClick={catalog.retry} disabled={catalog.status==='loading'}>{tr('Check again')}</button></div>:game.sourceReference?<PublishedMatchReport key={game.fixtureKey} target={{reference:game.sourceReference,home:game.home,away:game.away,minimumRevision:game.reportRevision}} archive={getArchivedReportByReference(game.sourceReference)} onReport={catalog.acceptReport} renderReport={onlyLineup?renderLineup:undefined}/>:<div className="or-empty"><h2>{onlyLineup?tr('Lineup not available yet'):tr('Match report not available yet')}</h2><p>{tr('The recorded result is available in Matches.')}</p></div>;
 return <section className="or-page" aria-labelledby="opposition-title" ref={page} style={availableHeight?{height:availableHeight}:undefined}>
  <header className="or-heading"><div><p className="or-eyebrow">{tr('PREPARE FOR THE OPPOSITION')}</p><h1 id="opposition-title">{tr('Opposition Report')}</h1><p className="or-profile-context"><span>{tr('Your club')}: {teamTr(mainClub)}</span><span>{model.mode==='next'?tr('Next opponent'):tr('Exploring')}: {opponent?teamTr(opponent):'—'}</span></p></div><button className="or-refresh" type="button" aria-label="Refresh opposition report" disabled={catalog.status==='loading'} onClick={()=>{setAsOf(today());catalog.retry();}}><RefreshCw size={16}/><span>{catalog.status==='loading'?tr('Checking…'):tr('Refresh')}</span></button></header>
  <div className="or-controls"><div className="or-mode" role="group" aria-label="Opponent selection mode"><button type="button" aria-pressed={model.mode==='next'} onClick={()=>change({selectedOpponent:null})}>{tr('Next opponent')}</button><button type="button" aria-pressed={model.mode==='explore'} onClick={()=>change({selectedOpponent:opponent??''})}>{tr('Explore opponent')}</button></div>
   <label className="or-select"><Search size={16}/><span className="sr-only">{tr('Choose opponent')}</span><select aria-label={tr('Choose opponent')} value={opponent??''} onChange={event=>change({selectedOpponent:event.target.value})}><option value="" disabled>{tr('Choose an opponent')}</option>{model.opponentOptions.map(name=><option key={name} value={name}>{teamTr(name)}</option>)}</select></label>
  </div>
  {catalog.status==='error'&&<p className="or-load-note" role="status">{tr('Could not check for updates. Showing the last available match list.')} <button type="button" onClick={catalog.retry}>{tr('Try again')}</button></p>}
  {!route?<div className="or-empty" role="status">{tr('Opening opposition report…')}</div>:!availableSeason?<div className="or-empty"><h2>{tr('Loading {season}…',{season})}</h2><p>{tr('If this does not finish, no official data has been downloaded for this season yet.')}</p></div>:!opponent?<div className="or-empty" role="status"><UsersRound size={28}/><h2>{model.mode==='explore'?tr('Choose an opponent'):catalog.status==='loading'?tr('Checking the next match…'):catalog.status==='error'?tr('Next match could not be confirmed'):tr('No upcoming fixture available')}</h2><p>{model.selectionError==='own-club'?tr('Choose a different club to prepare against.'):model.mode==='explore'?tr('Select a team above to explore a possible matchup.'):tr('You can still explore another opponent using the selector above.')}</p></div>:<>
   <article className="or-hero" data-compact={panel!=='briefing'}><div className="or-match-label"><span>{fixture?tr('NEXT SCHEDULED MATCH'):tr('EXPLORING AN OPPONENT')}</span><span>{fixture?`${(locale==='th'?competitionById(fixture.tournament??0)?.competition?.nameTh:null)??competitionById(fixture.tournament??0)?.competition?.name??season}`:tr('Your club stays {club}',{club:teamTr(mainClub)})}</span></div><div className="or-matchup"><div className="or-club"><ClubCrest name={mainClub}/><div><small>{tr('YOUR CLUB')}</small><h2>{teamTr(mainClub)}</h2><RankLine club={mainClub} venue={fixture?fixture.home===mainClub?tr('Home'):tr('Away'):null}/></div></div>{fixture?<div className="or-when">{countdownLabel(daysUntil(fixture.date))&&<span className="or-countdown">{countdownLabel(daysUntil(fixture.date))}</span>}<strong>{dateLabel(fixture.date,{weekday:'short',day:'numeric',month:'short'})}</strong><span>{/^\d{2}:\d{2}$/.test(fixture.kickoffAsDisplayed)?fixture.kickoffAsDisplayed:tr('Kick-off to be confirmed')}</span></div>:<span className="or-versus">{tr('vs')}</span>}<div className="or-club or-opponent"><ClubCrest name={opponent}/><div><small>{tr('OPPONENT')}</small><h2>{teamTr(opponent)}</h2><RankLine club={opponent} venue={fixture?fixture.home===opponent?tr('Home'):tr('Away'):null}/><FormChips matches={model.recentResults} club={opponent}/>{(()=>{const c=headCoachOf(opponent);return c?<p className="or-coach">{tr('Head coach')}: <b>{c.name}</b></p>:null})()}</div></div></div>
    <div className="or-fixture-meta">{fixture?<><span><CalendarDays size={16}/>{dateLabel(fixture.date,{day:'numeric',month:'long',year:'numeric'})}</span><span><MapPin size={16}/>{fixture.venue??tr('Venue to be confirmed')}</span><b>{fixture.home===mainClub?tr('HOME'):tr('AWAY')}</b></>:<><span><Search size={16}/>{tr('Explore their recent matches and players.')}</span>{model.nextOpponent&&<button type="button" onClick={()=>change({selectedOpponent:null})}>{tr('Back to next opponent')} <ArrowRight size={15}/></button>}</>}</div>
   </article>
   <nav className="or-tabs" aria-label="Opposition report sections">{(Object.entries(panels()) as [OppositionPanel,string][]).map(([key,label])=><button type="button" key={key} aria-current={panel===key?'page':undefined} onClick={()=>change({panel:key,matchKey:null})}>{label}</button>)}</nav>
   <div className="or-content" ref={region}>
    {panel==='briefing'?<><div className="or-cols"><div className="or-col"><Takeaways club={opponent} season={season} players={players}/><div className="or-brief-heading"><h2>{tr('Recent form')}</h2><p>{model.form.played?tr('Last {n} available matches · Latest first',{n:model.form.played}):tr('No completed matches available')}</p></div><dl className="or-stats"><div><dt>{tr('Wins')}</dt><dd>{model.form.played?model.form.won:'—'}<span>/ {tr('{n} matches',{n:model.form.played})}</span></dd></div><div><dt>{tr('Draws / losses')}</dt><dd>{model.form.played?`${model.form.drawn} / ${model.form.lost}`:'—'}</dd></div><div><dt>{tr('Goals scored')}</dt><dd>{model.form.played?model.form.scored:'—'}</dd></div><div><dt>{tr('Goals conceded')}</dt><dd>{model.form.played?model.form.conceded:'—'}</dd></div></dl><article className="or-card"><header><h2>{tr('Results at a glance')}</h2><button type="button" onClick={()=>change({panel:'matches'})}>{tr('All matches')} <ArrowRight size={15}/></button></header><ResultList matches={model.recentResults} opponent={opponent} onOpen={openMatch}/></article></div><div className="or-col"><OpponentPatternsCard club={opponent} season={season}/></div><div className="or-col"><aside className="or-card or-prepare"><p className="or-eyebrow">{tr('GET TO KNOW THE OPPONENT')}</p><h2>{tr('Who took the field?')}</h2><p>{tr('Review the actual selection from their latest completed match.')}</p>{latest&&<div className="or-latest"><small>{dateLabel(latest.date)}</small><strong>{teamTr(latest.home)} <span>{latest.homeScore} – {latest.awayScore}</span> {teamTr(latest.away)}</strong></div>}<button className="or-primary" type="button" onClick={()=>{setLineupSelection(null);change({panel:'lineups'});}}>{tr('View latest lineup')} <ArrowRight size={16}/></button><button className="or-player-shortcut" type="button" onClick={()=>change({panel:'players'})}><UsersRound size={17}/><span>{tr('Explore their players')}{players&&<small>{tr('{n} players in the available squad',{n:players.length})}</small>}</span><ChevronRight size={17}/></button></aside><div className="or-a2-grid"><TaleOfTheTape mainClub={mainClub} opponent={opponent}/><KeyPlayers players={players?withScope(players,'all'):null} club={opponent} nextOpponent={model.mode==='next'}/></div></div></div>
    </>:panel==='players'?players?<TeamPlayers key={opponent} club={opponent} players={players} backLabel={tr('Back to Players')}/>:<div className="or-empty"><h2>{tr('Player list not available yet')}</h2></div>:panel==='lineups'?<>
     {allResults.length>0&&<label className="or-lineup-picker">{tr('Lineup match')}<select aria-label={tr('Lineup match')} value={lineupGame?.fixtureKey??''} onChange={event=>setLineupSelection({opponent,key:event.target.value})}>{allResults.map((game,index)=><option key={game.fixtureKey} value={game.fixtureKey}>{dateLabel(game.date)} · {teamTr(game.home)} {tr('vs')} {teamTr(game.away)}{index===0?' · '+tr('Latest result'):''}</option>)}</select></label>}
     {lineupGame?reportFor(lineupGame,true):<div className="or-empty"><h2>{tr('No completed match lineup available')}</h2></div>}
    </>:route.matchKey?<><button className="or-back" type="button" onClick={leaveMatch}><ArrowLeft size={16}/>{tr('Back to opponent matches')}</button>{requestedMatch?reportFor(catalog.games.find(game=>game.fixtureKey===requestedMatch.fixtureKey)!):<div className="or-empty"><h2>{tr('This match is not in this opponent’s completed matches')}</h2><p>{tr('Return to the match list to choose another report.')}</p></div>}</>:<article className="or-card"><header><h2>{tr('Completed matches')}</h2><span>{tr('{n} available',{n:allResults.length})}</span></header><ResultList matches={allResults} opponent={opponent} onOpen={openMatch}/></article>}
   </div>
  </>}
 </section>;
}
