import {Fragment,useCallback,useEffect,useState,type ReactNode} from 'react';
import schedule from '../../data-staging/thai-league-2/2026-27/matches-normalized.json';
import {archivedMatchReports,getArchivedReportByReference,type MatchReport} from '../../application/match-report';
import {createFixtureCatalog} from '../../application/matchday-catalog.mjs';
import {validReportResponse} from '../../application/match-report-read.mjs';
import type {CatalogFixture} from '../../app/use-fixture-catalog';
import {ActualMatchReport} from '../../app/actual-match-report';
import {PlayerMatchHistory as EmptyPlayerMatchHistory} from '../../app/player-match-history';

const games:CatalogFixture[]=createFixtureCatalog(schedule.matches,archivedMatchReports);
const fixtureState=new URLSearchParams(location.search).get('fixtureState')??'ready';
type FixtureStatus='ready'|'loading'|'error';

export function useFixtureCatalog(){
 const [status,setStatus]=useState<FixtureStatus>(fixtureState==='loading'?'loading':fixtureState==='error'?'error':'ready');
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{if(!attempt)return;const timeout=setTimeout(()=>setStatus('ready'),300);return()=>clearTimeout(timeout);},[attempt]);
 const retry=useCallback(()=>{setStatus('loading');setAttempt(value=>value+1);},[]);
 const acceptReport=useCallback(()=>{},[]);
 return {games:fixtureState==='empty'?[]:games,status,retry,acceptReport};
}

// Simulated local read, deliberately separate from the authenticated reader.
// Revision 1 denotes this fixture copy only. Seed candidates receive the exact
// checked-in report, never generated players or a claim of current publication.
export function PublishedMatchReport({archive,target,onReport,renderReport}:{archive?:MatchReport|null;target?:{reference:string;home:string;away:string;minimumRevision?:number|null};onReport?:(report:MatchReport,revision:number)=>void;renderReport?:(report:MatchReport,options:{refreshing:boolean;onRefresh?:()=>void})=>ReactNode}){
 const reference=target?.reference??(archive?JSON.stringify(['thaileague',archive.season,archive.tournament,archive.sourceMatchNumber]):'');
 const local=getArchivedReportByReference(reference);
 const report=local&&validReportResponse({status:'published',sourceReference:reference,revision:1,report:local},reference,target?.home??archive?.home,target?.away??archive?.away)&&!(target?.minimumRevision&&target.minimumRevision>1)?local:null;
 const [loaded,setLoaded]=useState<string|null>(null),[attempt,setAttempt]=useState(0);
 const key=reference+':'+attempt;
 const refresh=()=>{setLoaded(null);setAttempt(value=>value+1);};
 useEffect(()=>{const timeout=setTimeout(()=>setLoaded(key),200);return()=>clearTimeout(timeout);},[key]);
 useEffect(()=>{if(loaded===key&&report)onReport?.(report,1);},[key,loaded,onReport,report]);
 if(loaded!==key)return <section className="md-report" role="status">Loading local report fixture…</section>;
 if(!report)return <section className="md-report"><div className="md-data-gap"><h4>No matching report in the local fixture.</h4></div></section>;
 return renderReport?<Fragment key={reference}>{renderReport(report,{refreshing:false,onRefresh:refresh})}</Fragment>:<ActualMatchReport report={report} onRefresh={refresh}/>;
}

export function PlayerMatchHistory(){
 // Exercise the real dossier grid/empty-history dimensions without an identity
 // or API request. This fixture does not assert a player's published history.
 return <EmptyPlayerMatchHistory/>;
}
