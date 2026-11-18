"use client";
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {FormationName,Tactic,TacticPhase} from '../application/contracts';
import {formationNames} from '../application/tactic-shapes';
import {buildTemporaryTacticsSeed} from '../application/temporary-tactics';
import {editPracticeLineup,type PracticeAction} from '../application/temporary-lineup';
import {buildOppositionReport} from '../application/opposition-report';
import {getArchivedReportByReference,archivedMatchReports,type MatchReport} from '../application/match-report';
import {formationFor} from '../application/formations';
import {latestOpponentXI,type OpponentXI} from '../application/opponent-board';
import {fixtureDateLabel} from '../application/matchday-fixture-state.mjs';
import {useFixtureCatalog} from './use-fixture-catalog';
import {PublishedMatchReport} from './published-match-report';
import {TacticSelectionBoard} from './tactic-selection-board';
import {getTeamPlayers} from '@/application/team-players';
import type {SquadPlayer} from '../application/contracts';
import {TacticalBoard} from './tactical-board';
import {lineupExtras} from './lineup-extras';
import {ScopeSwitch,useReportScope} from './opposition-briefing';
import {useCoachingConfirm} from './coaching-confirm';
import {useUnsavedChanges} from './coaching-library';
import './temporary-tactics.css';
import {tr,teamTr,personTr} from './i18n';
import {competitionById,competitionKind,competitionShort} from '@/application/football-store';

type Seed=Extract<ReturnType<typeof buildTemporaryTacticsSeed>,{status:'available'}>;
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

/** Presentation only: official Thai names (when the line-up was linked to the squad) and a readable match label. */
function localiseSeed<T extends ReturnType<typeof buildTemporaryTacticsSeed>>(seed:T,report:MatchReport):T{
 if(seed.status!=='available')return seed;
 const thai=new Map([...report.lineups.home,...report.lineups.away].map(p=>[p.name,p.nameTh??null]));
 return {...seed,matchLabel:`${fixtureDateLabel(report.date,{day:'numeric',month:'short',year:'numeric'})} · ${teamTr(report.home)} ${report.homeScore}–${report.awayScore} ${teamTr(report.away)}`,
  squad:seed.squad.map(p=>({...p,name:personTr(p.name,thai.get(p.name)),fullName:personTr(p.fullName,thai.get(p.fullName))}))};
}

/** This bridge receives validated reports only. Editable state never lives under a revision-keyed report. */
export function PracticeSeedCandidate({report,club,season,refreshing,onReady}:{report:MatchReport;club:string;season:string;refreshing:boolean;onReady:(seed:Seed)=>void}){
 // The XI is placed as the match's line-up graphic draws it, like match day mode (12 Nov 2026).
 const seed=useMemo(()=>localiseSeed(buildTemporaryTacticsSeed({report,club,season,formation:formationFor({tournament:report.tournament,date:report.date,home:report.home,away:report.away},club)}),report),[report,club,season]);
 useEffect(()=>{if(!refreshing&&seed.status==='available')onReady(seed);},[seed,refreshing,onReady]);
 return <p role="status">{seed.status==='available'?tr('Preparing the recorded XI…'):tr('A complete starting XI is not available for this match. Choose another match.')}</p>;
}

