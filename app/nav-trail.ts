"use client";
/**
 * The site's Back button (owner, 3 Nov 2026: "ย้อนพอครับ" — Back only, no Forward, no breadcrumb). Keeps the pages
 * visited in this tab, in step with the browser's own history, so Back appears only when there is a page of this site
 * to go back to (never out of the site, never on a page opened in a new tab).
 */
import {useSyncExternalStore} from 'react';
import {visit,canGoBack,type VisitTrail,type VisitKind} from '@/application/app-links';

const KEY='gm-trail';
let trail:VisitTrail={stack:[],index:0};
let started=false;
const listeners=new Set<()=>void>();
const here=()=>window.location.pathname+window.location.search+window.location.hash;
function record(kind:VisitKind){
 const next=visit(trail,here(),kind);
 if(next===trail)return;
 trail=next;
 try{sessionStorage.setItem(KEY,JSON.stringify(trail))}catch{}
 listeners.forEach(fn=>fn());
}
/** Once per tab, before any navigation: wraps the History API so pushes and replaces are told apart. */
export function startTrail(){
 if(started||typeof window==='undefined')return;
 started=true;
 try{
  const saved=JSON.parse(sessionStorage.getItem(KEY)??'null') as VisitTrail|null;
  // A tab with one history entry has nothing to go back to (a new tab can inherit the opener's session storage).
  if(saved&&Array.isArray(saved.stack)&&Number.isInteger(saved.index)&&window.history.length>1)trail=saved;
 }catch{}
 // The bare address replaces itself with /home (project-gm-client): the new page takes the old one's place in the
 // trail, so Back does not lead to it — or out of the site (11 Nov 2026, testers: Back on the first page showed a blank page).
 let replaced=false;try{replaced=sessionStorage.getItem('gm-trail-replaced')==='1';sessionStorage.removeItem('gm-trail-replaced');}catch{}
 record(replaced?'replace':'push');
 const push=window.history.pushState,replace=window.history.replaceState;
 window.history.pushState=function(this:History,...args:Parameters<History['pushState']>){const out=push.apply(this,args);record('push');return out;};
 window.history.replaceState=function(this:History,...args:Parameters<History['replaceState']>){const out=replace.apply(this,args);record('replace');return out;};
 // Capture: the router's own popstate handler may stop the event from reaching later listeners.
 window.addEventListener('popstate',()=>record('pop'),{capture:true});
 // The router may change the address without going through window.history (seen with client navigations to another
 // page); the shell announces every page change with 'gm-navigation', so a new address there is a new page.
 window.addEventListener('gm-navigation',()=>record('push'));
 window.addEventListener('hashchange',()=>record('pop'),{capture:true});
}
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
export function useCanGoBack(){
 return useSyncExternalStore(subscribe,()=>canGoBack(trail),()=>false);
}
let navigator:((href:string)=>void)|null=null;
/** The shell registers how to open an address without a full page load. */
export function setNavigator(fn:((href:string)=>void)|null){navigator=fn;}
/** Opens a same-site address the way a link click would. */
export function navigate(href:string){
 if(navigator)navigator(href);else window.location.assign(href);
}
/** Back to the previous page of this site; with none (an address opened directly), to the fallback page. */
export function goBack(fallback:string){
 if(canGoBack(trail))window.history.back();else navigate(fallback);
}
