"use client";
/* First visit (owner, 27 Nov 2026, for the public launch on 1 Dec): someone who has never been here goes
   1. an introduction to the site, scrolled to the end → "Start"
   2. sign in with Google (the only way for now) or carry on without signing in
   3. pick their club
   4. the site, on that club.
   Anyone who has been here before goes straight to the site: the layout sends only a browser with no trace of an
   earlier visit from / or /home to /welcome (app/layout.tsx), and shared links (a dream team, a match report…) open on
   their own page. Step 2 is left out while Google sign-in is not switched on for the host; someone who signs in and
   already has a club on their account skips step 3. */
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowDown,ArrowLeft,ArrowRight,CalendarDays,Check,Clapperboard,FileSearch,Globe,House,Languages,LogIn,MessageSquare,Presentation,RefreshCw,School,Search,Shield,Star,Trophy,UsersRound,X,Heart,MousePointerClick} from 'lucide-react';
import {TEAMS_MAX} from '@/application/member-data';
import {crestPackPending,setCrestPack} from '@/application/club-crests';
import {clubGroups,regionName} from './public-football-context';
import {publicClubs} from '@/application/public-football-context';
import {ClubCrest} from './club-crest';
import {LanguageToggle,LocaleProvider,useI18n} from './i18n';
import {UsageTracker} from './usage-tracker';
import {changeMemberData,useMemberData} from './member-account';