export function TemporaryTacticsWorkspace({club,season}:{club:string;season:string}){
 const catalog=useFixtureCatalog();
 const [asOf,setAsOf]=useState(day),[expired,setExpired]=useState(false);
 const [loaded,setLoaded]=useState<{seed:Seed;generation:number}|null>(null);
 const [choosing,setChoosing]=useState(true),[selection,setSelection]=useState<string|null>(null),[generation,setGeneration]=useState(0);
 const confirmation=useCoachingConfirm({temporary:true});
 const results=useMemo(()=>buildOppositionReport({mainClub:'',selectedOpponent:club,matches:catalog.games,asOf,recentLimit:catalog.games.length}).recentResults,[club,catalog.games,asOf]);
 // The next opponent's latest official XI, offered on the Tactical Board.
 const nextOpponent=useMemo(()=>{try{return buildOppositionReport({mainClub:club,matches:catalog.games,asOf}).nextOpponent??null;}catch{return null;}},[club,catalog.games,asOf]);
 // 27 Oct (Film): any club can be put on the board, not only the next opponent. Choices: every club met in this
 // season's competitions of ours (league and cups), from the official match sheets.
 const [opponentPick,setOpponentPick]=useState<string|null>(null);
 const opponentChoice=opponentPick??nextOpponent;
 const opponentXI=useMemo(()=>{try{return latestOpponentXI(opponentChoice,archivedMatchReports,asOf);}catch{return null;}},[opponentChoice,asOf]);
 const opponentOptions=useMemo(()=>{const mine=archivedMatchReports.filter(r=>r.home===club||r.away===club);if(!mine.length)return [];
  const season=[...mine].sort((a,b)=>b.date.localeCompare(a.date))[0].season,ours=mine.filter(r=>r.season===season);
  // Our league = the competition we play most often; cups add the rest of their draw, listed after.
  const count=new Map<number,number>();for(const r of ours)count.set(r.tournament,(count.get(r.tournament)??0)+1);
  const league=[...count.entries()].sort((a,b)=>b[1]-a[1])[0][0],tournaments=new Set(count.keys()),seen=new Map<string,boolean>();
  for(const r of archivedMatchReports)if(r.season===season&&tournaments.has(r.tournament)&&r.date<=asOf)for(const n of [r.home,r.away])seen.set(n,(seen.get(n)??false)||r.tournament===league);
  seen.delete(club);if(nextOpponent&&!seen.has(nextOpponent))seen.set(nextOpponent,true);
  return [...seen.entries()].map(([name,inLeague])=>({name,league:inLeague})).sort((a,b)=>teamTr(a.name).localeCompare(teamTr(b.name),'th'));},[club,asOf,nextOpponent]);
 const chosen=selection===null?results[0]:results.find(game=>game.fixtureKey===selection);
 const game=chosen?catalog.games.find(value=>value.fixtureKey===chosen.fixtureKey):null;
 const requestScope=JSON.stringify([club,season,generation,game?.sourceReference,game?.reportRevision,game?.eventAvailability,catalog.status,choosing,expired]);
 const liveRequest=useRef<string|null>(null);
 useLayoutEffect(()=>{liveRequest.current=requestScope;return()=>{liveRequest.current=null;};},[requestScope]);
 const invalidate=()=>{liveRequest.current=null;setGeneration(value=>value+1);};
 // A restored document or a new Bangkok calendar day requires an explicit new practice.
 useEffect(()=>{const check=(event?:Event)=>{if(day()!==asOf||(event?.type==='pageshow'&&(event as PageTransitionEvent).persisted))setExpired(true);};addEventListener('focus',check);addEventListener('pageshow',check);document.addEventListener('visibilitychange',check);return()=>{removeEventListener('focus',check);removeEventListener('pageshow',check);document.removeEventListener('visibilitychange',check);};},[asOf]);
 const ready=useCallback((seed:Seed)=>{
  if(liveRequest.current!==requestScope||!choosing||expired||catalog.status==='loading'||catalog.status==='error'||game?.eventAvailability==='unavailable'||seed.club!==club||seed.season!==season||seed.matchReference!==game?.sourceReference)return;
  liveRequest.current=null;
  setLoaded({seed,generation});setChoosing(false);
 },[requestScope,choosing,expired,club,season,generation,game?.sourceReference,game?.eventAvailability,catalog.status]);
 const reset=async()=>{if(!await confirmation.confirm(tr('Start again from the latest available match XI? This replaces the experimental Line Up and Board once the XI is ready.')))return;invalidate();setSelection(null);setChoosing(true);catalog.retry();};
 const kindOf=(id?:number)=>{const d=id?competitionById(id):null;return d?competitionKind(d):null};
 const latestLeague=results.find(m=>kindOf(m.tournament)!=='cup');
 const xiChoices=results.slice(0,8).map((m,i)=>({key:m.fixtureKey??'',label:`${fixtureDateLabel(m.date,{day:'numeric',month:'short'})} · ${tr('vs {team}',{team:teamTr(m.home===club?m.away:m.home)})} · ${tr(competitionShort(m.tournament?competitionById(m.tournament):null))} ${m.home===club?m.homeScore:m.awayScore}–${m.home===club?m.awayScore:m.homeScore}${i===0?' · '+tr('latest'):m===latestLeague&&kindOf(results[0]?.tournament)==='cup'?' · '+tr('latest league'):''}`})).filter(c=>c.key);
 const pick=async(key:string)=>{if(key===game?.fixtureKey)return;if(!await confirmation.confirm(tr('Start again from the XI of this match? This replaces the experimental Line Up and Board once the XI is ready.')))return;invalidate();setSelection(key);setChoosing(true);};
 const renderSeed=useCallback((report:MatchReport,options:{refreshing:boolean})=><PracticeSeedCandidate report={report} club={club} season={season} refreshing={options.refreshing} onReady={ready}/>,[club,season,ready]);
 return <section className="practice-page" aria-label="Temporary Tactics">
  {confirmation.dialog}
  {expired?<section className="practice-start" role="status"><h1>{tr('Start a new practice')}</h1><p>{tr('This practice belongs to an earlier visit. Start again to check the latest available XI.')}</p><button onClick={()=>{invalidate();setLoaded(null);setAsOf(day());setExpired(false);setSelection(null);setChoosing(true);catalog.retry();}}>{tr('Start new practice')}</button></section>:<>
   {choosing&&<section className="practice-start" aria-label="Choose starting XI"><header><div><h1>{tr('Tactics')}</h1><p>{teamTr(club)} · {season}</p></div>{loaded&&<button onClick={()=>{invalidate();setChoosing(false);}}>{tr('Keep current practice')}</button>}</header>
    <p>{tr('Start with the recorded players, then try your own arrangement.')}</p>
    {catalog.status==='loading'?<p role="status">{tr('Checking latest matches…')}</p>:catalog.status==='error'?<div role="status"><p>{tr('Could not check the match list.')}</p><button onClick={catalog.retry}>{tr('Try again')}</button></div>:<>
     {results.length>0?<label>{tr('Starting match')}<select aria-label={tr('Starting match')} value={game?.fixtureKey??''} onChange={event=>{invalidate();setSelection(event.target.value);}}>{results.map((match,index)=><option key={match.fixtureKey} value={match.fixtureKey}>{fixtureDateLabel(match.date)} · {teamTr(match.home)} {tr('vs')} {teamTr(match.away)}{index===0?' · '+tr('Latest available result'):''}</option>)}</select></label>:<p>{tr('No completed match is available for this club.')}</p>}
     {game?.eventAvailability==='unavailable'?<div role="status"><p>{tr('Match details are temporarily unavailable.')}</p><button onClick={catalog.retry}>{tr('Check again')}</button></div>:game?.sourceReference?<PublishedMatchReport key={generation+':'+game.sourceReference} target={{reference:game.sourceReference,home:game.home,away:game.away,minimumRevision:game.reportRevision}} archive={getArchivedReportByReference(game.sourceReference)} onReport={catalog.acceptReport} renderReport={renderSeed}/>:game?<p role="status">{tr('The XI for this match is not available yet. Choose another dated match above.')}</p>:null}
    </>}
   </section>}
   {loaded&&<div hidden={choosing}><TemporaryTacticsEditor key={loaded.generation} seed={loaded.seed} opponentXI={opponentXI} opponentOptions={opponentOptions} nextOpponent={nextOpponent} opponentChoice={opponentChoice} onOpponentChange={setOpponentPick} onReset={()=>void reset()} choices={xiChoices} current={game?.fixtureKey??null} onPick={key=>void pick(key)}/></div>}
  </>}
 </section>;
}

