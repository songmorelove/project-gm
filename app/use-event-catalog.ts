"use client";
import {useEffect,useState} from 'react';
import {useClubWorkspace,useWorkspaceHeaders} from './club-workspace';
import {validEventCatalogResponse} from '../application/matchday-event-catalog.mjs';
import {subscribeReadRefresh} from '../application/read-refresh.mjs';
import {isDemoWorkspace} from '../application/demo-mode';

export function useEventCatalog(){
 const workspace=useClubWorkspace(),headers=useWorkspaceHeaders();
 // Demo mode has no signed-in reader: skip the private event catalog entirely.
 const clubId=isDemoWorkspace(workspace)?undefined:workspace?.clubId,workspaceId=workspace?`${workspace.clubId}:${workspace.seasonId}`:'';
 const [attempt,setAttempt]=useState(0);
 const [result,setResult]=useState<{workspaceId:string;attempt:number;status:'available'|'unavailable'|'error';count:number;editionId:string|null;data:unknown}|null>(null);
 const current=result?.workspaceId===workspaceId&&result.attempt===attempt?result:null;
 const retained=result?.workspaceId===workspaceId?result:null;
 useEffect(()=>{
  if(!clubId)return;
  const abort=new AbortController();
  const fail=()=>setResult(previous=>({workspaceId,attempt,status:'error',count:previous?.workspaceId===workspaceId?previous.count:0,editionId:previous?.workspaceId===workspaceId?previous.editionId:null,data:previous?.workspaceId===workspaceId?previous.data:null}));
  const timeout=setTimeout(()=>{abort.abort();fail()},15_000);
  const stopRefresh=subscribeReadRefresh(()=>{clearTimeout(timeout);abort.abort();setAttempt(n=>n+1)});
  fetch('/api/event-catalog',{headers,cache:'no-store',signal:abort.signal})
   .then(async r=>{if(!r.ok)throw Error('Unavailable');return r.json()})
   .then(data=>{
    if(!validEventCatalogResponse(data,clubId))throw Error('Invalid catalog');
    if(abort.signal.aborted)return;
    setResult({workspaceId,attempt,status:data.status,count:data.readableEventCount,editionId:data.editionId,data});
   }).catch(()=>{if(!abort.signal.aborted)fail()}).finally(()=>clearTimeout(timeout));
  return()=>{clearTimeout(timeout);stopRefresh();abort.abort()};
 },[clubId,workspaceId,headers,attempt]);
 return {status:clubId?(current?.status??'loading'):'unavailable',count:retained?.count??0,editionId:retained?.editionId??null,data:retained?.data??null,workspaceId,readerClubId:clubId,retry:()=>setAttempt(n=>n+1)};
}
