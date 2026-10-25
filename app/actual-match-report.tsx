"use client";
import {useMemo,useState} from 'react';
import {isScoringEvent, matchEventLabel, scoringSide, type MatchReport} from '../application/match-report';
import {ClubCrest} from './club-crest';
import {displayLocale} from '../application/display-locale.mjs';
import {tr,teamTr,personTr} from './i18n';
import {goalVideosForMatch,videoGoalForEvents,assistState} from '../application/goal-videos';
import {SituationChip,WatchGoal} from './goal-videos';

export function ActualMatchReport({report:r,refreshing=false,onRefresh}:{report:MatchReport;refreshing?:boolean;onRefresh?:()=>void}) {
 const [panel,setPanel]=useState('Overview');
 const name=(side:string,number:number)=>{const p=r.lineups[side as 'home'|'away'].find(p=>p.number===number);return p?personTr(p.name,p.nameTh):String(number);};
 const goals=r.events.filter(isScoringEvent);
 // Goals linked to the official highlight video: assist, situation and a button that opens the video at the goal.
 const videoGoals=useMemo(()=>goalVideosForMatch(r),[r]);
 const video=useMemo(()=>videoGoalForEvents(r.events.filter(isScoringEvent),videoGoals),[r,videoGoals]);
 return <section className="md-report actual-report" aria-label={tr('Match report')} aria-busy={refreshing}>
  <header className="actual-score"><span><ClubCrest name={r.home}/>{teamTr(r.home)}</span><strong>{r.homeScore} – {r.awayScore}</strong><span><ClubCrest name={r.away}/>{teamTr(r.away)}</span></header>
  <p className="md-caption">{new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(r.date+'T12:00:00Z'))} · {r.kickoff??'—'} · {r.venue??'—'}</p>
  <nav className="md-report-nav" aria-label={tr('Report sections')}>{['Overview','Lineups','Events'].map(t=><button key={t} aria-pressed={panel===t} onClick={()=>setPanel(t)}>{tr(t)}</button>)}{onRefresh&&<button type="button" disabled={refreshing} onClick={onRefresh} aria-label={tr('Refresh match report')}>{refreshing?tr('Checking…'):tr('Refresh')}</button>}</nav>
  <div key={panel} className="actual-report-scroll" tabIndex={0} aria-label={tr(panel)}>
   {panel==='Overview'?<>
    <h4>{tr('Goals')}</h4>
    {r.eventsAvailable===false?<p className="md-caption">{tr('Goal scorers will appear when the official match report is processed. Line-ups are available.')}</p>:!goals.length&&<p className="md-caption">{tr('No goals scored.')}</p>}
    <ol className="actual-events actual-goals">{goals.map((e,i)=><li key={i}>
     <b>{`${e.minute}′`}</b><div>
      <small>{teamTr(r[scoringSide(e)!])} · {tr(matchEventLabel(e.type))}</small>
      <span>{name(e.side,e.player)}{e.type==='own_goal'?' (OG)':e.type==='penalty_goal'?' (P)':''}</span>
      {video.get(e)&&<span className="gv-goal-extra"><SituationChip situation={video.get(e)!.situation}/>{video.get(e)!.assist!==null?tr('Assist {name}',{name:name(e.side,video.get(e)!.assist!)}):assistState(video.get(e)!)==='none'?tr('No assist'):tr('Assist —')}</span>}
     </div>
     {video.get(e)&&<WatchGoal goal={video.get(e)!} goals={videoGoals}/>}
    </li>)}</ol>
    <dl><div><dt>{tr('Attendance')}</dt><dd>{r.attendance?.toLocaleString(displayLocale())??'—'}</dd></div><div><dt>{tr('Referee')}</dt><dd>{r.referee??'—'}</dd></div></dl>
   </>:panel==='Lineups'?<div className="actual-lineups">{(['home','away'] as const).map(side=><article key={side}>
    <h4>{teamTr(r[side])}</h4>{[true,false].map(starter=><section key={String(starter)}>
     <h5>{starter?tr('Starting XI'):tr('Substitutes')} · {r.lineups[side].filter(p=>p.starter===starter).length}</h5>
     <table aria-label={`${teamTr(r[side])} ${starter?tr('Starting XI'):tr('Substitutes')}`}>
      <thead><tr><th>{tr('No.')}</th><th>{tr('Player')}</th><th>{tr('Pos.')}</th></tr></thead>
      <tbody>{r.lineups[side].filter(p=>p.starter===starter).map(p=><tr key={p.number}><td>{p.number}</td><td>{personTr(p.name,p.nameTh)}{p.captain&&<b aria-label={tr('Captain')}> · C</b>}</td><td>{p.position??'—'}</td></tr>)}</tbody>
     </table>
    </section>)}
   </article>)}</div>:r.eventsAvailable===false?<p className="md-caption">{tr('Match events will appear when the official match report is processed.')}</p>:<ol className="actual-events">{r.events.map((e,i)=><li key={i}>
    <b>{`${e.minute}′`}</b><div>
     <small>{teamTr(r[e.side as 'home'|'away'])} · {tr(matchEventLabel(e.type))}</small>
     <span>{e.type==='substitution'?tr('IN')+' · ':''}{name(e.side,e.player)}</span>
     {e.type==='own_goal'&&<span className="md-caption">{tr('Goal for {team}',{team:teamTr(r[scoringSide(e)!])})}</span>}
     {e.out!==undefined&&<span className="md-caption">{tr('OUT')} · {name(e.side,e.out)}</span>}
    </div>
   </li>)}</ol>}
  </div>
 </section>;
}
