"use client";
/**
 * Match brief (owner, 4–5 Nov 2026): one page on an opponent for the coaches — the match, their table and form, how
 * they line up, how they score and concede, their substitutions and key players — made to be sent on LINE as a
 * 1080×1350 image or printed / saved as a one-page A4 PDF. Every figure comes from the official data the site already
 * shows (application/match-brief.ts); unknown stays "—". The image is made in the browser (html-to-image) from the
 * card itself; the PDF is the browser's print of the same card.
 */
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {PEAK_MIN_GOALS,PEAK_MIN_IN_PERIOD} from '../application/period-peak';
import {createPortal} from 'react-dom';
import {Printer,Share2,ZoomIn,ZoomOut} from 'lucide-react';
import {toBlob} from 'html-to-image';
import {allMatches,clubNames,competitionById,competitionKind,competitionShort,leagueOf,seasonData,seasonLoadState} from '@/application/football-store';
import {clubDiscipline} from '@/application/discipline';
import {teamAnalysis} from '@/application/team-analysis';
import {archivedMatchReports} from '@/application/match-report';
import {opponentPatterns} from '@/application/opponent-patterns';
import {substitutionHabits} from '@/application/substitution-habits';
import {formationFor} from '@/application/formations';
import {goalVideosFor} from '@/application/goal-videos';
import {getTeamPlayers,withScope} from '@/application/team-players';
import {crestThumb} from '@/application/club-crests';
import {briefFileName,defendingSide,formationSummary,goalSide,keyPlayerRows,lastStartingXI,nextMeeting,peakPeriods,recentForm,subsSummary,upcomingOpponents,xiLines,type Flank,type GoalSide} from '@/application/match-brief';
import {fixtureDateLabel as dateLabel} from '../application/matchday-fixture-state.mjs';
import {standingOf,headCoachOf} from './opposition-briefing';
import {SITUATION} from './goal-videos';
import {usePublicFootballContext} from './public-football-context';
import {useClubWorkspace} from './club-workspace';
import {tr,teamTr,personTr,callName,venueTr,useI18n} from './i18n';
import './match-brief.css';

const W=1080,H=1350;
const bangkokToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const up=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
const MAKER='WingZab';

