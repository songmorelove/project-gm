"use client";
/* First visit (owner, 27 Nov 2026, for the public launch on 1 Dec). Someone who has never been here goes
   1. sign in with Google (the only way for now) or carry on without signing in — the same site either way during
      the beta ("ความแตกต่างขอไม่มีเลย … เดี๋ยวเรา beta กันก่อน"), so the page lists no differences
   2. pick their club
   3. the site, on that club.
   (A first draft opened on an introduction to the site; the owner had it taken out the same day.)
   Anyone who has been here before goes straight to the site: the layout sends only a browser with no trace of an
   earlier visit from / or /home to /welcome (app/layout.tsx), and shared links (a dream team, a match report…) open on
   their own page. Step 1 is left out while Google sign-in is not switched on for the host; someone who signs in and
   already has a club on their account skips step 2. */
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,Search,Trophy,X} from 'lucide-react';
import {crestPackPending,setCrestPack} from '@/application/club-crests';
import {clubGroups,regionName} from './public-football-context';
import {publicClubs} from '@/application/public-football-context';
import {ClubCrest} from './club-crest';
import {LanguageToggle,LocaleProvider,useI18n} from './i18n';
import {UsageTracker} from './usage-tracker';
import {changeMemberData,useMemberData} from './member-account';
import {membershipOnPage} from './membership';

