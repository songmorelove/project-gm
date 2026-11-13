"use client";
// Opposition › Substitutions (26 Oct, Film): how the opponent's head coach uses the bench — when, at what score,
// like-for-like or more attacking, who comes off, who comes on, and goals by substitutes. Official reports only.
import {useMemo} from 'react';
import {archivedMatchReports} from '../application/match-report';
import {seasonData} from '@/application/football-store';
import {fixtureDateLabel as dateLabel} from '../application/matchday-fixture-state.mjs';
import {substitutionHabits,type ScoreState,type SubstitutionHabits} from '../application/substitution-habits';
import {ClubCrest} from './club-crest';
import {tr,teamTr,personTr,callName} from './i18n';
import {reportsInScope,useReportScope} from './opposition-briefing';
import './substitution-habits.css';

const titleCase=(s:string)=>s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu,c=>c.toUpperCase());
const round=(x:number|null)=>x===null?'—':String(Math.round(x));

/** `scoped` (12 Nov 2026, testers: the summary said "first change 52′" from league matches and "around 54 · 4 of 12
 *  matches" from every competition, side by side): the opposition report reads the league / all-competitions switch. */
export function useSubstitutionHabits(club:string|null,scoped=false):SubstitutionHabits|null{
 const season=seasonData().seasonLabel,scope=useReportScope();
 return useMemo(()=>club?substitutionHabits(club,scoped?reportsInScope(club,scope):archivedMatchReports,season):null,[club,season,scoped,scope]);
}

/** One line for the briefing: when the first change comes and what they do when behind. */
export function substitutionLine(h:SubstitutionHabits|null):string|null{
 if(!h||h.matches.length<2||h.firstSub.avg===null)return null;
 const parts=[tr('First change around {m}′',{m:round(h.firstSub.avg)})];
 if(h.firstSub.halfTimeMatches>=2)parts.push(tr('at half-time in {n} of {of}',{n:h.firstSub.halfTimeMatches,of:h.matches.length}));
 const t=h.byState.trailing;if(t.subs>=3)parts.push(tr('when behind, {n} of {of} changes more attacking',{n:t.attacking,of:t.subs}));
 return parts.join(' · ');
}

/** Plain words for the position on the team sheet. */
const POS_WORD:Record<string,string>={GK:'Goalkeeper',DF:'Defender',MF:'Midfielder',FW:'Forward'};
const WINDOW_WORD:Record<string,string>={'1-45':'First half','HT':'Half-time break','47-60':'46–60′','61-75':'61–75′','76-90+':'Last 15 minutes'};
/** What the coach usually does in one score situation, in one sentence. */
function habitIn(x:SubstitutionHabits['byState'][ScoreState]):{what:string;detail:string}|null{
 if(!x.subs)return null;
 const kinds:[string,number][]=[['attacking',x.attacking],['like',x.like],['defensive',x.defensive]];
 const [kind,n]=[...kinds].sort((a,b)=>b[1]-a[1])[0];
 const what=n===0?'Changes players':kind==='attacking'?'Brings on more attacking players':kind==='defensive'?'Brings on more defensive players':'Swaps like for like (same position)';
 return {what,detail:tr('{n} changes · usually around minute {m}',{n:x.subs,m:round(x.avgMinute)})};
}

/** Opposition › Substitutions, written for coaches rather than analysts (27 Oct, Film: "hard to read for people who are
 *  not data people"): four plain statements, when the changes come, what happens when they are ahead / level / behind,
 *  who usually comes off and on; every match's changes are one click away. */
