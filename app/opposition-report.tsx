"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronRight,RefreshCw,Search,Share2,UsersRound} from 'lucide-react';
import {briefUrl} from '../application/match-brief';
import {buildOppositionReport} from '../application/opposition-report';
import {useShrinkRows} from './use-shrink-rows';
import {GoalAnalysis} from './goal-analysis';
import {OpponentPicker} from './opponent-picker';
import {SubstitutionHabitsView,substitutionLine,useSubstitutionHabits} from './substitution-habits';
import {oppositionUrl,readOppositionRoute,type OppositionPanel} from '../application/opposition-route';
import {getTeamPlayers} from '../application/team-players';
import {getArchivedReportByReference,getMatchReport,type MatchReport} from '../application/match-report';
import {formationFor,slotRole,type SlotRole} from '../application/formations';
import {teamScore,type TeamMatch} from '../application/team-overview';
import {fixtureDateLabel as dateLabel} from '../application/matchday-fixture-state.mjs';
import {clubNames,seasonData,seasonLoadState,competitionById,competitionShort,competitionKind as kindOfDataset} from '@/application/football-store';
const competitionKind=(d:ReturnType<typeof competitionById>)=>d?kindOfDataset(d):null;
/** Short cup name for result rows (league rows need no tag). */
const cupLabel=(id:number)=>tr(competitionShort(competitionById(id)));
import {DangerPlayers,GoalsByPeriodRows,HowTheyScore,HowTheyConcede} from './opposition-phone';
import {ClubCrest} from './club-crest';
import {TeamLink,SheetPlayerLink,CompetitionLink} from './app-links';
import {CoachesSideBySide} from './coaches-page';
import {standingsGroups} from '@/application/football-store';
import {TeamTabs,TeamTabLink} from './team-tabs';
import {ScrollRow} from './scroll-row';
import {CoachLine} from './coaches-page';
import {TeamPlayers} from './team-players';
import {PublishedMatchReport} from './published-match-report';
import {Takeaways,TaleOfTheTape,FormChips,GoalsByPeriod,MatchFacts,ScopeSwitch,headCoachOf,standingOf,countdownLabel,daysUntil,useReportScope} from './opposition-briefing';
import {clubDiscipline} from '../application/discipline';
import {archivedMatchReports} from '../application/match-report';
import {leagueOf,competitionKind as kindOfLeague} from '@/application/football-store';
import {useFixtureCatalog,type CatalogFixture} from './use-fixture-catalog';
import {tr,teamTr,personTr,useI18n,currentLocale,callName,venueTr} from './i18n';

/** Sections shown as tabs; Players and Matches live on the team page (Squad, Fixtures & results) since 3 Nov. */
const SECTIONS:OppositionPanel[]=['briefing','lineups','subs','goals'];
const panels=():Record<OppositionPanel,string>=>({briefing:tr('Briefing'),lineups:tr('Lineups'),subs:tr('Substitutions'),players:tr('Players'),matches:tr('Matches'),goals:tr('Goals')});
/** "Thai League 3 · 2026/27 · #2" for the team header (a cup-only club shows the season only). */
function teamLine(club:string){const lg=leagueOf(club);const groups=lg?standingsGroups(lg):[];const g=groups.find(x=>x.rows.some(r=>r[1]===club))??null;const row=g?.rows.find(r=>r[1]===club)??null;
 // Same order as the team page's line: league (and region in Thai League 3), season, then place in the table.
 return <>{lg?<><CompetitionLink tournament={lg.tournament}>{tr(competitionShort(lg))}</CompetitionLink>{groups.length>1&&g?.group?` · ${tr(g.group.charAt(0)+g.group.slice(1).toLowerCase())}`:''} · </>:null}{seasonData().seasonLabel}{row?.[0]!=null?` · ${tr('#{n} in the table',{n:row[0]})}`:''}</>;}
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

type MatchFilter='all'|'league'|'cup'|'home'|'away';
/** Opponent's completed matches (redesign 26 Oct): season summary, filter chips, and one row per match with the
 *  result, who scored for them and against them (official events), cards and a link to the match report. */
