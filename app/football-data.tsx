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

const get=async<T,>(file:string):Promise<T>=>{
 const res=await fetch(`/api/public-data?file=${encodeURIComponent(file)}`);
 if(!res.ok)throw new Error(file);
 return res.json() as Promise<T>;
};

export async function loadSeason(seasonLabel:string){
 const index=await get<{generatedAt?:string;datasets:IndexEntry[]}>('index.json');
 const entries=index.datasets.filter(d=>d.seasonLabel===seasonLabel||(!d.seasonLabel&&seasonLabel==='2026/27'));
 const competitions=await Promise.all(entries.map(d=>get<PublicDataset>(d.file)));
 const lineups=await Promise.all(entries.filter(d=>d.lineupsFile).map(d=>get<Record<string,unknown>>(d.lineupsFile!).catch(()=>({}))));
 return {competitions,lineups,generatedAt:index.generatedAt??null};
}

export function FootballDataProvider({children}:{children:ReactNode}){
 const context=usePublicFootballContext();
 const season=context?.selection.season??'2026/27';
 const [version,setVersion]=useState(dataVersion());
 useEffect(()=>{
  let live=true;
  loadSeason(season).then(({competitions,lineups,generatedAt})=>{
   if(!live)return;
   if(!competitions.length){markSeasonLoadFailed();setVersion(dataVersion());return;}
   const squads:SquadEntry[]=competitions.flatMap(d=>Object.values(d.squads).flat());
   setArchive(buildArchive(lineups,squads));
   setSeasonData({seasonLabel:season,competitions,lineups,generatedAt});
   setVersion(dataVersion());
  }).catch(()=>{/* keep the bundled Thai League 2 data */if(live){markSeasonLoadFailed();setVersion(dataVersion());}});
  return()=>{live=false;};
 },[season]);
 return <Fragment key={version}>{children}</Fragment>;
}
