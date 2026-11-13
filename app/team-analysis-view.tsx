"use client";
/**
 * Squad → Our team: the club's own season from official data (application/team-analysis.ts):
 * takeaways, goals by period, late goals that changed results, depth by position and availability signals.
 */
import {useEffect,useMemo} from 'react';
import {periodPeak} from '../application/period-peak';
import {TrendingDown,TrendingUp,Repeat2,UserX} from 'lucide-react';
import {archivedMatchReports} from '../application/match-report';
import {teamAnalysis} from '../application/team-analysis';
import {absentRegulars} from '../application/team-analysis';
import {recentInvolvement} from '../application/squad-involvement';
import {clubDiscipline,nextMatchDiscipline} from '../application/discipline';
import {leagueOf,competitions,competitionKind,competitionById,competitionShort,seasonData} from '../application/football-store';
import type {TeamPlayer} from '../application/team-players';
import {fixtureDateLabel as dateLabel} from '../application/matchday-fixture-state.mjs';
import {ClubCrest} from './club-crest';
import {tr,teamTr,personTr,callName} from './i18n';
import {reportsInScope,useReportScope} from './opposition-briefing';
import './team-analysis.css';

const POS:Record<string,string>={GK:'Goalkeepers',DF:'Defenders',MF:'Midfielders',FW:'Forwards'};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());

