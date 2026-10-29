"use client";
// Match report › Formations (owner, 29 Oct, design B): both teams' pre-match line-up from the official highlight's
// graphic on one pitch, home attacking right and away attacking left, and on each starter what happened to him in this
// match (goals, cards, the minute he went off) from the official match report. Narrow screens turn the pitch upright.
// Nothing is shown when neither team's graphic was read; a missing side says so.
import type {CSSProperties} from 'react';
import type {MatchReport} from '../application/match-report';
import {matchFormation,type FormationSide} from '../application/formations';
import {tr,teamTr,personTr,callName,currentLocale} from './i18n';
import './match-formation.css';

type Side='home'|'away';
type Ev=MatchReport['events'][number];
const GOAL=new Set(['goal','penalty_goal']);

/** Where a slot sits with the home goal on the left (x, y in % of the pitch). The away team is mirrored: its goal on
 *  the right, its own left at the bottom. Upright pitches swap the axes in CSS. */
function spot(lines:FormationSide['lines'],line:number,index:number,side:Side){
 const k=lines.length-1,n=lines[line].length,i=side==='home'?index:n-1-index;
 const gap=n===1?0:n===2?30:Math.min(25,74/(n-1));
 const wide=n>=4&&line>0&&line<k&&(index===0||index===n-1)?1.5:0;// wide players a touch higher, as drawn
 const x=line===0?5:(k===1?28:15+(line-1)*(26/(k-1)))+wide;
 return {x:side==='home'?x:100-x,y:50+(i-(n-1)/2)*gap};
}
const mmss=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