function ResultList({matches,opponent,onOpen}:{matches:TeamMatch[];opponent:string;onOpen:(match:TeamMatch)=>void}){
 const [filter,setFilter]=useState<MatchFilter>('all');
 const isCup=(m:TeamMatch)=>!!m.tournament&&competitionKind(competitionById(m.tournament))==='cup';
 const test:Record<MatchFilter,(m:TeamMatch)=>boolean>={all:()=>true,league:m=>!isCup(m),cup:isCup,home:m=>m.home===opponent,away:m=>m.away===opponent};
 const shown=matches.filter(test[filter]);
 const sum=(list:TeamMatch[])=>{const sc=list.map(m=>teamScore(m,opponent)!);return {n:list.length,w:sc.filter(x=>x.result==='W').length,d:sc.filter(x=>x.result==='D').length,l:sc.filter(x=>x.result==='L').length,
  gf:sc.reduce((t,x)=>t+x.scored,0),ga:sc.reduce((t,x)=>t+x.conceded,0),cs:sc.filter(x=>x.conceded===0).length,fts:sc.filter(x=>x.scored===0).length}};
 const all=sum(shown),home=sum(shown.filter(m=>m.home===opponent)),away=sum(shown.filter(m=>m.away===opponent));
 const rec=(x:{w:number;d:number;l:number})=>`${x.w}-${x.d}-${x.l}`;
 const chips:[MatchFilter,string][]=[['all','All'],['league','League'],['cup','Cups'],['home','Home'],['away','Away']];
 // Scorers of one side from the official report ("Rivaldo 45′, 78′"); own goals listed for the side they count for.
 const scorers=(m:TeamMatch,forUs:boolean)=>{const r=m.date?getMatchReport({date:m.date,home:m.home,away:m.away,homeScore:m.homeScore,awayScore:m.awayScore},seasonData().seasonLabel):null;
  if(!r||r.eventsAvailable===false)return null;const ours=m.home===opponent?'home':'away',theirs=ours==='home'?'away':'home';const side=forUs?ours:theirs,other=forUs?theirs:ours;
  const by=new Map<string,string[]>();for(const e of r.events){const own=e.type==='own_goal'&&e.side===other,normal=(e.type==='goal'||e.type==='penalty_goal')&&e.side===side;if(!own&&!normal)continue;
   const p=r.lineups[e.side as 'home'|'away'].find(x=>x.number===e.player);const n=(p?callName(personTr(p.name,p.nameTh??null)):`#${e.player}`)+(own?` (${tr('OG')})`:e.type==='penalty_goal'?` (${tr('pen.')})`:'');by.set(n,[...(by.get(n)??[]),`${e.minute}′`]);}
  const reds=r.events.filter(e=>(e.type==='red_card'||e.type==='second_yellow')&&e.side===side).length;
  return {list:[...by.entries()].map(([n,ms])=>`${n} ${ms.join(', ')}`),reds};};
 return <div className="or-mx">
  <div className="or-mx-sum">
   <div><dt>{tr('Played')}</dt><dd>{all.n}</dd></div>
   <div><dt>{tr('W-D-L')}</dt><dd>{rec(all)}</dd></div>
   <div><dt>{tr('Goals')}</dt><dd>{all.gf}–{all.ga}</dd></div>
   <div><dt>{tr('Home')}</dt><dd>{home.n?rec(home):'—'}</dd></div>
   <div><dt>{tr('Away')}</dt><dd>{away.n?rec(away):'—'}</dd></div>
   <div><dt>{tr('Clean sheets')}</dt><dd>{all.cs}</dd></div>
   <div><dt>{tr('Failed to score')}</dt><dd>{all.fts}</dd></div>
  </div>
  <div className="or-mx-chips" role="group" aria-label={tr('Filter matches')}>{chips.map(([k,l])=>{const n=matches.filter(test[k]).length;return n||k==='all'?<button type="button" key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{tr(l)} <small>{n}</small></button>:null})}</div>
  <div className="or-result-scroll or-mx-list" tabIndex={0} role="region" aria-label="Recent opponent results">
   {shown.length?<ol>{shown.map(match=>{const score=teamScore(match,opponent)!;const other=match.home===opponent?match.away:match.home;const us=scorers(match,true),them=scorers(match,false);
    return <li key={match.fixtureKey??[match.date,match.home,match.away].join('|')}>
     <button type="button" data-report-key={match.fixtureKey} aria-label={`${tr('Match report')}: ${teamTr(match.home)} ${tr('vs')} ${teamTr(match.away)}, ${match.date}`} onClick={()=>onOpen(match)}>
      <span className="or-mx-date"><b>{dateLabel(match.date,{day:'numeric',month:'short'})}</b><small data-cup={isCup(match)||undefined}>{match.tournament?tr(competitionShort(competitionById(match.tournament))):''}</small></span>
      <span className="or-mx-ha" data-home={match.home===opponent||undefined}>{match.home===opponent?tr('Home'):tr('Away')}</span>
      <span className="or-mx-opp"><ClubCrest name={other}/><strong>{teamTr(other)}</strong></span>
      <span className="or-mx-score" data-result={score.result}><i>{tr(score.result)}</i><b>{score.scored}–{score.conceded}</b></span>
      <span className="or-mx-goals">{us?<>{us.list.length?<span className="for">⚽ {us.list.join(' · ')}</span>:null}{them&&them.list.length?<span className="against">{tr('Conceded')}: {them.list.join(' · ')}</span>:null}{us.reds>0&&<span className="red"><i/>{tr('{n} sent off',{n:us.reds})}</span>}{!us.list.length&&!(them?.list.length)&&<span className="none">{tr('No goals')}</span>}</>:<span className="none">{tr('Events not read from the official report yet.')}</span>}</span>
      <ChevronRight size={18} className="or-mx-go" aria-hidden/>
     </button></li>;})}</ol>:<div className="or-empty"><p>{tr('No completed matches available for this opponent.')}</p></div>}
  </div>
 </div>;
}

const POS_ORDER=['GK','DF','MF','FW'];
type Plan=NonNullable<ReturnType<typeof formationFor>>;
type LineupPlayer=MatchReport['lineups']['home'][number];
/** Where a slot sits on a horizontal pitch (goal on the left, attacking right; top = the team's left), in %. */
function slotSpot(lines:Plan['lines'],line:number,index:number){
 if(line===0)return {x:6,y:50};
 const k=lines.length-1,n=lines[line].length;
 const gap=n===1?0:n===2?30:Math.min(25,74/(n-1));
 const wide=n>=4&&(index===0||index===n-1)&&line<k?2:0;// full-backs and wide midfielders a touch higher, as drawn
 return {x:(k===1?50:22+(line-1)*(58/(k-1)))+wide,y:50+(index-(n-1)/2)*gap};
}
/** Formation card (owner, 29 Oct, design A): the line-up graphic from the official highlight drawn on a pitch with the
 *  official names, and a link to the moment it appears in the video. */
