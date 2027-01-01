"use client";
/**
 * "หาทีม" and "นักเตะหาทีม" (owner, 16 Dec 2026; spec claude/player-profiles-spec-2026-12-16.md, design canvas
 * "Project GM · หาทีม / นักเตะหาทีม"). /find-team: a footballer signs in with Google, says who they are (an official
 * Thai League player found by name, or a profile of their own) and leaves a profile that goes live at once.
 * /players-seeking: every live profile, filters, and one profile (?p=) with the official figures of this season and
 * the contact details for a signed-in visitor. Under-18s go through a parent or club. Official figures only.
 */
import {useEffect,useMemo,useState,useSyncExternalStore,type FormEvent,type ReactNode} from 'react';
import {AlertTriangle,BadgeCheck,Check,ChevronLeft,Copy,Film,Flag,LogIn,Search,SlidersHorizontal,UserRound,X} from 'lucide-react';
import {contactHref} from '@/application/contact-links';
import {SPORTS,type CareerEntry} from '@/application/players-network';
import {careerForForm,type ExtraCareer} from '@/application/players-network-extras';
import {dataVersion,onSeasonData,seasonData} from '@/application/football-store';
import {searchRows,type SearchRow} from '@/application/player-search';
import {bangkokToday} from '@/application/matchday-fixture-state.mjs';
import {MINOR_PRIVACY,ADULT_AGE,MAX_AGE,MIN_AGE,shortName,CONTACT_KINDS,CONTRACTS,FEET,LEAGUES,POSITIONS,REGIONS,ageOn,emptyInput,type ContactKind,type LeagueWish,type PositionGroup,type Region,type SeekInput,type SeekProfile,type SeekPublic} from '@/application/seeking';
import {loadMemberStatus,useMemberStatus,membershipOnPage} from './membership';
import {PlayerLink} from './app-links';
import {useI18n} from './i18n';
import {JoinCard} from './network-join';
import {ProvinceSelect} from './network-area';
import {CareerFields,CareerList} from './network-career';
import {AskParent} from './network-ask';

const POS_LABEL:Record<PositionGroup,string>={GK:'Goalkeeper',DF:'Defender',MF:'Midfielder',FW:'Forward'};
const LEAGUE_LABEL:Record<LeagueWish,string>={T1:'Thai League 1',T2:'Thai League 2',T3:'Thai League 3',abroad:'Abroad',futsal:'Futsal',amateur:'Amateur',youth:'Youth / academy',veterans:'Veterans (35+)'};
const REGION_LABEL:Record<Region,string>={BKK:'Bangkok and nearby',CENTRAL:'Central',EAST:'East',NORTH:'North',NORTHEAST:'Northeast',SOUTH:'South',WEST:'West'};
const CONTRACT_LABEL:Record<SeekInput['contract'],string>={free:'Out of contract',until:'Under contract',wants:'Wants a move'};
const FOOT_LABEL:Record<NonNullable<SeekInput['foot']>,string>={right:'Right',left:'Left',both:'Both'};
const CONTACT_LABEL:Record<ContactKind,string>={phone:'Phone',line:'LINE ID',facebook:'Facebook',instagram:'Instagram',email:'Email',agent:'Agent'};
const ERROR_TEXT:Record<string,string>={name:'Please enter your name.',dob:'Please enter your date of birth.',position:'Please choose a position.',
 contact:'Please fill in and show at least one way to contact you.',guardian:'Under 18: a parent or club contact and their consent are needed.',
 consent:'Please tick the consent box.',size:'Too much text. Please shorten it.',banned:'This account can no longer leave a profile.',removed:'This profile was removed by Project GM.',
 busy:'Too many changes at once. Try again in a minute.',signin:'Please sign in with Google first.',off:'Sign-in is not available on this site at the moment.',store:"Couldn't save. Try again in a moment."};
const fmtDay=(d:string|null,locale:string)=>d?new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):'';
const norm=(s:string)=>s.toLowerCase().replace(/\s+/g,' ').trim();
const onAddress=(cb:()=>void)=>{window.addEventListener('popstate',cb);window.addEventListener('gm-navigation',cb);return()=>{window.removeEventListener('popstate',cb);window.removeEventListener('gm-navigation',cb)}};
const useParam=(name:string)=>useSyncExternalStore(onAddress,()=>new URLSearchParams(window.location.search).get(name),()=>null);
const go=(href:string)=>{window.history.pushState(null,'',href);window.dispatchEvent(new PopStateEvent('popstate'));window.scrollTo(0,0)};

