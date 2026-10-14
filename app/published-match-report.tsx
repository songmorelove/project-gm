"use client";
import {Fragment,useEffect,useState,type ReactNode} from 'react';
import {validReportResponse} from '../application/match-report-read.mjs';
import {type MatchReport} from '../application/match-report';
import {ActualMatchReport} from './actual-match-report';
import {subscribeReadRefresh} from '../application/read-refresh.mjs';
import {useClubWorkspace} from './club-workspace';
import {isDemoWorkspace} from '../application/demo-mode';
import {tr,teamTr,personTr} from './i18n';

type ReportTarget={reference:string;home:string;away:string;minimumRevision?:number|null};
export function PublishedMatchReport({archive,target,onReport,renderReport}:{archive?:MatchReport|null;target?:ReportTarget;onReport?:(report:MatchReport,revision:number)=>void;renderReport?:(report:MatchReport,options:{refreshing:boolean;onRefresh?:()=>void})=>ReactNode}){
 const reference=target?.reference??(archive?JSON.stringify(['thaileague',archive.season,archive.tournament,archive.sourceMatchNumber]):'');
 const home=target?.home??archive?.home,away=target?.away??archive?.away;
 const scope=JSON.stringify([reference,home,away]);
 const minimumRevision=target?.minimumRevision??0;
 const savedArchive=archive&&JSON.stringify(['thaileague',archive.season,archive.tournament,archive.sourceMatchNumber])===reference&&archive.home===home&&archive.away===away?archive:null;
 const demo=isDemoWorkspace(useClubWorkspace());
 const [attempt,setAttempt]=useState(0);
 const [saved,setSaved]=useState<string|null>(null);
 const [result,setResult]=useState<{scope:string;attempt:number;status:'published'|'unavailable'|'error';revision:number|null;report:MatchReport|null}|null>(null);
 const current=result?.scope===scope&&result.attempt===attempt&&!(result.status==='published'&&(result.revision??0)<minimumRevision)?result:null;
 const refresh=()=>{setSaved(null);setAttempt(v=>v+1)};
 useEffect(()=>{
  // Demo mode reads the reviewed official archive only; there is no signed-in reader.
  if(demo){setResult({scope,attempt,status:'unavailable',revision:null,report:null});return;}
  const abort=new AbortController();
  const timeout=setTimeout(()=>{
   abort.abort();
   setResult({scope,attempt,status:'error',revision:null,report:null});
  },15_000);
  const stopRefresh=subscribeReadRefresh(()=>{clearTimeout(timeout);abort.abort();setSaved(null);setAttempt(v=>v+1)});
  fetch('/api/match-report?reference='+encodeURIComponent(reference),{signal:abort.signal,cache:'no-store'})
   .then(async r=>{if(!r.ok)throw Error('Unavailable');return r.json()})
   .then(data=>{if(!validReportResponse(data,reference,home,away)||(data.status==='published'&&data.revision<minimumRevision))throw Error('Invalid report');
    if(!abort.signal.aborted)setResult({...data,scope,attempt});})
   .catch(()=>{if(!abort.signal.aborted)setResult({scope,attempt,status:'error',revision:null,report:null});})
   .finally(()=>clearTimeout(timeout));
  return()=>{clearTimeout(timeout);stopRefresh();abort.abort()};
 },[reference,home,away,scope,attempt,minimumRevision,demo]);
 useEffect(()=>{if(current?.status==='published'&&current.report&&current.revision)onReport?.(current.report,current.revision)},[current,onReport]);
 // Keep the same revision mounted while checking so the selected report tab and
 // inner scroll survive. Empty/error responses replace it, never silently fall back.
 const displayed=current??(result?.scope===scope&&result.status==='published'&&(result.revision??0)>=minimumRevision?result:null);
 if(displayed?.status==='published'&&displayed.report)return renderReport?<Fragment key={reference+':'+displayed.revision}>{renderReport(displayed.report,{refreshing:!current,onRefresh:refresh})}</Fragment>:<ActualMatchReport key={reference+':'+displayed.revision} report={displayed.report} refreshing={!current} onRefresh={refresh}/>;
 // Explicit saved-copy choice only after a successful empty response, never on
 // authentication/provider errors. No claim that RLS-empty means never published.
 if(demo&&savedArchive)return renderReport?<Fragment key={reference+':archive'}>{renderReport(savedArchive,{refreshing:false})}</Fragment>:<ActualMatchReport key={reference+':archive'} report={savedArchive} refreshing={false}/>;
 if(current?.status==='unavailable'&&saved===reference&&savedArchive)return <><p className="md-caption">{tr('Saved report')} <button type="button" onClick={refresh}>{tr('Check for updates')}</button></p>{renderReport?<Fragment key={reference+':saved'}>{renderReport(savedArchive,{refreshing:false})}</Fragment>:<ActualMatchReport key={reference+':saved'} report={savedArchive}/>}</>;
 return <section className="md-report" aria-label={tr('Match report')}><div className="md-data-gap" role="status">
  <h4>{!current?tr('Loading match report…'):current.status==='error'?tr('Match report is temporarily unavailable.'):tr('No current report available.')}</h4>
  {current?.status==='error'&&<button type="button" onClick={()=>setAttempt(v=>v+1)}>{tr('Try again')}</button>}
  {current?.status==='unavailable'&&(savedArchive?<button type="button" onClick={()=>setSaved(reference)}>{tr('View saved report')}</button>:<button type="button" onClick={()=>setAttempt(v=>v+1)}>{tr('Check for updates')}</button>)}
 </div></section>;
}
