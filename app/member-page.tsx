"use client";
// Membership page (/member; 9 Nov 2026, dev only): who is signed in, the free trial, the passes and what they open.
// ?next= is the page to go back to; ?plan= marks a pass picked on a lock card; ?signin= explains a failed sign-in.
import {useEffect,useState} from 'react';
import {Lock,Check,ArrowLeft} from 'lucide-react';
import {PREMIUM_FEATURES,FREE_FEATURES} from '@/application/member-premium.mjs';
import type {MemberStatus,Payment} from '@/application/membership';
import {loadMemberStatus,setMemberStatus,useMemberStatus,useTrialLeft,SignIn,membershipOnPage} from './membership';
import {AccountPage} from './member-account';
import {useI18n} from './i18n';
import './membership.css';

const SIGNIN_PROBLEM:Record<string,string>={
 off:'Membership is not switched on for this site.',
 setup:'Sign-in is not set up on this site yet: the owner adds the Google sign-in keys on the host.',
 cancelled:'Sign-in was cancelled.',
 expired:'The sign-in took too long or was opened twice. Please try again.',
 google:'Google did not confirm the sign-in. Please try again.',
 store:"Couldn't save your account just now. Please try again in a moment.",
};

export function MemberRoute(){
 const {t,locale}=useI18n();
 const st=useMemberStatus();
 const [q,setQ]=useState<URLSearchParams|null>(null);
 const [busy,setBusy]=useState<string|null>(null),[bought,setBought]=useState<Payment|null>(null),[problem,setProblem]=useState<string|null>(null);
 const [onPage,setOnPage]=useState(true);
 useEffect(()=>{setQ(new URLSearchParams(location.search));setOnPage(membershipOnPage());void loadMemberStatus(true)},[]);
 const left=useTrialLeft(st,false);
 const next=q?.get('next')??null,safe=next&&next.startsWith('/')&&!next.startsWith('//')?next:null;
 const picked=q?.get('plan')??null,signin=q?.get('signin')??null;
 const when=(ms:number,time=false)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',year:'numeric',...(time?{hour:'2-digit',minute:'2-digit',hour12:false}:{}),timeZone:'Asia/Bangkok'}).format(ms);

 const buy=async(plan:string)=>{
  if(busy)return;setBusy(plan);setProblem(null);
  const r=await fetch('/api/member/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plan})}).catch(()=>null);
  const data=r?await r.json().catch(()=>null) as {ok?:boolean;payment?:Payment;status?:MemberStatus;error?:string}|null:null;
  setBusy(null);
  if(!r?.ok||!data?.ok||!data.status){setProblem(data?.error==='signin'?t('Sign in first, then choose a pass.'):t("Couldn't complete the payment. Try again in a moment."));return}
  setMemberStatus(data.status);setBought(data.payment??null);
 };
 const signOut=async()=>{await fetch('/api/member/logout',{method:'POST'}).catch(()=>null);await loadMemberStatus(true)};

 const head=<header><h1>{t('Membership')}</h1><p>{t('The free views stay free. A pass opens the members-only views: opposition reports, match briefs, matchday mode, player comparison, the U-21 league and coaches.')}</p></header>;
 if(!onPage||(st&&!st.enabled))return <div className="mbr-page">{head}<p className="mbr-flash">{t('Membership is not switched on for this site.')}</p></div>;
 if(!st)return <div className="mbr-page">{head}<p className="mbr-note">{t('Loading…')}</p></div>;
 // Free mode (launch, 1 Dec 2026): the account page; no trial and no passes.
 if(st.mode==='free')return <AccountPage st={st} next={safe} problem={signin&&SIGNIN_PROBLEM[signin]?t(SIGNIN_PROBLEM[signin]):null}/>;

 const stateLine:Record<string,string>={vip:st.vip?.kind==='owner'?t('Owner: everything is open'):t('Personal link: everything is open'),member:t('Pass active until {d}',{d:st.paidUntil?when(st.paidUntil,true):'—'}),trial:t('Free trial: {m} min left',{m:Math.ceil(left/60)}),expired:t('Free trial used'),guest:t('Not signed in')};
 const usedPct=st.trial.limit?Math.min(100,Math.round(st.trial.used/st.trial.limit*100)):0;
 const signedIn=!!st.email;
 return <div className="mbr-page">
  {safe&&<a className="to-back" href={safe}><ArrowLeft size={16} aria-hidden/>{t('Back')}</a>}
  {head}
  {signin&&SIGNIN_PROBLEM[signin]&&<p className="mbr-flash" role="alert">{t(SIGNIN_PROBLEM[signin])}</p>}
  {bought&&<p className="mbr-flash" data-ok role="status">{t('Pass active until {d}.',{d:when(bought.until,true)})} {safe&&<a href={safe}>{t('Continue where you were')}</a>}</p>}
  {problem&&<p className="mbr-flash" role="alert">{problem}</p>}
  <div className="mbr-grid">
   <section className="mbr-card mbr-account" aria-labelledby="mbr-acc"><h2 id="mbr-acc">{t('Your account')}</h2>
    {signedIn?<dl>
     <dt>{t('Signed in as')}</dt><dd>{st.email}</dd>
     <dt>{t('Status')}</dt><dd>{stateLine[st.state]}</dd>
     <dt>{t('Free trial')}</dt><dd><div className="mbr-bar" aria-hidden><i style={{width:usedPct+'%'}}/></div>{t('{u} of {l} min used',{u:Math.floor(st.trial.used/60),l:Math.round(st.trial.limit/60)})}</dd>
    </dl>:st.state==='vip'?<p className="mbr-note">{stateLine.vip}</p>:<>
     <p className="mbr-lead">{t('Try every members-only view free for {m} minutes. Sign in with your Google account to start.',{m:Math.round(st.trial.limit/60)})}</p>
     <SignIn st={st} next={safe??'/member'}/>
    </>}
    {signedIn&&<button type="button" className="mbr-out" onClick={()=>void signOut()}>{t('Sign out')}</button>}
    <p className="mbr-test-note">{t('The trial clock runs only while a members-only view is open on screen.')}</p>
   </section>
   <section className="mbr-card" aria-labelledby="mbr-plans"><h2 id="mbr-plans">{t('Passes')}</h2>
    <div className="mbr-plans">{st.plans.map(p=><article key={p.id} className="mbr-plan" data-picked={picked===p.id?'':undefined}>
     <h3>{t('{d} days',{d:p.days})}</h3>
     <p className="mbr-price">{p.price}<small>{t('baht')}</small></p>
     <p>{t('About {x} baht a day',{x:(p.price/p.days).toFixed(1)})}</p>
     <button type="button" className="mbr-buy" disabled={!signedIn||!!busy||!st.mockPayments} onClick={()=>void buy(p.id)}>{busy===p.id?t('Working…'):st.mockPayments?t('Buy (test payment)'):t('Buy')}</button>
    </article>)}</div>
    {!signedIn&&st.state!=='vip'&&<p className="mbr-test-note">{t('Sign in first, then choose a pass.')}</p>}
    <p className="mbr-test-note">{st.mockPayments?t('Test site: no money is taken. A test payment gives the pass at once. Real payments (PromptPay) come later.'):t('Payments are not open yet.')}</p>
    <p className="mbr-test-note">{t('A pass does not renew by itself. A new pass starts when the current one ends.')}</p>
    {bought===null&&<PassHistory st={st} when={when}/>}
   </section>
  </div>
  <div className="mbr-lists">
   <section className="mbr-card"><h2>{t('Members only')}</h2><ul>{PREMIUM_FEATURES.map(f=><li key={f.key}><Lock size={15} aria-hidden/><span><b>{t(f.label)}</b><small>{t(f.note)}</small></span></li>)}</ul></section>
   <section className="mbr-card"><h2>{t('Always free')}</h2><ul>{FREE_FEATURES.map(f=><li key={f}><Check size={15} aria-hidden/><span>{t(f)}</span></li>)}</ul></section>
  </div>
 </div>;
}

function PassHistory({st,when}:{st:MemberStatus;when:(ms:number,time?:boolean)=>string}){
 const {t}=useI18n();
 if(st.state!=='member'||!st.paidUntil)return null;
 return <ul className="mbr-history"><li>{t('Current pass ends {d}',{d:when(st.paidUntil,true)})}</li></ul>;
}