/** This season's official rows (every Thai League 1–3 squad), by official person id. */
function useSeasonRows(){
 const version=useSyncExternalStore(onSeasonData,dataVersion,()=>0);
 const today=bangkokToday();
 return useMemo(()=>{const rows=searchRows(today);const byPerson=new Map<number,SearchRow>();
  for(const r of rows)if(r.player.providerPersonId!==null){const o=byPerson.get(r.player.providerPersonId);if(!o||(r.minutes??0)>(o.minutes??0))byPerson.set(r.player.providerPersonId,r)}
  return {rows,byPerson};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[version,today]);
}
const noChange=()=>()=>{};
function useSignedIn(){
 const st=useMemberStatus();
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 // Read after hydration: the server cannot see the mark, and a different first render is a React error (#418, QC 22 Dec 2026).
 const on=useSyncExternalStore(noChange,membershipOnPage,()=>null);
 return {st,ready:on===false||!!st,enabled:!!on&&!!st?.enabled,signedIn:!!st?.email,canSignIn:!!st?.signIn};
}
function GoogleButton({next,label}:{next:string;label:string}){
 return <a className="sk-google" href={`/api/member/google?next=${encodeURIComponent(next)}`}><LogIn size={18} aria-hidden/>{label}</a>;
}
function Warning(){const {t}=useI18n();
 return <p className="sk-warn"><AlertTriangle size={18} aria-hidden/><span>{t('Project GM never charges a trial or handling fee. If anyone asks a player for money, report the profile.')}</span></p>}
function Pills<T extends string>({label,values,picked,text,onToggle,many=true}:{label:string;values:readonly T[];picked:readonly T[];text:(v:T)=>string;onToggle:(v:T)=>void;many?:boolean}){
 return <fieldset className="sk-pills"><legend>{label}</legend><div>{values.map(v=><button type="button" key={v} aria-pressed={picked.includes(v)} onClick={()=>onToggle(v)}>{many&&picked.includes(v)?<Check size={14} aria-hidden/>:null}{text(v)}</button>)}</div></fieldset>;
}


const MONTHS_TH=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const MONTHS_EN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
/** Birth date as three plain pickers (day / month / year): a phone date picker makes going back 20 years slow. */
function DateParts({id,value,onChange,today,invalid=false}:{id:string;value:string;onChange:(v:string)=>void;today:string;invalid?:boolean}){
 const {t,locale}=useI18n();
 const [y0,m0,d0]=value?value.split('-'):['','',''];
 const [parts,setParts]=useState({y:y0,m:m0,d:d0});
 useEffect(()=>{if(value){const [y,m,d]=value.split('-');setParts({y,m,d})}},[value]);
 const top=Number(today.slice(0,4));const years:number[]=[];for(let y=top-MIN_AGE;y>=top-MAX_AGE-1;y--)years.push(y);
 const put=(k:'y'|'m'|'d',v:string)=>{const n={...parts,[k]:v};setParts(n);
  if(n.y&&n.m&&n.d){const last=new Date(Date.UTC(Number(n.y),Number(n.m),0)).getUTCDate();const d=String(Math.min(Number(n.d),last)).padStart(2,'0');onChange(`${n.y}-${n.m}-${d}`)}else onChange('')};
 const months=locale==='th'?MONTHS_TH:MONTHS_EN;
 return <div className={'sk-dateparts'+(invalid?' is-bad':'')} role="group" aria-label={t('Date of birth')}>
  <select id={id} aria-label={t('Day')} value={parts.d} onChange={e=>put('d',e.target.value)}><option value="">{t('Day')}</option>{Array.from({length:31},(_,i)=>String(i+1).padStart(2,'0')).map(d=><option key={d} value={d}>{Number(d)}</option>)}</select>
  <select aria-label={t('Month')} value={parts.m} onChange={e=>put('m',e.target.value)}><option value="">{t('Month')}</option>{months.map((m,i)=><option key={m} value={String(i+1).padStart(2,'0')}>{m}</option>)}</select>
  <select aria-label={t('Year')} value={parts.y} onChange={e=>put('y',e.target.value)}><option value="">{t('Year')}</option>{years.map(y=><option key={y} value={String(y)}>{locale==='th'?y+543:y}</option>)}</select>
 </div>;
}
/** A parent filling in for a child under 18 gives the guardian consent with the one consent box. */
function ready4send(input:SeekInput,today:string):SeekInput{
 const age=ageOn(input.dob,today);
 if(input.filledBy!=='parent'||age===null||age>=ADULT_AGE)return input;
 const g=input.guardian??{name:'',relation:'',contact:'',consent:false};
 return {...input,guardian:{...g,consent:input.consent}};
}
type Missing='name'|'dob'|'contact'|'guardian'|'consent';
const MISSING_AT:Record<Missing,string>={name:'sk-name',dob:'sk-dob2',contact:'sk-contacts',guardian:'sk-guardian',consent:'sk-consent'};
function missingOf(input:SeekInput,today:string):Missing[]{
 const out:Missing[]=[];const age=ageOn(input.dob,today);
 if(input.name.trim().length<2)out.push('name');
 if(age===null||age<MIN_AGE||age>MAX_AGE)out.push('dob');
 if(age!==null&&age<ADULT_AGE){const g=input.guardian;if(!g||g.name.trim().length<2||g.contact.trim().length<3||!g.consent)out.push('guardian')}
 else if(!CONTACT_KINDS.some(k=>input.contacts[k].show&&input.contacts[k].value.trim()))out.push('contact');
 if(!input.consent)out.push('consent');
 return out;
}

/** One list for the main position, grouped as people say it; the line as a whole stands for "anywhere in it". */
const GROUP_IDS:Record<PositionGroup,readonly string[]>={GK:['GK'],DF:['CB','LB','RB'],MF:['CDM','CM','CAM','LM','RM'],FW:['ST','LW','RW']};
function PositionOptions({now,detail}:{now:PositionGroup;detail:string}){
 const {t}=useI18n();
 const spots=(g:PositionGroup)=>GROUP_IDS[g].map(id=>SPORTS.football.positions.find(p=>p.id===id)!.th).filter(th=>th!==t(POS_LABEL[g]));
 return <>{detail&&!spots(now).includes(detail)?<option value={`${now}|${detail}`}>{detail}</option>:null}
  {POSITIONS.map(g=>g==='GK'?<option key={g} value="GK|">{t(POS_LABEL.GK)}</option>:<optgroup key={g} label={t(POS_LABEL[g])}><option value={`${g}|`}>{t(POS_LABEL[g])}</option>{spots(g).map(th=><option key={th} value={`${g}|${th}`}>{th}</option>)}</optgroup>)}</>;
}

// ---------------------------------------------------------------- /find-team

export function FindTeamRoute(){
 const {t,locale,personName,teamName}=useI18n();
 const {ready,enabled,signedIn,canSignIn,st}=useSignedIn();
 const {rows}=useSeasonRows();
 const today=bangkokToday();
 const [mine,setMine]=useState<SeekProfile|null|undefined>(undefined);
 const [step,setStep]=useState<1|2>(1);
 const [query,setQuery]=useState('');
 const [chosen,setChosen]=useState<SearchRow|null>(null);
 const [input,setInput]=useState<SeekInput>(emptyInput);
 // null: not read yet, so a save leaves the stored teams alone.
 const [career,setCareer]=useState<ExtraCareer[]|null>(null);
 const [error,setError]=useState<string|null>(null),[busy,setBusy]=useState(false);
 const [bad,setBad]=useState<Missing[]>([]);
 useEffect(()=>{setBad(b=>b.length?missingOf(ready4send(input,today),today):b)},[input,today]);
 useEffect(()=>{if(!signedIn)return;let live=true;
  fetch('/api/seeking/mine',{cache:'no-store'}).then(r=>r.json()).then((d:{ok?:boolean;profile?:SeekProfile|null;career?:ExtraCareer[]})=>{if(!live)return;if(d?.ok&&d.career)setCareer(careerForForm(d.career));const p=d?.ok?d.profile??null:null;setMine(p);
   if(p){const {id:_i,owner:_o,status:_s,createdAt:_c,updatedAt:_u,expiresAt:_e,...rest}=p;void _i;void _o;void _s;void _c;void _u;void _e;setInput({...emptyInput(),...rest});setStep(2)}}).catch(()=>live&&setMine(null));
  return()=>{live=false}},[signedIn]);
 const found=useMemo(()=>{const q=norm(query);if(q.length<2)return [];
  const seen=new Set<number>(),out:SearchRow[]=[];
  for(const r of rows){const p=r.player;if(p.providerPersonId===null||seen.has(p.providerPersonId))continue;
   if(norm(p.name).includes(q)||norm(p.nameTh??'').includes(q)){seen.add(p.providerPersonId);out.push(r);if(out.length>=8)break}}
  return out},[rows,query]);
 const set=<K extends keyof SeekInput>(k:K,v:SeekInput[K])=>setInput(i=>({...i,[k]:v}));
 const toggle=<T extends string>(list:T[],v:T)=>list.includes(v)?list.filter(x=>x!==v):[...list,v];
 const age=ageOn(input.dob,today),minor=age!==null&&age<ADULT_AGE;
 const officialDob=chosen?.player.dateOfBirth??null;
 const pickOfficial=(r:SearchRow)=>{const p=r.player;setChosen(r);
  setInput(i=>({...i,official:{personId:p.providerPersonId!,club:r.club,league:r.league},name:personName(p.name,p.nameTh),
   position:(POSITIONS as readonly string[]).includes(p.position)?p.position as PositionGroup:i.position,positionDetail:'',shirt:p.shirtNumber,heightCm:p.heightCm,weightKg:p.weightKg,
   nationality:p.country&&p.country!=='—'?p.country:i.nationality,dobMatches:null}))};
 const toStep2=()=>{if(chosen&&officialDob&&input.dob)set('dobMatches',input.dob===officialDob);setStep(2);window.scrollTo(0,0)};
 const save=async(e:FormEvent)=>{e.preventDefault();setError(null);
  const miss=missingOf(ready4send(input,today),today);setBad(miss);
  if(miss.length){document.getElementById(MISSING_AT[miss[0]])?.scrollIntoView({behavior:'smooth',block:'center'});return}
  setBusy(true);
  const body=JSON.stringify({profile:ready4send(input,today),...(career?{career}:{})});
  const r=await fetch('/api/seeking/mine',{method:'POST',headers:{'content-type':'application/json'},body}).catch(()=>null);
  const d=r?await r.json().catch(()=>null) as {ok?:boolean;error?:string;profile?:SeekProfile}|null:null;setBusy(false);
  if(!d?.ok||!d.profile){setError(t(ERROR_TEXT[d?.error??'store']??ERROR_TEXT.store));return}
  window.location.assign(`/players-seeking?p=${d.profile.id}&saved=1`)};

 const head=<header className="sk-head"><div><p className="sk-kicker">{t('Footballer profile')}</p><h1>{mine?t('Your profile'):t('Leave your profile for clubs')}</h1>
  <p>{t('Free, for players of any age, and for parents listing their child. Live at once. Thai League 1–3 players get their official figures added automatically.')}</p></div>
  <a className="sk-ghost" href="/players-seeking">{t('See players seeking a team')} →</a></header>;
 if(!ready)return <main className="sk-page">{head}<p className="sk-muted">{t('Loading…')}</p></main>;
 if(enabled&&!signedIn&&canSignIn)return <main className="sk-page"><JoinCard><GoogleButton next="/find-team" label={t('Sign in with Google')}/><p>{t('We keep only your email and name, so that only you can change your profile.')}</p></JoinCard><Warning/></main>;
 if(!enabled||!signedIn)return <main className="sk-page">{head}<section className="sk-card sk-signin">
  <UserRound size={28} aria-hidden/><h2>{t('Sign in with Google to leave your profile')}</h2>
  <p>{t('Signing in keeps the profile yours: only you can change, hide or delete it. We keep your Google email and name, nothing else from Google.')}</p>
  {enabled&&canSignIn?<><GoogleButton next="/find-team" label={t('Sign in with Google')}/><p className="sk-muted">{t('Use the Gmail account already on your phone: usually you just tap your account. Parents can sign in with their own account to list their child.')}</p></>:<p className="sk-muted">{t(ERROR_TEXT.off)}</p>}
  {st&&!st.enabled?null:null}</section><Warning/></main>;
 if(mine===undefined)return <main className="sk-page">{head}<p className="sk-muted">{t('Loading…')}</p></main>;

 const parent=input.filledBy==='parent';
 const who=<div className="sk-who" role="radiogroup" aria-label={t('Who is filling this in?')}>
  <p className="sk-label">{t('Who is filling this in?')}</p>
  <div>{([['self','I am the player'],['parent','I am a parent, for my child']] as const).map(([v,l])=><button key={v} type="button" role="radio" aria-checked={input.filledBy===v} onClick={()=>set('filledBy',v)}>{t(l)}</button>)}</div></div>;
 const ownProfile=()=>{setChosen(null);setInput(i=>({...i,official:null,dobMatches:null,name:i.name||query.trim()}));setStep(2);window.scrollTo(0,0)};

 if(step===1&&!mine)return <main className="sk-page">{head}<ol className="sk-steps" aria-label={t('Steps')}><li aria-current="step">1 · {t('Who are you')}</li><li>2 · {t('Your details')}</li></ol>
  <div className="sk-cols"><section className="sk-card">{who}
   <label className="sk-label" htmlFor="sk-q">{parent?t("Your child's name (Thai or English)"):t('Your name (Thai or English)')}</label>
   <div className="sk-search"><Search size={18} aria-hidden/><input id="sk-q" autoComplete="off" value={query} onChange={e=>{setQuery(e.target.value);setChosen(null)}} placeholder={t('e.g. first name and surname')}/></div>
   {query.trim().length>=2?(found.length?<p className="sk-muted">{parent?t('{n} players in the official lists. Which one is your child?',{n:found.length}):t('{n} players in the official lists. Which one is you?',{n:found.length})}</p>
    :<div className="sk-notfound"><p className="sk-muted">{t('Not in the official Thai League lists this season. That is fine:')}</p>
     <button type="button" className="sk-primary" onClick={ownProfile}>{t('Make a profile for “{name}”',{name:query.trim()})}</button></div>):null}
   <ul className="sk-claims">{found.map(r=>{const p=r.player,on=chosen?.player.providerPersonId===p.providerPersonId;
    return <li key={r.key}><button type="button" aria-pressed={on} onClick={()=>pickOfficial(r)}><span className="sk-num">{p.shirtNumber??'—'}</span>
     <span className="sk-claim-text"><b>{personName(p.name,p.nameTh)}</b><small>{t(POS_LABEL[p.position as PositionGroup]??p.position)} · {teamName(r.club)} · {t(LEAGUE_LABEL[r.league])}</small>
     <small>{t('This season')}: {t('{n} apps',{n:r.apps??0})} · {t('{n} goals',{n:r.goals??0})}</small></span><span className="sk-claim-pick">{on?(parent?t('My child'):t('This is me')):t('Choose')}</span></button></li>})}</ul>
   {chosen?<div className="sk-dob"><label className="sk-label" htmlFor="sk-dob1">{parent?t("Confirm: your child's date of birth"):t('Confirm it is you: date of birth')}</label>
    <DateParts id="sk-dob1" value={input.dob} today={today} onChange={v=>set('dob',v)}/>
    <p className="sk-muted">{t('If it does not match the official record, your profile still goes live; Project GM checks it later.')}</p>
    <button type="button" className="sk-primary" disabled={!input.dob} onClick={toStep2}>{t('Next')}</button></div>:null}
  </section>
  <section className="sk-card sk-dashed"><h2>{t('Not in the list?')}</h2><p>{t('Amateur, academy, school team, futsal, veterans, or a foreign player not yet in Thai League: you can still leave a profile. It is marked "self-reported".')}</p>
   <button type="button" className="sk-secondary" onClick={ownProfile}>{t('Create my own profile')}</button></section></div>
  <Warning/></main>;

 const preview:SeekPublic={...input,id:'preview',status:'active',createdAt:0,updatedAt:0,expiresAt:0,age,minor,contactKinds:[]};
 const g=input.guardian??{name:'',relation:parent?t('Parent'):'',contact:'',consent:false};
 const setG=(k:'name'|'relation'|'contact'|'consent',v:string|boolean)=>set('guardian',{...g,[k]:v});
 const optional=<>
  <section className="sk-card"><h2>{t('More about the player')}</h2>
   <div className="sk-grid2">
    <label className="sk-field"><span>{t('Can also play')}</span><select value={input.secondPosition} onChange={e=>set('secondPosition',e.target.value)}><option value="">—</option>{input.secondPosition&&!SPORTS.football.positions.some(p=>p.th===input.secondPosition)?<option value={input.secondPosition}>{input.secondPosition}</option>:null}{SPORTS.football.positions.map(p=><option key={p.id} value={p.th}>{p.th}</option>)}</select></label>
    <label className="sk-field"><span>{t('Stronger foot')}</span><select value={input.foot??''} onChange={e=>set('foot',(e.target.value||null) as SeekInput['foot'])}><option value="">—</option>{FEET.map(f=><option key={f} value={f}>{t(FOOT_LABEL[f])}</option>)}</select></label>
    <label className="sk-field"><span>{t('Nationality')}</span><input value={input.nationality} onChange={e=>set('nationality',e.target.value)} maxLength={40}/></label>
    <label className="sk-field"><span>{t('Height (cm)')}</span><input inputMode="numeric" value={input.heightCm??''} onChange={e=>set('heightCm',e.target.value?Number(e.target.value.replace(/\D/g,''))||null:null)}/></label>
    <label className="sk-field"><span>{t('Weight (kg)')}</span><input inputMode="numeric" value={input.weightKg??''} onChange={e=>set('weightKg',e.target.value?Number(e.target.value.replace(/\D/g,''))||null:null)}/></label>
    <label className="sk-field"><span>{t('Shirt number')}</span><input inputMode="numeric" value={input.shirt??''} onChange={e=>set('shirt',e.target.value?Number(e.target.value.replace(/\D/g,'').slice(0,2)):null)}/></label>
   </div>
   <label className="sk-field"><span>{parent?t('About my child (short)'):t('About me (short)')}</span><textarea rows={3} value={input.bio} onChange={e=>set('bio',e.target.value)} maxLength={400} placeholder={t('How you play, what you are looking for')}/></label>
   {!input.official&&mine?.history?<label className="sk-field"><span>{t('Teams you typed before (move them to the list below, then clear this)')}</span><textarea rows={3} value={input.history} onChange={e=>set('history',e.target.value)} maxLength={400}/></label>:null}
  </section>
  <section className="sk-card"><h2>{t('Clubs, schools and teams so far')}</h2><p className="sk-muted">{input.official?t('Your official club is added automatically. Add the teams before it here.'):t('One team at a time. The newest shows first on the profile.')}</p>
   <CareerFields rows={career??[]} onChange={setCareer}/></section>
  <section className="sk-card"><h2>{t('What the player is looking for')}</h2>
   <Pills label={t('Contract')} values={CONTRACTS} picked={[input.contract]} many={false} text={v=>t(CONTRACT_LABEL[v])} onToggle={v=>set('contract',v)}/>
   <div className="sk-grid2">
    {input.contract==='until'?<label className="sk-field"><span>{t('Contract ends')}</span><input type="date" value={input.contractUntil??''} onChange={e=>set('contractUntil',e.target.value||null)}/></label>:null}
    <label className="sk-field"><span>{t('Free to join from (empty = now)')}</span><input type="date" value={input.availableFrom??''} onChange={e=>set('availableFrom',e.target.value||null)}/></label>
   </div>
   <Pills label={t('Level wanted (choose any)')} values={LEAGUES} picked={input.leagues} text={v=>t(LEAGUE_LABEL[v])} onToggle={v=>set('leagues',toggle(input.leagues,v))}/>
   <Pills label={t('Regions you can move to')} values={REGIONS} picked={input.regions} text={v=>t(REGION_LABEL[v])} onToggle={v=>set('regions',toggle(input.regions,v))}/>
   {!minor||!MINOR_PRIVACY?<label className="sk-field"><span>{t('Expected pay')}</span><input value={input.fee} onChange={e=>set('fee',e.target.value)} maxLength={60} placeholder={t('e.g. 20,000–30,000 baht a month')}/></label>:null}
  </section>
  <section className="sk-card"><h2>{t('Video clips')}</h2><p className="sk-muted">{t('Copy the link of a clip from YouTube, Facebook or TikTok and paste it here. Up to 5.')}</p>
   {[...input.videos,''].slice(0,5).map((v,i)=><input key={i} className="sk-input" value={v} placeholder="https://" onChange={e=>{const list=[...input.videos];list[i]=e.target.value;set('videos',list.filter((x,j)=>x||j<list.length-1))}} aria-label={t('Video link {n}',{n:i+1})}/>)}
  </section></>;
 return <main className="sk-page">{head}
  {mine?<OwnerBar profile={mine} onChange={p=>setMine(p)}/>:<ol className="sk-steps" aria-label={t('Steps')}><li><button type="button" onClick={()=>setStep(1)}>1 · {t('Who are you')}</button></li><li aria-current="step">2 · {t('Your details')}</li></ol>}
  <form className="sk-form" onSubmit={save} noValidate>
   <div className="sk-form-main">
    <section className="sk-card"><h2>{parent?t('About your child'):t('About you')}</h2>
     {mine?who:null}
     {input.official?<p className="sk-official"><BadgeCheck size={16} aria-hidden/>{t('Official player: {club}. Official figures are added automatically and cannot be edited.',{club:teamName(input.official.club)})}</p>:<p className="sk-self">{t('Self-reported profile (no official figures).')}</p>}
     <div className="sk-grid2">
      <label className={'sk-field'+(bad.includes('name')?' is-bad':'')}><span>{parent?t("Child's name"):t('Name')} *</span><input id="sk-name" value={input.name} onChange={e=>set('name',e.target.value)} required maxLength={80} aria-invalid={bad.includes('name')||undefined}/>{bad.includes('name')?<em className="sk-bad-text">{t(ERROR_TEXT.name)}</em>:null}</label>
      <div className={'sk-field'+(bad.includes('dob')?' is-bad':'')}><span>{t('Date of birth')} *</span><DateParts id="sk-dob2" value={input.dob} today={today} onChange={v=>set('dob',v)} invalid={bad.includes('dob')}/>{bad.includes('dob')?<em className="sk-bad-text">{t(ERROR_TEXT.dob)}</em>:null}</div>
      <label className="sk-field"><span>{t('Main position')} *</span><select value={`${input.position}|${input.positionDetail}`} onChange={e=>{const [p,d]=e.target.value.split('|');setInput(i=>({...i,position:p as PositionGroup,positionDetail:d}))}}><PositionOptions now={input.position} detail={input.positionDetail}/></select></label>
      <label className="sk-field"><span>{t('Province you live in')}</span><ProvinceSelect value={input.province} onChange={v=>set('province',v)} empty={t('Choose a province')}/></label>
     </div>
    </section>
    {minor?<section id="sk-guardian" className={'sk-card sk-minor'+(bad.includes('guardian')?' is-bad':'')}><h2>{parent?t('Your contact (parent)'):t('Under 18: parent or club')} *</h2>
     <p className="sk-muted">{parent?(MINOR_PRIVACY?t('Clubs contact you, not your child. The public list shows only the first name and the first letter of the surname; no photo, no expected pay.'):t('Clubs contact you, not your child. The profile shows your child’s full name and details publicly.')):t('Players under 18 are contacted only through a parent, guardian or club. Your own phone, LINE and social accounts, your photo and expected pay are not shown.')}</p>
     <div className="sk-grid2">
      <label className="sk-field"><span>{parent?t('Your name'):t('Parent or club contact name')} *</span><input value={g.name} onChange={e=>setG('name',e.target.value)}/></label>
      <label className="sk-field"><span>{t('Relation (parent, coach, club)')}</span><input value={g.relation} onChange={e=>setG('relation',e.target.value)}/></label>
     </div>
     <label className="sk-field"><span>{parent?t('Your phone or LINE'):t('Their phone or LINE')} *</span><input value={g.contact} onChange={e=>setG('contact',e.target.value)} placeholder="08x-xxx-xxxx"/></label>
     {!parent?<label className="sk-check"><input type="checkbox" checked={g.consent} onChange={e=>setG('consent',e.target.checked)}/><span>{t('My parent or guardian agrees to this profile.')}</span></label>:null}
    </section>:<section id="sk-contacts" className={'sk-card'+(bad.includes('contact')?' is-bad':'')}><h2>{t('How clubs can contact you')} *</h2>
     <p className="sk-muted">{t('Fill in at least one. Only people signed in can see them. Untick any you do not want teams to see.')}</p>
     <div className="sk-contacts">{(["phone","line"] as ContactKind[]).map(k=><div key={k} className="sk-contact"><label htmlFor={`sk-c-${k}`}>{t(CONTACT_LABEL[k])}</label>
      <input id={`sk-c-${k}`} value={input.contacts[k].value} onChange={e=>set('contacts',{...input.contacts,[k]:{...input.contacts[k],value:e.target.value}})} maxLength={120} placeholder={k==='agent'?t('Agent name and phone'):k==='phone'?'08x-xxx-xxxx':''}/>
      <label className="sk-switch"><input type="checkbox" checked={input.contacts[k].show} onChange={e=>set('contacts',{...input.contacts,[k]:{...input.contacts[k],show:e.target.checked}})}/><span>{t('Teams can see')}</span></label></div>)}</div>
     <details className="sk-morecontacts" open={!!mine||CONTACT_KINDS.slice(2).some(k=>input.contacts[k].value)}><summary>{t('+ Add Facebook, Instagram, email or agent')}</summary><div className="sk-contacts">{CONTACT_KINDS.slice(2).map(k=><div key={k} className="sk-contact"><label htmlFor={`sk-c-${k}`}>{t(CONTACT_LABEL[k])}</label>
      <input id={`sk-c-${k}`} value={input.contacts[k].value} onChange={e=>set('contacts',{...input.contacts,[k]:{...input.contacts[k],value:e.target.value}})} maxLength={120} placeholder={k==='agent'?t('Agent name and phone'):k==='phone'?'08x-xxx-xxxx':''}/>
      <label className="sk-switch"><input type="checkbox" checked={input.contacts[k].show} onChange={e=>set('contacts',{...input.contacts,[k]:{...input.contacts[k],show:e.target.checked}})}/><span>{t('Teams can see')}</span></label></div>)}</div></details>
    </section>}
    <label id="sk-consent" className={'sk-check sk-consent'+(bad.includes('consent')?' is-bad':'')}><input type="checkbox" checked={input.consent} onChange={e=>set('consent',e.target.checked)}/><span>{parent&&minor?t('I am the parent or guardian of this child and agree that Project GM shows this profile on "Players seeking a team", as in the'):t('I agree that Project GM shows this profile on "Players seeking a team", as in the')} <a href="/privacy" target="_blank" rel="noopener">{t('privacy policy')}</a>{t('. I can delete it at any time.')}</span></label>
    <details className="sk-more" open={!!mine}><summary><b>{t('Add more so teams notice (optional)')}</b><small>{t('Teams played for, height, stronger foot, level wanted, regions, video clips')}</small></summary>{optional}</details>
   </div>
   <aside className="sk-form-side"><p className="sk-label">{t('Preview')}</p><ProfileCard p={{...preview,name:minor&&MINOR_PRIVACY?shortName(preview.name):preview.name}} row={null} preview/>
    {bad.length?<div className="sk-error" role="alert"><p>{t('Still needed:')}</p><ul>{bad.map(k=><li key={k}><a href={'#'+MISSING_AT[k]} onClick={e=>{e.preventDefault();document.getElementById(MISSING_AT[k])?.scrollIntoView({behavior:'smooth',block:'center'})}}>{t(ERROR_TEXT[k])}</a></li>)}</ul></div>:null}
    {error?<p className="sk-error" role="alert">{error}</p>:null}
    <div className="sk-savebar"><button type="submit" className="sk-primary" disabled={busy}>{busy?t('Saving…'):mine?t('Save changes'):t('Publish the profile')}</button>
     <small>{t('Live at once · ends after 60 days, renew any time')}</small></div></aside>
  </form><Warning/></main>;
}

function OwnerBar({profile,onChange}:{profile:SeekProfile;onChange:(p:SeekProfile|null)=>void}){
 const {t,locale}=useI18n();
 const [busy,setBusy]=useState(false);
 const act=async(action:string)=>{if(action==='delete'&&!window.confirm(t('Delete your profile? This cannot be undone.')))return;
  setBusy(true);const r=await fetch('/api/seeking/mine',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action})}).catch(()=>null);
  const d=r?await r.json().catch(()=>null) as {ok?:boolean;profile?:SeekProfile|null}|null:null;setBusy(false);if(d?.ok){onChange(d.profile??null);if(action==='delete')window.location.assign('/find-team')}};
 const days=Math.max(0,Math.ceil((profile.expiresAt-Date.now())/86_400_000));
 const state=profile.status==='found'?t('Marked as found a club'):profile.status==='hidden'?t('Hidden'):profile.status==='removed'?t('Removed by Project GM'):days>0?t('Live · {n} days left',{n:days}):t('Ended · renew to show it again');
 void locale;
 return <div className="sk-ownerbar" role="status"><b>{state}</b>
  <a href={`/players-seeking?p=${profile.id}`}>{t('View')}</a>
  {profile.status==='active'?<><button type="button" disabled={busy} onClick={()=>act('renew')}>{t('Renew 60 days')}</button><button type="button" disabled={busy} onClick={()=>act('found')}>{t('Found a club')}</button><button type="button" disabled={busy} onClick={()=>act('hide')}>{t('Hide')}</button></>
   :profile.status!=='removed'?<button type="button" disabled={busy} onClick={()=>act('show')}>{t('Show again')}</button>:null}
  <button type="button" className="sk-danger" disabled={busy} onClick={()=>act('delete')}>{t('Delete')}</button></div>;
}