export function SubstitutionHabitsView({club}:{club:string}){
 const h=useSubstitutionHabits(club,true),scope=useReportScope();
 if(!h||!h.matches.length)return <div className="or-empty"><h2>{tr('No substitutions read yet')}</h2><p>{tr('Substitutions appear when the official match reports of this club are read.')}</p></div>;
 const name=(p:{name:string;nameTh:string|null})=>callName(personTr(p.name,p.nameTh));
 const maxWin=Math.max(1,...h.windows.map(w=>w.count));
 const busiest=[...h.windows].sort((a,b)=>b.count-a.count)[0];
 const N=h.matches.length;
 return <div className="sh sh2">
  <section className="sh2-top">
   <div className="sh2-coach"><small>{tr('Head coach')}</small><b>{h.coach?titleCase(h.coach):'—'}</b><span>{tr('From their last {n} matches',{n:N})} · {scope==='league'?tr('League matches'):tr('All competitions')}{h.skippedOtherCoach?` · ${tr('{n} matches under earlier coaches left out',{n:h.skippedOtherCoach})}`:''}</span></div>
   <div className="sh2-fact"><small>{tr('First change')}</small><b>{tr('Around minute {m}',{m:round(h.firstSub.avg)})}</b><span>{h.firstSub.halfTimeMatches?tr('At half-time in {n} of {of} matches',{n:h.firstSub.halfTimeMatches,of:N}):tr('Earliest {a}′ · latest {b}′',{a:round(h.firstSub.earliest),b:round(h.firstSub.latest)})}</span></div>
   <div className="sh2-fact"><small>{tr('Changes most often')}</small><b>{busiest&&busiest.count?tr(WINDOW_WORD[busiest.label]):'—'}</b><span>{busiest?tr('{n} of {of} changes',{n:busiest.count,of:h.totalSubs}):''}</span></div>
   <div className="sh2-fact"><small>{tr('Players changed per match')}</small><b>{tr('{n} players',{n:Math.round(h.avgSubs*10)/10})}</b><span>{tr('All five used in {n} of {of} matches',{n:h.usedAll,of:N})}</span></div>
   <div className="sh2-fact" data-good={h.subGoals.length>0||undefined}><small>{tr('Goals by substitutes')}</small><b>{h.subGoals.length?tr('{n} goals',{n:h.subGoals.length}):tr('None yet')}</b><span>{h.subGoals.slice(0,2).map(g=>`${name(g)} ${g.minute}′`).join(' · ')}</span></div>
  </section>
  <div className="sh2-grid">
   <article className="or-card sh-card sh2-when">
    <header><h2>{tr('When do they make changes?')}</h2><span>{tr('{n} changes in {of} matches',{n:h.totalSubs,of:N})}</span></header>
    <div className="sh2-bars">{h.windows.map(w=><div key={w.label} data-top={w===busiest&&w.count>0||undefined}><b>{w.count}</b><span style={{height:`${Math.max(4,(w.count/maxWin)*100)}%`}}/><small>{tr(WINDOW_WORD[w.label])}</small></div>)}</div>
   </article>
   <article className="or-card sh-card sh2-score">
    <header><h2>{tr('What do they do at each score?')}</h2></header>
    <ul>{(['trailing','level','leading'] as const).map(s=>{const x=habitIn(h.byState[s]);return <li key={s} data-s={s}>
     <span className="sh2-state">{tr(s==='trailing'?'When behind':s==='level'?'When level':'When ahead')}</span>
     {x?<span className="sh2-what"><b>{tr(x.what)}</b><small>{x.detail}</small></span>:<span className="sh2-what"><small>{tr('No changes made in this situation yet')}</small></span>}</li>})}</ul>
   </article>
   <article className="or-card sh-card sh2-who">
    <header><h2>{tr('Usually taken off')}</h2></header>
    <ol>{h.offMost.slice(0,4).map(p=><li key={p.number}><b>#{p.number}</b><span>{name(p)}<small>{p.position?tr(POS_WORD[p.position]??p.position):''}</small></span><em>{tr('Off in {n} of {of} starts',{n:p.times,of:p.of})}<small>{tr('around minute {m}',{m:p.avgMinute})}</small></em></li>)}</ol>
    <header><h2>{tr('Usually brought on')}</h2></header>
    <ol>{h.onMost.slice(0,4).map(p=><li key={p.number}><b>#{p.number}</b><span>{name(p)}<small>{p.position?tr(POS_WORD[p.position]??p.position):''}{p.goals>0?` · ⚽ ${p.goalMinutes.join(', ')}`:''}</small></span><em>{tr('On in {n} matches',{n:p.times})}<small>{tr('around minute {m}',{m:p.avgMinute})}</small></em></li>)}</ol>
   </article>
  </div>
  <details className="or-card sh-card sh2-all">
   <summary>{tr('See every change, match by match')} <small>({N})</small></summary>
   <div className="sh2-matches">{[...h.matches].reverse().map(m=><section key={m.date+m.opponent}>
    <h3>{dateLabel(m.date,{day:'numeric',month:'short'})} · <ClubCrest name={m.opponent}/>{teamTr(m.opponent)} <b data-result={m.result}>{m.scored}–{m.conceded}</b></h3>
    {m.subs.length?<ul>{m.subs.map((e,i)=><li key={i}><time>{e.minute}′</time><span className="in">{tr('On')} {name(e.on)}</span>{e.off&&<span className="out">{tr('Off')} {name(e.off)}</span>}<i data-s={e.state}>{tr(e.state==='leading'?'while ahead':e.state==='trailing'?'while behind':'while level')}</i></li>)}</ul>:<p>{tr('No changes')}</p>}
   </section>)}</div>
  </details>
 </div>;
}
