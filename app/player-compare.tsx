"use client";
/**
 * Player comparison ("เทียบนักเตะ", 5 Nov 2026). Players are picked in Player search (a tick on each row, a button on
 * the selected player and on any player profile); the picks wait in a bar until "Compare" opens them side by side.
 * The address keeps the comparison (?compare=id1,id2[,id3]) so the link can be shared. League figures from the
 * player search rows (official); assists only where the league records them or its highlights were all read;
 * best value per row marked; unknown is "—".
 */
import {useMemo,useState,useSyncExternalStore} from 'react';
import {ArrowLeft,Check,GitCompareArrows,Link2,Plus,X} from 'lucide-react';
import type {SearchRow} from '@/application/player-search';
import {archivedMatchReports,type MatchReport} from '@/application/match-report';
import {seasonData} from '@/application/football-store';
import {formationFor,slotRole} from '@/application/formations';
import {videoAssistRows} from '@/application/team-players';
import {MAX_COMPARE,compareId,togglePick,withCompare,bestOf,assistValue,roleHistory} from '@/application/player-compare';
import {usePublicFootballContext} from './public-football-context';
import {ClubCrest} from './club-crest';
import {useI18n} from './i18n';
import './player-compare.css';

// ---- Picks waiting in the compare bar: kept for this tab (a profile opened in between keeps them). ----
const KEY='gm-compare-picks';
let picks:string[]=(()=>{try{return typeof sessionStorage==='undefined'?[]:JSON.parse(sessionStorage.getItem(KEY)??'[]').filter((x:unknown)=>typeof x==='string').slice(0,MAX_COMPARE)}catch{return []}})();
const listeners=new Set<()=>void>();
export function setPicks(next:string[]){picks=next.slice(0,MAX_COMPARE);try{sessionStorage.setItem(KEY,JSON.stringify(picks))}catch{}listeners.forEach(f=>f());}
const EMPTY:string[]=[];
export function usePicks(){return useSyncExternalStore(f=>{listeners.add(f);return()=>{listeners.delete(f)}},()=>picks,()=>EMPTY);}

/** The tick on a search row. */
export function PickBox({row}:{row:SearchRow}){
 const {t,personName}=useI18n();const list=usePicks(),id=compareId(row),on=list.includes(id),full=!on&&list.length>=MAX_COMPARE;
 return <label className="pc-tick" title={full?t('Up to {n} players',{n:MAX_COMPARE}):t('Compare')} onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}>
  <input type="checkbox" checked={on} disabled={full} onChange={()=>setPicks(togglePick(list,id))} aria-label={t('Compare {name}',{name:personName(row.player.name,row.player.nameTh)})}/></label>;
}

/** Add / remove button for the selected player card. */
export function PickButton({row}:{row:SearchRow}){
 const {t}=useI18n();const list=usePicks(),id=compareId(row),on=list.includes(id),full=!on&&list.length>=MAX_COMPARE;
 return <button type="button" className="pc-pick" aria-pressed={on} disabled={full} onClick={()=>setPicks(togglePick(list,id))}>{on?<Check size={14} aria-hidden/>:<GitCompareArrows size={14} aria-hidden/>}{on?t('In the comparison'):t('Compare')}</button>;
}

/** The bar above the results: the picked players and the way into the comparison. */
export function CompareBar({rows,onCompare}:{rows:readonly SearchRow[];onCompare:(ids:string[])=>void}){
 const {t,personName}=useI18n();const list=usePicks();
 if(!list.length)return null;
 const name=(id:string)=>{const r=rows.find(x=>compareId(x)===id);return r?personName(r.player.name,r.player.nameTh):'—'};
 return <div className="pc-bar" role="region" aria-label={t('Compare players')}>
  <GitCompareArrows size={16} aria-hidden/><b>{t('Compare')}</b>
  <span className="pc-bar-list">{list.map(id=><button type="button" key={id} className="pc-bar-chip" onClick={()=>setPicks(list.filter(x=>x!==id))} aria-label={t('Remove {name}',{name:name(id)})}>{name(id)}<X size={11} aria-hidden/></button>)}</span>
  {list.length<2?<small>{t('Tick one more player')}</small>:<button type="button" className="pc-go" onClick={()=>onCompare(list)}>{t('Compare {n} players',{n:list.length})}</button>}
  <button type="button" className="pc-bar-clear" onClick={()=>setPicks([])}>{t('Clear')}</button>
 </div>;
}

/** On a player profile: put him in the comparison and go to it (or to Player search to pick one more). */
export function CompareFromProfile({player}:{player:{providerPersonId:number|null;rowKey:string}}){
 const {t}=useI18n();const context=usePublicFootballContext();const list=usePicks();
 const id=compareId({player}),next=list.includes(id)?list:togglePick(list,id);
 const target=next.length>=2?withCompare('/#players',next):'/#players';
 return <a className="pc-profile" href={context?.href(target)??target} onClick={()=>setPicks(next)} title={t('Compare with other players')}><GitCompareArrows size={14} aria-hidden/>{next.length>=2?t('Compare {n} players',{n:next.length}):t('Compare')}</a>;
}

type Line={label:string;values:(number|null)[];better?:'high'|'low';format?:(v:number)=>string;note?:string};
const roleOf=(r:MatchReport,side:'home'|'away',n:number)=>{
 const f=formationFor({tournament:r.tournament,date:r.date,home:r.home,away:r.away},side==='home'?r.home:r.away);
 if(!f)return null;
 for(let li=0;li<f.lines.length;li++){const i=f.lines[li].indexOf(n);if(i>=0)return slotRole(f.lines,li,i).role;}
 return null;
};