// Line Up and Tactical Board are separate menu items on the same page (/tactics, /tactics?view=board).
const viewFromUrl=():'lineup'|'board'=>typeof location!=='undefined'&&new URLSearchParams(location.search).get('view')==='board'?'board':'lineup';
type XiChoice={key:string;label:string};
export function TemporaryTacticsEditor({seed,onReset,opponentXI=null,choices=[],current=null,onPick,opponentOptions,nextOpponent=null,opponentChoice=null,onOpponentChange}:{seed:Seed;onReset:()=>void;opponentXI?:OpponentXI|null;choices?:XiChoice[];current?:string|null;onPick?:(key:string)=>void;opponentOptions?:readonly {name:string;league:boolean}[];nextOpponent?:string|null;opponentChoice?:string|null;onOpponentChange?:(name:string)=>void}){
 const [tactic,setTactic]=useState<Tactic>(()=>structuredClone(seed.tactic));
 const [phase]=useState<TacticPhase>('formation');
 const [selected,setSelected]=useState<string|null>(null),[tab,setTab]=useState<'lineup'|'board'>(viewFromUrl),[boardOpened,setBoardOpened]=useState(()=>viewFromUrl()==='board'),[boardDirty,setBoardDirty]=useState(false);
 // The top menu switches views without reloading, so the practice line-up and board stay as they are.
 useEffect(()=>{const read=()=>{const v=viewFromUrl();setTab(v);if(v==='board')setBoardOpened(true);};addEventListener('gm-navigation',read);addEventListener('popstate',read);return()=>{removeEventListener('gm-navigation',read);removeEventListener('popstate',read);};},[]);
 // Coach-dragged standing positions for the current formation (reset when the formation changes).
 const [positions,setPositions]=useState<Record<string,{x:number;y:number}>>({});
 // The rest of the registered squad joins as "Not selected" options; official numbers sit beside every name.
 const scope=useReportScope();
 const extras=useMemo(()=>lineupExtras(seed.club,seed.squad,scope),[seed,scope]);
 // The opponent's whole squad for the board's right panel (numbered players only; one per shirt number).
 const opponentSquad=useMemo(()=>{if(!opponentChoice)return null;const seen=new Set<number>();
  return (getTeamPlayers(opponentChoice)??[]).filter(p=>p.shirtNumber!==null&&!seen.has(p.shirtNumber)&&!!seen.add(p.shirtNumber))
   .map(p=>({number:p.shirtNumber as number,name:p.name,nameTh:p.nameTh,position:p.position==='—'?null:p.position}));},[opponentChoice]);
 const squad=useMemo(()=>[...seed.squad,...extras.extra],[seed,extras]);
 const dirty=boardDirty||JSON.stringify(tactic)!==JSON.stringify(seed.tactic)||Object.keys(positions).length>0;
 // The demo cannot save, so leaving or switching page never asks (owner, 27 Oct).
 useUnsavedChanges(dirty,{warn:false});
 const edit=(action:PracticeAction)=>{setTactic(current=>editPracticeLineup(current,action,squad.map(player=>player.id),seed.benchLimit));setSelected(null);if(action.type==='formation')setPositions({});};
 const show=(next:'lineup'|'board')=>{if(next==='board')setBoardOpened(true);setTab(next);
  if(typeof history!=='undefined'&&typeof location!=='undefined'){const url=new URL(location.href);if(next==='board')url.searchParams.set('view','board');else url.searchParams.delete('view');history.pushState(null,'',url.pathname+url.search+url.hash);dispatchEvent(new Event('gm-navigation'));}};
 // Which match the XI comes from (26 Oct): the coach can start from another recent match, e.g. the latest league match
 // when the latest result was a rotated cup side.
 const context=<div className="practice-context">{choices.length>1&&onPick?<label className="practice-xi-from"><small>{tr('XI from')}</small><select aria-label={tr('XI from')} value={current??''} onChange={e=>onPick(e.target.value)}>{choices.map(c=><option key={c.key} value={c.key}>{c.label}</option>)}</select></label>:<p><small>{tr('XI from')}</small> {seed.matchLabel}</p>}{seed.formationSource==='graphic'&&<span title={tr('Shape and places as drawn on the line-up graphic of the official highlight, as in match day mode')}>{tr('Shape from the official line-up graphic')}</span>}<span title={tr('Kept only while this Tactics page is open. Leaving or reloading starts again.')}>{tr('Temporary practice · Not saved')}</span></div>;
 return <>
  <header className="practice-heading"><h1 className="practice-title">{tr(tab==='board'?'Tactical Board':'Line Up')}</h1>
   {tab==='lineup'&&<label className="practice-formation"><span>{tr('Formation')}</span><select aria-label={tr('Formation')} value={tactic.phaseFormations[phase]} onChange={e=>edit({type:'formation',formation:e.target.value as FormationName,phase})}>{formationNames.map(f=><option key={f}>{f}</option>)}</select></label>}
   {/* Phones: the top menu is folded away, so the two views stay one tap apart here. */}
   {tab==='lineup'&&<ScopeSwitch/>}<nav className="practice-views" aria-label="Tactics views"><button aria-current={tab==='lineup'?'page':undefined} onClick={()=>show('lineup')}>{tr('Line Up')}</button><button aria-current={tab==='board'?'page':undefined} onClick={()=>show('board')}>{tr('Tactical Board')}</button></nav>
   <button onClick={onReset}>{tr('Reset to latest XI')}</button>{context}</header>
  {tab==='lineup'&&<TacticSelectionBoard onProfile={pl=>openSquadProfile(seed.club,pl)} temporary benchLimit={seed.benchLimit} squad={squad} info={extras.info} positions={positions} onMove={(slot,x,y)=>setPositions(current=>({...current,[slot]:{x,y}}))} onResetPositions={()=>setPositions({})} name={tactic.name} phase={phase} formation={tactic.phaseFormations[phase]} places={tactic.placements[phase]} xi={tactic.xiPlayerIds} bench={tactic.benchPlayerIds} selected={selected} disabled={false} status={tr('Experimental layout · Whole squad')} error="" onName={()=>{}} onPhase={()=>{}} onFormation={formation=>edit({type:'formation',formation,phase})} onSelect={id=>setSelected(current=>current===id?null:id)} onPlace={(player,slot)=>edit({type:'place',player,slot,phase})} onBench={player=>edit({type:'bench',player})} onRemove={player=>edit({type:'remove',player})} onSave={()=>{}} library={null}/>}
  {boardOpened&&<TacticalBoard temporary teamName={seed.club} opponentSquad={opponentSquad} opponentXI={opponentXI} opponentOptions={opponentOptions} nextOpponent={nextOpponent} opponentChoice={opponentChoice} onOpponentChange={onOpponentChange} onDirtyChange={setBoardDirty} squad={squad} places={tactic.placements[phase]} positions={positions} formation={tactic.phaseFormations[phase]} name={tactic.name} canLoadXI={true} visible={tab==='board'}/>}
 </>;
}

/** Line Up › a player's name (27 Oct, owner): his profile on the club's team page; its Back button returns here. The
 *  shell's link handling does the navigation, so the address and the client router stay in step. */
function openSquadProfile(club:string,player:SquadPlayer){
 const all=getTeamPlayers(club)??[];
 const norm=(n:string)=>n.normalize('NFC').toUpperCase().replace(/\s+/g,' ').trim();
 const found=all.find(t=>player.shirtNumber!=null&&t.shirtNumber===player.shirtNumber&&(norm(t.name)===norm(player.fullName??player.name)||all.filter(x=>x.shirtNumber===player.shirtNumber).length===1))
  ??all.find(t=>norm(t.name)===norm(player.fullName??player.name));
 const url=new URL('/',location.href);url.searchParams.set('team',club);url.searchParams.set('from','lineup');
 if(found)url.searchParams.set('opponentPlayer',found.rowKey);
 url.hash='competitions';
 const a=document.createElement('a');a.href=url.pathname+url.search+url.hash;document.body.appendChild(a);a.click();a.remove();
}
