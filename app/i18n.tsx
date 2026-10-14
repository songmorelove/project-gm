"use client";
/**
 * English/Thai presentation text. English strings are the keys, so an untranslated
 * string simply shows in English. Football facts (names, scores, dates) are never
 * translated here: player and club names switch to their official Thai spelling
 * from the dataset when one exists.
 */
import {createContext,Fragment,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {th} from './i18n-th';
import {thaiLeague2} from '@/application/public-dataset';
import {setDisplayLocale,displayLocale} from '../application/display-locale.mjs';
export {displayLocale};

export type Locale='en'|'th';
const STORAGE_KEY='gm-locale';
type I18n={locale:Locale;setLocale:(l:Locale)=>void;t:(text:string,vars?:Record<string,string|number>)=>string;teamName:(name:string)=>string;personName:(name:string,nameTh?:string|null)=>string};

const fill=(text:string,vars?:Record<string,string|number>)=>vars?text.replace(/\{(\w+)\}/g,(_,k)=>String(vars[k]??`{${k}}`)):text;
const teamTh=new Map(thaiLeague2.teams.map(t=>[t.name,t.nameTh]));
const thai=(s:string|null|undefined)=>Boolean(s&&/[฀-๿]/.test(s));

// The provider remounts its subtree when the language changes, so these module-level
// helpers can be used anywhere in a render (including inside non-hook helpers).
let current:Locale='en';
export const tr=(text:string,vars?:Record<string,string|number>)=>fill(current==='th'?th[text]??text:text,vars);
export const teamTr=(name:string)=>current==='th'?teamTh.get(name)??name:name;
export const personTr=(name:string,nameTh?:string|null)=>current==='th'&&thai(nameTh)?nameTh!:name;
const fallback:I18n={locale:'en',setLocale:()=>{},t:fill,teamName:n=>n,personName:n=>n};
const Context=createContext<I18n>(fallback);

export function LocaleProvider({children}:{children:ReactNode}){
 const [locale,setState]=useState<Locale>('en');
 useEffect(()=>{try{const saved=localStorage.getItem(STORAGE_KEY);if(saved==='th'||saved==='en')setState(saved);}catch{}},[]);
 useEffect(()=>{document.documentElement.lang=locale;},[locale]);
 const setLocale=useCallback((l:Locale)=>{setState(l);try{localStorage.setItem(STORAGE_KEY,l);}catch{}},[]);
 const value=useMemo<I18n>(()=>({
  locale,setLocale,
  t:(text,vars)=>fill(locale==='th'?th[text]??text:text,vars),
  teamName:name=>locale==='th'?teamTh.get(name)??name:name,
  personName:(name,nameTh)=>locale==='th'&&thai(nameTh)?nameTh!:name,
 }),[locale,setLocale]);
 current=locale;setDisplayLocale(locale);
 return <Context.Provider value={value}><Fragment key={locale}>{children}</Fragment></Context.Provider>;
}
export const useI18n=()=>useContext(Context);

export function LanguageSwitch(){
 const {locale,setLocale}=useI18n();
 return <div className="gm-language" role="group" aria-label="Language / ภาษา">
  <button type="button" aria-pressed={locale==='en'} onClick={()=>setLocale('en')}>EN</button>
  <button type="button" aria-pressed={locale==='th'} onClick={()=>setLocale('th')} lang="th">ไทย</button>
 </div>;
}