/** Everything on the card for one opponent, read from the loaded season. */
function briefData(opponent:string,mainClub:string,season:string,today:string){
 const every=allMatches();
 const fixture=nextMeeting(every,mainClub,opponent,today);
 // A league match is briefed from league matches only (11 Nov 2026, testers: the watch player's goals and the "most"
 // period came from cup ties against lower-league sides). A cup tie, or no fixture, uses every competition.
 const fixtureComp=fixture?competitionById(fixture.tournament):null;
 const leagueId=fixtureComp&&competitionKind(fixtureComp)!=='cup'?leagueOf(opponent)?.tournament??null:null;
 const scope:'league'|'all'=leagueId!==null?'league':'all';
 const matches=leagueId===null?every:every.filter(m=>m.tournament===leagueId);
 const reports=leagueId===null?archivedMatchReports:archivedMatchReports.filter(r=>r.tournament===leagueId);
 const finished=matches.filter(m=>(up(m.home)===up(opponent)||up(m.away)===up(opponent))&&m.homeScore!==null&&m.awayScore!==null&&m.date&&m.eventStatus!=='CANCELLED');
 const formations=formationSummary(finished.map(m=>({date:m.date!,formation:formationFor(m,opponent)?.formation??null})));
 // Goals of this season's matches only, as read from the official highlights.
 const inSeason=new Set(matches.map(m=>`${m.date}|${m.home}|${m.away}`));
 const goals=goalVideosFor(opponent).filter(g=>inSeason.has(`${g.match.date}|${g.match.home}|${g.match.away}`)&&(leagueId===null||g.match.tournament===leagueId));
 const officialFor=finished.reduce((n,m)=>n+(up(m.home)===up(opponent)?m.homeScore!:m.awayScore!),0);
 const officialAgainst=finished.reduce((n,m)=>n+(up(m.home)===up(opponent)?m.awayScore!:m.homeScore!),0);
 const patterns=opponentPatterns(opponent,reports,season);
 const xi=lastStartingXI(archivedMatchReports,opponent,season);
 const plan=xi?formationFor({tournament:xi.tournament??undefined,date:xi.date,home:xi.report.home,away:xi.report.away},opponent):null;
 const players=getTeamPlayers(opponent);
 const sheetPosition=new Map<number,string>();
 for(const r of [...archivedMatchReports].filter(r=>r.season===season&&(up(r.home)===up(opponent)||up(r.away)===up(opponent))).sort((a,b)=>a.date.localeCompare(b.date)))
  for(const p of r.lineups[up(r.home)===up(opponent)?'home':'away'])if(p.position&&/^(GK|DF|MF|FW)$/.test(p.position))sheetPosition.set(p.number,p.position);
 return {opponent,mainClub,season,fixture,scope,standing:standingOf(opponent),coach:headCoachOf(opponent),form:recentForm(matches,opponent,5),formations,
  /** Finished matches the goal boxes cover (this season; league only for a league fixture). */ played:finished.length,
  scored:goalSide(goals,true),conceded:goalSide(goals,false),officialFor,officialAgainst,
  periods:patterns.eventMatches?patterns.periods:null,eventMatches:patterns.eventMatches,
  xi:xi?{...xi,formation:plan?.formation??null,drawn:plan?.drawn??null,lines:xiLines(xi.starters,plan?.lines??null)}:null,
  subs:subsSummary(substitutionHabits(opponent,reports,season)),
  // Position as on the club's latest team sheet, as the report's line-up table shows it (13 Nov 2026, tester: the image
  // said "#14 Rikuto DF" from the registration list; his team sheets and the report say MF).
  players:players?keyPlayerRows(withScope(players,scope==='league'?'competition':'all'),4).map(r=>({...r,player:{...r.player,position:sheetPosition.get(r.player.shirtNumber??-1)??r.player.position}})):null,
  cards:cardWatch(opponent,fixture,season),
  ours:ourSide(mainClub,fixture,season,scope==='league'),
  generatedAt:seasonData().generatedAt??null};
}
/** Who misses the match or is one yellow from a ban (the site's card watch), only when this fixture is the opponent's
 *  next match in its competition — a ban could otherwise be served before it. */
function cardWatch(opponent:string,fixture:ReturnType<typeof nextMeeting>,season:string){
 const comp=fixture?competitionById(fixture.tournament):null;
 const w=comp?clubDiscipline(opponent,comp,competitionKind(comp),archivedMatchReports,season):null;
 if(!w||!fixture||w.nextMatch?.date!==fixture.date)return null;
 // Team sheets print names in capitals and often without the Thai name: show the squad's name for the same shirt when
 // the two agree (8 Nov 2026: the Chanthaburi card read "#8 Sirawut" next to "#8 ศิรวุฒิ").
 const squad=getTeamPlayers(opponent)??[];
 const words=(x:string)=>x.toUpperCase().replace(/[^A-Z\u0E00-\u0E7F ]/g,' ').split(/\s+/).filter(Boolean);
 const named=<E extends {number:number;name:string;nameTh:string|null}>(e:E):E=>{const p=squad.find(x=>x.shirtNumber===e.number);
  return p&&words(p.name).some(w=>words(e.name).includes(w))?{...e,name:p.name,nameTh:p.nameTh??e.nameTh}:e;};
 // Recent sendings-off whose ban may be longer than the minimum (12 Nov 2026, tester coach: "include it in the image").
 const reds=w.recentSendingsOff.filter((p,i,all)=>!w.suspended.some(s=>s.number===p.number)&&all.findIndex(x=>x.number===p.number)===i).map(named);
 return {suspended:w.suspended.map(named),atRisk:(w.yellowRule?w.atRisk:[]).map(named),reds,confirmed:w.rules.status==='confirmed'};
}
/** Our side on the same page (11 Nov 2026, tester coach: "the brief has only them — who of ours is about to be banned,
 *  our late goals"): our card watch for this fixture, and the late-goals problem when it is a real pattern (as on Home). */