export function TeamAnalysisView({club,season,players}:{club:string;season:string;players:TeamPlayer[]}){
 const league=leagueOf(club);
 // League matches by default, like the opposition report (12 Nov 2026, owner); the switch sits above this view.
 const scope=useReportScope();
 const a=useMemo(()=>league?teamAnalysis(club,league,reportsInScope(club,scope),season,players):null,[club,league,season,players,scope]);
 const scopeText=scope==='league'?tr('League matches'):tr('All competitions');
 const next=useMemo(()=>nextMatchDiscipline(club,competitions(),competitionKind,archivedMatchReports,season,today()),[club,season]);
 const leagueWatch=useMemo(()=>league?clubDiscipline(club,league,competitionKind(league),archivedMatchReports,season):null,[club,league,season]);
 const absent=useMemo(()=>{const r=recentInvolvement(club,players,seasonData().lineups??[]);return absentRegulars(r.roles as Record<string,string[]>,players);},[club,players]);
 // Home's card warnings open this view at the card table (?focus=cards).
 useEffect(()=>{if(typeof window==='undefined'||new URLSearchParams(window.location.search).get('focus')!=='cards')return;
  const t=setTimeout(()=>document.getElementById('ta-cards')?.scrollIntoView({block:'start'}),250);return()=>clearTimeout(t);},[]);
 if(!a||!league)return <p className="ta-empty">{tr('No league data for this club yet.')}</p>;
 const lost=a.lateSwings.reduce((t,s)=>t+Math.min(0,s.pointsChange),0),won=a.lateSwings.reduce((t,s)=>t+Math.max(0,s.pointsChange),0);
 const scored=a.patterns.periods.map(p=>p.scored),conceded=a.patterns.periods.map(p=>p.conceded);
 const bestScore=scored.indexOf(Math.max(...scored)),worstConcede=conceded.indexOf(Math.max(...conceded));
 // A period is "most" only when it leads alone with 3+ of 6+ goals, as in the opposition report (11 Nov testers:
 // "most 31–45" when it was 3-3-3). Ties name every leading period; too few goals say so instead of a pattern.
 // One rule on every page (application/period-peak.ts, 12 Nov 2026): three or more level periods are a spread.
 const scorePeak=periodPeak(scored),concedePeak=periodPeak(conceded);
 const periodList=(at:number[])=>at.map(i=>a.patterns.periods[i].label+'′').join(', ');
 const max=Math.max(1,...scored,...conceded);
 const byNumber=(n:number)=>players.find(p=>p.shirtNumber===n);
 const pname=(n:number,fallback:string)=>{const p=byNumber(n);return `#${n} ${p?personTr(p.name,p.nameTh):fallback}`;};
 // One line per player: a player already flagged for cards carries his "not in the squad" note on that line.
 // Sendings-off in the last league matches (12 Nov 2026, testers: our top scorer's red card was on the match report but the
 // availability said "reason not in the data"). The minimum ban may already be served; a longer one would not be in the data.
 const reds=(leagueWatch?.recentSendingsOff??[]).filter((p,i,all)=>!next?.suspended.some(s=>s.number===p.number)&&all.findIndex(x=>x.number===p.number)===i);
 const flagged=new Set([...(next?.suspended??[]),...(next?.yellowRule?next.atRisk:leagueWatch?.atRisk??[]),...reds].map(p=>p.number));
 const sentText=(s:{date:string;second:boolean})=>{const d=dateLabel(s.date,{day:'numeric',month:'short'});return s.second?tr('sent off for a second yellow {d}',{d}):tr('sent off {d}',{d});};
 const absentText=(n:number)=>n===1?tr('not in the last matchday squad'):tr('not in the last {n} matchday squads',{n});
 const alsoAbsent=(n:number)=>{const x=absent.find(y=>y.player.shirtNumber===n);return x?` · ${absentText(x.outLast)}`:''};
 // Players missing from recent squads, one row per run length (e.g. all who missed only the last match), with that match.
 const involvement=recentInvolvement(club,players,seasonData().lineups??[]);
 const lastMatch=involvement.matches[involvement.matches.length-1]??null,lastComp=lastMatch?competitionById(lastMatch.tournament):null;
 const absentGroups=[...absent.filter(x=>!flagged.has(x.player.shirtNumber??-1)).reduce((m,x)=>m.set(x.outLast,[...(m.get(x.outLast)??[]),x]),new Map<number,typeof absent>()).entries()].sort((a,b)=>b[0]-a[0]);
 const record=(r:typeof a.home)=>`${r.won}-${r.drawn}-${r.lost}`;
 // The league's official yellow-card count for the same shirt (league stats), when it differs from the count above.
 const officialDiff=(p:{number:number;yellows:number;secondYellowDates?:string[]})=>{const o=byNumber(p.number)?.stats.yellowCards??null;if(o===null||o===p.yellows)return null;
  const sy=p.secondYellowDates??[];return {official:o,second:sy.length&&o===p.yellows+2*sy.length?sy.map(x=>dateLabel(x,{day:'numeric',month:'short'})).join(', '):null};};
 const nextComp=next?competitionById(next.tournament):null;
 const takeaways=[
  a.totalConceded?{kind:'weak',icon:TrendingDown,label:tr('Biggest weakness'),title:concedePeak.kind==='one'?tr('{c} of {t} goals conceded in {p}′',{c:conceded[worstConcede],t:a.totalConceded,p:a.patterns.periods[worstConcede].label}):concedePeak.kind==='tie'?tr('Conceded most, {n} in each of: {p}',{n:concedePeak.n,p:periodList(concedePeak.at)}):tr(concedePeak.kind==='spread'?'{t} goals conceded · no period stands out':'{t} goals conceded · too few to see a pattern',{t:a.totalConceded}),
   body:lost?tr('Goals after the 75th minute cost {n} points this season.',{n:-lost}):tr('From {m} official match reports.',{m:a.patterns.eventMatches})}:null,
  a.subs.matches?{kind:'subs',icon:Repeat2,label:tr('After the first change'),title:tr('Conceded {a} after the first substitution, {b} before',{a:a.subs.after.conceded,b:a.subs.before.conceded}),
   body:tr('Scored {a} after, {b} before · first change usually around {m}′',{a:a.subs.after.scored,b:a.subs.before.scored,m:a.firstSub??'—'})}:null,
  a.totalScored?{kind:'strong',icon:TrendingUp,label:tr('Strength'),title:scorePeak.kind==='one'?tr('Most goals scored: {p}′',{p:a.patterns.periods[bestScore].label}):scorePeak.kind==='tie'?tr('Scored most, {n} in each of: {p}',{n:scorePeak.n,p:periodList(scorePeak.at)}):tr(scorePeak.kind==='spread'?'{t} goals scored · no period stands out':'{t} goals scored · too few to see a pattern',{t:a.totalScored}),
   body:scorePeak.kind==='one'?tr('{s} of {t} goals scored · home {h} pts, away {w} pts',{s:scored[bestScore],t:a.totalScored,h:a.home.points,w:a.away.points}):tr('{t} goals scored · home {h} pts, away {w} pts',{t:a.totalScored,h:a.home.points,w:a.away.points})}:null,
 ].filter(Boolean) as {kind:string;icon:typeof TrendingUp;label:string;title:string;body:string}[];
 return <section className="ta" aria-label={tr('Our team')}>
  <dl className="ta-kpis">
   <div><dt>{tr('League record')}</dt><dd>{record({...a.home,won:a.home.won+a.away.won,drawn:a.home.drawn+a.away.drawn,lost:a.home.lost+a.away.lost} as typeof a.home)}<small> {tr('W-D-L')}</small></dd></div>
   <div><dt>{tr('Home')}</dt><dd>{record(a.home)}<small> · {tr('{n} pts',{n:a.home.points})}</small></dd></div>
   <div><dt>{tr('Away')}</dt><dd>{record(a.away)}<small> · {tr('{n} pts',{n:a.away.points})}</small></dd></div>
   <div><dt>{tr('League goals')}</dt><dd>{a.home.goalsFor+a.away.goalsFor}–{a.home.goalsAgainst+a.away.goalsAgainst}</dd></div>
   <div data-alert={a.totalConceded>=6&&a.lateConceded*2>=a.totalConceded||undefined}><dt>{tr('Conceded after 75′')}</dt><dd>{a.lateConceded}<small> / {a.totalConceded} · {scopeText}</small></dd></div>
  </dl>
  <div className="ta-tks">{takeaways.map(k=><article key={k.kind} data-kind={k.kind}><span className="ta-ic"><k.icon size={15}/></span><div><em>{k.label}</em><b>{k.title}</b><span>{k.body}</span></div></article>)}</div>
  <div className="ta-grid">
   <article className="ta-card"><header><h2>{tr('Goals by period')}</h2><span>{tr(scope==='league'?'League · {n} official match reports':'All competitions · {n} official match reports',{n:a.patterns.eventMatches})}</span></header>
    <p className="ta-legend"><span data-side="for">{tr('Scored')} {a.totalScored}</span><span data-side="against">{tr('Conceded')} {a.totalConceded}</span></p>
    <ol className="ta-chart" role="img" aria-label={a.patterns.periods.map(p=>`${p.label}′: ${tr('Scored')} ${p.scored}, ${tr('Conceded')} ${p.conceded}`).join('; ')}>
     {a.patterns.periods.map((p,i)=><li key={p.label} data-hot={concedePeak.kind==='one'&&i===worstConcede||undefined}><div>{([['for',p.scored],['against',p.conceded]] as const).map(([side,n])=><span key={side} data-side={side} data-zero={n===0||undefined} style={{height:`${n?Math.round(n/max*100):0}%`}}><b>{n}</b></span>)}</div><small>{p.label}′</small></li>)}
    </ol>
   </article>
   <article className="ta-card"><header><h2>{tr('Goals after 75′, match by match')}</h2><span>{tr('Score at 75′ → full time')} · {scopeText}</span></header>
    {a.lateSwings.length?<ol className="ta-swings">{a.lateSwings.map(s=><li key={s.date+s.opponent} data-change={s.pointsChange<0?'lost':s.pointsChange>0?'won':'same'}>
     <span className="ta-date">{dateLabel(s.date,{day:'numeric',month:'short'})}</span><ClubCrest name={s.opponent}/><span className="ta-opp">{teamTr(s.opponent)}<small>{s.home?tr('Home'):tr('Away')}</small></span>
     <span className="ta-score">{s.at75[0]}–{s.at75[1]} → <b>{s.final[0]}–{s.final[1]}</b></span><strong>{s.pointsChange>0?`+${s.pointsChange}`:s.pointsChange<0?String(s.pointsChange):'±0'}</strong></li>)}</ol>:<p className="ta-empty">{tr('No goals after the 75th minute yet.')}</p>}
    <p className="ta-foot">{tr('Points lost {l} · points won {w} after 75′',{l:-lost,w:won})}</p>
   </article>
   <article className="ta-card ta-side">
    <h3 className="ta-sub"><UserX size={13}/>{tr('Availability')}<small>{next&&nextComp?`${tr('Next match')} · ${tr(competitionShort(nextComp))}`:''}</small></h3>
    <ul className="ta-avail">
     {next?.suspended.map(p=><li key={'s'+p.number} data-k="out"><b>{pname(p.number,personTr(p.name,p.nameTh))}</b> {p.reason==='red'?tr('suspended · red card'):tr('suspended · {n} yellows',{n:p.yellows})}{alsoAbsent(p.number)}</li>)}
     {(next?.yellowRule?next.atRisk:leagueWatch?.atRisk??[]).map(p=><li key={'r'+p.number} data-k="risk"><b>{pname(p.number,personTr(p.name,p.nameTh))}</b> {tr('{n} yellows · one more = ban',{n:p.yellows})}{next&&!next.yellowRule?` (${tr('league')})`:''}{alsoAbsent(p.number)}</li>)}
     {reds.map((p,i)=><li key={'x'+p.number} data-k="out"><b>{pname(p.number,personTr(p.name,p.nameTh))}</b> {sentText(p)}{alsoAbsent(p.number)}{i===reds.length-1&&<small className="ta-why">{tr('a sending-off bans at least {n} match; the actual length is not in the official data',{n:leagueWatch?.rules.redCardMinimumBan??1})}</small>}</li>)}
     {absentGroups.map(([n,list])=><li key={'a'+n} data-k="absent"><b>{absentText(n)}</b>{lastMatch&&n===1?<small> ({dateLabel(lastMatch.date,{day:'numeric',month:'short'})} · {tr('vs {team}',{team:teamTr(lastMatch.opponent)})}{lastComp?` · ${tr(competitionShort(lastComp))}`:''})</small>:null}
      <span className="ta-names">{list.map(x=><i key={x.player.rowKey}>#{x.player.shirtNumber} {callName(personTr(x.player.name,x.player.nameTh))}</i>)}</span><small className="ta-why">{tr('reason not in the data')}</small></li>)}
     {!next?.suspended.length&&!(next?.yellowRule?next.atRisk:leagueWatch?.atRisk??[]).length&&!absent.length&&!reds.length&&<li>{tr('No availability flags from the official data.')}</li>}
    </ul>
   </article>
   {/* Every player's league cards and how many more until a ban (11 Nov 2026, tester: "a team table of yellow cards"). */}
   {leagueWatch&&leagueWatch.cards.length>0&&<article className="ta-card ta-cards" id="ta-cards">
    <header><h2>{tr('Cards this season')}</h2><span>{tr(competitionShort(league))} · {tr('{n} official match reports',{n:leagueWatch.reportsRead})}{leagueWatch.reportsRead<leagueWatch.finishedMatches?` · ${tr('{m} of {t} matches have no report yet: a card from them is not counted',{m:leagueWatch.finishedMatches-leagueWatch.reportsRead,t:leagueWatch.finishedMatches})}`:''}</span></header>
    <div className="ta-cards-scroll"><table className="ta-cards-table"><thead><tr><th scope="col">{tr('Player')}</th><th scope="col">{tr('Yellows')}</th><th scope="col">{tr('Red cards')}</th><th scope="col">{tr('Until a ban')}</th></tr></thead>
     <tbody>{leagueWatch.cards.map(p=><tr key={p.number} data-k={p.matchesLeft>0?'out':p.toBan===1?'risk':undefined}>
      <th scope="row">{pname(p.number,personTr(p.name,p.nameTh))}</th><td>{p.yellows}{officialDiff(p)&&<sup className="ta-diff">*</sup>}</td>
      <td className="ta-red">{p.sentOff?.length?p.sentOff.map(x=>dateLabel(x.date,{day:'numeric',month:'short'})).join(', '):''}</td>
      <td>{p.matchesLeft>0?(p.reason==='red'?tr('suspended · red card'):tr('suspended next match')):p.toBan===null?'—':p.toBan===1?tr('one more = ban'):tr('{n} more',{n:p.toBan})}</td></tr>)}</tbody></table>
    {/* Official season stats first (12 Nov 2026, owner): when they count a different number, say it and why. */}
    {leagueWatch.cards.filter(officialDiff).map(p=>{const d=officialDiff(p)!;return <p key={'d'+p.number} className="ta-foot ta-diff-note">* {d.second?tr('#{n}: the league’s season stats count {o} yellows, including the 2 of his sending-off for a second yellow ({d}); the table counts {c} towards a ban.',{n:p.number,o:d.official,d:d.second,c:p.yellows}):tr('#{n}: the league’s season stats count {o} yellows; {c} are read from the match reports.',{n:p.number,o:d.official,c:p.yellows})}</p>})}
    <p className="ta-foot">{leagueWatch.yellowRule?tr('A ban at {list} yellows ({source}).',{list:leagueWatch.rules.yellowBans.map(b=>b.at).join(', '),source:leagueWatch.rules.status==='confirmed'?tr(leagueWatch.rules.sources[0]?.title??'league regulations'):tr('as reported: {t}',{t:leagueWatch.rules.sources[0]?.title??'—'})}):tr('This league’s yellow-card rule is not in our records: only sending-offs are counted.')} {tr('A red card bans at least the next match.')}</p></div>
   </article>}
  </div>
 </section>;
}
