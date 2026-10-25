"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronRight,RefreshCw,Search,UsersRound} from 'lucide-react';
import {buildOppositionReport} from '../application/opposition-report';
import {useShrinkRows} from './use-shrink-rows';
import {GoalAnalysis} from './goal-analysis';
import {oppositionUrl,readOppositionRoute,type OppositionPanel} from '../application/opposition-route';
import {getTeamPlayers} from '../application/team-players';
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
import {Takeaways,TaleOfTheTape,FormChips,GoalsByPeriod,MatchFacts,headCoachOf,countdownLabel,daysUntil} from './opposition-briefing';
import {clubDiscipline} from '../application/discipline';
import {archivedMatchReports} from '../application/match-report';
import {leagueOf,competitionKind as kindOfLeague} from '@/application/football-store';
import {useFixtureCatalog,type CatalogFixture} from './use-fixture-catalog';
import './matchday-hub.css';
import './team-overview.css';
import './opposition-report.css';
import './opposition-a5.css';
import {tr,teamTr,personTr,useI18n,currentLocale,callName} from './i18n';

const panels=():Record<OppositionPanel,string>=>({briefing:tr('Briefing'),lineups:tr('Lineups'),players:tr('Players'),matches:tr('Matches'),goals:tr('Goals')});
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

function ResultList({matches,opponent,onOpen}:{matches:TeamMatch[];opponent:string;onOpen:(match:TeamMatch)=>void}){
 // One screen (21 Oct): rows shrink to fit the card instead of scrolling.
 const box=useRef<HTMLDivElement>(null);useShrinkRows(box,{min:22,max:44,deps:[matches.length,opponent]});
 return <div className="or-result-scroll" ref={box} tabIndex={0} role="region" aria-label="Recent opponent results">
  {matches.length?<table className="or-results"><thead><tr><th>{tr('Date')}</th><th>{tr('Opponent')}</th><th>{tr('H/A')}</th><th>{tr('Score')}</th><th>{tr('Form')}</th><th><span className="sr-only">{tr('Report')}</span></th></tr></thead><tbody>
   {matches.map(match=>{const score=teamScore(match,opponent)!;const other=match.home===opponent?match.away:match.home;return <tr key={match.fixtureKey??[match.date,match.home,match.away].join('|')} className="or-result-row" onClick={event=>{if(!(event.target as HTMLElement).closest('button'))onOpen(match);}}>
    <td>{dateLabel(match.date,{day:'numeric',month:'short'})}</td><td><ClubCrest name={other}/><span>{teamTr(other)}{match.tournament&&competitionKind(competitionById(match.tournament))==='cup'&&<small className="or-comp-tag">{cupLabel(match.tournament)}</small>}</span></td><td>{match.home===opponent?tr('H'):tr('A')}</td>
    <td><strong>{score.scored} – {score.conceded}</strong></td><td><span className="or-result" data-result={score.result} aria-label={score.result==='W'?tr('Win'):score.result==='D'?tr('Draw'):tr('Loss')}>{tr(score.result)}</span></td>
    <td><button type="button" data-report-key={match.fixtureKey} aria-label={`${tr('Match report')}: ${teamTr(match.home)} ${tr('vs')} ${teamTr(match.away)}, ${match.date}`} onClick={()=>onOpen(match)}><ChevronRight size={18}/></button></td>
   </tr>;})}
  </tbody></table>:<div className="or-empty"><p>{tr('No completed matches available for this opponent.')}</p></div>}
 </div>;
}

const ROWS=['FW','MF','DF','GK'] as const;
/** One match's line-up for the opponent (redesign 26 Oct): the XI on a pitch by listed position with what each player
 *  did (goals, cards, substituted), the changes made in the match, the change from their previous line-up, and who
 *  starts most often this season. Positions are the official GK/DF/MF/FW only — the shape is not a formation. */
