"use client";
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {Tactic,TacticPhase} from '../application/contracts';
import {buildTemporaryTacticsSeed} from '../application/temporary-tactics';
import {editPracticeLineup,type PracticeAction} from '../application/temporary-lineup';
import {buildOppositionReport} from '../application/opposition-report';
import {getArchivedReportByReference,archivedMatchReports,type MatchReport} from '../application/match-report';
import {latestOpponentXI,type OpponentXI} from '../application/opponent-board';
import {fixtureDateLabel} from '../application/matchday-fixture-state.mjs';
import {useFixtureCatalog} from './use-fixture-catalog';
import {PublishedMatchReport} from './published-match-report';
import {TacticSelectionBoard} from './tactic-selection-board';
import {TacticalBoard} from './tactical-board';
import {useCoachingConfirm} from './coaching-confirm';
import {useUnsavedChanges} from './coaching-library';
import './temporary-tactics.css';
import {tr,teamTr,personTr} from './i18n';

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
 const seed=useMemo(()=>localiseSeed(buildTemporaryTacticsSeed({report,club,season}),report),[report,club,season]);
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
 const opponentXI=useMemo(()=>{try{return latestOpponentXI(buildOppositionReport({mainClub:club,matches:catalog.games,asOf}).nextOpponent,archivedMatchReports,asOf);}catch{return null;}},[club,catalog.games,asOf]);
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
   {loaded&&<div hidden={choosing}><TemporaryTacticsEditor key={loaded.generation} seed={loaded.seed} opponentXI={opponentXI} onReset={()=>void reset()}/></div>}
  </>}
 </section>;
}

let lastTab:'lineup'|'board'='lineup';
export function TemporaryTacticsEditor({seed,onReset,opponentXI=null}:{seed:Seed;onReset:()=>void;opponentXI?:OpponentXI|null}){
 const [tactic,setTactic]=useState<Tactic>(()=>structuredClone(seed.tactic));
 const [phase]=useState<TacticPhase>('formation');
 const [selected,setSelected]=useState<string|null>(null),[tab,setTabState]=useState<'lineup'|'board'>(()=>lastTab),[boardOpened,setBoardOpened]=useState(()=>lastTab==='board'),[boardDirty,setBoardDirty]=useState(false);
 // The editor is rebuilt when the latest match list finishes loading; keep the view the user chose.
 const setTab=(next:'lineup'|'board')=>{lastTab=next;setTabState(next);};
 const dirty=boardDirty||JSON.stringify(tactic)!==JSON.stringify(seed.tactic);
 useUnsavedChanges(dirty);
 const edit=(action:PracticeAction)=>{setTactic(current=>editPracticeLineup(current,action,seed.squad.map(player=>player.id),seed.benchLimit));setSelected(null);};
 return <>
  <header className="practice-heading"><h1 className="practice-title">{tr('Tactics')}</h1><nav aria-label="Tactics views"><button aria-current={tab==='lineup'?'page':undefined} onClick={()=>setTab('lineup')}>{tr('Line Up')}</button><button aria-current={tab==='board'?'page':undefined} onClick={()=>{setBoardOpened(true);setTab('board');}}>{tr('Tactical Board')}</button></nav><button onClick={onReset}>{tr('Reset to latest XI')}</button></header>
  <div className="practice-context"><p>{seed.matchLabel}</p><span title={tr('Kept only while this Tactics page is open. Leaving or reloading starts again.')}>{tr('Temporary practice · Not saved')}</span></div>
  {tab==='lineup'&&<TacticSelectionBoard temporary benchLimit={seed.benchLimit} squad={seed.squad} name={tactic.name} phase={phase} formation={tactic.phaseFormations[phase]} places={tactic.placements[phase]} xi={tactic.xiPlayerIds} bench={tactic.benchPlayerIds} selected={selected} disabled={false} status={tr('Experimental layout · Matchday players')} error="" onName={()=>{}} onPhase={()=>{}} onFormation={formation=>edit({type:'formation',formation,phase})} onSelect={id=>setSelected(current=>current===id?null:id)} onPlace={(player,slot)=>edit({type:'place',player,slot,phase})} onBench={player=>edit({type:'bench',player})} onRemove={player=>edit({type:'remove',player})} onSave={()=>{}} library={null}/>}
  {boardOpened&&<TacticalBoard temporary opponentXI={opponentXI} onDirtyChange={setBoardDirty} squad={seed.squad} places={tactic.placements[phase]} formation={tactic.phaseFormations[phase]} name={tactic.name} canLoadXI={true} visible={tab==='board'}/>}
 </>;
}
