"use client";
/**
 * English/Thai presentation text. English strings are the keys, so an untranslated
 * string simply shows in English. Football facts (names, scores, dates) are never
 * translated here: player and club names switch to their official Thai spelling
 * from the dataset when one exists.
 */
import {createContext,Fragment,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {th} from './i18n-th';
import {teamThai,competitions,dataVersion} from '@/application/football-store';
import {setDisplayLocale,displayLocale} from '../application/display-locale.mjs';
export {displayLocale};

export type Locale='en'|'th';
const STORAGE_KEY='gm-locale';
type I18n={locale:Locale;setLocale:(l:Locale)=>void;t:(text:string,vars?:Record<string,string|number>)=>string;teamName:(name:string)=>string;personName:(name:string,nameTh?:string|null)=>string};

const fill=(text:string,vars?:Record<string,string|number>)=>vars?text.replace(/\{(\w+)\}/g,(_,k)=>String(vars[k]??`{${k}}`)):text;
/** English counts of one (13 Nov 2026, tester: "1 pts", "1 matches", "On in 1 matches", "1 players"): the word right
 *  after a placeholder whose value is 1 is said in the singular. Thai has no plural, so only English text is touched. */
const SINGULAR:Record<string,string>={pts:'pt',points:'point',goals:'goal',matches:'match',players:'player',changes:'change',yellows:'yellow',
 minutes:'minute',assists:'assist',starts:'start',appearances:'appearance',clips:'clip',wins:'win',draws:'draw',losses:'loss',times:'time',games:'game',
 cards:'card',reports:'report',clubs:'club',substitutes:'substitute',days:'day',weeks:'week',shots:'shot',corners:'corner',
 penalties:'penalty',saves:'save',caps:'cap',seasons:'season',teams:'team',coaches:'coach',scorers:'scorer'};
const singularEn=(text:string,vars?:Record<string,string|number>)=>vars?text.replace(/\{(\w+)\}( (?:yellow |red |more |league |official |clean )?)([a-z]+)\b/g,
 (m,k:string,mid:string,w:string)=>String(vars[k])==='1'&&SINGULAR[w]?`{${k}}${mid}${SINGULAR[w]}`:m):text;
const thai=(s:string|null|undefined)=>Boolean(s&&/[฀-๿]/.test(s));

// The provider remounts its subtree when the language changes, so these module-level
// helpers can be used anywhere in a render (including inside non-hook helpers).
let current:Locale='en';
export const currentLocale=()=>current;
export const tr=(text:string,vars?:Record<string,string|number>)=>fill(current==='th'?th[text]??text:singularEn(text,vars),vars);
/** Club names written in capitals in the official data ("SURIN CITY", "PT SATUN FC") are shown in the same case as
 *  the rest ("Surin City", "PT Satun FC"); short initialisms stay in capitals. Display only — never a lookup key. */
const WORDS=new Set(['THE','OF','AND','ET','HI']),INITIALISMS=new Set(['PBRU','RBAC']);
export function clubCase(name:string){
 if(!name||/[a-z]/.test(name)||!/[A-Z]{3,}/.test(name))return name;
 return name.replace(/\s+/g,' ').split(/( |-)/).map((w,i)=>{
  if(!/^[A-Z]+$/.test(w))return w;
  if(INITIALISMS.has(w)||(w.length<=3&&!WORDS.has(w)))return w; // FC, PT, CC, PJ, PSU, TSC…
  if(i>0&&(w==='OF'||w==='AND'))return w.toLowerCase();
  return w[0]+w.slice(1).toLowerCase();
 }).join('');
}
export const teamTr=(name:string)=>current==='th'?teamThai(name)??clubCase(name):clubCase(name);
// Stadiums (QC 4 Nov: English capitals in the Thai UI): the official Thai name the match list gives for the same venue.
let venues:{version:number;map:Map<string,string>}|null=null;
const venueKey=(v:string)=>v.toUpperCase().replace(/[^A-Z0-9ก-๙]+/g,' ').trim();
export function venueTr(venue:string|null|undefined):string|null{
 if(!venue)return venue??null;
 // Names written in capitals ("SISAKET STADIUM") read like the rest ("Sisaket Stadium"), as club names do (13 Nov 2026).
 if(current!=='th')return clubCase(venue.replace(/\s+/g,' '));
 if(venues?.version!==dataVersion()){const map=new Map<string,string>();for(const d of competitions())for(const m of d.matches)if(m.venue&&m.venueTh&&!map.has(venueKey(m.venue)))map.set(venueKey(m.venue),m.venueTh);venues={version:dataVersion(),map};}
 return venues.map.get(venueKey(venue))??clubCase(venue.replace(/\s+/g,' '));
}
/** Some official line-ups write player names in capitals ("STRELI MAMBA"); shown in normal case. Display only. */
// Also: names written all in lower case ("thanadon ammat") get capitals, and runs of spaces collapse (QC 30 Oct).
// 13 Nov 2026 (tester): a title in front ("Mr.anuphab Bunla") is dropped, and a word left in lower case beside
// capitalised ones ("Kiattipon phuymart") gets its capital; particles stay small ("da Silva").
const casePerson=(name:string)=>{if(!name)return name;let n=name.replace(/\s+/g,' ').trim().replace(/^(mr|mrs|ms|miss)(\.\s*|\s+)(?=\S)/i,'');
 if(/[A-Z]{3,}/.test(n))n=n.replace(/\b[A-Z]{3,}\b/g,w=>w[0]+w.slice(1).toLowerCase());
 if(/[a-z]/.test(n)&&!/[A-Z]/.test(n))n=n.replace(/(^|[\s'-])([a-z])/g,(_,a,c)=>a+c.toUpperCase());
 n=n.replace(/(^|[\s-])([a-z])([a-z]*)(?=$|[\s-])/g,(m,a:string,c:string,rest:string)=>PARTICLE.test(c+rest)?m:a+c.toUpperCase()+rest);
 return n};
// Foreign (Latin-script) names of three or more words are shown as the first two names (27 Oct, owner): 'Samuel Gomes Da
// Mata' → 'Samuel Gomes'. A particle in second place keeps the name after it ('Joao da Silva …' → 'Joao da Silva').
const PARTICLE=/^(da|de|do|dos|das|del|della|di|du|van|von|der|den|le|la|el|al|bin|e|y)$/i;
export const shortPersonName=(name:string)=>{const w=name.trim().split(/\s+/);if(w.length<3||/[\u0E00-\u0E7F]/.test(name))return name;
 return PARTICLE.test(w[1])?w.slice(0,3).join(' '):w.slice(0,2).join(' ');};
export const personCase=(name:string)=>shortPersonName(casePerson(name));
/** The full official name, for profile headings and search. */
export const personFull=(name:string)=>cleanName(casePerson(name));
/** The name a player is called by: first name (Thai usage); a short particle keeps the next word ("De Araujo", not "De"). */
export const callName=(full:string)=>{const w=full.trim().split(/\s+/);return w.length>1&&w[0].length<=3&&!/^[\u0E00-\u0E7F]/.test(w[0])?`${w[0]} ${w[1]}`:w[0]??''};
/** QC 4 Nov: a few official names arrive broken (a dotted circle and a control character, or a stray Thai tone mark in
 *  front); those characters are dropped, and a name with nothing left reads "—" (unknown). 11 Nov 2026 (testers: "some
 *  names have odd vowels"): the same for a stray mark at the start of any word, a mark typed twice ("ชืื่น"), and a
 *  second vowel stacked on one letter ("เชื้ิอ" — Thai writing never puts two vowels above one letter; the first is
 *  kept); repeated spaces read as one. */
const MARK='\u0E31\u0E34-\u0E3A\u0E47-\u0E4E',ABOVE='\u0E31\u0E34-\u0E37\u0E47';
const LEADING_MARKS=new RegExp(`(^|\\s)[${MARK}]+`,'g'),DOUBLED=new RegExp(`([${MARK}])\\1+`,'g'),STACKED=new RegExp(`([${ABOVE}])([\u0E48-\u0E4C]*)[${ABOVE}]+`,'g');
export const cleanName=(s:string)=>s.replace(/[\u0000-\u001F\u007F-\u009F\u25CC]/g,'').replace(/\s+/g,' ').trim()
 .replace(LEADING_MARKS,'$1').replace(DOUBLED,'$1').replace(STACKED,'$1$2').trim()||'—';
export const personTr=(name:string,nameTh?:string|null)=>cleanName(current==='th'&&thai(nameTh)?nameTh!:personCase(name));
const fallback:I18n={locale:'en',setLocale:()=>{},t:(text,vars)=>fill(singularEn(text,vars),vars),teamName:n=>clubCase(n),personName:n=>cleanName(personCase(n))};
const Context=createContext<I18n>(fallback);

// The chosen language survives client navigations: a page opened from the menu starts in it instead of rendering
// English first and remounting in Thai (that flash was part of the stutter, 26 Oct).
// 9 Nov 2026 (phone review): a visitor who has not picked a language gets Thai — the site is for Thai clubs, and the
// first phone visitor from a club saw it in English. The server renders Thai too, so most visits never switch; a
// visitor who chose English switches once after the first paint. EN stays one tap away.
const DEFAULT_LOCALE:Locale='th';
let knownLocale:Locale|null=null;
export function LocaleProvider({children}:{children:ReactNode}){
 const [locale,setState]=useState<Locale>(()=>knownLocale??DEFAULT_LOCALE);
 // A link can choose the language (14 Nov 2026, owner sending the site to Police Tero's new Japanese head coach in
 // English): ?lang=en or ?lang=th wins over the saved choice and becomes the saved choice, so the rest of the visit
 // stays in it. Without it, the saved choice, then Thai.
 useEffect(()=>{
  let pick:Locale|null=null;
  try{const q=new URLSearchParams(window.location.search).get('lang');if(q==='th'||q==='en')pick=q;}catch{}
  try{if(pick)localStorage.setItem(STORAGE_KEY,pick);else{const saved=localStorage.getItem(STORAGE_KEY);if(saved==='th'||saved==='en')pick=saved;}}catch{}
  knownLocale=pick??DEFAULT_LOCALE;if(pick)setState(pick);
 },[]);
 useEffect(()=>{document.documentElement.lang=locale;},[locale]);
 const setLocale=useCallback((l:Locale)=>{knownLocale=l;setState(l);try{localStorage.setItem(STORAGE_KEY,l);}catch{}},[]);
 const value=useMemo<I18n>(()=>({
  locale,setLocale,
  t:(text,vars)=>fill(locale==='th'?th[text]??text:singularEn(text,vars),vars),
  teamName:name=>locale==='th'?teamThai(name)??clubCase(name):clubCase(name),
  // Cleaned like personTr, so a name reads the same on every page (11 Nov 2026: match day showed "◌ิ").
  personName:(name,nameTh)=>cleanName(locale==='th'&&thai(nameTh)?nameTh!:personCase(name)),
 }),[locale,setLocale]);
 current=locale;setDisplayLocale(locale);
 return <Context.Provider value={value}><Fragment key={locale}>{children}</Fragment></Context.Provider>;
}
export const useI18n=()=>useContext(Context);

/** One button for the other language, for the phone header (13 Nov 2026). */
export function LanguageToggle(){
 const {locale,setLocale}=useI18n();
 const other=locale==='th'?'en':'th';
 return <button type="button" className="gm-lang-toggle" onClick={()=>setLocale(other)} lang={other} aria-label={other==='en'?'English':'ภาษาไทย'}>{other==='en'?'EN':'ไทย'}</button>;
}
export function LanguageSwitch(){
 const {locale,setLocale}=useI18n();
 return <div className="gm-language" role="group" aria-label="Language / ภาษา">
  <button type="button" aria-pressed={locale==='en'} onClick={()=>setLocale('en')}>EN</button>
  <button type="button" aria-pressed={locale==='th'} onClick={()=>setLocale('th')} lang="th">ไทย</button>
 </div>;
}
