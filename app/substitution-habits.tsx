"use client";
// Opposition › Substitutions (26 Oct, Film): how the opponent's head coach uses the bench — when, at what score,
// like-for-like or more attacking, who comes off, who comes on, and goals by substitutes. Official reports only.
import {useMemo} from 'react';
import {archivedMatchReports} from '../application/match-report';
import {seasonData} from '@/application/football-store';
import {fixtureDateLabel as dateLabel} from '../application/matchday-fixture-state.mjs';
import {substitutionHabits,type ScoreState,type SubEvent,type SubstitutionHabits} from '../application/substitution-habits';
import {ClubCrest} from './club-crest';
import {tr,teamTr,personTr,callName} from './i18n';
import './substitution-habits.css';

const titleCase=(s:string)=>s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu,c=>c.toUpperCase());
const STATE:Record<ScoreState,string>={leading:'Leading',level:'Level',trailing:'Trailing'};
const round=(x:number|null)=>x===null?'—':String(Math.round(x));

export function useSubstitutionHabits(club:string|null):SubstitutionHabits|null{
 const season=seasonData().seasonLabel;
 return useMemo(()=>club?substitutionHabits(club,archivedMatchReports,season):null,[club,season]);
}

/** One line for the briefing: when the first change comes and what they do when behind. */
export function substitutionLine(h:SubstitutionHabits|null):string|null{
 if(!h||h.matches.length<2||h.firstSub.avg===null)return null;
 const parts=[tr('First change around {m}′',{m:round(h.firstSub.median)})];
 if(h.firstSub.halfTimeMatches>=2)parts.push(tr('at half-time in {n} of {of}',{n:h.firstSub.halfTimeMatches,of:h.matches.length}));
 const t=h.byState.trailing;if(t.subs>=3)parts.push(tr('when behind, {n} of {of} changes more attacking',{n:t.attacking,of:t.subs}));
 return parts.join(' · ');
}

