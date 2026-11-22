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
import {clubCase,personCase,personFull,shortPersonName,callName,cleanName} from '@/application/person-names';
// Name display rules live in application/person-names.ts (22 Nov 2026: the server draws the shared dream-team picture too).
export {clubCase,personCase,personFull,shortPersonName,callName,cleanName};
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