export function MatchFormation({report:r,events}:{report:MatchReport;events:Ev[]}){
 const m=matchFormation(r);
 if(!m||(!m.sides.home&&!m.sides.away))return null;
 const player=(s:Side,n:number)=>r.lineups[s].find(p=>p.number===n);
 const name=(s:Side,n:number)=>{const p=player(s,n);return p?callName(personTr(p.name,p.nameTh??null)):`#${n}`};
 const th=currentLocale()==='th';
 // What happened to one player in this match, in minute order.
 const chips=(s:Side,n:number)=>events.flatMap((e,i)=>{
  if(e.side!==s)return [];
  if(e.player===n&&GOAL.has(e.type))return [<i key={i} className="mf-chip goal">{tr(e.type==='penalty_goal'?'Pen. {m}′':'Goal {m}′',{m:String(e.minute)})}</i>];
  if(e.player===n&&e.type==='own_goal')return [<i key={i} className="mf-chip og">{tr('OG {m}′',{m:String(e.minute)})}</i>];
  if(e.player===n&&(e.type==='yellow'||e.type==='second_yellow'||e.type==='red_card'))return [<i key={i} className="mf-chip card" title={tr(e.type==='yellow'?'Yellow card':'Red card')}><s data-c={e.type==='yellow'?'y':e.type==='second_yellow'?'yr':'r'}/>{e.minute}′</i>];
  if(e.type==='substitution'&&e.out===n)return [<i key={i} className="mf-chip off" title={tr('Substituted')}>↓{e.minute}′</i>];
  return [];
 });
 const team=(s:Side)=>{const f=m.sides[s];const subs=events.filter(e=>e.side===s&&e.type==='substitution');
  const note=f?(th?f.noteTh:f.note):null;
  return <div className={'mf-team '+s}>
   <h3><i className={'mf-dot '+s}/>{teamTr(r[s])}</h3>
   {f?<><b className="mf-shape">{f.formation}</b>
    <small>{s==='home'?tr('Home'):tr('Away')}</small>
    {(f.drawn||note)&&<p className="mf-note">{f.drawn&&tr('The graphic labels it {label} but draws the players as {drawn}.',{label:f.formation,drawn:f.drawn})}{f.drawn&&note?' ':''}{note}</p>}
    <a className="mf-watch" href={m.video.url+(f.at!=null?`&t=${Math.floor(f.at)}s`:'')} target="_blank" rel="noopener noreferrer">{f.at!=null?tr('Watch the graphic ({t})',{t:mmss(f.at)}):tr('Watch the graphic')}</a></>
   :<p className="mf-note">{tr('No line-up graphic for this team in the official highlight.')}</p>}
   {subs.length>0&&<div className="mf-subs"><b>{tr('Came on')}</b><ul>{subs.map((e,i)=><li key={i}><span>{e.minute}′</span><span>#{e.player} {name(s,e.player)}{e.out!=null&&<em> {tr('for {name}',{name:name(s,e.out)})}</em>}</span><span className="mf-chips">{chips(s,e.player)}</span></li>)}</ul></div>}
  </div>};
 const tokens=(s:Side)=>{const f=m.sides[s];if(!f)return <p className={'mf-missing '+s}>{tr('No line-up graphic for {team}',{team:teamTr(r[s])})}</p>;
  return f.lines.map((line,li)=>line.map((n,i)=>{const at=spot(f.lines,li,i,s),p=n==null?null:player(s,n);
   return <div key={`${s}${li}-${i}`} className={'mf-tok '+s} data-empty={n==null||undefined} style={{'--x':`${at.x}%`,'--y':`${at.y}%`} as CSSProperties}>
    <b>{n??'?'}{p?.captain&&<i title={tr('Captain')}>C</i>}</b>{p&&<span>{name(s,n!)}</span>}{n!=null&&<span className="mf-chips">{chips(s,n)}</span>}</div>}))};
 return <section className="mf" aria-label={tr('Formations')}>
  <header><h2>{tr('Formations')}</h2><p>{tr('The line-up announced before kick-off; on each player what happened in this match.')}</p></header>
  <div className="mf-grid">
   {team('home')}
   <div className="mf-pitch" role="img" aria-label={tr('Formations')+': '+(['home','away'] as const).map(s=>`${teamTr(r[s])} ${m.sides[s]?.formation??'—'}`).join(', ')}>
    <svg className="mf-lines h" viewBox="0 0 105 68" preserveAspectRatio="none" aria-hidden><g fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth=".35">
     <rect x="1.5" y="1.5" width="102" height="65"/><line x1="52.5" y1="1.5" x2="52.5" y2="66.5"/><circle cx="52.5" cy="34" r="9.15"/>
     <rect x="1.5" y="13.85" width="16.5" height="40.3"/><rect x="1.5" y="24.85" width="5.5" height="18.3"/>
     <rect x="87" y="13.85" width="16.5" height="40.3"/><rect x="98" y="24.85" width="5.5" height="18.3"/></g></svg>
    <svg className="mf-lines v" viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden><g fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth=".35">
     <rect x="1.5" y="1.5" width="65" height="102"/><line x1="1.5" y1="52.5" x2="66.5" y2="52.5"/><circle cx="34" cy="52.5" r="9.15"/>
     <rect x="13.85" y="1.5" width="40.3" height="16.5"/><rect x="24.85" y="1.5" width="18.3" height="5.5"/>
     <rect x="13.85" y="87" width="40.3" height="16.5"/><rect x="24.85" y="98" width="18.3" height="5.5"/></g></svg>
    {tokens('home')}{tokens('away')}
    <span className="mf-dir home">{tr('{team} attack →',{team:teamTr(r.home)})}</span><span className="mf-dir away">{tr('← {team} attack',{team:teamTr(r.away)})}</span>
   </div>
   {team('away')}
  </div>
  <footer className="mf-key"><span><i className="mf-chip goal">{tr('Goal {m}′',{m:'17'})}</i>{tr('Goal')}</span><span><i className="mf-chip card"><s data-c="y"/></i>{tr('Yellow card')}</span><span><i className="mf-chip card"><s data-c="r"/></i>{tr('Red card')}</span><span><i className="mf-chip off">↓63′</i>{tr('Substituted')}</span>
   <small>{tr('Line-ups: the graphic in the official highlight ({publisher}) · events: the official match report',{publisher:m.video.publisher})}</small></footer>
 </section>;
}