function OpponentLineup({report,opponent,refreshing,onRefresh}:{report:MatchReport;opponent:string;refreshing:boolean;onRefresh?:()=>void}){
 const side=report.home===opponent?'home':report.away===opponent?'away':null;
 if(!side)return <p>{tr('Lineup unavailable for this opponent.')}</p>;
 const players=report.lineups[side],starters=players.filter(player=>player.starter),bench=players.filter(player=>!player.starter);
 const ev=report.eventsAvailable===false?[]:report.events.filter(e=>e.side===side);
 const subs=ev.filter(e=>e.type==='substitution');
 const of=(n:number)=>players.find(p=>p.number===n);
 const nm=(n:number)=>{const p=of(n);return p?callName(personTr(p.name,p.nameTh)):`#${n}`};
 const goals=(n:number)=>ev.filter(e=>(e.type==='goal'||e.type==='penalty_goal')&&e.player===n).length;
 const card=(n:number)=>ev.some(e=>(e.type==='red_card'||e.type==='second_yellow')&&e.player===n)?'red':ev.some(e=>e.type==='yellow'&&e.player===n)?'yellow':null;
 const offAt=(n:number)=>subs.find(e=>e.out===n)?.minute??null;
 const onAt=(n:number)=>subs.find(e=>e.player===n)?.minute??null;
 const us=side==='home'?report.homeScore:report.awayScore,them=side==='home'?report.awayScore:report.homeScore,res=us>them?'W':us<them?'L':'D';
 // This season's line-ups of the opponent (any competition), oldest → newest.
 const season=report.season;
 const sheets=archivedMatchReports.filter(r=>r.season===season&&(r.home===opponent||r.away===opponent)).sort((a,b)=>a.date.localeCompare(b.date));
 const xiOf=(r:MatchReport)=>r.lineups[r.home===opponent?'home':'away'].filter(p=>p.starter);
 const idx=sheets.findIndex(r=>r.date===report.date&&r.home===report.home&&r.away===report.away);
 const prev=idx>0?sheets[idx-1]:null;
 const prevXi=prev?xiOf(prev):[];
 const key=(p:{number:number;name:string})=>p.name.toUpperCase().replace(/\s+/g,' ');
 const cameIn=prev?starters.filter(p=>!prevXi.some(q=>key(q)===key(p))):[],wentOut=prev?prevXi.filter(q=>!starters.some(p=>key(p)===key(q))):[];
 const starts=new Map<string,{p:typeof players[number];n:number}>();
 // Keep the entry that carries a Thai name (older sheets may lack it); latest number otherwise.
 for(const r of sheets)for(const p of xiOf(r)){const k=key(p),was=starts.get(k);starts.set(k,{p:p.nameTh||!was?.p.nameTh?p:was.p,n:(was?.n??0)+1})}
 const regular=[...starts.values()].sort((a,b)=>b.n-a.n||ROWS.indexOf((b.p.position??'') as never)-ROWS.indexOf((a.p.position??'') as never)).slice(0,14);
 const inXi=(p:{number:number;name:string})=>starters.some(q=>key(q)===key(p));
 const comp=competitionById(report.tournament);
 return <article className="or-lineup or-lu" aria-label="Opponent match lineup" aria-busy={refreshing}>
  <header className="or-lu-head"><div><p className="or-eyebrow">{tr('ACTUAL MATCH LINEUP')}</p>
   <h2><ClubCrest name={opponent}/>{teamTr(opponent)}</h2>
   <p>{dateLabel(report.date)}{comp?` · ${tr(competitionShort(comp))}`:''} · {side==='home'?tr('Home'):tr('Away')} · {tr('vs {team}',{team:teamTr(side==='home'?report.away:report.home)})} <b className="or-lu-score" data-result={res}><i>{tr(res)}</i>{us}–{them}</b></p></div>
   {onRefresh&&<button type="button" disabled={refreshing} onClick={onRefresh}><RefreshCw size={15}/>{refreshing?tr('Checking…'):tr('Refresh')}</button>}</header>
  <div className="or-lu-grid">
   <section className="or-lu-pitch" aria-label={tr('Starting XI')}>
    <div className="or-lu-turf">{ROWS.map(pos=>{const row=starters.filter(p=>(p.position??'MF')===pos);return row.length?<div key={pos} className="or-lu-row" data-pos={pos}>{row.map(p=>{const g=goals(p.number),c=card(p.number),off=offAt(p.number);
     return <span key={p.number} className="or-lu-man" title={personTr(p.name,p.nameTh)}><b>{p.number}{p.captain&&<em aria-label={tr('Captain')}>C</em>}</b><strong>{nm(p.number)}</strong>
      <small>{g>0&&<i className="or-lu-goal">⚽{g>1?`×${g}`:''}</i>}{c&&<i className="or-lu-card" data-card={c} aria-label={c==='red'?tr('Sent off'):tr('Yellow card')}/>}{off!=null&&<i className="or-lu-off">↓{off}′</i>}</small></span>})}</div>:null})}</div>
    <p className="or-note"><Check size={14}/> {tr('Placed by listed position (GK/DF/MF/FW) — not their actual shape.')}</p>
   </section>
   <aside className="or-lu-side">
    <section><h3>{tr('Substitutions')}<span>{subs.length}</span></h3>
     {report.eventsAvailable===false?<p className="or-lu-muted">{tr('Match events will appear when the official match report is processed.')}</p>:subs.length?<ul className="or-lu-subs">{subs.map((e,i)=><li key={i}><b>{e.minute}′</b><span><i className="in">↑</i>#{e.player} {nm(e.player)}</span>{e.out!=null&&<span className="or-lu-muted"><i className="out">↓</i>#{e.out} {nm(e.out)}</span>}</li>)}</ul>:<p className="or-lu-muted">{tr('No substitutions recorded.')}</p>}
     {bench.filter(p=>onAt(p.number)==null).length>0&&<p className="or-lu-unused"><span>{tr('Unused')}:</span> {bench.filter(p=>onAt(p.number)==null).map(p=>`#${p.number} ${nm(p.number)}${p.position==='GK'?' (GK)':''}`).join(' · ')}</p>}
    </section>
    {prev&&<section><h3>{tr('Changes from their previous match')}<span>{cameIn.length}</span></h3>
     <p className="or-lu-muted">{dateLabel(prev.date,{day:'numeric',month:'short'})} · {tr('vs {team}',{team:teamTr(prev.home===opponent?prev.away:prev.home)})}</p>
     {cameIn.length?<div className="or-lu-diff"><div><em className="in">{tr('In')}</em>{cameIn.map(p=><span key={key(p)}>#{p.number} {nm(p.number)}</span>)}</div><div><em className="out">{tr('Out')}</em>{wentOut.map(q=><span key={key(q)}>#{q.number} {callName(personTr(q.name,q.nameTh??null))}</span>)}</div></div>:<p>{tr('Same starting XI.')}</p>}
    </section>}
   </aside>
  </div>
  {sheets.length>1&&<section className="or-lu-regular"><h3>{tr('Who starts most often')}<span>{tr('{n} line-ups this season · all competitions',{n:sheets.length})}</span></h3>
   <ol>{regular.map(({p,n})=><li key={key(p)} data-in={inXi(p)||undefined}><b>{p.number}</b><span>{callName(personTr(p.name,p.nameTh??null))}</span><small>{p.position??'—'}</small><i><s style={{width:`${n/sheets.length*100}%`}}/></i><em>{n}/{sheets.length}</em></li>)}</ol>
   <p className="or-lu-muted">{tr('Highlighted: in the XI above.')}</p></section>}
 </article>;
}

/** Opponent card watch for their next league match (official reports; card rules not yet confirmed for 2026/27). */
function CardWatch({club,season,tournament}:{club:string;season:string;tournament?:number|null}){
 // The fixture's own competition when there is one (cards count within a competition); else the club's league.
 const comp=(tournament?competitionById(tournament):null)??leagueOf(club);
 const w=useMemo(()=>comp?clubDiscipline(club,comp,kindOfLeague(comp),archivedMatchReports,season):null,[club,comp,season]);
 if(!w)return null;
 const name=(p:{number:number;name:string;nameTh:string|null})=>`#${p.number} ${callName(personTr(p.name,p.nameTh))}`;
 return <div className="or-cardwatch" title={tr('This match’s competition · counted from official match reports · card rules not yet confirmed for 2026/27')}>
  <p><b>{tr('Suspended')}</b> {w.suspended.length?w.suspended.map(p=>`${name(p)} (${p.reason==='red'?tr('red card'):tr('{n} yellows',{n:p.yellows})})`).join(', '):tr('None')}</p>
  {w.yellowRule?<p><b>{tr('One card from a ban')}</b> {w.atRisk.length?w.atRisk.map(name).join(', '):tr('None')}</p>:<p>{tr('Sending-offs only · this competition’s yellow-card rule is not recorded')}</p>}
 </div>;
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
 const competitionName=fixture?(competitionById(fixture.tournament??0)?tr(competitionShort(competitionById(fixture.tournament??0)))+' '+season:season):null;
 const lineupMatch=lineupSelection?.opponent===opponent?allResults.find(game=>game.fixtureKey===lineupSelection.key)??latest:latest;
 const lineupGame=lineupMatch?catalog.games.find(game=>game.fixtureKey===lineupMatch.fixtureKey):null;
 const openMatch=(match:TeamMatch)=>{change({panel:'matches',matchKey:match.fixtureKey??null});};
 // A goal's video lives in its match report: Goals › report opens that match among the opponent's results.
 const [fromGoals,setFromGoals]=useState<string|null>(null);
 const openGoalReport=(g:{match:{date:string;home:string;away:string}})=>{const match=allResults.find(x=>x.date===g.match.date&&x.home===g.match.home&&x.away===g.match.away);if(match){setFromGoals(match.fixtureKey??null);openMatch(match);}};
 // Back goes where the report was opened from: the Goals tab, or the match list.
 const backToGoals=fromGoals!==null&&fromGoals===route?.matchKey;
 const leaveMatch=()=>{if(backToGoals){setFromGoals(null);change({panel:'goals',matchKey:null});return}returnFocus.current=opponent&&route?.matchKey?{opponent,key:route.matchKey}:null;change({panel:'matches',matchKey:null});};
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
 return <section className="or-page" data-layout="a5" aria-labelledby="opposition-title" ref={page} style={availableHeight?{height:availableHeight}:undefined}>
  <header className="or-heading"><div><p className="or-eyebrow">{tr('PREPARE FOR THE OPPOSITION')}</p><h1 id="opposition-title">{tr('Opposition Report')}</h1><p className="or-profile-context"><span>{tr('Your club')}: {teamTr(mainClub)}</span><span>{model.mode==='next'?tr('Next opponent'):tr('Exploring')}: {opponent?teamTr(opponent):'—'}</span></p></div><button className="or-refresh" type="button" aria-label="Refresh opposition report" title={tr('Refresh')} disabled={catalog.status==='loading'} onClick={()=>{setAsOf(today());catalog.retry();}}><RefreshCw size={15}/><span>{catalog.status==='loading'?tr('Checking…'):tr('Refresh')}</span></button></header>
  <div className="or-controls"><div className="or-mode" role="group" aria-label="Opponent selection mode"><button type="button" aria-pressed={model.mode==='next'} onClick={()=>change({selectedOpponent:null})}>{tr('Next opponent')}</button><button type="button" aria-pressed={model.mode==='explore'} onClick={()=>change({selectedOpponent:opponent??''})}>{tr('Explore opponent')}</button></div>
   <label className="or-select"><Search size={16}/><span className="sr-only">{tr('Choose opponent')}</span><select aria-label={tr('Choose opponent')} value={opponent??''} onChange={event=>change({selectedOpponent:event.target.value})}><option value="" disabled>{tr('Choose an opponent')}</option>{model.opponentOptions.map(name=><option key={name} value={name}>{teamTr(name)}</option>)}</select></label>
  </div>
  {catalog.status==='error'&&<p className="or-load-note" role="status">{tr('Could not check for updates. Showing the last available match list.')} <button type="button" onClick={catalog.retry}>{tr('Try again')}</button></p>}
  {!route?<div className="or-empty" role="status">{tr('Opening opposition report…')}</div>:!availableSeason?<div className="or-empty"><h2>{tr('Loading {season}…',{season})}</h2><p>{tr('If this does not finish, no official data has been downloaded for this season yet.')}</p></div>:!opponent?<div className="or-empty" role="status"><UsersRound size={28}/><h2>{model.mode==='explore'?tr('Choose an opponent'):catalog.status==='loading'?tr('Checking the next match…'):catalog.status==='error'?tr('Next match could not be confirmed'):tr('No upcoming fixture available')}</h2><p>{model.selectionError==='own-club'?tr('Choose a different club to prepare against.'):model.mode==='explore'?tr('Select a team above to explore a possible matchup.'):tr('You can still explore another opponent using the selector above.')}</p></div>:<>
   <article className="or-hero" data-layout="strip"><div className="or-match-label sr-only"><span>{fixture?tr('NEXT SCHEDULED MATCH'):tr('EXPLORING AN OPPONENT')}</span><span>{fixture?competitionName:tr('Your club stays {club}',{club:teamTr(mainClub)})}</span></div>
    <div className="or-strip-teams"><ClubCrest name={opponent}/><b>{teamTr(opponent)}</b><span className="or-strip-vs">{tr('vs')}</span><b>{teamTr(mainClub)}</b><ClubCrest name={mainClub}/></div>
    <div className="or-fixture-meta">{fixture?<><span>{[competitionName,`${dateLabel(fixture.date,{weekday:'short',day:'numeric',month:'short'})} ${/^\d{2}:\d{2}$/.test(fixture.kickoffAsDisplayed)?fixture.kickoffAsDisplayed:tr('Kick-off to be confirmed')}`,fixture.venue??tr('Venue to be confirmed')].filter(Boolean).join(' · ')}</span><b>{fixture.home===mainClub?tr('HOME'):tr('AWAY')}</b></>:<><span>{tr('Explore their recent matches and players.')}</span>{model.nextOpponent&&<button type="button" onClick={()=>change({selectedOpponent:null})}>{tr('Back to next opponent')} <ArrowRight size={15}/></button>}</>}</div>
    {model.recentResults.length>0&&<div className="or-strip-form"><small>{tr('Form')}</small><FormChips matches={model.recentResults} club={opponent}/></div>}
    {fixture&&countdownLabel(daysUntil(fixture.date))&&<span className="or-countdown">{countdownLabel(daysUntil(fixture.date))}</span>}
   </article>
   <nav className="or-tabs" aria-label="Opposition report sections">{(Object.entries(panels()) as [OppositionPanel,string][]).map(([key,label])=><button type="button" key={key} aria-current={panel===key?'page':undefined} onClick={()=>change({panel:key,matchKey:null})}>{label}</button>)}</nav>
   <div className="or-content" ref={region}>
    {panel==='briefing'?<><div className="or-brief">
     <Takeaways club={opponent} season={season} players={players}/>
     <GoalsByPeriod club={opponent} season={season}/>
     <article className="or-card or-form-card"><header><h2>{tr('Recent form')}</h2><dl className="or-stats"><div><dt>{tr('W-D-L')}</dt><dd>{model.form.played?`${model.form.won}-${model.form.drawn}-${model.form.lost}`:'—'}</dd></div><div><dt>{tr('Goals')}</dt><dd>{model.form.played?`${model.form.scored}–${model.form.conceded}`:'—'}</dd></div></dl></header>
      {model.recentResults.length?<ol className="or-form-list">{model.recentResults.map(match=>{const score=teamScore(match,opponent)!;const other=match.home===opponent?match.away:match.home;return <li key={match.fixtureKey??[match.date,match.home,match.away].join('|')}><button type="button" onClick={()=>openMatch(match)} aria-label={`${tr('Match report')}: ${teamTr(match.home)} ${tr('vs')} ${teamTr(match.away)}, ${match.date}`}><span className="or-result" data-result={score.result}>{tr(score.result)}</span><span className="or-form-date">{dateLabel(match.date,{day:'numeric',month:'short'})}</span><span className="or-form-ha">{match.home===opponent?tr('Home'):tr('Away')}</span><span className="or-form-opp">{teamTr(other)}{match.tournament&&competitionKind(competitionById(match.tournament))==='cup'&&<small className="or-comp-tag">{cupLabel(match.tournament)}</small>}</span><strong>{score.scored}–{score.conceded}</strong></button></li>;})}</ol>:<p className="or-tape-note">{tr('No completed matches available for this opponent.')}</p>}
      <MatchFacts club={opponent} season={season}/>
     </article>
     <article className="or-card or-side-card"><header><h2>{tr('Side by side')}</h2><span>{tr('League this season')}</span></header>
      <TaleOfTheTape mainClub={mainClub} opponent={opponent}/>
      {(()=>{const c=headCoachOf(opponent);return c?<p className="or-coach">{tr('Head coach')}: <b>{c.name}</b></p>:null})()}
      <CardWatch club={opponent} season={season} tournament={fixture?.tournament??null}/>
      <div className="or-side-links"><button className="or-link" type="button" onClick={()=>{setLineupSelection(null);change({panel:'lineups'});}}>{tr('View latest lineup')} <ArrowRight size={14}/></button><button className="or-link" type="button" onClick={()=>change({panel:'players'})}>{tr('Explore their players')}{players&&<small> · {players.length}</small>} <ArrowRight size={14}/></button></div>
     </article>
    </div>
    </>:panel==='goals'?<GoalAnalysis key={opponent} club={opponent} onReport={openGoalReport}/>:panel==='players'?players?<TeamPlayers key={opponent} club={opponent} players={players} backLabel={tr('Back to Players')}/>:<div className="or-empty"><h2>{tr('Player list not available yet')}</h2></div>:panel==='lineups'?<>
     {allResults.length>0&&<label className="or-lineup-picker">{tr('Lineup match')}<select aria-label={tr('Lineup match')} value={lineupGame?.fixtureKey??''} onChange={event=>setLineupSelection({opponent,key:event.target.value})}>{allResults.map((game,index)=><option key={game.fixtureKey} value={game.fixtureKey}>{dateLabel(game.date)} · {teamTr(game.home)} {tr('vs')} {teamTr(game.away)}{index===0?' · '+tr('Latest result'):''}</option>)}</select></label>}
     {lineupGame?reportFor(lineupGame,true):<div className="or-empty"><h2>{tr('No completed match lineup available')}</h2></div>}
    </>:route.matchKey?<><button className="or-back" type="button" onClick={leaveMatch}><ArrowLeft size={16}/>{backToGoals?tr('Back to goals'):tr('Back to opponent matches')}</button>{requestedMatch?reportFor(catalog.games.find(game=>game.fixtureKey===requestedMatch.fixtureKey)!):<div className="or-empty"><h2>{tr('This match is not in this opponent’s completed matches')}</h2><p>{tr('Return to the match list to choose another report.')}</p></div>}</>:<article className="or-card or-matches-card"><header><h2>{tr('Completed matches')}</h2><span>{tr('{n} available',{n:allResults.length})}</span></header><ResultList matches={allResults} opponent={opponent} onOpen={openMatch}/></article>}
   </div>
  </>}
 </section>;
}
