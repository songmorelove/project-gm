"use client";

import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {observeWorkspaceLocation} from '../application/workspace-location';
import {useCoachingConfirm} from './coaching-confirm';
import {publicClubs,publicSeasons,readPublicFootballContext,publicFootballUrl,publicFootballHref,nestedParameters,DEFAULT_PUBLIC_CLUB_ID,DEFAULT_PUBLIC_SEASON} from '../application/public-football-context';
import './public-football-context.css';
import {useI18n} from './i18n';

type ViewingContext={
 ready:boolean;
 selection:ReturnType<typeof readPublicFootballContext>;
 href:(target:string)=>string;
 change:(update:{clubId?:string;season?:string})=>void;
};
const Context=createContext<ViewingContext|null>(null);
export const usePublicFootballContext=()=>useContext(Context);

// Public football context is URL-only. It never changes membership cookies,
// workspace headers, credentials, or the authorization context for API readers.
// After the first page of a tab has hydrated, later pages (client navigations) read the address at once instead of
// rendering a 'loading' frame first.
let hydrated=false;
const here=()=>window.location.pathname+window.location.search+window.location.hash;
// The chosen club is remembered in this browser (12 Nov 2026, testers: "every visit starts on another club's squad,
// bans and opponent"). Only a plain landing takes it: an address that names a club, or a shared deep link (a match, an
// opponent, a player…) keeps meaning what its sender saw. Storage may be unavailable; then the default club shows.
const SAVED_CLUB='gm-main-club';
function restoreSavedClub(){
 try{
  const url=new URL(window.location.href);
  if(url.searchParams.has('mainClub')||nestedParameters.some(p=>url.searchParams.has(p)))return;
  // A signed-in person's own club (member-account.tsx keeps it here as gm-fav-club) comes before the last one viewed.
  const id=localStorage.getItem('gm-fav-club')||localStorage.getItem(SAVED_CLUB);
  if(!id||id===DEFAULT_PUBLIC_CLUB_ID||!publicClubs.some(c=>c.id===id))return;
  url.searchParams.set('mainClub',id);
  // The bare address opens Home (project-gm-client.tsx); with a remembered club it opens that club's Home.
  if(url.pathname==='/'&&!url.hash){url.pathname='/home';window.location.replace(url.toString());return;}
  history.replaceState(history.state,'',url);
 }catch{/* private window or blocked storage */}
}
function saveClub(location:string){
 try{const id=new URL(location,'http://public-context.local').searchParams.get('mainClub');if(id&&publicClubs.some(c=>c.id===id))localStorage.setItem(SAVED_CLUB,id);}catch{/* ignore */}
}
export function PublicFootballProvider({children}:{children:ReactNode}){
 const [location,setLocation]=useState<string|null>(()=>hydrated?here():null);
 const {confirm,cancel,dialog}=useCoachingConfirm({temporary:true,title:'Switch team or season?',confirmLabel:'Switch and start again',cancelLabel:'Keep this practice'});
 const changeRequest=useRef(0),mounted=useRef(false);
 useEffect(()=>{
  mounted.current=true;
  if(!hydrated)restoreSavedClub();
  hydrated=true;
  let previous:string|null=null;
  const stop=observeWorkspaceLocation(next=>{
   if(next!==previous){previous=next;changeRequest.current++;cancel();}
   setLocation(next);
  });
  return()=>{mounted.current=false;cancel();stop();};
 },[cancel]);
 useEffect(()=>{if(location!==null)saveClub(location);},[location]);
 const selection=useMemo(()=>readPublicFootballContext(new URL(location??'/','http://public-context.local')),[location]);
 const href=useCallback((target:string)=>publicFootballHref(target,new URL(location??'/','http://public-context.local')),[location]);
 const change=useCallback(async(update:{clubId?:string;season?:string})=>{
  const origin=window.location.href;
  const next=publicFootballUrl(origin,{mainClubId:update.clubId,season:update.season});
  const request=++changeRequest.current;
  cancel();
  if(next.href===origin)return;
  const editing=window.location.pathname==='/tactics'||window.location.hash==='#tactics';
  const destination=readPublicFootballContext(next);
  if(editing&&!await confirm(`Switch to ${destination.club?.name??'the selected team'} · ${destination.season}? This ends your current practice and checks for the latest available XI.`))return;
  // A pending dialog must never send the user back to a page/context they left.
  if(!mounted.current||request!==changeRequest.current||window.location.href!==origin)return;
  history.pushState(null,'',next);
  window.dispatchEvent(new Event('gm-navigation'));
 },[confirm,cancel]);
 return <Context.Provider value={{ready:location!==null,selection,href,change}}>{children}{dialog}</Context.Provider>;
}

