"use client";

import {useCallback,useMemo,useState} from 'react';
import {competitions,seasonData,dataVersion} from '../application/football-store';
import {archivedMatchReports,type MatchReport} from '../application/match-report';
import {createFixtureCatalog,applyPublishedFixture} from '../application/matchday-catalog.mjs';
import {reconcileReviewedEvents} from '../application/reviewed-event-projection.mjs';
import reviewedFixtures from '../application/reviewed-event-fixtures.json';
import type {TeamMatch} from '../application/team-overview';
import {useEventCatalog} from './use-event-catalog';

export type CatalogFixture=TeamMatch&{fixtureKey:string;sourceReference:string|null;reportRevision:number|null;eventAvailability?:'available'|'unavailable'};
// One catalog for every competition of the season (league and cups), each with its own reports.
let built:{version:number;games:CatalogFixture[]}|null=null;
export function seasonGames():CatalogFixture[]{
 if(built?.version===dataVersion())return built.games;
 const season=seasonData().seasonLabel;
 const same=(m:TeamMatch,r:MatchReport)=>m.date===r.date&&m.home===r.home&&m.away===r.away&&m.homeScore===r.homeScore&&m.awayScore===r.awayScore;
 const games=competitions().flatMap(d=>{
  const reports=archivedMatchReports.filter(r=>r.season===season&&r.tournament===d.tournament&&d.matches.filter(m=>same(m as TeamMatch,r)).length===1);
  try{return createFixtureCatalog(d.matches,reports,season,d.tournament) as CatalogFixture[];}
  catch{return createFixtureCatalog(d.matches,[],season,d.tournament) as CatalogFixture[];}
 });
 built={version:dataVersion(),games};
 return games;
}

/** Same revision and workspace boundaries as the Matchday reader. No writes. */
export function useFixtureCatalog(){
 const catalog=useEventCatalog();
 const workspaceId=catalog.workspaceId??catalog.readerClubId??'';
 const [saved,setSaved]=useState<{workspaceId:string;data:unknown;games:CatalogFixture[]}>(()=>({workspaceId,data:null,games:seasonGames()}));
 const savedGames=saved.workspaceId===workspaceId?saved.games:seasonGames();
 const projection=useMemo(()=>{
  try{return {games:catalog.data?reconcileReviewedEvents(savedGames,catalog.data,catalog.readerClubId,reviewedFixtures):savedGames,error:false};}
  catch{return {games:savedGames,error:true};}
 },[savedGames,catalog.data,catalog.readerClubId]);
 const games:CatalogFixture[]=projection.games;
 if(saved.workspaceId!==workspaceId||saved.data!==catalog.data)setSaved({workspaceId,data:catalog.data,games});
 const acceptReport=useCallback((report:MatchReport,revision:number)=>setSaved(current=>{
  if(current.workspaceId!==workspaceId||current.data!==catalog.data)return current;
  let base=current.games;
  try{if(catalog.data)base=reconcileReviewedEvents(base,catalog.data,catalog.readerClubId,reviewedFixtures);}catch{return current;}
  const next=applyPublishedFixture(base,report,revision);
  return next===current.games?current:{...current,games:next};
 }),[catalog.data,catalog.readerClubId,workspaceId]);
 return {games,acceptReport,status:projection.error?'error':catalog.status,retry:catalog.retry};
}
