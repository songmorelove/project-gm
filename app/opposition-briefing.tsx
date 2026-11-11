"use client";
/**
 * The A2 briefing pieces: when the next match is, three things to know, and the two clubs side by side.
 * Every sentence is computed from official data (match reports, squads, standings) and stays silent when
 * the sample is too small; nothing is estimated.
 */
import {useMemo,useSyncExternalStore} from 'react';
import {Eye,TrendingDown,TriangleAlert} from 'lucide-react';
import {archivedMatchReports} from '../application/match-report';
import {opponentPatterns,averageMinute} from '../application/opponent-patterns';
import {allMatches,leagueOf,seasonData,competitionShort} from '../application/football-store';
import type {TeamMatch} from '../application/team-overview';
import {withScope,type TeamPlayer} from '../application/team-players';
import {tr,teamTr,personTr,callName} from './i18n';
import {inScope,onReportScope,reportScope,setReportScope,type ReportScope} from '../application/report-scope';
import './scope-switch.css';

/** The report's scope (league / all competitions), shared by the summary and the goals tab. */
export function useReportScope():ReportScope{return useSyncExternalStore(onReportScope,reportScope,()=>'league');}
/** The club's official match reports in scope this season. */
export function reportsInScope(club:string,scope:ReportScope){return inScope(archivedMatchReports,scope,leagueOf(club)?.tournament??null);}
const scopeLabel=(scope:ReportScope)=>scope==='league'?tr('League matches'):tr('All competitions');
/** League matches / all competitions, above the summary and the goals tab. */
export function ScopeSwitch(){
 const scope=useReportScope();
 return <div className="or-scope" role="group" aria-label={tr('Which matches')}>
  {(['league','all'] as const).map(s=><button type="button" key={s} aria-pressed={scope===s} onClick={()=>setReportScope(s)}>{scopeLabel(s)}</button>)}
 </div>;
}

const bangkokToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function daysUntil(date:string|null,today=bangkokToday()):number|null{
 if(!date)return null;
 const d=(Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000;
 return Number.isFinite(d)?Math.round(d):null;
}
export function countdownLabel(days:number|null){
 if(days===null||days<0)return null;
 return days===0?tr('Today'):days===1?tr('Tomorrow'):tr('In {n} days',{n:days});
}

/** League rank and points for a club in its league this season (null when it has no league table). */
/** The club's own league table row. `table` names the league (and regional group for Thai League 3),
 *  because a cup opponent's rank is in a different table from ours. */
export function standingOf(club:string){
 const league=leagueOf(club),s=league?.standings.find(x=>x.team===club);
 const group=s?.group&&!/LEAGUE|\d{4}/i.test(s.group)?s.group.charAt(0)+s.group.slice(1).toLowerCase():null;
 const table=league?[tr(competitionShort(league)),group?tr(group):null].filter(Boolean).join(' · '):null;
 return s?{rank:s.rank,points:s.points,played:s.played,won:s.won,drawn:s.drawn,goalsFor:s.goalsFor,goalsAgainst:s.goalsAgainst,table}:null;
}

const POSITION:Record<string,string>={GK:'Goalkeeper',DF:'Defender',MF:'Midfielder',FW:'Forward'};
export type Takeaway={kind:'weakness'|'danger'|'watch';title:string;body:string};
const plural=(n:number,one:string,many:string)=>tr(n===1?one:many,{n});
const MIN_GOALS=6,MIN_PEAK=3;
/** Indexes of the highest value (several when tied). */
const peaks=(v:number[])=>{const m=Math.max(...v);return v.map((x,i)=>x===m?i:-1).filter(i=>i>=0)};

/** Up to four observations: the current run (when long enough), then periods (3+ matches with read events) and the
 *  scorer to watch. */
export function takeaways(club:string,season:string,players:TeamPlayer[]|null,scope:ReportScope='all'):Takeaway[]{
 const p=opponentPatterns(club,reportsInScope(club,scope),season);
 const where=scopeLabel(scope);
 // The plainest fact first (11 Nov 2026, tester coach: "what I'd tell the players is that they haven't scored in 4
 // league games" — the summary didn't say it): the current run in their latest matches, when it is long enough.
 const streak=currentRun(club,scope);
 const out:Takeaway[]=[];
 if(streak)out.push({kind:streak.kind,title:streak.title,body:streak.scores+' · '+where});
 const scored=p.periods.map(x=>x.scored),conceded=p.periods.map(x=>x.conceded);
 const totalScored=scored.reduce((a,b)=>a+b,0),totalConceded=conceded.reduce((a,b)=>a+b,0);
 if(p.eventMatches>=3){
  const early=scored[0]+scored[1],earlyAgainst=conceded[0]+conceded[1];
  if(early===0&&earlyAgainst>0)out.push({kind:'weakness',title:tr('No goal in the first 30 minutes yet'),body:tr('But {c} conceded in that time, from {m} matches this season.',{c:earlyAgainst,m:p.eventMatches})});
  // A period is called out only with enough goals to mean something (11 Nov 2026, testers: "most in 46–60′" from 4–5
  // goals, the same period as both weakness and danger): 6+ goals in all, 3+ in the period.
  else if(totalConceded>=MIN_GOALS&&conceded[peaks(conceded)[0]]>=MIN_PEAK){const top=peaks(conceded),i=top[0];
   // A tie is said as a tie (26 Oct: three periods with 2 each read as "most in 31–45+").
   out.push({kind:'weakness',title:top.length===1?tr('Most goals conceded: {p}′',{p:p.periods[i].label}):tr('Most conceded: {n} each in {p}',{n:conceded[i],p:top.map(k=>p.periods[k].label+'′').join(', ')}),
    body:(top.length===1?tr('{c} of {t} goals conceded, from {m} matches this season.',{c:conceded[i],t:totalConceded,m:p.eventMatches}):tr('{t} conceded in {m} matches this season.',{t:totalConceded,m:p.eventMatches}))+' · '+where});}
  const late=scored[4]+scored[5],first=averageMinute(p.firstSubMinutes);
  const sub=first!==null?' '+tr('Their first change usually comes around {m}′.',{m:first}):'';
  if(totalScored>=MIN_GOALS&&late*2>totalScored)out.push({kind:'danger',title:tr('{l} of {t} goals came after the 60th minute',{l:late,t:totalScored}),body:tr('The end of the match is when they score most.')+sub+' · '+where});
  else if(totalScored>=MIN_GOALS&&scored[peaks(scored)[0]]>=MIN_PEAK){const top=peaks(scored),i=top[0];
   out.push({kind:'danger',title:top.length===1?tr('Most goals scored: {p}′',{p:p.periods[i].label}):tr('Most scored: {n} each in {p}',{n:scored[i],p:top.map(k=>p.periods[k].label+'′').join(', ')}),
    body:(top.length===1?tr('{s} of {t} goals scored.',{s:scored[i],t:totalScored}):tr('{t} scored in {m} matches this season.',{t:totalScored,m:p.eventMatches}))+sub+' · '+where});}
 }
 const ranked=players?withScope(players,scope==='league'?'competition':'all').filter(x=>(x.stats.goals??0)>0).sort((a,b)=>(b.stats.goals??0)-(a.stats.goals??0)||(b.stats.minutes??0)-(a.stats.minutes??0)):[];
 const top=ranked[0]??null,joint=top?ranked.filter(x=>x.stats.goals===top.stats.goals):[];
 // Joint top scorers are named together, not one picked by minutes.
 if(top&&joint.length>1&&joint.length<=3){
  out.push({kind:'watch',title:`${joint.map(x=>`#${x.shirtNumber??'—'} ${callName(personTr(x.name,x.nameTh))}`).join(' · ')} · ${tr('{n} goals each',{n:top.stats.goals!})}`,
   body:tr('Joint top scorers')+' · '+where});
 }else if(top){
  const goals=top.stats.goals!;
  // "of the team's goals" only when every match of the season was read, so the team total is complete.
  const ofTeam=p.eventMatches===p.lineupMatches&&totalScored>=goals?tr('{g} of the team’s {t} goals',{g:goals,t:totalScored}):plural(goals,'{n} goal','{n} goals');
  out.push({kind:'watch',title:`#${top.shirtNumber??'—'} ${personTr(top.name,top.nameTh)} · ${ofTeam}`,
   body:[POSITION[top.position]?tr(POSITION[top.position]):null,top.stats.starts!==null?tr('{n} starts',{n:top.stats.starts}):null,top.stats.minutes!==null?tr('{n} minutes',{n:top.stats.minutes}):null,where].filter(Boolean).join(' · ')});
 }
 return out;
}

/** The opponent's current run in its latest finished matches (in scope), newest first: no goal (3+), no win (4+),
 *  lost (3+), clean sheets (3+), unbeaten (4+), won (3+) — the first that holds, in that order. */
function currentRun(club:string,scope:ReportScope):{kind:'weakness'|'danger';title:string;scores:string}|null{
 const league=scope==='league'?leagueOf(club)?.tournament??null:null;
 const games=allMatches().filter(m=>(m.home===club||m.away===club)&&m.homeScore!==null&&m.awayScore!==null&&m.date&&m.eventStatus!=='CANCELLED'&&(league===null||m.tournament===league))
  .sort((a,b)=>b.date!.localeCompare(a.date!)).map(m=>{const home=m.home===club;return {f:home?m.homeScore!:m.awayScore!,a:home?m.awayScore!:m.homeScore!}});
 const run=(ok:(g:{f:number;a:number})=>boolean)=>{let n=0;for(const g of games){if(!ok(g))break;n++}return n};
 const scores=(n:number)=>games.slice(0,n).reverse().map(g=>`${g.f}–${g.a}`).join(', ');
 const rules:[number,number,'weakness'|'danger',string,(g:{f:number;a:number})=>boolean][]=[
  [3,0,'weakness','No goal in their last {n} matches',g=>g.f===0],
  [4,0,'weakness','No win in their last {n} matches',g=>g.f<=g.a],
  [3,0,'weakness','Lost their last {n} matches',g=>g.f<g.a],
  [3,0,'danger','No goal conceded in their last {n} matches',g=>g.a===0],
  [4,0,'danger','Unbeaten in their last {n} matches',g=>g.f>=g.a],
  [3,0,'danger','Won their last {n} matches',g=>g.f>g.a],
 ];
 for(const [min,,kind,title,ok] of rules){const n=run(ok);if(n>=min)return {kind,title:tr(title,{n}),scores:scores(n)};}
 return null;
}

const TAG:Record<Takeaway['kind'],string>={weakness:'Weakness',danger:'Danger',watch:'Watch'};
const ICON:Record<Takeaway['kind'],typeof Eye>={weakness:TrendingDown,danger:TriangleAlert,watch:Eye};
export function Takeaways({club,season,players}:{club:string;season:string;players:TeamPlayer[]|null}){
 const scope=useReportScope();
 const list=useMemo(()=>takeaways(club,season,players,scope),[club,season,players,scope]);
 if(!list.length)return null;
 return <section className="or-takeaways" aria-label={tr('Three things to know')}>
  {list.map((k,i)=>{const Icon=ICON[k.kind];return <article key={k.kind+i} data-kind={k.kind}><span className="or-tk-icon" aria-hidden="true"><Icon size={15}/></span><div><span className="or-tag">{tr(TAG[k.kind])}</span><h2>{k.title}</h2><p>{k.body}</p></div></article>;})}
 </section>;
}

/** Both clubs' league rows side by side (rank, points, record, goals), when they share a league. */
export function TaleOfTheTape({mainClub,opponent}:{mainClub:string;opponent:string}){
 const a=standingOf(mainClub),b=standingOf(opponent);
 if(!a&&!b)return <p className="or-tape-note">{tr('No league table available')}</p>;
 const same=!!a&&!!b&&leagueOf(mainClub)?.tournament===leagueOf(opponent)?.tournament;
 const none={rank:null,points:null,played:null,won:null,drawn:null,goalsFor:null,goalsAgainst:null,table:null} as unknown as NonNullable<typeof a>;
 const A=a??none,B=b??none;
 const v=(x:number|null|undefined)=>x===null||x===undefined?'—':String(x);
 const lost=(s:NonNullable<typeof a>)=>s.played!==null&&s.won!==null&&s.drawn!==null?s.played-s.won-s.drawn:null;
 const rec=(s:NonNullable<typeof a>)=>s.won===null||s.drawn===null?'—':`${s.won}-${s.drawn}-${v(lost(s))}`;
 // Which side is better on a row (lower is better for rank and goals against); ties and unknowns mark neither.
 const better=(x:number|null,y:number|null,low=false):'o'|'u'|null=>!same||x===null||y===null||x===y?null:(low?x<y:x>y)?'o':'u';
 const rows:[string,string,string,'o'|'u'|null][]=[
  [tr('Rank'),'#'+v(B.rank),'#'+v(A.rank),better(B.rank,A.rank,true)],
  [tr('Points'),v(B.points),v(A.points),better(B.points,A.points)],
  [tr('W-D-L'),rec(B),rec(A),null],
  [tr('Goals for'),v(B.goalsFor),v(A.goalsFor),better(B.goalsFor,A.goalsFor)],
  [tr('Goals against'),v(B.goalsAgainst),v(A.goalsAgainst),better(B.goalsAgainst,A.goalsAgainst,true)],
 ];
 return <table className="or-tape-table" aria-label={tr('Side by side')}>
  <thead><tr><th scope="col">{teamTr(opponent)}{!same&&B.table&&<small>{B.table}</small>}</th><th scope="col">{same?<span className="sr-only">{tr('League this season')}</span>:<small>{tr('Different leagues')}</small>}</th><th scope="col">{teamTr(mainClub)}{!same&&A.table&&<small>{A.table}</small>}</th></tr></thead>
  <tbody>{rows.map(([label,o,u,best])=><tr key={label}><td data-better={best==='o'||undefined}>{o}</td><th scope="row">{label}</th><td data-better={best==='u'||undefined}>{u}</td></tr>)}</tbody>
 </table>;
}

/** Goals for and against in each 15-minute period, from the official match reports read this season. */
export function GoalsByPeriod({club,season}:{club:string;season:string}){
 const scope=useReportScope();
 const p=useMemo(()=>opponentPatterns(club,reportsInScope(club,scope),season),[club,season,scope]);
 const scored=p.periods.reduce((t,x)=>t+x.scored,0),conceded=p.periods.reduce((t,x)=>t+x.conceded,0);
 const max=Math.max(1,...p.periods.flatMap(x=>[x.scored,x.conceded]));
 return <article className="or-card or-goals" aria-label={tr('Goals by period')}>
  <header><h2>{tr('Goals by period')}</h2><span>{p.eventMatches?(scope==='league'?tr('League · {n} official match reports',{n:p.eventMatches}):tr('All competitions · {n} official match reports',{n:p.eventMatches})):tr('No match reports yet')}</span></header>
  {p.eventMatches?<>
   <p className="or-goals-legend"><span data-side="for">{tr('Scored')} {scored}</span><span data-side="against">{tr('Conceded')} {conceded}</span></p>
   <ol className="or-goals-chart" role="img" aria-label={p.periods.map(x=>`${x.label}′: ${tr('Scored')} ${x.scored}, ${tr('Conceded')} ${x.conceded}`).join('; ')}>
    {p.periods.map(x=><li key={x.label}><div className="or-goals-bars">
     {([['for',x.scored],['against',x.conceded]] as const).map(([side,n])=><span key={side} data-side={side} data-zero={n===0||undefined} style={{height:`${n?Math.round(n/max*100):0}%`}}><b>{n}</b></span>)}
    </div><small>{x.label}′</small></li>)}
   </ol>
  </>:<p className="or-tape-note">—</p>}
 </article>;
}

/** Changes and discipline from the same reports: first substitution (average minute), yellow and red cards. */
export function MatchFacts({club,season}:{club:string;season:string}){
 const scope=useReportScope();
 const p=useMemo(()=>opponentPatterns(club,reportsInScope(club,scope),season),[club,season,scope]);
 const first=averageMinute(p.firstSubMinutes);
 return <dl className="or-facts">
  <div><dd>{first!==null?`${first}′`:'—'}</dd><dt>{tr('First change (average)')}</dt></div>
  <div><dd>{p.eventMatches?p.yellow:'—'}</dd><dt>{tr('Yellow cards')}</dt></div>
  <div><dd>{p.eventMatches?p.sentOff:'—'}</dd><dt>{tr('Sent off')}</dt></div>
 </dl>;
}

/** Last results as W/D/L chips, oldest → newest (the list arrives latest first). */
export function FormChips({matches,club}:{matches:TeamMatch[];club:string}){
 if(!matches.length)return null;
 const rows=[...matches].reverse().map(m=>{const home=m.home===club,f=(home?m.homeScore:m.awayScore)??0,a=(home?m.awayScore:m.homeScore)??0;
  return {key:m.fixtureKey??`${m.date}-${m.home}`,r:f>a?'W':f<a?'L':'D',label:`${teamTr(home?m.away:m.home)} ${f}–${a}`};});
 return <span className="or-form-chips" role="img" aria-label={tr('Form')+': '+rows.map(x=>x.label).join(', ')}>{rows.map(x=><i key={x.key} data-result={x.r} title={x.label}>{tr(x.r==='W'?'W':x.r==='L'?'L':'D')}</i>)}</span>;
}

const titleCase=(n:string)=>/[a-z]/.test(n)?n:n.toLowerCase().replace(/(^|[\s'-])\p{L}/gu,c=>c.toUpperCase());
/** The head coach printed on the club's most recent official team sheet this season, or null. */
export function headCoachOf(club:string):{name:string;date:string}|null{
 const key=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
 let best:{name:string;date:string}|null=null;
 for(const file of seasonData().lineups??[])for(const v of Object.values(file)){
  const r=v as {date:string;home:string;away:string;headCoaches?:{home?:string|null;away?:string|null}};
  const side=key(r.home)===key(club)?'home':key(r.away)===key(club)?'away':null;
  const name=side?r.headCoaches?.[side]:null;
  if(name&&(!best||r.date>best.date))best={name:titleCase(name),date:r.date};
 }
 return best;
}