const LEAGUE_ORDER=['T1','T2','T3'];
export const LEAGUE_LABEL:Record<string,string>={T1:'Thai League 1',T2:'Thai League 2',T3:'Thai League 3'};
/** Clubs grouped by their league (and Thai League 3 region) in the chosen season; others last. */
export function clubGroups(season:string){
 const groups=new Map<string,{key:string;label:string;region:string|null;order:string;clubs:typeof publicClubs[number][]}>();
 for(const club of publicClubs){
  const s=club.seasons?.[season];
  const key=s?`${s.kind}|${s.group??''}`:'other';
  const g=groups.get(key)??{key,label:s?LEAGUE_LABEL[s.kind]??s.kind:'Not in a league this season',region:s?.group??null,order:s?`${LEAGUE_ORDER.indexOf(s.kind)}|${s.group??''}`:'9',clubs:[]};
  g.clubs.push(club);groups.set(key,g);
 }
 return [...groups.values()].sort((a,b)=>a.order.localeCompare(b.order)).map(g=>({...g,clubs:[...g.clubs].sort((a,b)=>a.name.localeCompare(b.name,'en'))}));
}
export const regionName=(r:string)=>r.charAt(0)+r.slice(1).toLowerCase();

export function PublicClubSwitcher(){
 const context=usePublicFootballContext();
 if(!context)return null;
 const {selection,change,ready}=context;
 const {t,teamName}=useI18n();
 return <section className="gm-viewing-controls" aria-label="Football viewing context">
  <label><span>{t('Main club')}</span><select aria-label="Main club" disabled={!ready} value={ready?selection.club?.id??'':''} onChange={event=>change({clubId:event.target.value})}>
   {(!ready||!selection.club)&&<option value="" disabled>{ready?t('Choose a club'):t('Loading club…')}</option>}
   {clubGroups(selection.season).map(g=><optgroup key={g.key} label={g.region?`${t(g.label)} · ${t(regionName(g.region))}`:t(g.label)}>{g.clubs.map(club=><option key={club.id} value={club.id}>{teamName(club.name)}</option>)}</optgroup>)}
  </select></label>
  <label><span>{t('Season')}</span><select aria-label="Viewing season" disabled={!ready} value={selection.season} onChange={event=>change({season:event.target.value})}>
   {!publicSeasons.some(season=>season.label===selection.season)&&<option value={selection.season} disabled>{t('Season unavailable')}</option>}
   {publicSeasons.map(season=><option key={season.label} value={season.label} disabled={!season.available}>{season.label}{season.available?'':' — '+t('Not available')}</option>)}
  </select></label>
 </section>;
}

export function PublicContextUnavailable({title='Football data',message}:{title?:string;message?:string}){
 const context=usePublicFootballContext();
 const invalid=context?.selection.error;
 return <section className="gm-public-empty" aria-label={title}><h1>{title}</h1><p>{message??(invalid==='unknown-club'?'This club is not available.':'Data is not available for this season yet.')}</p>
  {invalid&&<button type="button" onClick={()=>context?.change(invalid==='unknown-club'?{clubId:DEFAULT_PUBLIC_CLUB_ID}:{season:DEFAULT_PUBLIC_SEASON})}>{invalid==='unknown-club'?'View Police Tero FC':'View 2026/27'}</button>}
 </section>;
}