// ---------------------------------------------------------------- /players-seeking

type Filters={q:string;pos:PositionGroup[];leagues:LeagueWish[];regions:Region[];age:string;now:boolean;official:boolean;video:boolean};
const NO_FILTERS:Filters={q:'',pos:[],leagues:[],regions:[],age:'',now:false,official:false,video:false};
const AGE_BANDS:[string,string,number,number][]=[['u15','Under 15',0,14],['15-19','15–19',15,19],['20-25','20–25',20,25],['26-34','26–34',26,34],['35','35+',35,99]];

export function SeekingRoute(){
 const id=useParam('p');
 return id?<ProfileView id={id}/>:<SeekingList/>;
}

function SeekingList(){
 const {t,teamName,personName}=useI18n();
 const {byPerson}=useSeasonRows();
 const [list,setList]=useState<SeekPublic[]|null>(null),[failed,setFailed]=useState(false);
 const [f,setF]=useState<Filters>(NO_FILTERS),[open,setOpen]=useState(false);
 useEffect(()=>{let live=true;fetch('/api/seeking').then(r=>r.json()).then((d:{ok?:boolean;profiles?:SeekPublic[]})=>{if(live){if(d?.ok)setList(d.profiles??[]);else setFailed(true)}}).catch(()=>live&&setFailed(true));return()=>{live=false}},[]);
 const today=bangkokToday();
 const shown=useMemo(()=>(list??[]).filter(p=>{
  if(f.q){const q=norm(f.q);const club=p.official?teamName(p.official.club):'';if(![p.name,club,p.positionDetail,p.secondPosition].some(s=>norm(s).includes(q)))return false}
  if(f.pos.length&&!f.pos.includes(p.position))return false;
  if(f.leagues.length&&!f.leagues.some(l=>p.leagues.includes(l)))return false;
  if(f.regions.length&&!f.regions.some(r=>p.regions.includes(r)))return false;
  if(f.age){const b=AGE_BANDS.find(x=>x[0]===f.age);if(b&&(p.age===null||p.age<b[2]||p.age>b[3]))return false}
  if(f.now&&p.availableFrom&&p.availableFrom>today)return false;
  if(f.official&&!p.official)return false;
  if(f.video&&!p.videos.length)return false;
  return true}),[list,f,today,teamName]);
 const toggle=<K extends 'pos'|'leagues'|'regions'>(k:K,v:Filters[K][number])=>setF(x=>({...x,[k]:(x[k] as string[]).includes(v)?(x[k] as string[]).filter(y=>y!==v):[...x[k],v]}));
 const count=f.pos.length+f.leagues.length+f.regions.length+(f.age?1:0)+(f.now?1:0)+(f.official?1:0)+(f.video?1:0);
 void personName;
 const panel=<div className="sk-filters" id="sk-filters">
  <Pills label={t('Position')} values={POSITIONS} picked={f.pos} text={v=>t(POS_LABEL[v])} onToggle={v=>toggle('pos',v)}/>
  <Pills label={t('Age')} values={AGE_BANDS.map(b=>b[0])} picked={f.age?[f.age]:[]} many={false} text={v=>t(AGE_BANDS.find(b=>b[0]===v)![1])} onToggle={v=>setF(x=>({...x,age:x.age===v?'':v}))}/>
  <Pills label={t('Wants to play in')} values={LEAGUES} picked={f.leagues} text={v=>t(LEAGUE_LABEL[v])} onToggle={v=>toggle('leagues',v)}/>
  <Pills label={t('Region')} values={REGIONS} picked={f.regions} text={v=>t(REGION_LABEL[v])} onToggle={v=>toggle('regions',v)}/>
  <fieldset className="sk-pills"><legend>{t('Show only')}</legend><div>
   <button type="button" aria-pressed={f.now} onClick={()=>setF(x=>({...x,now:!x.now}))}>{t('Free to join now')}</button>
   <button type="button" aria-pressed={f.official} onClick={()=>setF(x=>({...x,official:!x.official}))}>{t('Official figures')}</button>
   <button type="button" aria-pressed={f.video} onClick={()=>setF(x=>({...x,video:!x.video}))}>{t('Has video')}</button></div></fieldset>
  <div className="sk-filters-foot">{count?<button type="button" className="sk-link" onClick={()=>setF(x=>({...NO_FILTERS,q:x.q}))}>{t('Clear filters')}</button>:<span/>}
   <button type="button" className="sk-primary sk-show-results" onClick={()=>{setOpen(false);document.querySelector('.sk-count')?.scrollIntoView({behavior:'smooth',block:'start'})}}>{t('Show {n} players',{n:shown.length})}</button></div>
 </div>;
 return <main className="sk-page">
  <header className="sk-head"><div><p className="sk-kicker">{t('For clubs, coaches and agents')}</p><h1>{t('Players seeking a team')}</h1>
   <p>{list?t('{n} players looking for a club. Official Thai League figures where the player has them.',{n:list.length}):t('Footballers looking for a club. Official Thai League figures where the player has them.')}</p></div>
   <a className="sk-primary sk-cta" href="/find-team">{t('Find a team')}</a></header>
  <div className="sk-listbar"><div className="sk-search"><Search size={18} aria-hidden/><input value={f.q} onChange={e=>setF(x=>({...x,q:e.target.value}))} placeholder={t('Search name, club or role')} aria-label={t('Search players')}/></div>
   <button type="button" className="sk-filter-btn" aria-expanded={open} aria-controls="sk-filters" onClick={()=>setOpen(o=>!o)}><SlidersHorizontal size={16} aria-hidden/>{t('Filters')}{count?` (${count})`:''}</button></div>
  <div className="sk-listcols" data-open={open||undefined}>
   <aside className="sk-side">{panel}</aside>
   <section aria-live="polite">
    {failed?<p className="sk-card">{t("Couldn't load. Try again in a moment.")}</p>:!list?<p className="sk-muted">{t('Loading…')}</p>
     :!shown.length?<div className="sk-card sk-empty"><h2>{list.length?t('No player matches these filters.'):t('No profiles yet.')}</h2><p>{t('Are you a player looking for a club? Leave your profile: it is free and live at once.')}</p><a className="sk-primary" href="/find-team">{t('Find a team')}</a></div>
     :<><p className="sk-muted sk-count">{t('{n} players',{n:shown.length})}</p><ul className="sk-cards">{shown.map(p=><li key={p.id}><a className="sk-cardlink" href={`/players-seeking?p=${p.id}`}><ProfileCard p={p} row={p.official?byPerson.get(p.official.personId)??null:null}/></a></li>)}</ul></>}
    <div className="sk-card sk-dark"><h2>{t('Are you a player looking for a club?')}</h2><p>{t('Leave your profile for free, no waiting. Your official figures are added automatically.')}</p><a className="sk-primary" href="/find-team">{t('Find a team')}</a></div>
    <Warning/>
   </section></div></main>;
}

