"use client";
/* The account in free mode (MEMBERSHIP=free; owner 17–18 Nov 2026, launch 1 Dec 2026). Every page is open to everyone;
   signing in with Google only keeps a person's dream teams, favourite club and followed schools on the account
   (application/member-data.ts) so they follow them to any device. Here: one copy of those for the whole tab, the
   changes, and the account page (/member) with sign-in, the kept things, sign out and delete account. */
import {useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {ArrowLeft,Check,LogIn,LogOut,Shield,Star,Trash2,Users,Heart,School,UserRound} from 'lucide-react';
import type {DataChange,MemberData} from '@/application/member-data';
import {TEAMS_MAX} from '@/application/member-data';
import {decodeTeam} from '@/application/dream-team';
import type {MemberStatus} from '@/application/membership';
import {DEFAULT_PUBLIC_SEASON,publicClubs} from '@/application/public-football-context';
import {loadMemberStatus,useMemberStatus,SignIn} from './membership';
import {clubGroups} from './public-football-context';
import {useI18n} from './i18n';
import './membership.css';

// ---- One copy of the kept things for the whole tab ----
let data:MemberData|null=null,loadedFor:string|null=null,loading:Promise<void>|null=null;
const listeners=new Set<()=>void>();
const subscribe=(l:()=>void)=>{listeners.add(l);return()=>{listeners.delete(l)}};
const emit=()=>listeners.forEach(l=>l());
/** The favourite club, kept in this browser too so the first page of a visit can open on it (public-football-context). */
export const FAV_CLUB='gm-fav-club';
function rememberClub(club:string|null){try{if(club)localStorage.setItem(FAV_CLUB,club);else localStorage.removeItem(FAV_CLUB)}catch{/* private mode */}}

function loadData(email:string|null,force=false):Promise<void>{
 if(!email){if(data||loadedFor){data=null;loadedFor=null;emit()}return Promise.resolve()}
 if(!force&&loadedFor===email&&data)return Promise.resolve();
 if(loading&&!force)return loading;
 loading=fetch('/api/member/data',{cache:'no-store'}).then(r=>r.ok?r.json():null)
  .then((j:{ok?:boolean;data?:MemberData}|null)=>{if(j?.ok&&j.data){data=j.data;loadedFor=email;rememberClub(data.club);emit()}})
  .catch(()=>{/* stays as it was; the next page tries again */}).finally(()=>{loading=null});
 return loading;
}
export type ChangeResult={ok:true}|{ok:false;error:string};
export async function changeMemberData(change:DataChange):Promise<ChangeResult>{
 const r=await fetch('/api/member/data',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(change)}).catch(()=>null);
 const j=r?await r.json().catch(()=>null) as {ok?:boolean;data?:MemberData;error?:string}|null:null;
 if(r?.ok&&j?.ok&&j.data){data=j.data;rememberClub(data.club);emit();return {ok:true}}
 return {ok:false,error:j?.error??'network'};
}
function forgetData(){data=null;loadedFor=null;rememberClub(null);emit()}

/** Free mode on this site, who is signed in, and what they keep (null until loaded, or when not signed in). */
export function useMemberData(){
 const st=useMemberStatus();
 useEffect(()=>{void loadMemberStatus()},[]);
 const free=!!st&&st.enabled&&st.mode==='free';
 const email=free&&st.state==='member'?st.email:null;
 useEffect(()=>{if(!st)return;if(email)void loadData(email);else if(free)forgetData()},[st,email,free]);
 const d=useSyncExternalStore(subscribe,()=>data,()=>null);
 return {status:st,free,signedIn:!!email,data:email?d:null};
}