type Step='intro'|'start'|'club';
/** Kept in this browser once the visitor has been through (or out of) the welcome: the layout never sends them here again. */
export const ONBOARDED='gm-onboarded';
const SEASON='2026/27';
const norm=(s:string)=>s.toLowerCase().replace(/[\s.'’()-]/g,'');
const readStep=():Step=>{const s=new URLSearchParams(location.search).get('step');return s==='start'||s==='club'?s:'intro'};
function remember(){try{localStorage.setItem(ONBOARDED,'1');localStorage.setItem('gm-club-asked','1')}catch{/* private window */}}

// Small crests from the one crest file (the same file the site uses), not one request per club.
let packing=false;
function loadCrests(){
 if(packing)return;packing=true;crestPackPending();
 fetch('/assets/crest-pack.json').then(r=>r.ok?r.json() as Promise<Record<string,string>>:null).then(p=>setCrestPack(p)).catch(()=>setCrestPack(null));
}

export function WelcomeFlow(){
 return <LocaleProvider><UsageTracker/><Flow/></LocaleProvider>;
}

function Flow(){
 const [step,setStep]=useState<Step|null>(null);
 const {status,free,signedIn,data}=useMemberData();
 const canSignIn=!!status&&free&&!!status.signIn;
 useEffect(()=>{const on=()=>{setStep(readStep());window.scrollTo(0,0)};on();addEventListener('popstate',on);return()=>removeEventListener('popstate',on)},[]);
 const go=(next:Step,replace=false)=>{
  const u=new URL(location.href);if(next==='intro')u.searchParams.delete('step');else u.searchParams.set('step',next);
  if(replace)history.replaceState(null,'',u);else history.pushState(null,'',u);
  setStep(next);window.scrollTo(0,0);dispatchEvent(new Event('gm-navigation'));
 };
 const finish=async(clubId:string|null)=>{
  remember();
  if(clubId&&signedIn&&data?.club!==clubId)await Promise.race([changeMemberData({action:'club',club:clubId}),new Promise(r=>setTimeout(r,4000))]);
  location.assign(clubId?`/home?mainClub=${encodeURIComponent(clubId)}`:'/home');
 };
 if(!step)return <div className="wf"/>;
 if(step==='intro')return <Intro onStart={()=>go(signedIn?'club':'start')}/>;
 if(step==='start')return <Start ready={!!status} canSignIn={canSignIn} signedIn={signedIn} onBack={()=>history.back()} onSkip={()=>go('club',true)} onGuest={()=>go('club')}/>;
 return <ClubStep signedIn={signedIn} name={status?.name||status?.email||null} accountClub={signedIn?data?.club??null:null} accountLoaded={!signedIn||!!data} showSignIn={canSignIn} onBack={()=>history.back()} onDone={finish}/>;
}

function Bar({children}:{children?:React.ReactNode}){
 return <header className="wf-bar"><div className="wf-bar-in">
  <span className="wf-brand"><span className="wf-mark" aria-hidden>GM</span><span>PROJECT GM</span></span>
  <span className="wf-bar-tools">{children}<LanguageToggle/></span>
 </div></header>;
}

function Progress({at,withSignIn}:{at:number;withSignIn:boolean}){
 const {t}=useI18n();
 const steps=withSignIn?[t('Intro'),t('Sign in'),t('Pick a club')]:[t('Intro'),t('Pick a club')];
 return <ol className="wf-progress" aria-label={t('Steps')}>{steps.map((s,i)=><li key={s} data-state={i+1<at?'done':i+1===at?'now':'next'} aria-current={i+1===at?'step':undefined}>
  <span className="wf-progress-dot">{i+1<at?<Check size={14} aria-hidden/>:i+1}</span><span>{s}</span></li>)}</ol>;
}

// ---- 1. The introduction ----
function Intro({onStart}:{onStart:()=>void}){
 const {t}=useI18n();
 const groups=[
  {n:'01',title:t('Follow your club'),items:[
   {icon:House,title:t('Home page'),text:t('Your club’s next match, league position, recent form and the talking points before the game, on one page.')},
   {icon:UsersRound,title:t('Team'),text:t('The squad, each player’s stats and where they have played.')},
   {icon:CalendarDays,title:t('Fixtures, results and tables'),text:t('Fixtures, results, tables and stats for every league, cups included.')}]},
  {n:'02',title:t('Analyse before the match'),items:[
   {icon:FileSearch,title:t('Opposition report'),text:t('Form, the latest starting XI and where their goals come from, before you meet them.')},
   {icon:Clapperboard,title:t('Goal clips'),text:t('Goals from the official highlights, with how each one was made.')},
   {icon:Presentation,title:t('Tactics board'),text:t('Set up your XI, draw the plan, build a training drill and save it as a picture.')}]},
  {n:'03',title:t('Enjoy Thai football'),items:[
   {icon:Star,title:t('Dream team'),text:t('Pick your XI from this season’s players and share the picture with friends.')},
   {icon:School,title:'บอล 7 สี',text:t('The Channel 7 schools competition round by round, the road to the final, and former players now in the Thai League.')},
   {icon:Globe,title:t('Thai clubs in Asia'),text:t('Fixtures, results and tables of Thai clubs in the ACL Elite, ACL Two and Shopee Cup.')}]},
 ];
 const tips=[
  {icon:MousePointerClick,title:t('Pick your club once'),text:t('The site opens on it every time you come back.')},
  {icon:RefreshCw,title:t('Switch club any time'),text:t('From the menu at the top of every page.')},
  {icon:Languages,title:t('Thai or English'),text:t('Switch language at the top right.')},
  {icon:MessageSquare,title:t('Tell us what to fix'),text:t('Press “Report a problem / suggest” on any page (on a phone it is under More).')},
 ];
 return <div className="wf wf-intro">
  <Bar><button type="button" className="wf-bar-start" onClick={onStart}>{t('Start')}<ArrowRight size={15} aria-hidden/></button></Bar>
  <section className="wf-hero">
   <div className="wf-hero-text">
    <p className="wf-eyebrow">{t('Free to use · Thai League 1–3 · Cups · U-21 · บอล 7 สี')}</p>
    <h1 className="wf-hero-title"><span>{t('Thai football data')}</span><span className="wf-gold">{t('ready to analyse')}</span></h1>
    <p className="wf-lead">{t('Results, tables, player stats, opposition reports and goal clips, from Thai League’s official match records, in one place.')}</p>
   </div>
   <Pitch/>
   <a className="wf-scroll" href="#wf-what"><span>{t('Scroll down to see how it works')}</span><ArrowDown size={18} aria-hidden/></a>
  </section>
  <section className="wf-section" id="wf-what" aria-labelledby="wf-what-h">
   <h2 id="wf-what-h" className="wf-h2">{t('What you can do here')}</h2>
   {groups.map(g=><div key={g.n} className="wf-group">
    <div className="wf-group-head"><span className="wf-group-n">{g.n}</span><h3>{g.title}</h3></div>
    <ul className="wf-cards">{g.items.map(it=><li key={it.title} className="wf-card">
     <span className="wf-card-icon"><it.icon size={20} aria-hidden/></span><h4>{it.title}</h4><p>{it.text}</p></li>)}</ul>
   </div>)}
  </section>
  <section className="wf-section" aria-labelledby="wf-how-h">
   <h2 id="wf-how-h" className="wf-h2">{t('Getting around')}</h2>
   <ol className="wf-tips">{tips.map((x,i)=><li key={x.title} className="wf-tip"><span className="wf-tip-n">{i+1}</span><div><h4><x.icon size={16} aria-hidden/>{x.title}</h4><p>{x.text}</p></div></li>)}</ol>
  </section>
  <section className="wf-section" aria-labelledby="wf-src-h">
   <div className="wf-source"><Shield size={22} aria-hidden/><div><h2 id="wf-src-h">{t('Where the data comes from')}</h2>
    <p>{t('Thai League’s official match records, updated automatically every day. Goal clips are the official highlights. Project GM is made by WingZab and is not an official site of any league or club.')}</p></div></div>
  </section>
  <section className="wf-cta" aria-labelledby="wf-cta-h">
   <h2 id="wf-cta-h">{t('Ready? Let’s go')}</h2>
   <p>{t('Free to use, no sign-up needed.')}</p>
   <button type="button" className="wf-primary" onClick={onStart}>{t('Start')}<ArrowRight size={20} aria-hidden/></button>
  </section>
  <Foot/>
 </div>;
}

function Foot(){
 const {t}=useI18n();
 return <footer className="wf-foot"><span>© 2026 Project GM · {t('by WingZab · not an official site')}</span>
  <a href="/privacy">{t('Privacy policy')}</a><a href="/terms">{t('Terms of use')}</a></footer>;
}

/** A tactics-board drawing: decoration only, no players or data. */
function Pitch(){
 return <svg className="wf-pitch" viewBox="0 0 300 420" aria-hidden focusable="false">
  <g fill="none" stroke="currentColor" strokeWidth="2">
   <rect x="10" y="10" width="280" height="400" rx="10"/><line x1="10" y1="210" x2="290" y2="210"/><circle cx="150" cy="210" r="42"/>
   <rect x="80" y="10" width="140" height="62"/><rect x="115" y="10" width="70" height="24"/><rect x="80" y="348" width="140" height="62"/><rect x="115" y="386" width="70" height="24"/>
  </g>
  <g className="wf-pitch-run" fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9">
   <path d="M70 330 C 60 270, 90 240, 120 200"/><path d="M230 300 C 250 240, 220 170, 180 130"/>
  </g>
  <g className="wf-pitch-dot"><circle cx="70" cy="330" r="9"/><circle cx="150" cy="290" r="9"/><circle cx="230" cy="300" r="9"/><circle cx="120" cy="200" r="9"/><circle cx="180" cy="130" r="9"/></g>
  <path className="wf-pitch-arrow" d="M174 120 l12 6 -10 9" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
 </svg>;
}

// ---- 2. Sign in, or carry on without ----
function Start({ready,canSignIn,signedIn,onBack,onSkip,onGuest}:{ready:boolean;canSignIn:boolean;signedIn:boolean;onBack:()=>void;onSkip:()=>void;onGuest:()=>void}){
 const {t}=useI18n();
 // No Google sign-in on this host (or already signed in): straight on to the club.
 useEffect(()=>{if(ready&&(!canSignIn||signedIn))onSkip()},[ready,canSignIn,signedIn]);// eslint-disable-line react-hooks/exhaustive-deps
 return <div className="wf wf-steps">
  <Bar/>
  <main className="wf-step">
   <Progress at={2} withSignIn/>
   <button type="button" className="wf-back" onClick={onBack}><ArrowLeft size={16} aria-hidden/>{t('Back')}</button>
   <h1 className="wf-step-title">{t('How would you like to start?')}</h1>
   <p className="wf-step-lead">{t('Every page is free either way. Signing in only keeps your things on any device.')}</p>
   <div className="wf-choices">
    <section className="wf-choice" aria-labelledby="wf-in">
     <h2 id="wf-in"><LogIn size={18} aria-hidden/>{t('Sign in')}</h2>
     <ul className="wf-gets">
      <li><UsersRound size={16} aria-hidden/><span>{t('Save up to {n} dream teams and open them on any device',{n:TEAMS_MAX})}</span></li>
      <li><Heart size={16} aria-hidden/><span>{t('Pick your club: the site opens on it')}</span></li>
      <li><School size={16} aria-hidden/><span>{t('Follow schools in บอล 7 สี')}</span></li>
     </ul>
     <a className={'wf-google'+(ready&&canSignIn?'':' is-off')} aria-disabled={!(ready&&canSignIn)} href={ready&&canSignIn?`/api/member/google?next=${encodeURIComponent('/welcome?step=club')}`:undefined}><GoogleMark/>{t('Sign in with Google')}</a>
     <p className="wf-small">{t('For now, sign-in is with Google only.')} {t('We keep only your email and name from Google, and what you save here. No password.')} <a href="/privacy">{t('Privacy policy')}</a></p>
    </section>
    <section className="wf-choice" aria-labelledby="wf-guest">
     <h2 id="wf-guest"><ArrowRight size={18} aria-hidden/>{t('Use it without signing in')}</h2>
     <p className="wf-choice-text">{t('Every page works the same. You can sign in later from the top of any page.')}</p>
     <button type="button" className="wf-secondary" onClick={onGuest}>{t('Continue without signing in')}<ArrowRight size={17} aria-hidden/></button>
    </section>
   </div>
  </main>
  <Foot/>
 </div>;
}

// ---- 3. The club ----
function ClubStep({signedIn,name,accountClub,accountLoaded,showSignIn,onBack,onDone}:{signedIn:boolean;name:string|null;accountClub:string|null;accountLoaded:boolean;showSignIn:boolean;onBack:()=>void;onDone:(club:string|null)=>Promise<void>}){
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
  <Bar/>
  <main className="wf-step wf-step-wide">
   <Progress at={showSignIn?3:2} withSignIn={showSignIn}/>
   <button type="button" className="wf-back" onClick={onBack}><ArrowLeft size={16} aria-hidden/>{t('Back')}</button>
   <div className="wf-club-head">
    <div>
     <h1 className="wf-step-title">{t('Which club do you support?')}</h1>
     <p className="wf-step-lead">{t('Pick your club and the site opens on it every time you come back. You can change it any time at the top of the page.')}</p>
     {signedIn&&name&&<p className="wf-signed"><Check size={15} aria-hidden/>{t('Signed in as {name}',{name})} · {t('Your club is kept on your account too.')}</p>}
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