function ProfileCard({p,row,preview=false}:{p:SeekPublic;row:SearchRow|null;preview?:boolean}){
 const {t,teamName,locale}=useI18n();
 const today=bangkokToday();
 const now=!p.availableFrom||p.availableFrom<=today;
 const status=p.status==='found'?t('Found a club'):p.contract==='free'&&!p.official?(now?t('Looking for a team · free now'):t('Looking for a team')):p.contract==='free'?(now?t('Out of contract · free now'):t('Out of contract')):p.contract==='until'?t('Contract until {d}',{d:p.contractUntil?fmtDay(p.contractUntil,locale):'—'}):t('Wants a move');
 return <article className={'sk-pcard'+(preview?' is-preview':'')}>
  <div className="sk-pcard-top"><span className={'sk-avatar'+(p.minor?' is-minor':'')} aria-hidden>{p.minor?<UserRound size={22}/>:p.shirt??p.position}</span>
   <div><h3>{p.name||t('Your name')}</h3><p>{[p.age!==null?t('{n} yrs',{n:p.age}):null,p.positionDetail||t(POS_LABEL[p.position]),p.province||null,p.official?`${teamName(p.official.club)} (${p.official.league})`:p.nationality||null].filter(Boolean).join(' · ')}</p></div></div>
  <div className="sk-tags"><span className={'sk-tag '+(p.status==='found'?'is-grey':p.contract==='until'?'is-amber':'is-green')}>{p.status!=='found'?<i aria-hidden/>:null}{status}</span>
   {p.minor?<span className="sk-tag is-red">{t('Under 18 · via parent or club')}</span>:null}
   {p.filledBy==='parent'?<span className="sk-tag">{t('Listed by a parent')}</span>:null}
   {p.official?<span className="sk-tag">{t('Official figures')}</span>:<span className="sk-tag is-purple">{t('Self-reported')}</span>}
   {p.videos.length?<span className="sk-tag">{t('Video')}</span>:null}</div>
  {row?<dl className="sk-mini"><div><dt>{t('Apps')}</dt><dd>{row.apps??'—'}</dd></div><div><dt>{t('Min')}</dt><dd>{row.minutes?.toLocaleString('en-US')??'—'}</dd></div><div><dt>{t('Goals')}</dt><dd>{row.goals??'—'}</dd></div></dl>
   :p.official&&!preview?null:p.official?<p className="sk-muted sk-small">{t('Official figures appear here.')}</p>:null}
 </article>;
}

