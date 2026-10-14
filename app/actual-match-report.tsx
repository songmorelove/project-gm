"use client";
import {useState} from 'react';
import {isScoringEvent, matchEventLabel, scoringSide, type MatchReport} from '../application/match-report';
import {ClubCrest} from './club-crest';
import {displayLocale} from '../application/display-locale.mjs';

export function ActualMatchReport({report:r,refreshing=false,onRefresh}:{report:MatchReport;refreshing?:boolean;onRefresh?:()=>void}) {
 const [panel,setPanel]=useState('Overview');
 const name=(side:string,number:number)=>r.lineups[side as 'home'|'away'].find(p=>p.number===number)?.name??String(number);
 const goals=r.events.filter(isScoringEvent);
 return <section className="md-report actual-report" aria-label="Match report" aria-busy={refreshing}>
  <header className="actual-score"><span><ClubCrest name={r.home}/>{r.home}</span><strong>{r.homeScore} – {r.awayScore}</strong><span><ClubCrest name={r.away}/>{r.away}</span></header>
  <p className="md-caption">{new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(r.date+'T12:00:00Z'))} · {r.kickoff??'—'} · {r.venue??'—'}</p>
  <nav className="md-report-nav" aria-label="Report sections">{['Overview','Lineups','Events'].map(t=><button key={t} aria-pressed={panel===t} onClick={()=>setPanel(t)}>{t}</button>)}{onRefresh&&<button type="button" disabled={refreshing} onClick={onRefresh} aria-label="Refresh match report">{refreshing?'Checking…':'Refresh'}</button>}</nav>
  <div key={panel} className="actual-report-scroll" tabIndex={0} aria-label={`${panel} match details`}>
   {panel==='Overview'?<>
    <h4>Goals</h4>
    {r.eventsAvailable===false?<p className="md-caption">Goal scorers will appear when the official match report is processed. Line-ups are available.</p>:!goals.length&&<p className="md-caption">No goals scored.</p>}
    <ol className="actual-events actual-goals">{goals.map((e,i)=><li key={i}>
     <b>{e.minute}′</b><div>
      <small>{r[scoringSide(e)!]} · {matchEventLabel(e.type)}</small>
      <span>{name(e.side,e.player)}{e.type==='own_goal'?' (OG)':e.type==='penalty_goal'?' (P)':''}</span>
     </div>
    </li>)}</ol>
    <dl><div><dt>Attendance</dt><dd>{r.attendance?.toLocaleString(displayLocale())??'—'}</dd></div><div><dt>Referee</dt><dd>{r.referee??'—'}</dd></div></dl>
   </>:panel==='Lineups'?<div className="actual-lineups">{(['home','away'] as const).map(side=><article key={side}>
    <h4>{r[side]}</h4>{[true,false].map(starter=><section key={String(starter)}>
     <h5>{starter?'Starting XI':'Substitutes'} · {r.lineups[side].filter(p=>p.starter===starter).length}</h5>
     <table aria-label={`${r[side]} ${starter?'Starting XI':'Substitutes'}`}>
      <thead><tr><th>No.</th><th>Player</th><th>Pos.</th></tr></thead>
      <tbody>{r.lineups[side].filter(p=>p.starter===starter).map(p=><tr key={p.number}><td>{p.number}</td><td>{p.name}{p.captain&&<b aria-label="Captain"> · C</b>}</td><td>{p.position??'—'}</td></tr>)}</tbody>
     </table>
    </section>)}
   </article>)}</div>:r.eventsAvailable===false?<p className="md-caption">Match events will appear when the official match report is processed.</p>:<ol className="actual-events">{r.events.map((e,i)=><li key={i}>
    <b>{e.minute}′</b><div>
     <small>{r[e.side as 'home'|'away']} · {matchEventLabel(e.type)}</small>
     <span>{e.type==='substitution'?'IN · ':''}{name(e.side,e.player)}</span>
     {e.type==='own_goal'&&<span className="md-caption">Goal for {r[scoringSide(e)!]}</span>}
     {e.out!==undefined&&<span className="md-caption">OUT · {name(e.side,e.out)}</span>}
    </div>
   </li>)}</ol>}
  </div>
 </section>;
}