function ourSide(club:string,fixture:ReturnType<typeof nextMeeting>,season:string,leagueOnly:boolean){
 const cards=cardWatch(club,fixture,season);
 const league=leagueOf(club);
 // Our late goals count the same matches as the rest of the brief: league matches for a league fixture (12 Nov 2026).
 const reports=leagueOnly&&league?archivedMatchReports.filter(r=>r.tournament===league.tournament):archivedMatchReports;
 const a=league?teamAnalysis(club,league,reports,season,getTeamPlayers(club)??[]):null;
 const lost=a?-a.lateSwings.reduce((t,s)=>t+Math.min(0,s.pointsChange),0):0;
 const late=a&&a.totalConceded>=6&&a.lateConceded*2>=a.totalConceded?{late:a.lateConceded,total:a.totalConceded,lost}:null;
 if(!late&&!cards?.suspended.length&&!cards?.atRisk.length&&!cards?.reds.length)return null;
 return {cards,late};
}
type Brief=ReturnType<typeof briefData>;

const dash=(v:number|string|null|undefined)=>v===null||v===undefined||v===''?'—':String(v);
const day=(d:string|null,o:Intl.DateTimeFormatOptions={day:'numeric',month:'short'})=>d?dateLabel(d,o):'—';
const who=(p:{number?:number|null;shirtNumber?:number|null;name:string;nameTh:string|null})=>{const n=p.number??p.shirtNumber;return `${n!=null?'#'+n+' ':''}${callName(personTr(p.name,p.nameTh))}`;};

function GoalBox({b,kind}:{b:Brief;kind:'scored'|'conceded'}){
 const s:GoalSide=kind==='scored'?b.scored:b.conceded;
 const official=kind==='scored'?b.officialFor:b.officialAgainst,played=b.played;
 // A "most" is said only for one clear period with 3+ goals out of 6+ (11 Nov 2026, testers: a 3-3-3 tie and a peak of
 // 2 read as patterns). Sides are shown only when the clips showed at least one (0/0/0 read as "broken").
 const rawPeak=b.periods?peakPeriods(b.periods,kind):null;
 // Same rule as every page (application/period-peak.ts, 12 Nov 2026): one leader, or two level leaders together.
 const peak=rawPeak&&rawPeak.labels.length<=2&&rawPeak.n>=PEAK_MIN_IN_PERIOD&&rawPeak.total>=PEAK_MIN_GOALS?rawPeak:null;
 const flankSeen=s.total-s.flankUnseen;
 const max=b.periods?Math.max(1,...b.periods.map(p=>p[kind])):1;
 // Lanes are the opponent's own left / centre / right in both boxes: for goals they conceded, the scorers came down
 // the other side (the attacking team's left is the defending team's right).
 const lane=(f:Flank)=>kind==='scored'?s.flanks[f]:s.flanks[defendingSide(f)];
 const top=s.topFlank&&(kind==='scored'?s.topFlank:defendingSide(s.topFlank));
 const situations=s.situations.slice(0,4);
 return <section className="mb-box" data-kind={kind}>
  <header className="mb-box-h"><span className="mb-box-t">{kind==='scored'?tr('How they score'):tr('How they concede')}</span><span className="mb-box-n">{tr('{n} goals',{n:official})}<small>{tr(b.scope==='league'?'{m} matches · league':'{m} matches · all competitions',{m:played})}</small></span></header>
  <div className="mb-row">
   {s.total?<div className="mb-sit">{situations.map(x=><span key={x.key}><b>{x.n}</b> {tr(SITUATION[x.key as keyof typeof SITUATION]??x.key)}</span>)}{s.situationUnseen>0&&<span className="mb-unseen"><b>{s.situationUnseen}</b> {tr('Not seen in the clip')}</span>}</div>:<div className="mb-none">—</div>}</div>
  <div className="mb-row"><span className="mb-row-k">{kind==='scored'?tr('Attack down'):tr('Attacked down')}<small> · {tr('their left / right')}{flankSeen>0&&s.flankUnseen>0?' · '+tr('not seen {n}',{n:s.flankUnseen}):''}</small></span>
   {flankSeen>0?<div className="mb-lanes">{(['left','centre','right'] as const).map(f=><span key={f} data-top={top===f||undefined}><small>{f==='centre'?tr('Centre'):tr(f==='left'?'Left':'Right')}</small><b>{lane(f)}</b></span>)}</div>:<div className="mb-none">{s.total?tr('The clips do not show the side'):'—'}</div>}</div>
  <div className="mb-row"><span className="mb-row-k">{tr('When')}{peak&&<em> · {tr('most {p}′ ({n})',{p:peak.labels.join(', '),n:peak.n})}</em>}</span>
   {b.periods?<ol className="mb-periods" aria-label={tr('When')}>{b.periods.map(p=><li key={p.label} data-peak={peak?.labels.includes(p.label)||undefined}><b>{p[kind]}</b><i style={{height:`${Math.round(p[kind]/max*100)}%`}}/><small>{p.label}</small></li>)}</ol>:<div className="mb-none">—</div>}</div>
  {s.total!==official&&<div className="mb-note">{tr('Read from the official highlights: {n} of {t} goals',{n:s.total,t:official})}</div>}
 </section>;
}