function FormationPitch({plan,players}:{plan:Plan;players:LineupPlayer[]}){
 const note=currentLocale()==='th'?plan.noteTh:plan.note;
 const link=plan.video.url+(plan.at!=null?`&t=${Math.floor(plan.at)}s`:'');
 return <section className="or-lu-plan" aria-label={tr('Formation')}>
  <h3>{tr('Formation')}<b>{plan.formation}</b></h3>
  <div className="or-lu-pitch" role="img" aria-label={tr('Formation {f}',{f:plan.formation})}>
   <svg viewBox="0 0 105 68" preserveAspectRatio="none" aria-hidden><g fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth=".35">
    <rect x="1.5" y="1.5" width="102" height="65"/><line x1="52.5" y1="1.5" x2="52.5" y2="66.5"/><circle cx="52.5" cy="34" r="9.15"/>
    <rect x="1.5" y="13.85" width="16.5" height="40.3"/><rect x="1.5" y="24.85" width="5.5" height="18.3"/>
    <rect x="87" y="13.85" width="16.5" height="40.3"/><rect x="98" y="24.85" width="5.5" height="18.3"/></g></svg>
   {plan.lines.map((line,li)=>line.map((n,i)=>{const at=slotSpot(plan.lines,li,i),p=n==null?null:players.find(x=>x.number===n&&x.starter);
    return <div key={`${li}-${i}`} className="or-lu-tok" data-gk={li===0||undefined} data-empty={n==null||undefined} style={{left:`${at.x}%`,top:`${at.y}%`}}>
     <b>{n??'?'}{p?.captain&&<i title={tr('Captain')}>C</i>}</b>{p&&<span>{callName(personTr(p.name,p.nameTh))}</span>}</div>}))}
   <span className="or-lu-dir">{tr('Attack →')}</span>
  </div>
  {(plan.drawn||note)&&<p className="or-lu-plan-note">{plan.drawn&&tr('The graphic labels it {label} but draws the players as {drawn}.',{label:plan.formation,drawn:plan.drawn})}{plan.drawn&&note?' ':''}{note}</p>}
  <p className="or-lu-src">{tr('Source: line-up graphic in the official highlight ({publisher})',{publisher:plan.video.publisher})} · <a href={link} target="_blank" rel="noopener noreferrer">{tr('Watch the graphic')}</a> · {tr('The plan announced before kick-off, not where players stood for the whole match.')}</p>
 </section>;
}
/** One match's line-up for the opponent. The XI with minutes, goals, cards, whether he is a regular this season (starts
 *  out of the season's line-ups); beside it the substitutions, the unused bench and the regulars missing from this XI.
 *  All from official team sheets and match events. Where the official highlight shows a line-up graphic, the formation
 *  is drawn on a pitch and the XI follows it (role in the plan, highlighted where it differs from the sheet's GK/DF/MF/FW);
 *  otherwise the XI is listed by the sheet's position (owner, 26 Oct: no pitch without a source for where players stood). */
