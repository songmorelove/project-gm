"use client";
/**
 * Loads every official competition of the selected season (league + cups) from data/public and
 * hands it to the pages. Children remount once the season is loaded so module-level readers see it.
 */
import {Fragment,useEffect,useState,type ReactNode} from 'react';
import {setSeasonData,dataVersion,markSeasonLoadFailed,type IndexEntry} from '../application/football-store';
import {buildArchive,setArchive,type SquadEntry} from '../application/match-report';
import type {PublicDataset} from '../application/public-dataset';
import {usePublicFootballContext} from './public-football-context';
import {useI18n} from './i18n';
import './football-data.css';

// Hosted cold starts can drop a request: each file is tried three times before the load counts as failed (26 Oct —
// Film's Line Up once showed only the bundled league data: no cup XI, no last-5 marks, no data time).
const get=async<T,>(file:string):Promise<T>=>{
 for(let attempt=0;;attempt++){
  try{const res=await fetch(`/api/public-data?file=${encodeURIComponent(file)}`);if(!res.ok)throw new Error(file);return await res.json() as T;}
  catch(error){if(attempt>=2)throw error;await new Promise(r=>setTimeout(r,700*(attempt+1)));}
 }
};

export async function loadSeason(seasonLabel:string){
 const index=await get<{generatedAt?:string;datasets:IndexEntry[]}>('index.json');
 const entries=index.datasets.filter(d=>d.seasonLabel===seasonLabel||(!d.seasonLabel&&seasonLabel==='2026/27'));
 const competitions=await Promise.all(entries.map(d=>get<PublicDataset>(d.file)));
 const lineups=await Promise.all(entries.filter(d=>d.lineupsFile).map(d=>get<Record<string,unknown>>(d.lineupsFile!)));
 return {competitions,lineups,generatedAt:index.generatedAt??null};
}

export function FootballDataProvider({children}:{children:ReactNode}){
 const context=usePublicFootballContext();
 const season=context?.selection.season??'2026/27';
 const [version,setVersion]=useState(dataVersion());
 const [failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 const {t}=useI18n();
 useEffect(()=>{
  let live=true;
  setFailed(false);
  loadSeason(season).then(({competitions,lineups,generatedAt})=>{
   if(!live)return;
   if(!competitions.length){markSeasonLoadFailed();setFailed(true);setVersion(dataVersion());return;}
   const squads:SquadEntry[]=competitions.flatMap(d=>Object.values(d.squads).flat());
   setArchive(buildArchive(lineups,squads));
   setSeasonData({seasonLabel:season,competitions,lineups,generatedAt});
   setVersion(dataVersion());
  }).catch(()=>{/* keep the bundled Thai League 2 data */if(live){markSeasonLoadFailed();setFailed(true);setVersion(dataVersion());}});
  return()=>{live=false;};
 },[season,retry]);
 return <><Fragment key={version}>{children}</Fragment>
  {failed&&<div className="gm-load-failed" role="alert"><span>{t('Some official data did not load (cups, line-ups). Pages show Thai League 2 only.')}</span><button type="button" onClick={()=>setRetry(n=>n+1)}>{t('Try again')}</button></div>}</>;
}
