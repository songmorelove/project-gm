"use client";
/**
 * Position depth (12 Dec 2026, owner: "อยากทำวิจัยเชิงตำแหน่งว่าทีมขาดตำแหน่งไหน"): who started where, area by area,
 * with plain signals (application/position-depth.ts), as a depth chart on the club's most used shape (13 Dec, owner:
 * "ไปอยู่หน้าทีมแทน เป็น depth"): team page › Depth chart and Squad › Depth chart. Official starting lists placed by the
 * line-up graphic of the official highlight.
 */
import {useMemo} from 'react';
import {archivedMatchReports,type MatchReport} from '../application/match-report';
import {formationFor} from '../application/formations';
import {leagueOf} from '../application/football-store';
import {withScope,type TeamPlayer} from '../application/team-players';
import {clubPositionDepth,slotAreas,DEPTH_AREA_LABEL,DEPTH_AREA_SHORT,DEPTH_AREAS,DEPTH_RULES,MIN_READ_MATCHES,type AreaDepth,type ClubPositionDepth,type DepthArea,type DepthSignal} from '../application/position-depth';
import {inScope,type ReportScope} from '../application/report-scope';
import {tr,personTr,callName} from './i18n';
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
const ORDER:DepthSignal['kind'][]=['unsettled','other-position','one-player','same-players','older'];
const sorted=(list:DepthSignal[])=>[...list].sort((a,b)=>ORDER.indexOf(a.kind)-ORDER.indexOf(b.kind));
/** Short tag on a pitch card. */
function signalShort(s:DepthSignal):string{
 switch(s.kind){
  case 'one-player':return tr('Only one player tried');
  case 'same-players':return tr('Same players');
  case 'unsettled':return tr('Rotating {n}',{n:s.players});
  case 'other-position':return tr('Makeshift');
  case 'older':return tr('Age {a}',{a:s.age});
 }
}
const SHOWN=4;

/** One card on the pitch: an area over `span` places, its players in order of starts there (the first `span` are the
 *  usual starters, the rest the cover). */
function DepthCard({a,span,read}:{a:AreaDepth;span:number;read:number}){
 // Visual first (13 Dec, owner: "ตัวหนังสือเยอะไป"): the starters and two in cover, a bar for their starts, one tag.
 const list=sorted(a.signals),shown=a.players.slice(0,span+2),more=a.players.length-shown.length;
 return <article className="pd-card" data-signal={list[0]?.kind} style={{gridColumn:`span ${span}`,maxWidth:span*230}}
  title={list.map(signalText).join('\n')||undefined}>
  <header><b className="pd-long">{tr(DEPTH_AREA_LABEL[a.area])}</b><b className="pd-short">{tr(DEPTH_AREA_SHORT[a.area])}</b>{list[0]&&<span className="pd-tag" data-kind={list[0].kind}>{signalShort(list[0])}</span>}</header>
  {shown.length?<ol>{shown.map((p,i)=><li key={p.key} data-first={i<span||undefined}
   title={[`#${p.number} ${personTr(p.name,p.nameTh)}`,tr('{n} of {m} read matches',{n:p.starts,m:read}),p.age!==null?tr('{n} yrs',{n:p.age}):null,p.foreign?tr('Foreign'):null,p.otherPosition&&p.listed?tr('listed {pos}',{pos:p.listed}):null].filter(Boolean).join(' · ')}>
   <span className="pd-no">{p.number}</span><span className="pd-name">{callName(personTr(p.name,p.nameTh))}{p.otherPosition&&p.listed?<i className="pd-listed">{p.listed}</i>:null}</span>
   <span className="pd-bar" aria-label={tr('{n} of {m} read matches',{n:p.starts,m:read})}><i style={{width:`${Math.round(Math.min(1,p.starts/Math.max(1,read))*100)}%`}}/></span><b className="pd-n">{p.starts}</b>
  </li>)}</ol>:<p className="pd-none">—</p>}
  {more>0&&<small className="pd-more">+{more}</small>}
 </article>;
}

/** The pitch: the club's most used shape, forwards at the top. Neighbouring places of one area share a card. */
function Pitch({d}:{d:ClubPositionDepth}){
 const byArea=new Map(d.areas.map(a=>[a.area,a]));
 const lines=d.shape!.lines.map(n=>Array(n).fill(0));
 const rows=slotAreas(lines).map(line=>{const cards:{area:DepthArea;span:number}[]=[];for(const s of line){const last=cards[cards.length-1];if(last&&last.area===s.area)last.span++;else cards.push({area:s.area,span:1});}return {cards,n:line.length};}).reverse();
 return <div className="pd-pitch" aria-label={tr('Depth chart')}>{rows.map((r,i)=><div className="pd-line" key={i} style={{gridTemplateColumns:`repeat(${r.n},minmax(0,1fr))`}}>{r.cards.map(c=><DepthCard key={c.area} a={byArea.get(c.area)!} span={c.span} read={d.read}/>)}</div>)}</div>;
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

/** One club's depth chart (team page and Squad › Depth chart). */
export function PositionDepthView({club,season,players}:{club:string;season:string;players:readonly TeamPlayer[]}){
 const scope=useReportScope();
 const d=useMemo(()=>depthOf(club,season,players,scope),[club,season,players,scope]);
 if(!d.matches)return <p className="pd-empty">{tr('No official starting lists for this club yet.')}</p>;
 if(!d.read||!d.shape)return <p className="pd-empty">{tr('The line-up graphics of this club’s matches have not been read yet.')}</p>;
 const shape=d.shape.lines.slice(1).join('-');
 const count=(k:DepthSignal['kind'][])=>d.areas.filter(a=>a.signals.some(x=>k.includes(x.kind))).length;
 // Registered players with no start yet in these matches (official season stats), by listed position.
 const unused=withScope([...players],scope==='league'?'competition':'all').filter(p=>p.stats.starts===0);
 const keys:[DepthSignal['kind'],string,DepthSignal['kind'][]][]=[['unsettled','No settled starter',['unsettled']],['other-position','Players from another position',['other-position']],['one-player','Only one player tried',['one-player','same-players']],['older','Older',['older']]];
 return <section className="pd" aria-label={tr('Depth chart')}>
  <header className="pd-head"><h2>{tr('Depth chart')}</h2><span className="pd-shape">{shape}</span>
   <small>{tr('{r}/{m} matches read',{r:d.read,m:d.matches})}</small></header>
  <div className="pd-body">
   <Pitch d={d}/>
   <aside className="pd-side">
    <ul className="pd-keys">{keys.map(([k,label,kinds])=><li key={k} data-kind={k} data-zero={!count(kinds)||undefined}><b>{count(kinds)}</b><span>{tr(label)}</span></li>)}</ul>
    <div className="pd-unused"><h3>{tr('No start yet')}</h3>
     <ul>{(['GK','DF','MF','FW'] as const).map(g=>{const l=unused.filter(p=>p.position===g);return <li key={g} title={l.map(p=>`${p.shirtNumber??'—'} ${callName(personTr(p.name,p.nameTh))}`).join(', ')||undefined}><b>{l.length}</b><span>{g}</span></li>})}</ul></div>
    <p className="pd-key-row"><span className="pd-key-first">{tr('Usual starter')}</span><span className="pd-key-bar">{tr('Starts')}</span></p>
   </aside>
  </div>
  <Method/>
 </section>;
}
