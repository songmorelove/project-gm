"use client";
/**
 * Position depth (12 Dec 2026, owner: "อยากทำวิจัยเชิงตำแหน่งว่าทีมขาดตำแหน่งไหน"): who started where, area by area,
 * with plain signals (application/position-depth.ts). One club (team page › Positions, Squad › Positions) and the whole
 * league (League & Stats › Positions). Official starting lists placed by the line-up graphic of the official highlight.
 */
import {useMemo} from 'react';
import {archivedMatchReports,type MatchReport} from '../application/match-report';
import {formationFor} from '../application/formations';
import {leagueOf} from '../application/football-store';
import {getTeamPlayers,type TeamPlayer} from '../application/team-players';
import {clubPositionDepth,DEPTH_AREA_LABEL,DEPTH_AREAS,DEPTH_RULES,MIN_READ_MATCHES,type AreaDepth,type ClubPositionDepth,type DepthArea,type DepthSignal} from '../application/position-depth';
import {inScope,type ReportScope} from '../application/report-scope';
import {ClubCrest} from './club-crest';
import {tr,teamTr,personTr,callName} from './i18n';
import {useReportScope} from './opposition-briefing';

const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
const linesOf=(r:MatchReport,side:'home'|'away')=>{const f=formationFor({tournament:r.tournament,date:r.date,home:r.home,away:r.away},side==='home'?r.home:r.away);return f?{formation:f.formation,lines:f.lines}:null};

/** A club's depth in the chosen scope (league matches, or every competition). */
export function depthOf(club:string,season:string,players:readonly TeamPlayer[],scope:ReportScope):ClubPositionDepth{
 const reports=inScope(archivedMatchReports.filter(r=>r.season===season),scope,leagueOf(club)?.tournament??null);
 return clubPositionDepth(club,reports,players,linesOf,today());
}

const pct=(x:number)=>`${Math.round(x*100)}%`;
/** Signal in words. */
function signalText(s:DepthSignal):string{
 switch(s.kind){
  case 'one-player':return s.others?tr('Only {name}: started {n} of {m} read matches; others started there {o} time',{name:callName(personTr(s.player.name,s.player.nameTh)),n:s.starts,m:s.of,o:s.others}):tr('Only {name}: started {n} of {m} read matches, nobody else tried there',{name:callName(personTr(s.player.name,s.player.nameTh)),n:s.starts,m:s.of});
  case 'same-players':return tr('The same {n} players nearly every match ({p} of the starts)',{n:s.players,p:pct(s.share)});
  case 'unsettled':return tr('No settled starter: {n} players have started there',{n:s.players});
  case 'other-position':return tr('{p} of the starts by players listed in another position',{p:pct(s.share)});
  case 'older':return tr('Average age {a} (weighted by starts)',{a:s.age});
 }
}
/** Short label for the league grid. */
function signalShort(s:DepthSignal):string{
 switch(s.kind){
  case 'one-player':return tr('One player');
  case 'same-players':return tr('Same players');
  case 'unsettled':return tr('Rotating {n}',{n:s.players});
  case 'other-position':return tr('Makeshift');
  case 'older':return tr('Age {a}',{a:s.age});
 }
}
const ORDER:DepthSignal['kind'][]=['unsettled','other-position','one-player','same-players','older'];
const sorted=(list:DepthSignal[])=>[...list].sort((a,b)=>ORDER.indexOf(a.kind)-ORDER.indexOf(b.kind));
/** Pitch order, from the forwards down to the goalkeeper, as a line-up is usually drawn. */
const PITCH:DepthArea[][]=[['LW','ST','RW'],['CM'],['LB','CB','RB'],['GK']];

function ScopeNote({d,scope}:{d:ClubPositionDepth;scope:ReportScope}){
 return <>{tr(scope==='league'?'League matches':'All competitions')} · {tr('line-up graphic read for {r} of {m} matches',{r:d.read,m:d.matches})}</>;
}

function AreaCard({a,read}:{a:AreaDepth;read:number}){
 const list=sorted(a.signals);
 return <article className="pd-area" data-area={a.area} data-signal={list[0]?.kind} data-unused={a.perMatch<0.5||undefined}>
  <header><b>{tr(DEPTH_AREA_LABEL[a.area])}</b><span>{a.starts?tr('{n} per match',{n:(Math.round(a.perMatch*10)/10).toString()}):tr('Not used')}</span></header>
  {list.length>0&&<ul className="pd-signals">{list.map(s=><li key={s.kind} data-kind={s.kind}>{signalText(s)}</li>)}</ul>}
  {a.players.length>0&&<ol className="pd-players">{a.players.map(p=><li key={p.key} data-other={p.otherPosition||undefined}>
   <span className="pd-no">#{p.number}</span>
   <span className="pd-name">{callName(personTr(p.name,p.nameTh))}
    <small>{[p.age!==null?tr('{n} yrs',{n:p.age}):null,p.foreign?tr('Foreign'):null,p.otherPosition&&p.listed?tr('listed {pos}',{pos:p.listed}):null].filter(Boolean).join(' · ')}</small></span>
   <span className="pd-bar" aria-hidden><i style={{width:pct(Math.min(1,p.starts/Math.max(1,read)))}}/></span>
   <b className="pd-starts">{p.starts}</b>
  </li>)}</ol>}
 </article>;
}