type Step='start'|'club';
/** Kept in this browser once the visitor has been through (or out of) the welcome: the layout never sends them here again. */
export const ONBOARDED='gm-onboarded';
const SEASON='2026/27';
const norm=(s:string)=>s.toLowerCase().replace(/[\s.'’()-]/g,'');
// 1 Dec 2026 (owner, 22:17 "ได้ครับผม"): on launch day 11 first-time visitors met the sign-in screen and only 2 carried on,
// so the welcome now opens on the club. Signing in stays in the site (account page); the sign-in screen is kept and
// opens only with ?step=start, so it can come back by changing this one line.
const readStep=():Step=>new URLSearchParams(location.search).get('step')==='start'?'start':'club';
function remember(){try{localStorage.setItem(ONBOARDED,'1');localStorage.setItem('gm-club-asked','1')}catch{/* private window */}}

// Small crests from the one crest file (the same file the site uses), not one request per club.
let packing=false;
function loadCrests(){
 if(packing)return;packing=true;crestPackPending();
 fetch('/assets/crest-pack.json').then(r=>r.ok?r.json() as Promise<Record<string,string>>:null).then(p=>setCrestPack(p)).catch(()=>setCrestPack(null));
}

/** preview: the dev link, where the sign-in step is shown even before Google sign-in is switched on, to try the design. */
export function WelcomeFlow({preview=false}:{preview?:boolean}){
 return <LocaleProvider><UsageTracker/><Flow preview={preview}/></LocaleProvider>;
}

function Flow({preview}:{preview:boolean}){
 const [step,setStep]=useState<Step|null>(null);
 const {status,free,signedIn,data}=useMemberData();
 const canSignIn=!!status&&free&&!!status.signIn;
 // Membership off for the host: no status is ever read, so the answer is known at once (no sign-in).
 const [marked,setMarked]=useState<boolean|null>(null);
 useEffect(()=>{setMarked(membershipOnPage())},[]);
 const ready=marked===false||!!status;
 // The club step has no "step 2 of 2" and no back button any more: it is the first screen (see readStep).
 const showStart=false;
 useEffect(()=>{const on=()=>{setStep(readStep());window.scrollTo(0,0)};on();addEventListener('popstate',on);return()=>removeEventListener('popstate',on)},[]);
 const go=(next:Step,replace=false)=>{
  const u=new URL(location.href);if(next==='start')u.searchParams.delete('step');else u.searchParams.set('step',next);
  if(replace)history.replaceState(null,'',u);else history.pushState(null,'',u);
  setStep(next);window.scrollTo(0,0);dispatchEvent(new Event('gm-navigation'));
 };
 const finish=async(clubId:string|null)=>{
  remember();
  if(clubId&&signedIn&&data?.club!==clubId)await Promise.race([changeMemberData({action:'club',club:clubId}),new Promise(r=>setTimeout(r,4000))]);
  location.assign(clubId?`/home?mainClub=${encodeURIComponent(clubId)}`:'/home');
 };
 if(!step)return <div className="wf"/>;
 if(step==='start')return <Start ready={ready} canSignIn={canSignIn} preview={preview} signedIn={signedIn} onSkip={()=>go('club',true)} onGuest={()=>go('club')}/>;
 return <ClubStep signedIn={signedIn} name={status?.name||status?.email||null} accountClub={signedIn?data?.club??null:null} accountLoaded={!signedIn||!!data}
  withStart={showStart} onBack={showStart?()=>go('start'):null} onDone={finish}/>;
}

function Brand(){
 return <span className="wf-brand"><span className="wf-mark" aria-hidden>GM</span><span>PROJECT GM</span><span className="wf-beta">BETA</span></span>;
}

function Progress({at}:{at:1|2}){
 const {t}=useI18n();
 const steps=[t('Start'),t('Pick a club')];
 return <ol className="wf-progress" aria-label={t('Steps')}>{steps.map((s,i)=><li key={s} data-state={i+1<at?'done':i+1===at?'now':'next'} aria-current={i+1===at?'step':undefined}>
  <span className="wf-progress-dot">{i+1<at?<Check size={14} aria-hidden/>:i+1}</span><span>{s}</span></li>)}</ol>;
}

function Foot(){
 const {t}=useI18n();
 return <footer className="wf-foot"><span>© 2026 Project GM · {t('by WingZab · not an official site')}</span>
  <a href="/privacy">{t('Privacy policy')}</a><a href="/terms">{t('Terms of use')}</a></footer>;
}

// ---- 1. Sign in with Google, or carry on without ----
function Start({ready,canSignIn,preview,signedIn,onSkip,onGuest}:{ready:boolean;canSignIn:boolean;preview:boolean;signedIn:boolean;onSkip:()=>void;onGuest:()=>void}){
 const {t}=useI18n();
 // No Google sign-in on this host (or already signed in): straight on to the club. The dev link keeps the page to try it.
 useEffect(()=>{if(ready&&(signedIn||(!canSignIn&&!preview)))onSkip()},[ready,canSignIn,preview,signedIn]);// eslint-disable-line react-hooks/exhaustive-deps
 const google=ready&&canSignIn;
 return <div className="wf wf-start">
  <div className="wf-start-top"><LanguageToggle/></div>
  <main className="wf-start-main">
   <Brand/>
   <h1 className="wf-start-title">{t('Welcome to Project GM')}</h1>
   <p className="wf-start-lead">{t('Thai football data, ready to analyse. Free to use.')}</p>
   <div className="wf-start-actions">
    <a className={'wf-google'+(google?'':' is-off')} aria-disabled={!google} href={google?`/api/member/google?next=${encodeURIComponent('/welcome?step=club')}`:undefined}><GoogleMark/>{t('Sign in with Google')}</a>
    <button type="button" className="wf-guest" onClick={onGuest}>{t('Continue without signing in')}<ArrowRight size={17} aria-hidden/></button>
   </div>
   {ready&&!canSignIn&&preview&&<p className="wf-start-note" role="note">{t('Google sign-in is not switched on for this link yet.')}</p>}
   <p className="wf-start-small">{t('We keep only your email and name from Google. No password.')} <a href="/privacy">{t('Privacy policy')}</a></p>
  </main>
  <Foot/>
 </div>;
}

// ---- 2. The club ----
function ClubStep({signedIn,name,accountClub,accountLoaded,withStart,onBack,onDone}:{signedIn:boolean;name:string|null;accountClub:string|null;accountLoaded:boolean;withStart:boolean;onBack:(()=>void)|null;onDone:(club:string|null)=>Promise<void>}){
 const {t,teamName}=useI18n();
 const [query,setQuery]=useState(''),[league,setLeague]=useState('Thai League 1'),[picked,setPicked]=useState<string|null>(null);
 const groups=useMemo(()=>clubGroups(SEASON).filter(g=>g.key!=='other'),[]);
 useEffect(()=>{loadCrests()},[]);
 // Signed in on a new device with a club already on the account: that club, no question.
 const sent=useRef(false);
 useEffect(()=>{if(accountClub&&!sent.current&&publicClubs.some(c=>c.id===accountClub)){sent.current=true;setPicked(accountClub);void onDone(accountClub)}},[accountClub,onDone]);
 const leagues=[...new Set(groups.map(g=>g.label))];
 const q=norm(query);
 const shown=groups.filter(g=>q||g.label===league)
  .map(g=>({...g,clubs:g.clubs.filter(c=>!q||norm(c.name).includes(q)||norm(teamName(c.name)).includes(q))}))
  .filter(g=>g.clubs.length);
 const heading=(g:typeof shown[number])=>q?t(g.label)+(g.region?` · ${t(regionName(g.region))}`:''):g.region?t(regionName(g.region)):null;
 const pick=(id:string)=>{if(picked)return;setPicked(id);void onDone(id)};
 const pickedClub=picked?publicClubs.find(c=>c.id===picked):null;
 return <div className="wf wf-steps">
  <header className="wf-bar"><div className="wf-bar-in"><Brand/><span className="wf-bar-tools"><LanguageToggle/></span></div></header>
  <main className="wf-step wf-step-wide">
   {withStart&&<Progress at={2}/>}
   {onBack&&<button type="button" className="wf-back" onClick={onBack}><ArrowLeft size={16} aria-hidden/>{t('Back')}</button>}
   <div className="wf-club-head">
    <div>
     <h1 className="wf-step-title">{t('Which club do you support?')}</h1>
     <p className="wf-step-lead">{t('Pick your club and the site opens on it every time you come back. You can change it any time at the top of the page.')}</p>
     {signedIn&&name&&<p className="wf-signed"><Check size={15} aria-hidden/>{t('Signed in as {name}',{name})}</p>}
    </div>
    <button type="button" className="wf-skip" onClick={()=>{if(!picked){setPicked('none');void onDone(null)}}}>{t('Skip, I’ll pick later')}</button>
   </div>
   {pickedClub?<p className="wf-opening" role="status">{t('Opening {club}…',{club:teamName(pickedClub.name)})}</p>:signedIn&&!accountLoaded?<p className="wf-opening" role="status">{t('Loading…')}</p>:null}
   <section className="wf-picker" aria-label={t('Choose a club')}>
    <div className="wf-tools">
     <label className="wf-search"><Search size={17} aria-hidden/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Search a club in English or Thai')} aria-label={t('Search a club in English or Thai')}/>
      {query&&<button type="button" onClick={()=>setQuery('')} aria-label={t('Clear')}><X size={15} aria-hidden/></button>}</label>
     {!q&&<div className="wf-leagues" role="group" aria-label={t('League')}>{leagues.map(l=><button type="button" key={l} aria-pressed={league===l} onClick={()=>setLeague(l)}><Trophy size={14} aria-hidden/>{t(l)}</button>)}</div>}
    </div>
    {shown.map(g=><div key={g.key} className="wf-club-group">
     {heading(g)&&<h2>{heading(g)}</h2>}
     <ul className="wf-clubs">{g.clubs.map(c=><li key={c.id}><button type="button" onClick={()=>pick(c.id)} aria-busy={picked===c.id} disabled={!!picked}>
      <ClubCrest name={c.name}/><span>{teamName(c.name)}</span></button></li>)}</ul>
    </div>)}
    {!shown.length&&<p className="wf-empty">{t('No club matches “{q}”',{q:query})}</p>}
   </section>
  </main>
  <Foot/>
 </div>;
}

function GoogleMark(){
 return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>;
}