export const newTeamId=()=>{const b=new Uint8Array(9);crypto.getRandomValues(b);return btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
export const signInHref=(next:string)=>`/member?next=${encodeURIComponent(next)}`;
const ERROR:Record<string,string>={full:'The list is full. Delete one first.',team:'Pick at least one player before saving.',busy:'Too many changes at once. Try again in a minute.',signin:'Sign in first.'};
export const changeError=(e:string)=>ERROR[e]??"Couldn't save just now. Try again in a moment.";

// ---- The account page (/member) in free mode ----
export function AccountPage({st,next,problem}:{st:MemberStatus;next:string|null;problem:string|null}){
 const {t,locale,teamName}=useI18n();
 const {signedIn,data:kept}=useMemberData();
 const [note,setNote]=useState<string|null>(null),[busy,setBusy]=useState(false),[confirming,setConfirming]=useState(false);
 const when=(ms:number)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Bangkok'}).format(ms);
 const groups=useMemo(()=>clubGroups(DEFAULT_PUBLIC_SEASON),[]);
 const run=async(change:DataChange)=>{setBusy(true);setNote(null);const r=await changeMemberData(change);setBusy(false);if(!r.ok)setNote(t(changeError(r.error)))};
 const signOut=async()=>{await fetch('/api/member/logout',{method:'POST'}).catch(()=>null);forgetData();await loadMemberStatus(true)};
 const remove=async()=>{setBusy(true);setNote(null);
  const r=await fetch('/api/member/delete',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({confirm:'delete'})}).catch(()=>null);
  setBusy(false);setConfirming(false);
  if(!r?.ok){setNote(t("Couldn't delete the account just now. Try again in a moment."));return}
  forgetData();await loadMemberStatus(true);setNote(t('Your account and everything kept on it have been deleted.'))};
 const club=kept?.club?publicClubs.find(c=>c.id===kept.club)??null:null;

 return <div className="mbr-page acc-page">
  {next&&<a className="to-back" href={next}><ArrowLeft size={16} aria-hidden/>{t('Back')}</a>}
  <header><h1>{t('Your account')}</h1><p>{t('Every page on Project GM is free to use without signing in. Sign in with Google only if you want your things kept on any device.')}</p></header>
  {problem&&<p className="mbr-flash" role="alert">{problem}</p>}
  {note&&<p className="mbr-flash" role="status">{note}</p>}
  {!signedIn?<section className="mbr-card acc-signin" aria-labelledby="acc-in">
   <h2 id="acc-in">{t('Sign in (optional)')}</h2>
   <ul className="acc-gets">
    <li><Users size={16} aria-hidden/><span>{t('Save up to {n} dream teams and open them on any device',{n:TEAMS_MAX})}</span></li>
    <li><Heart size={16} aria-hidden/><span>{t('Pick your club: the site opens on it')}</span></li>
    <li><School size={16} aria-hidden/><span>{t('Follow schools in บอล 7 สี')}</span></li>
   </ul>
   <SignIn st={st} next={next??'/member'}/>
   <p className="acc-small"><Shield size={14} aria-hidden/>{t('We keep only your email and name from Google, and what you save here. No password.')} <a href="/privacy">{t('Privacy policy')}</a></p>
  </section>:<>
   <section className="mbr-card acc-who" aria-labelledby="acc-who">
    <h2 id="acc-who">{st.name||st.email}</h2>
    <p className="acc-small">{t('Signed in with Google as {e}',{e:st.email??''})}</p>
    <button type="button" className="mbr-out" onClick={()=>void signOut()}><LogOut size={15} aria-hidden/>{t('Sign out')}</button>
   </section>
   <section className="mbr-card" aria-labelledby="acc-teams">
    <h2 id="acc-teams">{t('My dream teams')} <small>{kept?`${kept.teams.length}/${TEAMS_MAX}`:''}</small></h2>
    {!kept?<p className="mbr-note">{t('Loading…')}</p>:kept.teams.length===0?<p className="mbr-note">{t('No saved teams yet.')} <a href="/dream-team">{t('Build a dream team')}</a></p>:
     <ul className="acc-teams">{kept.teams.map(x=>{const f=decodeTeam(x.q);const n=f.picks.filter(Boolean).length;
      return <li key={x.id}><a href={`/dream-team?${x.q}&t=${x.id}`}><b>{x.name||t('My dream team')}</b><small>{f.formation} · {t('{n}/11 players',{n})} · {t('saved {d}',{d:when(x.savedAt)})}</small></a>
       <button type="button" className="acc-icon" disabled={busy} onClick={()=>void run({action:'delete-team',id:x.id})} aria-label={t('Delete {name}',{name:x.name||t('My dream team')})}><Trash2 size={15} aria-hidden/></button></li>})}</ul>}
   </section>
   <section className="mbr-card" aria-labelledby="acc-club">
    <h2 id="acc-club">{t('My club')}</h2>
    <p className="acc-small">{t('The site opens on this club when you come back.')}</p>
    <label className="acc-select" aria-label={t('My club')}>
     <select value={kept?.club??''} disabled={!kept||busy} onChange={e=>void run({action:'club',club:e.target.value||null})}>
      <option value="">{t('No club picked')}</option>
      {groups.map(g=><optgroup key={g.key} label={t(g.label)+(g.region?` · ${g.region}`:'')}>{g.clubs.map(c=><option key={c.id} value={c.id}>{teamName(c.name)}</option>)}</optgroup>)}
     </select></label>
    {club&&<p className="acc-small"><Star size={14} aria-hidden/><a href={`/home?mainClub=${encodeURIComponent(club.id)}`}>{t('Open {club}',{club:teamName(club.name)})}</a></p>}
   </section>
   <section className="mbr-card" aria-labelledby="acc-schools">
    <h2 id="acc-schools">{t('Schools I follow')}</h2>
    {!kept?<p className="mbr-note">{t('Loading…')}</p>:kept.schools.length===0?<p className="mbr-note">{t('Tap the star beside a school in บอล 7 สี to follow it.')} <a href="/champ7?tab=schools">{t('Open บอล 7 สี')}</a></p>:
     <ul className="acc-teams">{kept.schools.map(s=><li key={s}><a href={`/champ7?tab=schools&school=${encodeURIComponent(s)}`}><b>{s}</b></a>
      <button type="button" className="acc-icon" disabled={busy} onClick={()=>void run({action:'school',school:s,follow:false})} aria-label={t('Stop following {s}',{s})}><Trash2 size={15} aria-hidden/></button></li>)}</ul>}
   </section>
   <section className="mbr-card acc-delete" aria-labelledby="acc-del">
    <h2 id="acc-del">{t('Delete my account')}</h2>
    <p className="acc-small">{t('Deletes your account and everything kept on it, at once. The site stays free to use without an account.')}</p>
    {!confirming?<button type="button" className="mbr-out" disabled={busy} onClick={()=>setConfirming(true)}><Trash2 size={15} aria-hidden/>{t('Delete my account')}</button>
     :<div className="acc-confirm" role="alert"><p>{t('Delete for good? This cannot be undone.')}</p>
      <button type="button" className="acc-danger" disabled={busy} onClick={()=>void remove()}><Check size={15} aria-hidden/>{t('Yes, delete')}</button>
      <button type="button" className="mbr-out" disabled={busy} onClick={()=>setConfirming(false)}>{t('Keep my account')}</button></div>}
    <p className="acc-small"><a href="/privacy">{t('Privacy policy')}</a> · <a href="/terms">{t('Terms of use')}</a></p>
   </section>
  </>}
 </div>;
}

/** The way in (or the person's first name) in the club bar, free mode only; nothing in any other mode. */
export function AccountChip({compact=false}:{compact?:boolean}){
 const {t}=useI18n();
 const {status:st,free,signedIn}=useMemberData();
 const [here,setHere]=useState('/home');
 useEffect(()=>{setHere(location.pathname+location.search+location.hash)},[]);
 if(!st||!free)return null;
 const first=(st.name||st.email||'').split(/[\s@]/)[0];
 return signedIn
  ?<a className={'mbr-chip'+(compact?' mbr-chip-compact':'')} data-kind="member" href={signInHref(here)} title={t('Your account')}><UserRound size={15} aria-hidden/><span>{compact?'':first}</span></a>
  :<a className={'mbr-chip'+(compact?' mbr-chip-compact':'')} data-kind="guest" href={signInHref(here)} title={t('Sign in with Google (optional): keep your dream teams and club on any device')}><LogIn size={15} aria-hidden/><span>{compact?'':t('Sign in')}</span></a>;
}
