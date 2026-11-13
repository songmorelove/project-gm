"use client";
import {useMemo} from 'react';
import {archivedMatchReports} from '../application/match-report';
import {opponentPatterns,averageMinute} from '../application/opponent-patterns';
import {getTeamPlayers} from '../application/team-players';
import {tr,personTr} from './i18n';

/** Season patterns from official match reports: when goals happen, discipline, changes, usual XI. */
export function OpponentPatternsCard({club,season}:{club:string;season:string}){
 const p=useMemo(()=>opponentPatterns(club,archivedMatchReports,season),[club,season]);
 if(!p.lineupMatches)return null;
 const max=Math.max(1,...p.periods.flatMap(x=>[x.scored,x.conceded]));
 const firstSub=averageMinute(p.firstSubMinutes);
 // Match-report names are printed in capitals; show the official squad name when number and a name word agree.
 const squad=getTeamPlayers(club)??[];
 const words=(n:string)=>new Set(n.toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
 const display=(number:number,name:string,nameTh:string|null)=>{const w=words(name);const hit=squad.find(x=>x.shirtNumber===number&&[...words(x.name)].some(v=>w.has(v)));return hit?personTr(hit.name,hit.nameTh):personTr(name,nameTh);};
 // Given name on the pitch, as players are known in Thai football; the full name is in the label.
 const shortName=(n:string)=>{const w=n.split(/\s+/);return /^(de|da|do|dos|das|del|di|van|von|le|la|el|al|bin)$/i.test(w[0])&&w[1]?`${w[0]} ${w[1]}`:w[0];};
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
     <div><dt>{tr('First change (average)')}{firstSub!==null&&p.firstSubOtherCoach>0&&<small>{tr('current head coach · {n} matches',{n:p.firstSubMinutes.length})}</small>}</dt><dd>{firstSub!==null?`${firstSub}′`:'—'}</dd></div>
    </dl>
   </section>
   <section aria-label={tr('Most used starters')}>
    <h3>{tr('Most used starters')}<small>{tr('Starts in {n} matches',{n:p.lineupMatches})}</small></h3>
    <div className="or-pitch" role="img" aria-label={p.usualStarters.map(s=>`${s.number} ${display(s.number,s.name,s.nameTh)} (${s.position??'—'}), ${s.starts}`).join('; ')}>
     {(['FW','MF','DF','GK'] as const).map(pos=>{const line=p.usualStarters.filter(s=>s.position===pos).sort((a,b)=>a.number-b.number);return line.length?<div key={pos} className="or-pitch-line">{line.map(s=><span key={s.number} className="or-pitch-player" data-position={pos}><b>{s.number}</b><span>{shortName(display(s.number,s.name,s.nameTh))}</span><small>{tr('{n} starts',{n:s.starts})}</small></span>)}</div>:null;})}
    </div>
    {p.usualStarters.some(s=>!['GK','DF','MF','FW'].includes(s.position??''))&&<p className="or-pitch-note">{tr('Position not recorded')}: {p.usualStarters.filter(s=>!['GK','DF','MF','FW'].includes(s.position??'')).map(s=>`${s.number} ${display(s.number,s.name,s.nameTh)}`).join(', ')}</p>}
    <p className="or-pitch-note">{tr('The {n} players with the most starts, placed by registered position. Not a predicted formation.',{n:p.usualStarters.length})}</p>
   </section>
  </div>
 </article>;
}