/** The comparison: one column per player, one row per figure, the best of each row marked. */
export function PlayerCompare({rows,ids,onBack,onOpen,onChange}:{rows:(SearchRow|null)[];ids:string[];onBack:()=>void;onOpen:(row:SearchRow)=>void;onChange:(ids:string[])=>void}){
 const {t,teamName,personName}=useI18n();
 const season=seasonData().seasonLabel;
 const [copied,setCopied]=useState(false);
 const list=rows.map((r,i)=>({r,id:ids[i]}));
 const shown=list.filter((x):x is {r:SearchRow;id:string}=>!!x.r);
 const extra=useMemo(()=>shown.map(({r})=>{
  const a=assistValue(r.player.stats.assists,videoAssistRows(r.club),r.player.rowKey);
  return {assists:a,roles:roleHistory(r.player,r.club,archivedMatchReports,season,roleOf)};
 }),[shown.map(x=>x.id).join(','),season]); // eslint-disable-line react-hooks/exhaustive-deps
 const allPlayed=shown.every(({r})=>(r.minutes??0)>0);
 const lines:Line[]=[
  {label:'Age',values:shown.map(({r})=>r.age)},
  {label:'Height',values:shown.map(({r})=>r.height),format:v=>`${v} cm`},
  {label:'Apps',values:shown.map(({r})=>r.apps),better:'high'},
  {label:'Starts',values:shown.map(({r})=>r.starts),better:'high'},
  {label:'Minutes',values:shown.map(({r})=>r.minutes),better:'high'},
  {label:'Goals',values:shown.map(({r})=>r.goals),better:'high'},
  {label:'Goals per 90',values:shown.map(({r})=>r.goalsPer90),better:'high',format:v=>v.toFixed(2),note:t('From 90 league minutes up')},
  {label:'Assists',values:extra.map(x=>x.assists.value),better:'high',note:extra.some(x=>x.assists.source==='video')?t('Assists read from the official highlight clips where the league does not record them'):undefined},
  {label:'Yellow cards',values:shown.map(({r})=>r.yellows),better:allPlayed?'low':undefined},
  {label:'Red cards',values:shown.map(({r})=>r.reds),better:allPlayed?'low':undefined},
 ];
 const href=typeof window!=='undefined'?window.location.href:'';
 const copy=async()=>{try{await navigator.clipboard.writeText(href);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{setCopied(false)}};
 const style={'--pc-n':String(shown.length)} as React.CSSProperties;
 return <section className="pc" aria-labelledby="pc-title" style={style} data-n={shown.length}>
  <header className="pc-head">
   <button type="button" className="to-back pc-back" onClick={onBack}><ArrowLeft size={16} aria-hidden/>{t('Back to Player search')}</button>
   <h1 id="pc-title">{t('Compare players')}</h1>
   <button type="button" className="pc-copy" onClick={copy}><Link2 size={14} aria-hidden/>{copied?t('Link copied'):t('Copy link')}</button>
  </header>
  {list.some(x=>!x.r)&&<p className="pc-missing">{t('{n} player(s) in this link are not in this season’s league squads.',{n:list.filter(x=>!x.r).length})}</p>}
  <div className="pc-grid">
   <div className="pc-row pc-people"><span className="pc-label" aria-hidden/>
    {shown.map(({r,id})=><article key={id} className="pc-person" data-position={r.player.position}>
     <button type="button" className="pc-remove" onClick={()=>onChange(ids.filter(x=>x!==id))} aria-label={t('Remove {name}',{name:personName(r.player.name,r.player.nameTh)})}><X size={14} aria-hidden/></button>
     <span className="pc-num">{r.player.shirtNumber??'—'}</span>
     <button type="button" className="pc-name" onClick={()=>onOpen(r)}>{personName(r.player.name,r.player.nameTh)}</button>
     <span className="pc-club"><ClubCrest name={r.club}/>{teamName(r.club)}</span>
     <span className="pc-pos"><span className="tp-position" data-position={r.player.position}>{r.player.position}</span>{r.league}</span>
    </article>)}
    {shown.length<MAX_COMPARE&&<button type="button" className="pc-add" onClick={()=>{setPicks(ids);onBack()}}><Plus size={16} aria-hidden/>{t('Add a player')}</button>}
   </div>
   {lines.map(l=>{const best=l.better?bestOf(l.values,l.better):l.values.map(()=>false);
    return <div className="pc-row" key={l.label}><span className="pc-label">{t(l.label)}{l.note&&<small>{l.note}</small>}</span>
     {l.values.map((v,i)=><span key={i} className="pc-val" data-best={best[i]||undefined}>{v===null?'—':l.format?l.format(v):v}{best[i]&&<i className="sr-only"> ({t('best')})</i>}</span>)}
    </div>})}
   <div className="pc-row pc-roles"><span className="pc-label">{t('Position history')}<small>{t('Official team sheets; roles from the match video’s line-up graphic')}</small></span>
    {extra.map((x,i)=><span key={i} className="pc-val pc-text">
     <span>{x.roles.listed.length?x.roles.listed.map(([p,n])=>`${p} ${n}`).join(' · '):'—'}</span>
     {x.roles.roles.length>0&&<small>{x.roles.roles.map(([role,n])=>`${t(role)} ${n}`).join(' · ')}</small>}
     <small>{t('{s} starts · {d} read from video',{s:x.roles.starts,d:x.roles.drawn})}</small>
    </span>)}
   </div>
  </div>
  <p className="pc-note">{t('League figures for {season} · the best of each row is marked · unknown is “—”',{season})}</p>
 </section>;
}
