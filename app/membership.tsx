"use client";
/* Membership on the pages (application/membership.ts; owner, 9 Nov 2026, dev only). With MEMBERSHIP off the layout
   does not mark the page and nothing here fetches or renders anything: the site is exactly as before.
   - MemberGate: in place of a members-only view (application/member-premium.mjs), a card to start the free trial
     (Google sign-in) or choose a pass. While a trial runs it sends the beats that count its time.
   - MemberChip: the state in the club bar (trial left, pass until, sign in). */
import {useEffect,useState,useSyncExternalStore,type ReactNode} from 'react';
import {Lock,LogIn,Timer,BadgeCheck,Sparkles,ChevronRight} from 'lucide-react';
import {premiumFeature,PREMIUM_FEATURES,FREE_FEATURES} from '@/application/member-premium.mjs';
import {BEAT_MS,mayOpen,type MemberStatus} from '@/application/membership';
import {useI18n} from './i18n';

// ---- One status for the whole tab ----
let status:MemberStatus|null=null,received=0,loading:Promise<void>|null=null;
const listeners=new Set<()=>void>();
const subscribe=(l:()=>void)=>{listeners.add(l);return()=>{listeners.delete(l)}};
export function setMemberStatus(s:MemberStatus){status=s;received=Date.now();listeners.forEach(l=>l())}
/** The layout marks the page when MEMBERSHIP is on for this host. */
export const membershipOnPage=()=>typeof document!=='undefined'&&document.documentElement.dataset.membership==='on';
const OPEN:MemberStatus={enabled:false,mode:'off',state:'off',signIn:false,testSignIn:false,mockPayments:false,email:null,name:null,trial:{limit:0,used:0,left:0},paidUntil:null,plan:null,vip:null,plans:[],now:0};
export function loadMemberStatus(force=false):Promise<void>{
 if(!membershipOnPage())return Promise.resolve();
 if(loading&&!force)return loading;
 // Read a minute ago: the same answer (public launch, 23 Nov 2026: three parts of a page each asked again on load).
 if(!force&&status&&Date.now()-received<60_000)return Promise.resolve();
 // If the status cannot be read, the pages stay open rather than locking everyone out.
 loading=fetch('/api/member/me',{cache:'no-store'}).then(r=>r.ok?r.json():null).then((s:MemberStatus|null)=>setMemberStatus(s??OPEN)).catch(()=>setMemberStatus(OPEN)).finally(()=>{loading=null});
 return loading;
}
export const useMemberStatus=()=>useSyncExternalStore(subscribe,()=>status,()=>null);
async function sendBeat(){
 try{const r=await fetch('/api/member/beat',{method:'POST',headers:{'content-type':'application/json'},body:'{}',keepalive:true});if(r.ok)setMemberStatus(await r.json())}catch{/* the next beat tries again */}
}

/** Every page change of this tab, including pushState from a view (checked a few times a second as well). */
function useHref(){
 const [href,setHref]=useState('');
 useEffect(()=>{const read=()=>setHref(location.pathname+location.search+location.hash);read();const id=setInterval(read,400);
  for(const e of ['popstate','hashchange','gm-navigation'])addEventListener(e,read);
  return()=>{clearInterval(id);for(const e of ['popstate','hashchange','gm-navigation'])removeEventListener(e,read)}},[]);
 return href;
}
function useVisible(){
 const [visible,setVisible]=useState(true);
 useEffect(()=>{const read=()=>setVisible(document.visibilityState==='visible');read();document.addEventListener('visibilitychange',read);return()=>document.removeEventListener('visibilitychange',read)},[]);
 return visible;
}
/** Seconds of trial left now: the server's figure counted down locally while the clock is running. */
export function useTrialLeft(st:MemberStatus|null,running:boolean){
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{if(!running)return;const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[running]);
 if(!st)return 0;
 return running?Math.max(0,st.trial.left-Math.floor(Math.max(0,now-received)/1000)):st.trial.left;
}

/** The trial clock runs while a members-only view is open in a visible tab. */
let clockRunning=false;
function useTrialBeats(st:MemberStatus|null,feature:string|null){
 const visible=useVisible();
 const active=!!st&&st.enabled&&st.mode==='paid'&&st.state==='trial'&&!!feature&&visible;
 useEffect(()=>{if(!active)return;clockRunning=true;void sendBeat();const id=setInterval(sendBeat,BEAT_MS);
  // Leaving the view (or hiding the tab) counts the last stretch.
  return()=>{clockRunning=false;clearInterval(id);void sendBeat()}},[active]);
 const left=st?.trial.left??0;
 // At the end of the trial, ask the server straight away rather than at the next beat.
 useEffect(()=>{if(!active)return;const id=setTimeout(sendBeat,left*1000+1500);return()=>clearTimeout(id)},[active,left]);
 return active;
}

export function MemberGate({children}:{children:ReactNode}){
 const st=useMemberStatus(),href=useHref();
 const feature=href?premiumFeature(href):null;
 useEffect(()=>{void loadMemberStatus()},[]);
 // The layout hid a members-only page before it painted; once the status is known the page or the card shows.
 useEffect(()=>{if(st)document.documentElement.removeAttribute('data-member-hide')},[st]);
 useTrialBeats(st,feature);
 if(!st||!st.enabled||st.mode!=='paid'||!feature||mayOpen(st.state))return <>{children}</>;
 return <LockCard feature={feature} st={st} href={href}/>;
}