function Method(){
 return <details className="pd-method"><summary>{tr('How this is counted')}</summary>
  <p>{tr('Each start comes from the official starting list. Where the player stood comes from the line-up graphic in the official highlight video, read by eye: the line-up the broadcaster showed before kick-off, not where he played during the match. Substitutes are not counted. Matches whose graphic has not been read are left out.')}</p>
  <ul>
   <li>{tr('No settled starter: in a one-player area nobody started half the read matches and {n} or more players started there; in a wider area the usual players have under 60% of the starts.',{n:DEPTH_RULES.unsettledPlayers})}</li>
   <li>{tr('Players from another position: {p} or more of the starts by players whose official listed position (GK/DF/MF/FW) is not the usual one for the area.',{p:pct(DEPTH_RULES.otherPosition)})}</li>
   <li>{tr('Only one player / the same players: they have {p} or more of the starts and the others together started at most once per place.',{p:pct(DEPTH_RULES.onePlayer)})}</li>
   <li>{tr('Average age: {a} or older, weighted by starts.',{a:DEPTH_RULES.olderAge})}</li>
   <li>{tr('No signal below {n} read matches. These describe who has played; they are not ratings and do not say why.',{n:MIN_READ_MATCHES})}</li>
  </ul>
 </details>;
}

/** One club: the eight areas laid out like a pitch. */
export function PositionDepthView({club,season,players}:{club:string;season:string;players:readonly TeamPlayer[]}){
 const scope=useReportScope();
 const d=useMemo(()=>depthOf(club,season,players,scope),[club,season,players,scope]);
 if(!d.matches)return <p className="pd-empty">{tr('No official starting lists for this club yet.')}</p>;
 if(!d.read)return <p className="pd-empty">{tr('The line-up graphics of this club’s matches have not been read yet.')}</p>;
 const byArea=new Map(d.areas.map(a=>[a.area,a]));
 return <section className="pd" aria-label={tr('Position depth')}>
  <header className="pd-head"><div><h2>{tr('Position depth')}</h2><p><ScopeNote d={d} scope={scope}/>{d.formations.length?<> · {d.formations.map(([f,n])=>`${f} ×${n}`).join(', ')}</>:null}</p></div>
   <p className="pd-legend">{(['unsettled','other-position','one-player','older'] as const).map(k=><span key={k} data-kind={k}>{tr(k==='unsettled'?'No settled starter':k==='other-position'?'Players from another position':k==='one-player'?'Only one player tried':'Older')}</span>)}</p></header>
  <div className="pd-pitch">{PITCH.map((row,i)=><div className="pd-row" data-n={row.length} key={i}>{row.map(a=><AreaCard key={a} a={byArea.get(a)!} read={d.read}/>)}</div>)}</div>
  <Method/>
 </section>;
}

/** Every club of a league (or zone): areas as columns, the signals in each cell. */
export function PositionDepthLeague({clubs,season,onTeam}:{clubs:readonly string[];season:string;onTeam:(club:string)=>void}){
 const scope:ReportScope='league';
 const rows=useMemo(()=>clubs.map(club=>{const players=getTeamPlayers(club);return players?depthOf(club,season,players,scope):null}).filter((d):d is ClubPositionDepth=>!!d),[clubs,season]);
 const open=(club:string)=>{const u=new URL(location.href);u.searchParams.set('view','positions');history.replaceState(history.state,'',u);onTeam(club)};
 const read=rows.reduce((s,d)=>s+d.read,0),all=rows.reduce((s,d)=>s+d.matches,0);
 if(!read)return <p className="pd-empty">{tr('The line-up graphics of this league have not been read yet.')}</p>;
 return <section className="pd pd-league" aria-label={tr('Position depth')}>
  <header className="pd-head"><div><h2>{tr('Position depth by club')}</h2><p>{tr('League matches')} · {tr('line-up graphic read for {r} of {m} club matches',{r:read,m:all})} · {tr('Tap a club for its players')}</p></div>
   <p className="pd-legend">{(['unsettled','other-position','one-player','older'] as const).map(k=><span key={k} data-kind={k}>{tr(k==='unsettled'?'No settled starter':k==='other-position'?'Players from another position':k==='one-player'?'Only one player tried':'Older')}</span>)}</p></header>
  <div className="pd-grid-scroll" tabIndex={0}><table className="pd-grid">
   <thead><tr><th scope="col">{tr('Club')}</th><th scope="col" className="pd-read">{tr('Read')}</th>{DEPTH_AREAS.map(a=><th key={a} scope="col" title={tr(DEPTH_AREA_LABEL[a])}>{tr(DEPTH_AREA_LABEL[a])}</th>)}</tr></thead>
   <tbody>{rows.map(d=><tr key={d.club}>
    <th scope="row"><button type="button" onClick={()=>open(d.club)}><ClubCrest name={d.club}/><span>{teamTr(d.club)}</span></button></th>
    <td className="pd-read">{d.read}/{d.matches}</td>
    {d.areas.map(a=>{const list=sorted(a.signals);return <td key={a.area} data-signal={list[0]?.kind} title={list.map(signalText).join('\n')||undefined}>
     {list.length?list.map(s=><span key={s.kind} data-kind={s.kind}>{signalShort(s)}</span>):<span className="pd-none">{a.perMatch<0.5?'·':'—'}</span>}</td>})}
   </tr>)}</tbody></table></div>
  <Method/>
 </section>;
}