function ProfileView({id}:{id:string}){
 const {t,locale,teamName}=useI18n();
 const {byPerson}=useSeasonRows();
 const {enabled,signedIn,canSignIn}=useSignedIn();
 const [p,setP]=useState<SeekPublic|null|false>(null);
 const [career,setCareer]=useState<CareerEntry[]>([]);
 const [mineId,setMineId]=useState<string|null>(null);
 const [contact,setContact]=useState<{minor:boolean;name?:string;items:{kind:string;label:string;value:string}[]}|null>(null),[cError,setCError]=useState<string|null>(null);
 const [copied,setCopied]=useState(false),[ask,setAsk]=useState(false);
 const saved=useParam('saved')==='1';
 useEffect(()=>{let live=true;setP(null);setContact(null);fetch(`/api/seeking?id=${encodeURIComponent(id)}`).then(r=>r.json()).then((d:{ok?:boolean;profile?:SeekPublic;career?:CareerEntry[]})=>{if(live)setCareer(d?.career??[]);if(live)setP(d?.ok&&d.profile?d.profile:false)}).catch(()=>live&&setP(false));return()=>{live=false}},[id]);
 useEffect(()=>{if(!signedIn)return;fetch('/api/seeking/mine',{cache:'no-store'}).then(r=>r.json()).then((d:{profile?:SeekProfile|null})=>setMineId(d?.profile?.id??null)).catch(()=>{})},[signedIn]);
 const row=p&&p.official?byPerson.get(p.official.personId)??null:null;
 const here=typeof window!=='undefined'?window.location.pathname+'?p='+id:'/players-seeking';
 const showContact=async()=>{setCError(null);const r=await fetch('/api/seeking/contact',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id})}).catch(()=>null);
  const d=r?await r.json().catch(()=>null) as {ok?:boolean;error?:string;minor?:boolean;name?:string;items?:{kind:string;label:string;value:string}[]}|null:null;
  if(d?.ok)setContact({minor:!!d.minor,name:d.name,items:d.items??[]});else if(d?.error==='ask')setAsk(true);else setCError(d?.error==='busy'?t('You have opened many contact details today. Try again tomorrow.'):d?.error==='gone'?t('This player is no longer looking for a club.'):t("Couldn't load. Try again in a moment."))};
 const share=async()=>{const url=`${window.location.origin}/players-seeking?p=${id}`;try{if(navigator.share){await navigator.share({title:p?p.name:'Project GM',url});return}await navigator.clipboard.writeText(url);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{/* closed */}};
 if(p===null)return <main className="sk-page"><p className="sk-muted">{t('Loading…')}</p></main>;
 if(p===false)return <main className="sk-page"><a className="sk-back" href="/players-seeking"><ChevronLeft size={18} aria-hidden/>{t('Players seeking a team')}</a><div className="sk-card"><h1>{t('This profile is not available.')}</h1><p>{t('The player may have found a club, hidden or deleted the profile.')}</p></div></main>;
 const today=bangkokToday();
 const avail=p.availableFrom&&p.availableFrom>today?t('Free to join from {d}',{d:fmtDay(p.availableFrom,locale)}):t('Free to join now');
 const facts:[string,ReactNode][]=[
  [t('Position'),[...new Set([t(POS_LABEL[p.position]),p.positionDetail])].filter(Boolean).join(' · ')],[t('Second position'),p.secondPosition||'—'],
  [t('Stronger foot'),p.foot?t(FOOT_LABEL[p.foot]):'—'],[t('Height / weight'),`${p.heightCm?p.heightCm+' cm':'—'} / ${p.weightKg?p.weightKg+' kg':'—'}`],
  [t('Nationality'),p.nationality||'—'],[t('Wants to play in'),p.leagues.length?p.leagues.map(l=>t(LEAGUE_LABEL[l])).join(', '):'—'],
  [t('Province'),p.province||'—'],[t('Regions'),p.regions.length?p.regions.map(r=>t(REGION_LABEL[r])).join(', '):'—'],...(p.fee?[[t('Expected pay'),p.fee] as [string,ReactNode]]:[])];
 return <main className="sk-page sk-profile">
  <a className="sk-back" href="/players-seeking"><ChevronLeft size={18} aria-hidden/>{t('Players seeking a team')}</a>
  {p.status==='active'?<a className="sk-netlink" href={`/p/${p.id}`}>{t('Open the full player profile')} ›</a>:null}
  {mineId===p.id?<div className="sk-ownerbar" role="status"><b>{saved?t('Your profile is live.'):t('This is your profile.')}</b><a href="/find-team">{t('Edit')}</a><button type="button" onClick={share}><Copy size={14} aria-hidden/>{copied?t('Link copied'):t('Share my profile')}</button></div>:null}
  <header className="sk-hero"><span className={'sk-avatar is-big'+(p.minor?' is-minor':'')} aria-hidden>{p.minor?<UserRound size={30}/>:p.shirt??p.position}</span>
   <div><h1>{p.name}</h1><p>{[p.age!==null?t('{n} yrs',{n:p.age}):null,t(POS_LABEL[p.position]),p.official?teamName(p.official.club):null].filter(Boolean).join(' · ')}</p>
    <p className="sk-hero-tags"><span className={'sk-tag '+(p.status==='found'?'is-grey':p.contract==='until'?'is-amber':'is-green')}><i aria-hidden/>{p.status==='found'?t('Found a club'):p.contract==='until'?t('Contract until {d}',{d:p.contractUntil?fmtDay(p.contractUntil,locale):'—'}):`${p.contract==='free'&&!p.official?t('Looking for a team'):t(CONTRACT_LABEL[p.contract])} · ${avail}`}</span></p></div>
   <button type="button" className="sk-iconbtn" onClick={share} aria-label={t('Share this profile')}><Copy size={18} aria-hidden/></button></header>
  <div className="sk-profile-cols">
   <div className="sk-profile-main">
    <section className="sk-card"><dl className="sk-facts">{facts.filter(([,v])=>v!=='—'&&v!=='— / —'&&v!=='').map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
     {p.bio?<p className="sk-bio">“{p.bio}”</p>:null}{!p.official&&p.history?<><h3>{t('Clubs and teams so far')}</h3><p className="sk-pre">{p.history}</p></>:null}</section>
    {career.length?<section className="sk-card"><h2>{t('Clubs and teams so far')}</h2><CareerList items={career}/></section>:null}
    <section className="sk-card"><div className="sk-card-head"><h2>{t('Official figures')}</h2>{p.official?<span className="sk-tag">{t('From Thai League reports')}</span>:null}</div>
     {!p.official?<p className="sk-muted">{t('Self-reported profile: no official Thai League figures.')}</p>:!row?<p className="sk-muted">{t('No official figures for this season yet.')}</p>
      :<><table className="sk-table"><thead><tr><th scope="col">{t('Season · club')}</th><th scope="col">{t('Apps')}</th><th scope="col">{t('Min')}</th><th scope="col">{t('Goals')}</th><th scope="col">{t('YC')}</th></tr></thead>
       <tbody><tr><td>{seasonOf()} · {teamName(row.club)} ({row.league})</td><td>{row.apps??'—'}</td><td>{row.minutes?.toLocaleString('en-US')??'—'}</td><td>{row.goals??'—'}</td><td>{row.yellows??'—'}</td></tr></tbody></table>
      <PlayerLink club={row.club} player={row.player} className="sk-link">{t('Full player page: every season and goal clips')}</PlayerLink></>}
    </section>
    {p.videos.length?<section className="sk-card"><h2>{t('Video')}</h2><ul className="sk-videos">{p.videos.map((v,i)=><li key={i}><a href={v} target="_blank" rel="noopener noreferrer nofollow"><Film size={18} aria-hidden/><span>{hostOf(v)}</span></a></li>)}</ul><p className="sk-muted sk-small">{t('Links added by the player.')}</p></section>:null}
   </div>
   <aside className="sk-profile-side">
    <section className="sk-card sk-contactbox"><h2>{p.minor?t('Contact (parent or club)'):t('Contact')}</h2>
     {contact?(contact.items.length?<ul className="sk-contactlist">{contact.minor&&contact.name?<li><span>{t('Full name')}</span><b>{contact.name}</b></li>:null}{contact.items.map((c,i)=><li key={i}><span>{c.kind==='guardian'?c.label:t(CONTACT_LABEL[c.kind as ContactKind]??c.kind)}</span><ContactValue kind={c.kind} value={c.value}/></li>)}</ul>:<p className="sk-muted">{t('No contact details shown.')}</p>)
      :<>{p.contactKinds.length?<ul className="sk-contactlist is-hidden" aria-hidden>{p.contactKinds.map(k=><li key={k}><span>{p.minor?t('Parent or club'):t(CONTACT_LABEL[k])}</span><i/></li>)}</ul>:null}
       {signedIn&&!ask?<button type="button" className="sk-primary" onClick={showContact}>{t('See contact details')}</button>
        :enabled&&canSignIn?<><GoogleButton next={here} label={t('Sign in to see contact details')}/><p className="sk-muted sk-small">{t('One Google sign-in. It keeps bots from collecting players’ numbers.')}</p></>:<p className="sk-muted">{t(ERROR_TEXT.off)}</p>}
       {cError?<p className="sk-error" role="alert">{cError}</p>:null}
       {ask?<AskParent handle={p.id} onApproved={showContact}/>:null}</>}
     {p.minor?<p className="sk-muted sk-small">{t('Player under 18: contact only through the parent or club.')}</p>:null}
    </section>
    <Warning/>
    <ReportBox id={p.id}/>
    <p className="sk-muted sk-small">{t('Profile updated {d} · details written by the player',{d:fmtDay(new Date(p.updatedAt+7*3600_000).toISOString().slice(0,10),locale)})}</p>
   </aside></div></main>;
}
const seasonOf=()=>seasonData().seasonLabel??'';
const hostOf=(u:string)=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return u}};
function ContactValue({kind,value}:{kind:string;value:string}){
 const href=contactHref(kind,value);
 return href?<a href={href} target={href.startsWith('http')?'_blank':undefined} rel="noopener noreferrer nofollow">{value}</a>:<b>{value}</b>;
}
function ReportBox({id}:{id:string}){
 const {t}=useI18n();
 const [open,setOpen]=useState(false),[kind,setKind]=useState('fee'),[note,setNote]=useState(''),[done,setDone]=useState<string|null>(null);
 const send=async(e:FormEvent)=>{e.preventDefault();const r=await fetch('/api/seeking/report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,kind,note})}).catch(()=>null);
  setDone(r?.ok?t('Thank you. Project GM will look at this profile.'):t("Couldn't send. Try again in a moment."))};
 if(done)return <p className="sk-muted sk-small" role="status">{done}</p>;
 if(!open)return <button type="button" className="sk-report" onClick={()=>setOpen(true)}><Flag size={15} aria-hidden/>{t('Report this profile')}</button>;
 return <form className="sk-card sk-reportform" onSubmit={send}><div className="sk-card-head"><h2>{t('Report this profile')}</h2><button type="button" className="sk-iconbtn" aria-label={t('Close')} onClick={()=>setOpen(false)}><X size={16} aria-hidden/></button></div>
  <label className="sk-field"><span>{t('Why')}</span><select value={kind} onChange={e=>setKind(e.target.value)}><option value="fee">{t('Asks for a trial or handling fee')}</option><option value="fake">{t('Not the real player')}</option><option value="wrong">{t('Wrong details')}</option><option value="other">{t('Something else')}</option></select></label>
  <label className="sk-field"><span>{t('Details (optional)')}</span><textarea rows={2} maxLength={300} value={note} onChange={e=>setNote(e.target.value)}/></label>
  <button type="submit" className="sk-secondary">{t('Send report')}</button></form>;
}