const minutes=(s:number)=>Math.ceil(s/60);
const clock=(s:number)=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
export const memberHref=(next:string)=>`/member?next=${encodeURIComponent(next)}`;

function LockCard({feature,st,href}:{feature:string;st:MemberStatus;href:string}){
 const {t}=useI18n();
 const f=PREMIUM_FEATURES.find(x=>x.key===feature)!;
 const guest=st.state==='guest';
 return <section className="mbr-lock" aria-labelledby="mbr-lock-title"><div className="mbr-lock-card">
  <span className="mbr-lock-icon" aria-hidden><Lock size={22}/></span>
  <p className="mbr-kicker">{t('Members only')}</p>
  <h1 id="mbr-lock-title">{t(f.label)}</h1>
  <p className="mbr-note">{t(f.note)}</p>
  {guest?<>
   <p className="mbr-lead">{t('Try every members-only view free for {m} minutes. Sign in with your Google account to start.',{m:minutes(st.trial.limit)})}</p>
   <SignIn st={st} next={href}/>
  </>:<>
   <p className="mbr-lead">{t('Your free trial has ended. Choose a pass to keep using the members-only views.')}</p>
   <div className="mbr-lock-plans">{st.plans.map(p=><a key={p.id} className="mbr-plan-mini" href={memberHref(href)+'&plan='+p.id}><b>{t('{d} days',{d:p.days})}</b><span>{t('{p} baht',{p:p.price})}</span><ChevronRight size={16} aria-hidden/></a>)}</div>
  </>}
  <p className="mbr-free"><b>{t('Always free')}</b> {FREE_FEATURES.map(x=>t(x)).join(' · ')}</p>
  <a className="mbr-more" href={memberHref(href)}>{t('About membership and passes')}</a>
 </div></section>;
}

/** Google sign-in (or, on a laptop, the test sign-in by email). */
export function SignIn({st,next}:{st:MemberStatus;next:string}){
 const {t}=useI18n();
 const [email,setEmail]=useState(''),[busy,setBusy]=useState(false),[problem,setProblem]=useState(false);
 const test=async(e:React.FormEvent)=>{e.preventDefault();if(busy)return;setBusy(true);setProblem(false);
  const r=await fetch('/api/member/test-login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email})}).catch(()=>null);
  setBusy(false);if(!r?.ok){setProblem(true);return}await loadMemberStatus(true)};
 return <div className="mbr-signin">
  {st.signIn?<a className="mbr-google" href={`/api/member/google?next=${encodeURIComponent(next||'/home')}`}><GoogleMark/>{t('Sign in with Google')}</a>
   :!st.testSignIn&&<p className="mbr-setup">{t('Sign-in is not set up on this site yet: the owner adds the Google sign-in keys on the host.')}</p>}
  {st.testSignIn&&<form className="mbr-test" onSubmit={e=>void test(e)}>
   <label><span>{t('Laptop test sign-in (no Google)')}</span><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="test@gmail.com" autoComplete="off"/></label>
   <button type="submit" disabled={busy}><LogIn size={15} aria-hidden/>{t('Sign in')}</button>
   {problem&&<small role="alert">{t("Couldn't sign in. Try again.")}</small>}
  </form>}
 </div>;
}
function GoogleMark(){
 return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>;
}

/** The state in the club bar: free use, pass until, trial left, or the way in. */
export function MemberChip({compact=false}:{compact?:boolean}){
 const {t,locale}=useI18n();
 const st=useMemberStatus();
 useEffect(()=>{void loadMemberStatus()},[]);
 const left=useTrialLeft(st,clockRunning&&st?.state==='trial');
 // Free mode has its own chip (member-account.tsx AccountChip).
 if(!st||!st.enabled||st.mode!=='paid')return null;
 const day=(ms:number)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',timeZone:'Asia/Bangkok'}).format(ms);
 const here=typeof location!=='undefined'?location.pathname+location.search+location.hash:'/home';
 const chip=(icon:ReactNode,text:string,title:string,kind:string)=><a className={'mbr-chip'+(compact?' mbr-chip-compact':'')} data-kind={kind} href={memberHref(here)} title={title}>{icon}<span>{text}</span></a>;
 switch(st.state){
  case 'vip':return chip(<BadgeCheck size={15} aria-hidden/>,t('Full access'),st.vip?.kind==='owner'?t('Owner: everything is open'):t('Personal link: everything is open'),'vip');
  case 'member':return chip(<BadgeCheck size={15} aria-hidden/>,compact?day(st.paidUntil!):t('Member until {d}',{d:day(st.paidUntil!)}),t('Your pass is active'),'member');
  case 'trial':return chip(<Timer size={15} aria-hidden/>,clockRunning?t('Trial {c}',{c:clock(left)}):t('Trial · {m} min left',{m:minutes(left)}),t('Free trial time left on the members-only views'),'trial');
  case 'expired':return chip(<Sparkles size={15} aria-hidden/>,t('Choose a pass'),t('Your free trial has ended'),'expired');
  default:return chip(<LogIn size={15} aria-hidden/>,compact?t('Try free'):t('Try free for {m} min',{m:minutes(st.trial.limit)}),t('Sign in with Google to start the free trial'),'guest');
 }
}
