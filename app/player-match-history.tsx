"use client";
import {useEffect,useState,useLayoutEffect,useRef} from 'react';
import {BarChart3} from 'lucide-react';

type MatchHistoryItem={canonicalPlayerId:string;sourceReference:string;revision:number;date:string;opponent:string;home:string;away:string;homeScore:number;awayScore:number;selection:string;goals:number;ownGoals:number;minutes:number|null;assists:number|null};
type HistoryPage={matches:MatchHistoryItem[];page:number;pageSize:number;total:number;hasPrevious:boolean;hasNext:boolean};
const EMPTY_HISTORY:MatchHistoryItem[]=[];
function validHistory(value:unknown,playerId:string):value is MatchHistoryItem[]{
 return Array.isArray(value)&&new Set(value.map(m=>m?.sourceReference)).size===value.length&&value.every(m=>m&&m.canonicalPlayerId===playerId&&typeof m.sourceReference==='string'&&m.sourceReference.length>0&&Number.isInteger(m.revision)&&m.revision>0&&
  ['date','opponent','home','away'].every(key=>typeof m[key]==='string'&&m[key].trim())&&
  ['homeScore','awayScore','goals','ownGoals'].every(key=>Number.isInteger(m[key])&&m[key]>=0)&&
  ['minutes','assists'].every(key=>m[key]===null||(Number.isSafeInteger(m[key])&&m[key]>=0))&&
  ['Started','Substitute used','Unused substitute'].includes(m.selection));
}
function validPage(value:HistoryPage,playerId:string,page:number):boolean{
 return !!value&&validHistory(value.matches,playerId)&&value.page===page&&value.pageSize===5&&Number.isSafeInteger(value.total)&&value.total>=0&&
  value.matches.length===Math.min(5,Math.max(0,value.total-page*5))&&(page===0||page*5<value.total)&&
  value.hasPrevious===(page>0)&&value.hasNext===(page*5+value.matches.length<value.total);
}
export function PlayerMatchHistory({playerId}:{playerId?:string}){
 const [request,setRequest]=useState({playerId,page:0,attempt:0});
 const page=request.playerId===playerId?request.page:0,attempt=request.playerId===playerId?request.attempt:0;
 const [result,setResult]=useState<{playerId:string;page:number;attempt:number;data:HistoryPage|null;status:'ready'|'error'|'changed'}|null>(null);
 // A previous player's response must never flash on a newly selected profile.
 const current=result?.playerId===playerId&&result?.page===page&&result?.attempt===attempt?result:null;
 const history=current?.data?.matches??EMPTY_HISTORY;
 const historyStatus=!playerId?'empty':current?.status??'loading';
 const previousButton=useRef<HTMLButtonElement>(null),nextButton=useRef<HTMLButtonElement>(null),retryButton=useRef<HTMLButtonElement>(null),historyRows=useRef<HTMLDivElement>(null),historySection=useRef<HTMLElement>(null);
 const pendingNavigation=useRef<{playerId:string|undefined;direction:'previous'|'next'|'retry'}|null>(null);
 function turnPage(direction:'previous'|'next'){
  pendingNavigation.current={playerId,direction};
  setRequest({playerId,page:page+(direction==='next'?1:-1),attempt:0});
 }
 function retryHistory(){
  pendingNavigation.current={playerId,direction:'retry'};
  setRequest({playerId,page:0,attempt:attempt+1});
 }
 useLayoutEffect(()=>{
  const pending=pendingNavigation.current;
  if(!pending||historyStatus==='loading')return;
  pendingNavigation.current=null;
  if(pending.playerId!==playerId)return;
  const button=pending.direction==='retry'?null:pending.direction==='next'?nextButton.current:previousButton.current;
  // Retry removes its button while loading. Return keyboard focus to the loaded
  // rows, or to the named section if the latest result is now empty.
  (historyStatus==='ready'?(button&&!button.disabled?button:historyRows.current??historySection.current):retryButton.current)?.focus({preventScroll:true});
 },[historyStatus,page,playerId]);
 useEffect(()=>{if(!playerId)return;const abort=new AbortController();
  fetch('/api/player-match-history?player='+encodeURIComponent(playerId)+'&page='+page,{signal:abort.signal,cache:'no-store'})
   .then(async r=>{if(!r.ok)throw Error(r.status===409?'changed':'Unavailable');return r.json()}).then(data=>{if(!validPage(data,playerId,page))throw Error('Invalid response');if(!abort.signal.aborted)setResult({playerId,page,attempt,data,status:'ready'})})
   .catch(error=>{if(!abort.signal.aborted)setResult({playerId,page,attempt,data:null,status:error.message==='changed'?'changed':'error'})});return()=>abort.abort();
 },[playerId,page,attempt]);
 return ( <section ref={historySection} tabIndex={-1} className="profile-matches" aria-label="Player match history"><h2>Match performance</h2><div className="profile-match-head"><span>Date / Opponent</span><span>Minutes</span><span>Goals</span><span>Assists</span><span>Rating</span></div>
 {history.length?<>
  <p className="opponent-history-note">{current!.data!.total} reviewed match{current!.data!.total===1?'':'es'} · Not season totals</p>
  <div ref={historyRows} className="opponent-history-scroll" key={playerId+':'+page} tabIndex={0} role="region" aria-label="Match history rows">
   {history.map(match=><div className="opponent-match-row" key={JSON.stringify([match.sourceReference,match.revision])}>
    <div><time dateTime={match.date}>{match.date}</time><strong>{match.opponent}</strong>
     <small>{match.homeScore}–{match.awayScore} · {match.home} vs {match.away}</small>
     <small>{match.selection}{match.ownGoals>0?` · Own goals: ${match.ownGoals}`:''}</small>
    </div><span>{match.minutes??'—'}</span><span>{match.goals}</span><span>{match.assists??'—'}</span><span>—</span>
   </div>)}
  </div>
 </>:<div className="profile-empty" role="status"><BarChart3 size={26} aria-hidden="true"/>
  <strong>{historyStatus==='loading'?'Loading match history…':historyStatus==='changed'?'Match history has changed. Open the latest page.':historyStatus==='error'?'Match history is temporarily unavailable.':'No match history available yet.'}</strong>
  {(historyStatus==='error'||historyStatus==='changed')&&<button ref={retryButton} type="button" onClick={retryHistory}>{page>0?'Back to latest':'Try again'}</button>}
 </div>}
 {(page>0||(current?.data?.total??0)>5)&&<nav className="opponent-history-pages" aria-label="Match history pages"><button ref={previousButton} type="button" disabled={historyStatus!=='ready'||page===0} onClick={()=>turnPage('previous')}>Previous</button><span aria-live="polite">{current?.data?`${page*5+1}–${page*5+history.length} of ${current.data.total}`:historyStatus==='loading'?'Loading…':'Page unavailable'}</span><button ref={nextButton} type="button" disabled={historyStatus!=='ready'||!current?.data?.hasNext} onClick={()=>turnPage('next')}>Next</button></nav>}
 </section>);
}