/** The 1080×1350 card. Also printed (one A4 page) and turned into the PNG. */
export function MatchBriefCard({b}:{b:Brief}){
 const f=b.fixture,comp=f?competitionById(f.tournament):null;
 const st=b.standing;
 const lost=st&&st.played!==null&&st.won!==null&&st.drawn!==null?st.played-st.won-st.drawn:null;
 const tableName=st?.table??null;
 const venue=f?venueTr(f.venue)??f.venueTh??f.venue:null;
 const asOf=b.generatedAt?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(b.generatedAt)):null;
 // 92 px on the card: the 256 px copies, not the small ones from the crest pack (23 Nov 2026).
 const crest=crestThumb(b.opponent),ours=crestThumb(b.mainClub);
 return <article className="mb-card" aria-label={`${tr('Match brief')}: ${teamTr(b.opponent)}`}>
  <header className="mb-head">
   <div className="mb-id">
    {crest?<img className="mb-crest" src={crest} alt="" width={92} height={92}/>:<span className="mb-crest mb-crest-none" aria-hidden>{teamTr(b.opponent).slice(0,2)}</span>}
    <div className="mb-id-text"><div className="mb-name" data-long={teamTr(b.opponent).length>18||undefined}>{teamTr(b.opponent)}</div>
     <div className="mb-sub">{[tableName,b.season].filter(Boolean).join(' · ')}{b.coach&&<> · {tr('Head coach')} <b>{b.coach.name}</b></>}</div></div>
    <div className="mb-eyebrow"><span className="mb-tag">{tr('Match brief')}</span><span className="mb-for">{ours&&<img src={ours} alt="" width={30} height={30}/>}{tr('For {club}',{club:teamTr(b.mainClub)})}</span>{asOf&&<span className="mb-asof">{tr('Data as of {d}',{d:day(asOf,{day:'numeric',month:'short',year:'numeric'})})}{b.scope==='league'?' · '+tr('league matches only'):''}</span>}</div>
   </div>
   {f?<div className="mb-fix">
    <div><b>{dateLabel(f.date,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</b><span>{[f.kickoff??tr('Kick-off to be confirmed'),comp?tr(competitionShort(comp)):null,typeof f.round==='number'?tr('Matchweek {n}',{n:f.round}):f.round?tr(String(f.round)):null].filter(Boolean).join(' · ')}</span></div>
    <div><b>{f.weAreHome?tr('We are at home'):tr('We are away')}</b><span>{venue??tr('Venue to be confirmed')}</span></div>
   </div>:<div className="mb-fix mb-fix-none"><div><b>{tr('No match against us scheduled')}</b><span>{tr('Their season so far')}</span></div></div>}
  </header>
  <div className="mb-body">
   <section className="mb-tiles">
    <div className="mb-tile"><span className="mb-k">{tr('League position')}</span><b className="mb-v">{st?.rank!=null?'#'+st.rank:'—'}</b><span className="mb-s">{st?tr('{p} pts · {n} played',{p:dash(st.points),n:dash(st.played)}):'—'}</span></div>
    <div className="mb-tile"><span className="mb-k">{tr('W-D-L')}</span><b className="mb-v">{st&&st.won!==null&&st.drawn!==null?`${st.won}-${st.drawn}-${dash(lost)}`:'—'}</b><span className="mb-s">{tr('League')}</span></div>
    <div className="mb-tile"><span className="mb-k">{tr('Goals')}</span><b className="mb-v">{st&&st.goalsFor!==null&&st.goalsAgainst!==null?`${st.goalsFor}–${st.goalsAgainst}`:'—'}</b><span className="mb-s">{tr('Scored–conceded')}</span></div>
    <div className="mb-tile"><span className="mb-k">{tr('Recent form')}</span>{b.form.length?<span className="mb-form">{b.form.map(g=><i key={g.date+g.opponent} data-r={g.result}>{tr(g.result)}</i>)}</span>:<b className="mb-v">—</b>}<span className="mb-s">{tr('Last {n}, oldest first',{n:b.form.length||5})} · {tr(b.scope==='league'?'league':'all competitions')}</span></div>
   </section>
   {b.cards&&(b.cards.suspended.length>0||b.cards.atRisk.length>0)&&<section className="mb-cards">
    {b.cards.suspended.length>0&&<span><b className="mb-ban">{tr('Suspended')}</b> {b.cards.suspended.map(p=>`${who(p)} (${p.reason==='red'?tr('red card'):tr('{n} yellows',{n:p.yellows})})`).join(', ')}</span>}
    {b.cards.atRisk.length>0&&<span><b>{tr('One card from a ban')}</b> {b.cards.atRisk.map(who).join(', ')}</span>}
    {!b.cards.confirmed&&<small>{tr('From official match reports · card rules not confirmed this season')}</small>}
   </section>}
   {b.ours&&<section className="mb-ours">
    <b className="mb-ours-k">{tr('Our side')}</b>
    {b.ours.cards?.suspended.length?<span><b className="mb-ban">{tr('Suspended')}</b> {b.ours.cards.suspended.map(who).join(', ')}</span>:null}
    {b.ours.cards?.atRisk.length?<span><b>{tr('One card from a ban')}</b> {b.ours.cards.atRisk.map(who).join(', ')}</span>:null}
    {b.ours.cards?.reds.length?<span><b className="mb-ban">{tr('Sent off recently')}</b> {b.ours.cards.reds.map(p=>`${who(p)} (${p.second?tr('second yellow {d}',{d:day(p.date)}):day(p.date)})`).join(', ')} · {tr('ban length not in the official data')}</span>:null}
    {b.ours.late&&<span>{tr(b.scope==='league'?'Conceded {c} of {t} after the 75th minute ({p} points lost) · league matches':'Conceded {c} of {t} after the 75th minute ({p} points lost) · all competitions',{c:b.ours.late.late,t:b.ours.late.total,p:b.ours.late.lost})}</span>}
   </section>}
   <div className="mb-two">
    <GoalBox b={b} kind="scored"/>
    <GoalBox b={b} kind="conceded"/>
   </div>
   <div className="mb-two mb-two-b">
    <section className="mb-box mb-xi">
     <header className="mb-box-h"><span className="mb-box-t">{tr('Last starting XI')}</span>{b.xi?.formation&&<span className="mb-box-n">{b.xi.drawn??b.xi.formation}</span>}</header>
     {b.xi?<>
      <div className="mb-xi-match">{day(b.xi.date)} · {b.xi.home?tr('Home'):tr('Away')} {tr('vs')} {teamTr(b.xi.opponent)} <b>{b.xi.scored}–{b.xi.conceded}</b></div>
      <ul className="mb-xi-lines">{b.xi.lines.map((l,i)=><li key={i}>{l.label?<span className="mb-pos">{l.label}</span>:<span className="mb-pos" data-empty aria-hidden/>}<span className="mb-names">{l.players.map(p=><span key={p.number} data-sheet={p.fromSheet||undefined}>{who(p)}{p.captain&&<i title={tr('Captain')}>C</i>}</span>)}</span></li>)}</ul>
      <div className="mb-note">{b.xi.formation?tr('Rows as drawn on the highlight’s line-up graphic'):tr('Rows by sheet position, not where they stood')}{b.xi.drawn&&b.xi.formation?' · '+tr('labelled {label}',{label:b.xi.formation}):''}{b.xi.lines.some(l=>l.players.some(p=>p.fromSheet))?' · '+tr('dashed: from the official list (wrong number on the graphic)'):''}</div>
     </>:<div className="mb-none">—</div>}
    </section>
    <section className="mb-box mb-players">
     <header className="mb-box-h"><span className="mb-box-t">{tr('Key players')}</span></header>
     <span className="mb-row-k">{tr(b.scope==='league'?'Outfield players by minutes · league':'Outfield players by minutes · all competitions')}</span>
     {b.players?.length?<ol className="mb-pl">{b.players.map(({player:p,topScorer})=><li key={p.rowKey} data-top={topScorer||undefined}><span className="mb-pl-n"><span>{who(p)}</span>{b.cards?.suspended.some(x=>x.number===p.shirtNumber)&&<i className="mb-ban-tag">{tr('Banned')}</i>}</span><small>{p.position}</small><b>{p.stats.minutes!=null?`${p.stats.minutes}′`:'—'}</b><em>{p.stats.goals?`⚽ ${p.stats.goals}`:''}</em></li>)}</ol>:<div className="mb-none">—</div>}
     {b.players?.some(r=>r.topScorer)&&<div className="mb-note"><i className="mb-top-key" aria-hidden/> {tr('Top scorer')}</div>}
    </section>
   </div>
   <div className="mb-two mb-strip">
    <section className="mb-box">
     <header className="mb-box-h"><span className="mb-box-t">{tr('Formations used')}</span>{b.formations.latest&&<span className="mb-box-n mb-small">{tr('Latest {f} ({d})',{f:b.formations.latest.formation,d:day(b.formations.latest.date)})}</span>}</header>
     {b.formations.uses.length?<div className="mb-forms">{b.formations.uses.map(u=><span key={u.formation}><b>{u.formation}</b> ×{u.n}</span>)}</div>:<div className="mb-none">—</div>}
     <div className="mb-note">{tr('From {n} of {m} official highlights',{n:b.formations.read,m:b.formations.matches})}</div>
    </section>
    <section className="mb-box">
     <header className="mb-box-h"><span className="mb-box-t">{tr('Substitutions')}</span>{b.subs&&<span className="mb-box-n mb-small">{tr('{n} matches',{n:b.subs.matches})}</span>}</header>
     {b.subs?<ul className="mb-subs">
      <li><span>{tr('First sub, average')}</span><b>{b.subs.firstAvg!==null?`${b.subs.firstAvg}′`:'—'}</b></li>
      <li><span>{tr('Subs per match')}</span><b>{b.subs.perMatch}</b></li>
      <li><span>{tr('Most used sub')}</span><b>{b.subs.topSub?<>{who(b.subs.topSub)} <small>{b.subs.topSub.times}/{b.subs.topSub.of}</small></>:'—'}</b></li>
     </ul>:<div className="mb-none">—</div>}
    </section>
   </div>
  </div>
  <footer className="mb-foot"><span className="mb-maker">{tr('Made by {maker} · not an official club document',{maker:MAKER})} · © 2026</span><span>{tr('Official Thai League data and official highlights')}</span></footer>
 </article>;
}

/** Scales the 1080-wide card down to the space available (the card itself stays 1080 wide, 1350 tall unless it needs more). */
function Stage({children}:{children:React.ReactNode}){
 const box=useRef<HTMLDivElement>(null);const [k,setK]=useState(1),[h,setH]=useState(H),[zoom,setZoom]=useState(false);
 useEffect(()=>{const el=box.current;if(!el)return;const fit=()=>{setK(Math.min(1,el.clientWidth/W));const card=el.querySelector<HTMLElement>('.mb-card');if(card)setH(Math.max(H,card.offsetHeight));};fit();const o=new ResizeObserver(fit);o.observe(el);const card=el.querySelector('.mb-card');if(card)o.observe(card);return()=>o.disconnect();},[]);
 // Phone review (10 Nov 2026): on a phone the whole card fits at about a third of its size, too small to read. A tap
 // (or the button) shows it at a readable size to pan around; the shared image and PDF are unchanged.
 const small=k<0.6,zoomed=zoom&&small,z=zoomed?ZOOM:k;
 return <div className="mb-stage" ref={box} data-zoomed={zoomed?'':undefined}>
  {small&&<button type="button" className="mb-zoom" aria-pressed={zoomed} onClick={()=>setZoom(v=>!v)}>{zoomed?<ZoomOut size={15} aria-hidden/>:<ZoomIn size={15} aria-hidden/>}{zoomed?tr('Fit to screen'):tr('Zoom in to read')}</button>}
  <div className="mb-stage-pan"><div className="mb-stage-box" style={{height:h*z,...(zoomed?{width:W*z,maxWidth:'none'}:{})}} onClick={()=>{if(small&&!zoomed)setZoom(true)}}><div className="mb-scaler" style={{transform:`scale(${z})`}}>{children}</div></div></div></div>;
}
/** Readable on a phone: the 1080-wide card at about 780 px. */
const ZOOM=0.72;

const readOpponent=()=>typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('opponent');

/** /brief?opponent=<club>: the card, a choice of opponent, and the two ways to send it. */
export function MatchBriefRoute(){
 const viewing=usePublicFootballContext(),workspace=useClubWorkspace();
 const mainClub=viewing?.selection.club?.name??workspace?.clubName??'Club';
 const season=viewing?.selection.season??workspace?.seasonLabel??'2026/27';
 const {locale}=useI18n();
 const [param,setParam]=useState<string|null|undefined>(undefined);
 useEffect(()=>{const read=()=>setParam(readOpponent());read();addEventListener('popstate',read);addEventListener('gm-navigation',read);return()=>{removeEventListener('popstate',read);removeEventListener('gm-navigation',read);};},[]);
 const loaded=seasonData().seasonLabel===season&&seasonLoadState()!=='pending';
 const today=bangkokToday();
 const upcoming=useMemo(()=>loaded?upcomingOpponents(allMatches(),mainClub,today):[],[loaded,mainClub,today]);
 const clubs=loaded?clubNames():[];
 const asked=param?clubs.find(c=>up(c)===up(param))??null:null;
 const opponent=param?asked:upcoming[0]?.opponent??null;
 const b=useMemo(()=>loaded&&opponent?briefData(opponent,mainClub,season,today):null,[loaded,opponent,mainClub,season,today]);
 const choose=(name:string)=>{const url=new URL(location.href);url.searchParams.set('opponent',name);history.pushState(null,'',url.pathname+url.search);setParam(name);};
 const card=useRef<HTMLDivElement>(null);
 const [mounted,setMounted]=useState(false);useEffect(()=>setMounted(true),[]);
 const name=b?briefFileName(b.opponent,b.fixture?.date??null):'match-brief.png';
 // The image is made ahead (once fonts and crests are in), so the share sheet opens straight from the tap: phones only
 // allow sharing right after a tap, and making the image takes a moment.
 const [png,setPng]=useState<{key:string;blob:Blob}|null>(null);
 const [status,setStatus]=useState<'idle'|'making'|'saved'|'shared'|'error'>('idle');
 const key=b?`${b.opponent}|${b.mainClub}|${locale}|${b.generatedAt}`:'';
 const make=useCallback(async()=>{
  const node=card.current?.querySelector<HTMLElement>('.mb-card');if(!node)throw new Error('no card');
  await document.fonts?.ready;
  await Promise.all([...node.querySelectorAll('img')].map(img=>img.complete?null:new Promise(r=>{img.onload=img.onerror=r;})));
  const options={width:W,height:Math.max(H,node.offsetHeight),pixelRatio:2,backgroundColor:'#ffffff',style:{transform:'none',margin:'0'}};
  // Safari can miss images on the first pass; a second pass is cheap once everything is cached.
  await toBlob(node,options).catch(()=>null);
  const blob=await toBlob(node,options);if(!blob)throw new Error('empty');return blob;
 },[]);
 useEffect(()=>setStatus('idle'),[key]);
 useEffect(()=>{if(!b||!mounted)return;let live=true;const t=setTimeout(()=>{make().then(blob=>{if(live)setPng({key,blob})},()=>{});},400);return()=>{live=false;clearTimeout(t);};},[b,mounted,key,make]);
 const send=async()=>{
  if(!b)return;
  let blob=png?.key===key?png.blob:null;
  if(!blob){setStatus('making');try{blob=await make();setPng({key,blob});}catch{setStatus('error');return;}}
  const file=new File([blob],name,{type:'image/png'});
  const phone=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
  if(phone&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file],title:`${tr('Match brief')}: ${teamTr(b.opponent)}`});setStatus('shared');return;}
   catch(e){if((e as Error).name==='AbortError'){setStatus('idle');return;}}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);setStatus('saved');
 };
 const print=()=>{if(!b)return;const title=document.title;document.title=name.replace(/\.png$/,'');const back=()=>{document.title=title;removeEventListener('afterprint',back);};addEventListener('afterprint',back);window.print();};
 const options=useMemo(()=>{const list=upcoming.map(u=>({name:u.opponent,date:u.date}));if(opponent&&!list.some(o=>up(o.name)===up(opponent)))list.unshift({name:opponent,date:''});return list;},[upcoming,opponent]);
 return <section className="mb-page" aria-labelledby="mb-title">
  <header className="mb-bar">
   <div className="mb-bar-text"><h1 id="mb-title">{tr('Match brief')}</h1><p>{tr('One page for the coaches: send it on LINE as an image, or save it as a PDF.')}</p></div>
   <div className="mb-bar-tools">
    {options.length>0&&<label className="mb-pick"><span>{tr('Opponent')}</span><select value={opponent??''} onChange={e=>choose(e.target.value)}>{options.map(o=><option key={o.name} value={o.name}>{teamTr(o.name)}{o.date?` · ${day(o.date)}`:''}</option>)}</select></label>}
    <button type="button" className="mb-send" onClick={send} disabled={!b||status==='making'}><Share2 size={16} aria-hidden/>{status==='making'?tr('Preparing the image…'):tr('Send as image')}</button>
    <button type="button" className="mb-print-btn" onClick={print} disabled={!b}><Printer size={16} aria-hidden/>{tr('PDF / Print')}</button>
   </div>
  </header>
  <p className="mb-status" role="status" aria-live="polite">{status==='saved'?tr('Image saved'):status==='shared'?tr('Image sent'):status==='error'?tr('Could not make the image. Try again.'):''}</p>
  {param===undefined?<div className="mb-empty" role="status">{tr('Opening…')}</div>
   :!loaded?<div className="mb-empty" role="status">{tr('Loading {season}…',{season})}</div>
   :!opponent?<div className="mb-empty"><h2>{param?tr('This club is not in the season’s data.'):tr('Choose an opponent')}</h2></div>
   :b&&<div ref={card}><Stage><MatchBriefCard b={b}/></Stage></div>}
  {mounted&&b&&createPortal(<div className="mb-print" aria-hidden="true"><MatchBriefCard b={b}/></div>,document.body)}
 </section>;
}
