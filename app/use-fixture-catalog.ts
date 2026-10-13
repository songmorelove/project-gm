"use client";

import {useCallback,useMemo,useState} from 'react';
import schedule from '@/data-staging/thai-league-2/2026-27/matches-normalized.json';
import {archivedMatchReports,type MatchReport} from '../application/match-report';
import {createFixtureCatalog,applyPublishedFixture} from '../application/matchday-catalog.mjs';
import {reconcileReviewedEvents} from '../application/reviewed-event-projection.mjs';
import reviewedFixtures from '../application/reviewed-event-fixtures.json';
import type {TeamMatch} from '../application/team-overview';
import {useEventCatalog} from './use-event-catalog';

export type CatalogFixture=TeamMatch&{fixtureKey:string;sourceReference:string|null;reportRevision:number|null;eventAvailability?:'available'|'unavailable'};
const initialGames:CatalogFixture[]=createFixtureCatalog(schedule.matches,archivedMatchReports);

/** Same revision and workspace boundaries as the Matchday reader. No writes. */
export function useFixtureCatalog(){
 const catalog=useEventCatalog();
 const workspaceId=catalog.workspaceId??catalog.readerClubId??'';
 const [saved,setSaved]=useState<{workspaceId:string;data:unknown;games:CatalogFixture[]}>({workspaceId,data:null,games:initialGames});
 const savedGames=saved.workspaceId===workspaceId?saved.games:initialGames;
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
