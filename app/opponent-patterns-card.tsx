"use client";
import {useMemo} from 'react';
import {archivedMatchReports} from '../application/match-report';
import {opponentPatterns,median} from '../application/opponent-patterns';
import {getTeamPlayers} from '../application/team-players';
import {tr,personTr} from './i18n';

/** Season patterns from official match reports: when goals happen, discipline, changes, usual XI. */
export function OpponentPatternsCard({club,season}:{club:string;season:string}){
 const p=useMemo(()=>opponentPatterns(club,archivedMatchReports,season),[club,season]);
 if(!p.lineupMatches)return null;
 const max=Math.max(1,...p.periods.flatMap(x=>[x.scored,x.conceded]));
 const firstSub=median(p.firstSubMinutes);
 // Match-report names are printed in capitals; show the official squad name when number and a name word agree.
 const squad=getTeamPlayers(club)??[];
 const words=(n:string)=>new Set(n.toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
 const display=(number:number,name:string,nameTh:string|null)=>{const w=words(name);const hit=squad.find(x=>x.shirtNumber===number&&[...words(x.name)].some(v=>w.has(v)));return hit?personTr(hit.name,hit.nameTh):personTr(name,nameTh);};
 return <article className="or-card or-patterns">
  <header><h2>{tr('How their matches go')}</h2><span>{tr('From {n} official match reports this season',{n:p.eventMatches})}</span></header>
  <div className="or-patterns-grid">
   <section aria-label={tr('Goals by period')}>
    <h3>{tr('Goals by period')}</h3>
    <div className="or-timeline" role="img" aria-label={p.periods.map(x=>`${x.label}′: ${tr('Scored')} ${x.scored}, ${tr('Conceded')} ${x.conceded}`).join('; ')}>
     <span className="or-axis-label scored">{tr('Scored')}</span><span className="or-axis-label conceded">{tr('Conceded')}</span>
     <div className="or-columns-wrap"><ol className="or-columns">{p.periods.map(x=><li key={x.label}>
      <div className="or-col-up"><b>{x.scored||''}</b><i style={{height:`${Math.round(x.scored/max*60)}px`}}/></div>
      <div className="or-col-down"><i style={{height:`${Math.round(x.conceded/max*60)}px`}}/><b>{x.conceded||''}</b></div>
      <span>{x.label}′</span>
     </li>)}</ol>
     {firstSub!==null&&<span className="or-sub-marker" style={{left:`${Math.min(100,firstSub/90*100)}%`}}><em>{tr('First change ~{m}′',{m:firstSub})}</em></span>}</div>
    </div>
    <dl className="or-mini-stats">
     <div><dt>{tr('Yellow cards')}</dt><dd>{p.eventMatches?p.yellow:'—'}</dd></div>
     <div><dt>{tr('Sent off')}</dt><dd>{p.eventMatches?p.sentOff:'—'}</dd></div>
     <div><dt>{tr('First change (median)')}</dt><dd>{firstSub!==null?`${firstSub}′`:'—'}</dd></div>
    </dl>
   </section>
   <section aria-label={tr('Most used starters')}>
    <h3>{tr('Most used starters')}<small>{tr('Starts in {n} matches',{n:p.lineupMatches})}</small></h3>
    <ol className="or-usual">{p.usualStarters.map(s=><li key={s.number}><span className="or-key-number">{s.number}</span><span className="or-key-name">{display(s.number,s.name,s.nameTh)}</span><small>{s.position??'—'}</small><strong>{s.starts}</strong></li>)}</ol>
   </section>
  </div>
 </article>;
}