export function SubstitutionHabitsView({club}:{club:string}){
 const h=useSubstitutionHabits(club);
 if(!h||!h.matches.length)return <div className="or-empty"><h2>{tr('No substitutions read yet')}</h2><p>{tr('Substitutions appear when the official match reports of this club are read.')}</p></div>;
 const name=(p:{name:string;nameTh:string|null})=>callName(personTr(p.name,p.nameTh));
 const sub=(e:SubEvent)=>`${e.minute}′ · ${tr('IN')} ${name(e.on)}${e.on.position?` (${e.on.position})`:''}${e.off?` · ${tr('OUT')} ${name(e.off)}${e.off.position?` (${e.off.position})`:''}`:''} · ${tr(STATE[e.state])}${e.margin?` ${e.margin>0?'+':''}${e.margin}`:''}`;
 const pct=(m:number)=>`${(Math.min(m,95)/95)*100}%`;
 const maxWin=Math.max(1,...h.windows.map(w=>w.count));
 const busiest=[...h.windows].sort((a,b)=>b.count-a.count)[0];
 const reads:string[]=[];
 if(busiest&&busiest.count)reads.push(tr('Most changes come in {w} ({n} of {of})',{w:busiest.label==='HT'?tr('at half-time'):tr('minutes {w}',{w:busiest.label}),n:busiest.count,of:h.totalSubs}));
 const t=h.byState.trailing,l=h.byState.leading;
 if(t.subs>=3)reads.push(tr('When behind: {a} of {n} changes more attacking, average minute {m}',{a:t.attacking,n:t.subs,m:round(t.avgMinute)}));
 if(l.subs>=3)reads.push(tr('When ahead: {d} of {n} changes more defensive, {k} like-for-like',{d:l.defensive,n:l.subs,k:l.like}));
 if(h.subGoals.length)reads.push(tr('Substitutes scored {n} this season',{n:h.subGoals.length}));
 return <div className="sh">
  <section className="sh-top">
   <div className="sh-coach"><small>{tr('Head coach')}</small><b>{h.coach?titleCase(h.coach):'—'}</b><span>{tr('{n} matches read',{n:h.matches.length})}{h.skippedOtherCoach?` · ${tr('{n} under the previous coach left out',{n:h.skippedOtherCoach})}`:''}</span></div>
   <dl className="sh-kpis">
    <div><dt>{tr('First change')}</dt><dd>{round(h.firstSub.median)}′</dd><small>{tr('median · {a}′–{b}′',{a:round(h.firstSub.earliest),b:round(h.firstSub.latest)})}</small></div>
    <div><dt>{tr('At half-time')}</dt><dd>{h.firstSub.halfTimeMatches}<i>/{h.matches.length}</i></dd><small>{tr('matches')}</small></div>
    <div><dt>{tr('Changes per match')}</dt><dd>{h.avgSubs.toFixed(1)}</dd><small>{tr('all five used in {n}',{n:h.usedAll})}</small></div>
    <div><dt>{tr('Goals by substitutes')}</dt><dd>{h.subGoals.length}</dd><small>{h.subGoals.slice(0,2).map(g=>`${name(g)} ${g.minute}′`).join(' · ')||'—'}</small></div>
   </dl>
  </section>
  {reads.length>0&&<ul className="sh-reads">{reads.map(x=><li key={x}>{x}</li>)}</ul>}
  <div className="sh-grid">
   <article className="or-card sh-card">
    <header><h2>{tr('Every change, match by match')}</h2><span className="sh-legend"><i data-s="leading"/>{tr('Leading')}<i data-s="level"/>{tr('Level')}<i data-s="trailing"/>{tr('Trailing')}</span></header>
    <div className="sh-rows">
     <div className="sh-axis"><span/><span/><div>{[0,15,30,45,60,75,90].map(m=><b key={m} style={{left:pct(m)}}>{m===45?tr('HT'):`${m}′`}</b>)}</div></div>
     {[...h.matches].reverse().map(m=><div className="sh-row" key={m.date+m.opponent}>
      <span className="sh-when">{dateLabel(m.date,{day:'numeric',month:'short'})}</span>
      <span className="sh-opp"><ClubCrest name={m.opponent}/><span>{teamTr(m.opponent)}</span><b data-result={m.result}>{m.scored}–{m.conceded}</b></span>
      <div className="sh-line"><i className="sh-ht" style={{left:pct(45)}}/>{m.subs.map((e,i)=><i key={i} className="sh-dot" data-s={e.state} data-k={e.kind??undefined} style={{left:pct(e.base)}} title={sub(e)}>{e.kind==='attacking'?'▲':e.kind==='defensive'?'▼':''}</i>)}</div>
     </div>)}
    </div>
    <div className="sh-windows">{h.windows.map(w=><div key={w.label}><span style={{height:`${(w.count/maxWin)*100}%`}}/><b>{w.count}</b><small>{w.label==='HT'?tr('HT'):w.label}</small></div>)}</div>
    <p className="sh-note">{tr('▲ more attacking (e.g. a forward on for a midfielder) · ▼ more defensive · plain dot like-for-like. Positions are the official ones on the team sheet.')}</p>
   </article>
   <div className="sh-side">
    <article className="or-card sh-card">
     <header><h2>{tr('By the score at the time')}</h2></header>
     <table className="sh-state"><thead><tr><th/><th>{tr('Changes')}</th><th>{tr('Avg min')}</th><th>{tr('First change')}</th><th>{tr('Type')}</th></tr></thead>
      <tbody>{(['leading','level','trailing'] as const).map(s=>{const x=h.byState[s];const n=Math.max(1,x.attacking+x.like+x.defensive);return <tr key={s}><th><i data-s={s}/>{tr(STATE[s])}</th><td>{x.subs}</td><td>{round(x.avgMinute)}{x.subs?'′':''}</td><td>{x.matches?`${round(x.firstSubAvg)}′`:'—'}<small>{x.matches?` (${x.matches})`:''}</small></td>
       <td><span className="sh-mix" title={`▲ ${x.attacking} · = ${x.like} · ▼ ${x.defensive}`}><i data-k="attacking" style={{width:`${x.attacking/n*100}%`}}/><i data-k="like" style={{width:`${x.like/n*100}%`}}/><i data-k="defensive" style={{width:`${x.defensive/n*100}%`}}/></span><small>▲{x.attacking} ={x.like} ▼{x.defensive}</small></td></tr>})}</tbody></table>
    </article>
    <div className="sh-pair">
     <article className="or-card sh-card"><header><h2>{tr('Usually taken off')}</h2></header>
      <ol className="sh-list">{h.offMost.map(p=><li key={p.number}><b>{p.number}</b><span>{name(p)}<small>{p.position}</small></span><em>{tr('{n} of {of} starts',{n:p.times,of:p.of})}</em><i>~{p.avgMinute}′</i></li>)}</ol></article>
     <article className="or-card sh-card"><header><h2>{tr('Usually brought on')}</h2></header>
      <ol className="sh-list">{h.onMost.map(p=><li key={p.number}><b>{p.number}</b><span>{name(p)}<small>{p.position}</small>{p.goals>0&&<small className="sh-goal">⚽ {p.goalMinutes.join(', ')}</small>}</span><em>{tr('{n} of {of} on the bench',{n:p.times,of:p.of})}</em><i>~{p.avgMinute}′</i></li>)}</ol></article>
    </div>
   </div>
  </div>
 </div>;
}
