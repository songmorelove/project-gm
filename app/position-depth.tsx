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
 const list=sorted(a.signals),more=a.players.length-SHOWN;
 return <article className="pd-card" data-signal={list[0]?.kind} style={{gridColumn:`span ${span}`,maxWidth:span*250}}>
  <header><b className="pd-long">{tr(DEPTH_AREA_LABEL[a.area])}</b><b className="pd-short">{tr(DEPTH_AREA_SHORT[a.area])}</b>{span>1&&<small>×{span}</small>}</header>
  {a.players.length?<ol>{a.players.slice(0,SHOWN).map((p,i)=><li key={p.key} data-first={i<span||undefined} data-other={p.otherPosition||undefined}
   title={[`#${p.number} ${personTr(p.name,p.nameTh)}`,tr('{n} of {m} read matches',{n:p.starts,m:read}),p.age!==null?tr('{n} yrs',{n:p.age}):null,p.foreign?tr('Foreign'):null,p.otherPosition&&p.listed?tr('listed {pos}',{pos:p.listed}):null].filter(Boolean).join(' · ')}>
   <span className="pd-no">{p.number}</span><span className="pd-name">{callName(personTr(p.name,p.nameTh))}</span>{p.otherPosition&&p.listed?<i className="pd-listed">{p.listed}</i>:null}<b className="pd-starts">{p.starts}</b>
  </li>)}</ol>:<p className="pd-none">{tr('Nobody has started here')}</p>}
  {more>0&&<small className="pd-more">{tr('+{n} more players',{n:more})}</small>}
  {list.length>0&&<p className="pd-tags">{list.map(x=><span key={x.kind} data-kind={x.kind}>{signalShort(x)}</span>)}</p>}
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
 const onPitch=new Set(slotAreas(d.shape.lines.map(n=>Array(n).fill(0))).flat().map(s=>s.area));
 const elsewhere=d.areas.filter(a=>!onPitch.has(a.area)&&a.starts>0);
 // One item per area, its signals together, the most telling first (13 Dec: two cards for one area read as clutter).
 const watch=d.areas.filter(a=>a.signals.length).map(a=>({area:a.area,list:sorted(a.signals)})).sort((a,b)=>ORDER.indexOf(a.list[0].kind)-ORDER.indexOf(b.list[0].kind)||DEPTH_AREAS.indexOf(a.area)-DEPTH_AREAS.indexOf(b.area));
 // Registered players with no start yet in these matches (official season stats), by listed position.
 const unused=withScope([...players],scope==='league'?'competition':'all').filter(p=>p.stats.starts===0);
 return <section className="pd" aria-label={tr('Depth chart')}>
  <header className="pd-head"><div><h2>{tr('Depth chart')}</h2>
   <p>{tr(scope==='league'?'League matches':'All competitions')} · {tr('line-up graphic read for {r} of {m} matches',{r:d.read,m:d.matches})} · {tr('Most used shape {f} ({n} matches)',{f:shape,n:d.shape.count})}</p></div>
   <p className="pd-legend"><span className="pd-key-first">{tr('Usual starter')}</span><span className="pd-key-n">{tr('Starts there')}</span></p></header>
  <div className="pd-body">
   <Pitch d={d}/>
   <aside className="pd-side">
    <article className="pd-box"><h3>{tr('Areas to look at')}</h3>
     {watch.length?<ul className="pd-watch">{watch.map(({area,list})=><li key={area} data-kind={list[0].kind}><b>{tr(DEPTH_AREA_LABEL[area])}</b>{list.map(x=><span key={x.kind} data-kind={x.kind}>{signalText(x)}</span>)}</li>)}</ul>
      :<p className="pd-none">{d.read<MIN_READ_MATCHES?tr('Too few read matches to say anything yet.'):tr('Nothing stands out in the read matches.')}</p>}
    </article>
    {elsewhere.length>0&&<article className="pd-box"><h3>{tr('Also used in other shapes')}</h3><ul className="pd-else">{elsewhere.map(a=><li key={a.area}><b>{tr(DEPTH_AREA_LABEL[a.area])}</b> {a.players.slice(0,4).map(p=>`${callName(personTr(p.name,p.nameTh))} ${p.starts}`).join(', ')}</li>)}</ul></article>}
    {unused.length>0&&<article className="pd-box"><h3>{tr('No start yet')}<small> · {tr('official season stats')}</small></h3><ul className="pd-else">{(['GK','DF','MF','FW'] as const).map(g=>{const l=unused.filter(p=>p.position===g);return l.length?<li key={g}><b>{g}</b> {l.map(p=>`${p.shirtNumber??'—'} ${callName(personTr(p.name,p.nameTh))}`).join(', ')}</li>:null})}</ul></article>}
   </aside>
  </div>
  <Method/>
 </section>;
}