function OpponentLineup({report,opponent,refreshing,onRefresh}:{report:MatchReport;opponent:string;refreshing:boolean;onRefresh?:()=>void}){
 const side=report.home===opponent?'home':report.away===opponent?'away':null;
 if(!side)return <p>{tr('Lineup unavailable for this opponent.')}</p>;
 const players=report.lineups[side],starters=players.filter(player=>player.starter),bench=players.filter(player=>!player.starter);
 const plan=formationFor(report,opponent);
 const slots=new Map<number,{line:number;order:number}&SlotRole>();
 plan?.lines.forEach((line,li)=>line.forEach((n,i)=>{if(n!=null)slots.set(n,{line:li,order:slots.size,...slotRole(plan.lines,li,i)})}));
 const read=report.eventsAvailable!==false;
 const ev=read?report.events.filter(e=>e.side===side):[];
 const subs=ev.filter(e=>e.type==='substitution');
 const of=(n:number)=>players.find(p=>p.number===n);
 const nm=(n:number)=>{const p=of(n);return p?callName(personTr(p.name,p.nameTh)):`#${n}`};
 const goalsAt=(n:number)=>ev.filter(e=>(e.type==='goal'||e.type==='penalty_goal')&&e.player===n).map(e=>`${e.minute}′`);
 const cardOf=(n:number)=>{const r=ev.find(e=>(e.type==='red_card'||e.type==='second_yellow')&&e.player===n);if(r)return {c:'red',m:r.minute};const y=ev.find(e=>e.type==='yellow'&&e.player===n);return y?{c:'yellow',m:y.minute}:null};
 const offAt=(n:number)=>subs.find(e=>e.out===n)?.minute??null,onAt=(n:number)=>subs.find(e=>e.player===n)?.minute??null;
 const us=side==='home'?report.homeScore:report.awayScore,them=side==='home'?report.awayScore:report.homeScore,res=us>them?'W':us<them?'L':'D';
 const sheets=archivedMatchReports.filter(r=>r.season===report.season&&(r.home===opponent||r.away===opponent)).sort((a,b)=>a.date.localeCompare(b.date));
 const xiOf=(r:MatchReport)=>r.lineups[r.home===opponent?'home':'away'].filter(p=>p.starter);
 const key=(p:{name:string})=>p.name.toUpperCase().replace(/\s+/g,' ');
 const idx=sheets.findIndex(r=>r.date===report.date&&r.home===report.home&&r.away===report.away);
 const prev=idx>0?sheets[idx-1]:null,prevXi=prev?xiOf(prev):[];
 const starts=new Map<string,{p:MatchReport['lineups']['home'][number];n:number}>();
 for(const r of sheets)for(const p of xiOf(r)){const k=key(p),was=starts.get(k);starts.set(k,{p:p.nameTh||!was?.p.nameTh?p:was.p,n:(was?.n??0)+1})}
 const N=sheets.length,startsOf=(p:{name:string})=>starts.get(key(p))?.n??0;
 const dropped=prev?prevXi.filter(q=>!starters.some(p=>key(p)===key(q))):[];
 // Regulars (started at least half of the season's line-ups) who are not in this XI.
 const missing=[...starts.values()].filter(x=>N>=4&&x.n*2>=N&&!starters.some(p=>key(p)===key(x.p))).sort((a,b)=>b.n-a.n);
 const byPos=(a:LineupPlayer,b:LineupPlayer)=>POS_ORDER.indexOf(a.position??'MF')-POS_ORDER.indexOf(b.position??'MF')||a.number-b.number;
 // With a plan: back to front, left to right as drawn; starters the graphic does not place come last.
 const sorted=[...starters].sort(plan?(a,b)=>(slots.get(a.number)?.order??99)-(slots.get(b.number)?.order??99)||byPos(a,b):byPos);
 const lineOf=(p:LineupPlayer)=>plan?slots.get(p.number)?.line??-1:p.position;
 const differs=(p:LineupPlayer)=>{const s=slots.get(p.number);return !!s&&!!p.position&&s.group!==p.position};
 const anyDiffers=!!plan&&starters.some(differs);
 const mins=(n:number)=>{const off=offAt(n),red=cardOf(n)?.c==='red'?cardOf(n)!.m:null,end=off??red;return end!=null?Number(String(end).split('+')[0]):read?90:null};
 const comp=competitionById(report.tournament);
 return <article className="or-lineup or-lu" aria-label="Opponent match lineup" aria-busy={refreshing}>
  <header className="or-lu-head"><div><p className="or-eyebrow">{tr('ACTUAL MATCH LINEUP')}</p>
   <h2><ClubCrest name={opponent}/><TeamLink name={opponent}>{teamTr(opponent)}</TeamLink> <b className="or-lu-score" data-result={res}><i>{tr(res)}</i>{us}–{them}</b></h2>
   <p>{dateLabel(report.date)}{comp?<> · <CompetitionLink tournament={comp.tournament}>{tr(competitionShort(comp))}</CompetitionLink></>:''} · {side==='home'?tr('Home'):tr('Away')} · {tr('vs')} <TeamLink name={side==='home'?report.away:report.home}>{teamTr(side==='home'?report.away:report.home)}</TeamLink></p></div>
   {onRefresh&&<button type="button" disabled={refreshing} onClick={onRefresh}><RefreshCw size={15}/>{refreshing?tr('Checking…'):tr('Refresh')}</button>}</header>
  <div className="or-lu-grid" data-plan={plan?'':undefined}>
   {plan&&<FormationPitch plan={plan} players={players}/>}
   <section className="or-lu-xi" aria-label={tr('Starting XI')}>
    <h3>{tr('Starting XI')}<span>{plan&&tr('In plan order: back to front, left → right')}{plan&&N>1&&<i className="or-lu-c-starts"> · </i>}{N>1&&<i className="or-lu-c-starts">{tr('Starts this season: out of {n} line-ups, all competitions',{n:N})}</i>}</span></h3>
    <table><thead><tr><th>{tr('No.')}</th><th>{tr('Player')}</th><th className="or-lu-c-pos">{plan?tr('Sheet'):tr('Pos.')}</th>{plan&&<th>{tr('In plan')}</th>}<th>{tr('Min')}</th><th>{tr('In this match')}</th>{N>1&&<th className="or-lu-c-starts">{tr('Starts')}</th>}</tr></thead>
     <tbody>{sorted.map((p,i)=>{const g=goalsAt(p.number),c=cardOf(p.number),off=offAt(p.number),m=mins(p.number),n=startsOf(p),s=slots.get(p.number),posChange=i>0&&lineOf(sorted[i-1])!==lineOf(p);
      return <tr key={p.number} data-pos={p.position??'MF'} data-break={posChange||undefined} data-differs={differs(p)||undefined}>
       <td><b className="or-lu-no">{p.number}</b></td>
       <td><span className="or-lu-name"><SheetPlayerLink club={opponent} name={p.name} number={p.number}>{personTr(p.name,p.nameTh)}</SheetPlayerLink></span>{p.captain&&<em className="or-lu-c" title={tr('Captain')}>C</em>}</td>
       <td className="or-lu-c-pos"><span className="or-lu-pos" data-pos={p.position??'MF'}>{p.position??'—'}</span></td>
       {plan&&<td className="or-lu-role">{s?tr(s.role):<span title={tr('Not placed in the graphic')}>—</span>}</td>}
       <td className="or-lu-min">{m!=null?<>{m}′{off!=null&&<small> ↓</small>}</>:'—'}</td>
       <td><div className="or-lu-ev">{g.map(x=><span key={x} className="or-lu-goal">⚽ {x}</span>)}{c&&<span className="or-lu-card" data-card={c.c}><i/>{c.m}′</span>}{off!=null&&<span className="or-lu-off">{tr('Off {m}′',{m:off})}</span>}</div></td>
       {N>1&&<td className="or-lu-c-starts"><div className="or-lu-starts" data-regular={n*2>=N||undefined}><i><s style={{width:`${n/N*100}%`}}/></i><b>{n}/{N}</b></div></td>}
      </tr>})}</tbody></table>
    {anyDiffers&&<p className="or-lu-differs">{tr('Highlighted row = the role in the plan differs from the official sheet (the sheet only says GK/DF/MF/FW).')}</p>}
   </section>
   <aside className="or-lu-side">
    <section><h3>{tr('Substitutions')}<span>{subs.length}</span></h3>
     {!read?<p className="or-lu-muted">{tr('Match events will appear when the official match report is processed.')}</p>:subs.length?<ol className="or-lu-subs">{subs.map((e,i)=><li key={i}><b>{e.minute}′</b><span className="in">#{e.player} {nm(e.player)}</span>{e.out!=null&&<span className="out">#{e.out} {nm(e.out)}</span>}</li>)}</ol>:<p className="or-lu-muted">{tr('No substitutions recorded.')}</p>}
     {bench.some(p=>onAt(p.number)==null)&&<p className="or-lu-unused"><span>{tr('Unused')}</span>{bench.filter(p=>onAt(p.number)==null).map(p=><i key={p.number}>#{p.number} {nm(p.number)}{p.position==='GK'?' · GK':''}</i>)}</p>}
    </section>
    {(missing.length>0||dropped.length>0)&&<section><h3>{tr('Regulars not in this XI')}<span>{missing.length}</span></h3>
     {missing.length?<ul className="or-lu-missing">{missing.map(({p,n})=>{const onBench=bench.find(b=>key(b)===key(p));return <li key={key(p)}><b>#{p.number}</b><span><SheetPlayerLink club={opponent} name={p.name} number={p.number}>{callName(personTr(p.name,p.nameTh??null))}</SheetPlayerLink></span><small>{p.position??''}</small><em>{n}/{N}</em><i>{onBench?(onAt(onBench.number)!=null?tr('came on {m}′',{m:onAt(onBench.number)!}):tr('on the bench')):tr('not in the squad')}</i></li>})}</ul>:<p className="or-lu-muted">{tr('All their regulars started.')}</p>}
    </section>}
   </aside>
  </div>
 </article>;
}

/** Opponent card watch for their next league match (official reports; card rules not yet confirmed for 2026/27). */
function CardWatch({club,season,tournament}:{club:string;season:string;tournament?:number|null}){
 // The fixture's own competition when there is one (cards count within a competition); else the club's league.
 const comp=(tournament?competitionById(tournament):null)??leagueOf(club);
 const w=useMemo(()=>comp?clubDiscipline(club,comp,kindOfLeague(comp),archivedMatchReports,season):null,[club,comp,season]);
 if(!w)return null;
 const name=(p:{number:number;name:string;nameTh:string|null})=>`#${p.number} ${callName(personTr(p.name,p.nameTh))}`;
 return <div className="or-cardwatch" title={tr('This match’s competition · counted from official match reports · card rules not yet confirmed for 2026/27')}>
  <p><b>{tr('Suspended')}</b> {w.suspended.length?w.suspended.map(p=>`${name(p)} (${p.reason==='red'?tr('red card'):tr('{n} yellows',{n:p.yellows})})`).join(', '):tr('None')}</p>
  {w.yellowRule?<p><b>{tr('One card from a ban')}</b> {w.atRisk.length?w.atRisk.map(name).join(', '):tr('None')}</p>:<p>{tr('Sending-offs only · this competition’s yellow-card rule is not recorded')}</p>}
 </div>;
}

export function OppositionReport({mainClub,season='2026/27'}:{mainClub:string;season?:string}){
 const catalog=useFixtureCatalog();
 const [route,setRoute]=useState<ReturnType<typeof readOppositionRoute>|null>(null);
 const [asOf,setAsOf]=useState(today);
 // Phones (10 Dec 2026, owner: "จัดไปครับผม"): three section tabs — Briefing · Players · Goals. "Players" is the line-up
 // with the substitution habits under it (both answer who plays and who comes on); wider screens keep four tabs.
 const [phone,setPhone]=useState(false);
 useEffect(()=>{if(typeof window.matchMedia!=='function')return;const m=window.matchMedia('(max-width: 760px)');const u=()=>setPhone(m.matches);u();m.addEventListener?.('change',u);return()=>m.removeEventListener?.('change',u);},[]);
 const [lineupSelection,setLineupSelection]=useState<{opponent:string;key:string}|null>(null);
 const [availableHeight,setAvailableHeight]=useState<number>();
 const page=useRef<HTMLElement>(null);
 const region=useRef<HTMLDivElement>(null),returnFocus=useRef<{opponent:string;key:string}|null>(null);
 useEffect(()=>{const read=()=>setRoute(readOppositionRoute(location.href));read();addEventListener('popstate',read);addEventListener('hashchange',read);addEventListener('gm-opposition-navigation',read);return()=>{removeEventListener('popstate',read);removeEventListener('hashchange',read);removeEventListener('gm-opposition-navigation',read);};},[]);
 useEffect(()=>{const element=page.current;if(!element)return;const measure=()=>setAvailableHeight(Math.max(320,innerHeight-(element.getBoundingClientRect().top+scrollY)-24));measure();const observer=new ResizeObserver(measure);observer.observe(element);addEventListener('resize',measure);return()=>{observer.disconnect();removeEventListener('resize',measure);};},[]);
 // Re-evaluate a day boundary on focus, without polling or moving the user's tab.
 useEffect(()=>{const update=()=>setAsOf(today());addEventListener('focus',update);return()=>removeEventListener('focus',update);},[]);
 const change=useCallback((update:Parameters<typeof oppositionUrl>[1])=>{const url=oppositionUrl(location.href,update);history.pushState(null,'',url);setRoute(readOppositionRoute(url));},[]);
 // Every competition of the season: the next opponent may come from the league or a cup.
 const availableSeason=seasonData().seasonLabel===season&&seasonLoadState()!=='pending';
 const clubs=clubNames();
 const {locale}=useI18n();
 const model=useMemo(()=>buildOppositionReport({mainClub,selectedOpponent:route?.selectedOpponent,matches:availableSeason?catalog.games:[],asOf,clubNames:availableSeason?clubs:[]}),[mainClub,route?.selectedOpponent,catalog.games,asOf,availableSeason]);
 // The next opponent opened from its team page (?opponent=…) is still the next opponent: its match against us shows.
 const isNext=model.mode==='next'||(!!model.opponentName&&model.opponentName===model.nextOpponent);
 const opponent=model.opponentName,fixture=isNext?model.nextFixture:null;
 const routePanel=route?.panel??'briefing',panel:OppositionPanel=phone&&routePanel==='subs'?'lineups':routePanel;
 const players=opponent?getTeamPlayers(opponent):null;
 const nextOpponents=useMemo(()=>availableSeason?catalog.games.filter(g=>(g.home===mainClub||g.away===mainClub)&&g.date&&g.date>=asOf&&g.homeScore===null).sort((a,b)=>(a.date??'').localeCompare(b.date??'')).slice(0,6).map(g=>({name:g.home===mainClub?g.away:g.home,date:dateLabel(g.date,{day:'numeric',month:'short'})})):[],[availableSeason,catalog.games,mainClub,asOf]);
 const subsLine=substitutionLine(useSubstitutionHabits(availableSeason?opponent:null,true));
 // Form (strip and Recent form) follows the league / all-competitions switch like the rest of the summary (12 Nov 2026).
 const scope=useReportScope(),opponentLeague=opponent?leagueOf(opponent)?.tournament??null:null;
 const formModel=useMemo(()=>scope==='league'&&opponent&&opponentLeague!==null&&availableSeason?buildOppositionReport({mainClub,selectedOpponent:opponent,matches:catalog.games.filter(g=>g.tournament===opponentLeague),asOf}):model,[scope,opponent,opponentLeague,availableSeason,mainClub,catalog.games,asOf,model]);
 const formScope=formModel===model?tr('all competitions'):tr('league matches');
 const allResults=useMemo(()=>buildOppositionReport({mainClub,selectedOpponent:opponent??'',matches:availableSeason?catalog.games:[],asOf,recentLimit:catalog.games.length}).recentResults,[mainClub,opponent,availableSeason,catalog.games,asOf]);
 const requestedMatch=route?.matchKey?allResults.find(match=>match.fixtureKey===route.matchKey):null;
 const latest=model.latestResult;
 const competitionName=fixture?(competitionById(fixture.tournament??0)?tr(competitionShort(competitionById(fixture.tournament??0)))+' '+season:season):null;
 const lineupMatch=lineupSelection?.opponent===opponent?allResults.find(game=>game.fixtureKey===lineupSelection.key)??latest:latest;
 const lineupGame=lineupMatch?catalog.games.find(game=>game.fixtureKey===lineupMatch.fixtureKey):null;
 const openMatch=(match:TeamMatch)=>{change({panel:'matches',matchKey:match.fixtureKey??null});};
 // A goal's video lives in its match report: Goals › report opens that match among the opponent's results.
 const [fromGoals,setFromGoals]=useState<string|null>(null);
 const openGoalReport=(g:{match:{date:string;home:string;away:string}})=>{const match=allResults.find(x=>x.date===g.match.date&&x.home===g.match.home&&x.away===g.match.away);if(match){setFromGoals(match.fixtureKey??null);openMatch(match);}};
 // Back goes where the report was opened from: the Goals tab, or the match list.
 const backToGoals=fromGoals!==null&&fromGoals===route?.matchKey;
 const leaveMatch=()=>{if(backToGoals){setFromGoals(null);change({panel:'goals',matchKey:null});return}returnFocus.current=opponent&&route?.matchKey?{opponent,key:route.matchKey}:null;change({panel:'matches',matchKey:null});};
 useEffect(()=>{region.current?.scrollTo({top:0});},[opponent,panel,route?.matchKey]);
 // A link to the substitutions on a phone opens Players and brings that part into view.
 useEffect(()=>{if(phone&&routePanel==='subs')requestAnimationFrame(()=>document.getElementById('or-subs')?.scrollIntoView({block:'start'}));},[phone,routePanel,opponent]);
 useEffect(()=>{
  const target=returnFocus.current;
  if(!target||panel!=='matches'||route?.matchKey)return;
  returnFocus.current=null;
  if(target.opponent!==opponent)return;
  Array.from(region.current?.querySelectorAll<HTMLButtonElement>('button[data-report-key]')??[])
   .find(button=>button.dataset.reportKey===target.key)?.focus();
 },[opponent,panel,route?.matchKey]);
 const renderLineup=useCallback((report:MatchReport,options:{refreshing:boolean;onRefresh?:()=>void})=><OpponentLineup report={report} opponent={opponent??''} {...options}/>,[opponent]);
 const reportFor=(game:CatalogFixture,onlyLineup=false)=>game.eventAvailability==='unavailable'?<div className="or-empty" role="status"><h2>{tr('Match details temporarily unavailable')}</h2><button onClick={catalog.retry} disabled={catalog.status==='loading'}>{tr('Check again')}</button></div>:game.sourceReference?<PublishedMatchReport key={game.fixtureKey} target={{reference:game.sourceReference,home:game.home,away:game.away,minimumRevision:game.reportRevision}} archive={getArchivedReportByReference(game.sourceReference)} onReport={catalog.acceptReport} renderReport={onlyLineup?renderLineup:undefined}/>:<div className="or-empty"><h2>{onlyLineup?tr('Lineup not available yet'):tr('Match report not available yet')}</h2><p>{tr('The recorded result is available in Matches.')}</p></div>;
 return <section className="or-page" data-layout="a5" data-panel={panel} data-team-tabs={opponent?'':undefined} aria-labelledby="opposition-title" ref={page} style={availableHeight?{height:availableHeight}:undefined}>
  <header className={opponent?'or-heading sr-only':'or-heading'}><div><p className="or-eyebrow">{tr('PREPARE FOR THE OPPOSITION')}</p><h1 id="opposition-title">{tr('Opposition Report')}</h1><p className="or-profile-context"><span>{tr('Your club')}: {teamTr(mainClub)}</span><span>{model.mode==='next'?tr('Next opponent'):tr('Exploring')}: {opponent?teamTr(opponent):'—'}</span></p></div>{!opponent&&<button className="or-refresh" type="button" aria-label="Refresh opposition report" title={tr('Refresh')} disabled={catalog.status==='loading'} onClick={()=>{setAsOf(today());catalog.retry();}}><RefreshCw size={15}/><span>{catalog.status==='loading'?tr('Checking…'):tr('Refresh')}</span></button>}</header>
  {!opponent&&<div className="or-controls"><div className="or-mode" role="group" aria-label="Opponent selection mode"><button type="button" aria-pressed={model.mode==='next'} onClick={()=>change({selectedOpponent:null})}>{tr('Next opponent')}</button></div>
   <OpponentPicker value={opponent} options={model.opponentOptions} mainClub={mainClub} upcoming={nextOpponents} onChoose={name=>change({selectedOpponent:name})}/>
  </div>}
  {catalog.status==='error'&&<p className="or-load-note" role="status">{tr('Could not check for updates. Showing the last available match list.')} <button type="button" onClick={catalog.retry}>{tr('Try again')}</button></p>}
  {!route?<div className="or-empty" role="status">{tr('Opening opposition report…')}</div>:!availableSeason?<div className="or-empty"><h2>{tr('Loading {season}…',{season})}</h2><p>{tr('If this does not finish, no official data has been downloaded for this season yet.')}</p></div>:!opponent?<div className="or-empty" role="status"><UsersRound size={28}/><h2>{model.mode==='explore'?tr('Choose an opponent'):catalog.status==='loading'?tr('Checking the next match…'):catalog.status==='error'?tr('Next match could not be confirmed'):tr('No upcoming fixture available')}</h2><p>{model.selectionError==='own-club'?tr('Choose a different club to prepare against.'):model.mode==='explore'?tr('Select a team above to explore a possible matchup.'):tr('You can still explore another opponent using the selector above.')}</p></div>:<>
   <article className="or-hero or-teamhero" data-layout="strip"><div className="or-match-label sr-only"><span>{fixture?tr('NEXT SCHEDULED MATCH'):tr('EXPLORING AN OPPONENT')}</span><span>{fixture?competitionName:tr('Your club stays {club}',{club:teamTr(mainClub)})}</span></div>
    {/* One team page (3 Nov, WingZab): the team's name once, its league line and coach, the tabs, then the match against us. */}
    <div className="or-idrow"><ClubCrest name={opponent}/>
     <div className="or-id"><h2>{teamTr(opponent)}</h2><p>{teamLine(opponent)}<CoachLine club={opponent}/></p></div>
     <div className="or-idtools"><button type="button" className="or-next-chip" aria-pressed={isNext} title={model.nextOpponent?teamTr(model.nextOpponent):undefined} onClick={()=>{if(!isNext)change({selectedOpponent:null})}} disabled={!model.nextOpponent&&!isNext}>{tr('Next opponent')}</button>
      <OpponentPicker value={opponent} options={model.opponentOptions} mainClub={mainClub} upcoming={nextOpponents} onChoose={name=>change({selectedOpponent:name})} label={tr('Other team…')}/></div></div>
    <TeamTabs club={opponent} active="opposition" bare/>
    <div className="or-band">{fixture&&countdownLabel(daysUntil(fixture.date))&&<span className="or-countdown">{countdownLabel(daysUntil(fixture.date))}</span>}
     {/* Phones (8 Dec 2026, FotMob's match header as the model): the two clubs with crests, kick-off and date. */}
     {fixture&&<div className="or-vs" aria-hidden="true">
      <span><ClubCrest name={fixture.home}/><b>{teamTr(fixture.home)}</b><small>{rankLine(fixture.home)}</small></span>
      <em><b>{/^\d{2}:\d{2}$/.test(fixture.kickoffAsDisplayed)?fixture.kickoffAsDisplayed:tr('vs')}</b><small>{dateLabel(fixture.date,{weekday:'short',day:'numeric',month:'short'})}</small></em>
      <span><ClubCrest name={fixture.away}/><b>{teamTr(fixture.away)}</b><small>{rankLine(fixture.away)}</small></span></div>}
     <div className="or-fixture-meta">{fixture?<><strong>{tr('Plays us')} · {[competitionName,`${dateLabel(fixture.date,{weekday:'short',day:'numeric',month:'short'})} ${/^\d{2}:\d{2}$/.test(fixture.kickoffAsDisplayed)?fixture.kickoffAsDisplayed:tr('Kick-off to be confirmed')}`].filter(Boolean).join(' · ')}</strong><span>{fixture.home===mainClub?tr('We are at home'):tr('We are away')} · {venueTr(fixture.venue)??tr('Venue to be confirmed')}</span></>:<span>{tr('No match against us scheduled · their recent matches and players.')}</span>}</div>
     {formModel.recentResults.length>0&&<div className="or-strip-form"><small>{tr('Form')} · {formScope}</small><FormChips matches={formModel.recentResults} club={opponent}/></div>}
    </div>
   </article>
   <div className="or-subbar"><nav className="or-tabs" aria-label="Opposition report sections">{(Object.entries(panels()) as [OppositionPanel,string][]).filter(([key])=>(SECTIONS.includes(key)&&!(phone&&key==='subs'))||key===panel).map(([key,label])=><button type="button" key={key} aria-current={panel===key?'page':undefined} onClick={()=>change({panel:key,matchKey:null})}>{phone&&key==='lineups'?tr('Players'):label}</button>)}</nav>
    <a className="or-brief-link" href={briefUrl(typeof window==='undefined'?null:location.href,opponent)} title={tr('One page for the coaches: send it on LINE as an image, or save it as a PDF.')}><Share2 size={15} aria-hidden/><span>{tr('Send as image / PDF')}</span></a>
    <button className="or-refresh or-subbar-refresh" type="button" aria-label="Refresh opposition report" title={tr('Refresh')} disabled={catalog.status==='loading'} onClick={()=>{setAsOf(today());catalog.retry();}}><RefreshCw size={15}/><span>{catalog.status==='loading'?tr('Checking…'):tr('Update')}</span></button></div>
   <div className="or-content" ref={region}>
    {(panel==='briefing'||panel==='goals'||panel==='subs')&&<ScopeSwitch/>}
    {panel==='briefing'?<><div className="or-brief">
     <Takeaways club={opponent} season={season} players={players}/>
     {/* Phones (9 Dec 2026, the approved design): players, mirrored period rows and the clip-based how-they-score. */}
     <DangerPlayers players={players}/>
     <GoalsByPeriodRows club={opponent} season={season}/>
     <HowTheyScore club={opponent}/>
     <GoalsByPeriod club={opponent} season={season}/>
     <article className="or-card or-form-card"><header><h2>{tr('Recent form')}</h2><dl className="or-stats"><div><dt>{tr('W-D-L')}</dt><dd>{formModel.form.played?`${formModel.form.won}-${formModel.form.drawn}-${formModel.form.lost}`:'—'}</dd></div><div><dt>{tr('Goals')}</dt><dd>{formModel.form.played?`${formModel.form.scored}–${formModel.form.conceded}`:'—'}</dd></div></dl></header>
      {formModel.recentResults.length?<ol className="or-form-list">{formModel.recentResults.map(match=>{const score=teamScore(match,opponent)!;const other=match.home===opponent?match.away:match.home;return <li key={match.fixtureKey??[match.date,match.home,match.away].join('|')}><button type="button" onClick={()=>openMatch(match)} aria-label={`${tr('Match report')}: ${teamTr(match.home)} ${tr('vs')} ${teamTr(match.away)}, ${match.date}`}><span className="or-result" data-result={score.result}>{tr(score.result)}</span><span className="or-form-date">{dateLabel(match.date,{day:'numeric',month:'short'})}</span><span className="or-form-ha">{match.home===opponent?tr('Home'):tr('Away')}</span><span className="or-form-opp">{teamTr(other)}{match.tournament&&competitionKind(competitionById(match.tournament))==='cup'&&<small className="or-comp-tag">{cupLabel(match.tournament)}</small>}</span><strong>{score.scored}–{score.conceded}</strong></button></li>;})}</ol>:<p className="or-tape-note">{tr('No completed matches available for this opponent.')}</p>}
      <MatchFacts club={opponent} season={season}/>
     </article>
     <article className="or-card or-side-card"><header><h2>{tr('Side by side')}</h2><span>{tr('League this season')}</span></header>
      <TaleOfTheTape mainClub={mainClub} opponent={opponent}/>
      <HowTheyConcede club={opponent}/>
      <CoachesSideBySide opponent={opponent} mainClub={mainClub} fallback={(()=>{const c=headCoachOf(opponent);return c?<p className="or-coach">{tr('Head coach')}: <b>{c.name}</b></p>:null})()}/>
      {subsLine&&<button type="button" className="or-subs-line" onClick={()=>change({panel:'subs'})}>{subsLine} <ArrowRight size={12}/></button>}
      <CardWatch club={opponent} season={season} tournament={fixture?.tournament??null}/>
      <div className="or-side-links"><button className="or-link" type="button" onClick={()=>{setLineupSelection(null);change({panel:'lineups'});}}>{tr('View latest lineup')} <ArrowRight size={14}/></button><TeamTabLink club={opponent} tab="squad" className="or-link">{tr('Explore their players')}{players&&<small> · {players.length}</small>} <ArrowRight size={14}/></TeamTabLink></div>
     </article>
    </div>
    </>:panel==='subs'?<SubstitutionHabitsView key={opponent} club={opponent}/>:panel==='goals'?<GoalAnalysis key={opponent} club={opponent} onReport={openGoalReport} scoped/>:panel==='players'?players?<TeamPlayers key={opponent} club={opponent} players={players} paged={false} backLabel={tr('Back to Players')}/>:<div className="or-empty"><h2>{tr('Player list not available yet')}</h2></div>:panel==='lineups'?<>
     {allResults.length>0&&<ScrollRow className="or-lu-chips" label={tr('Lineup match')}>{allResults.map(game=>{const sc=teamScore(game,opponent)!,other=game.home===opponent?game.away:game.home;return <button type="button" key={game.fixtureKey} aria-pressed={lineupGame?.fixtureKey===game.fixtureKey} onClick={()=>game.fixtureKey&&setLineupSelection({opponent,key:game.fixtureKey})}><small>{dateLabel(game.date,{day:'numeric',month:'short'})}</small><span><ClubCrest name={other}/>{teamTr(other)}</span><b data-result={sc.result}>{sc.scored}–{sc.conceded}</b>{(()=>{const f=formationFor(game,opponent);return f?<em title={tr('Formation')}>{f.formation}</em>:null})()}</button>})}</ScrollRow>}
     {allResults.length>0&&<label className="or-lineup-picker or-lu-select">{tr('Lineup match')}<select aria-label={tr('Lineup match')} value={lineupGame?.fixtureKey??''} onChange={event=>setLineupSelection({opponent,key:event.target.value})}>{allResults.map((game,index)=><option key={game.fixtureKey} value={game.fixtureKey}>{dateLabel(game.date)} · {teamTr(game.home)} {tr('vs')} {teamTr(game.away)}{(()=>{const f=formationFor(game,opponent);return f?' · '+f.formation:''})()}{index===0?' · '+tr('Latest result'):''}</option>)}</select></label>}
     {lineupGame?reportFor(lineupGame,true):<div className="or-empty"><h2>{tr('No completed match lineup available')}</h2></div>}
     {phone&&<section id="or-subs" className="or-lu-subs" aria-labelledby="or-subs-title"><h2 id="or-subs-title">{tr('Substitutions')}</h2><ScopeSwitch/><SubstitutionHabitsView key={opponent} club={opponent}/></section>}
    </>:route.matchKey?<><button className="or-back" type="button" onClick={leaveMatch}><ArrowLeft size={16}/>{backToGoals?tr('Back to goals'):tr('Back to opponent matches')}</button>{requestedMatch?reportFor(catalog.games.find(game=>game.fixtureKey===requestedMatch.fixtureKey)!):<div className="or-empty"><h2>{tr('This match is not in this opponent’s completed matches')}</h2><p>{tr('Return to the match list to choose another report.')}</p></div>}</>:<article className="or-card or-matches-card"><header><h2>{tr('Completed matches')}</h2><span>{tr('{n} available',{n:allResults.length})} · {tr('all competitions')}</span></header><ResultList matches={allResults} opponent={opponent} onOpen={openMatch}/></article>}
   </div>
  </>}
 </section>;
}

/** "Rank 15 · 15 pts" under a club in the phone match header (league table; empty when the club has no table). */
function rankLine(club:string){const s=standingOf(club);return s&&s.rank!=null?tr('Rank {n}',{n:s.rank})+(s.points!=null?` · ${tr('{n} pts',{n:s.points})}`:''):''}
