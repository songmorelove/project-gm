"use client";
// Post-match summary on one page (26 Oct, Film: "a one-page summary when I open a match report"): score with
// half-time and both coaches, the match on a 0–90′ strip, what decided it, both line-ups with the minutes each
// player was on, and the goals read from the official clip. Opens over the page; prints to one A4 page.
import {useEffect,useMemo,useRef} from 'react';
import {createPortal} from 'react-dom';
import {Link2,Printer,X} from 'lucide-react';
import {type MatchReport} from '../application/match-report';
import {goalVideosForMatch,videoGoalForEvents,assistState} from '../application/goal-videos';
import {ClubCrest} from './club-crest';
import {SituationChip,WatchGoal,FINAL,FLANK,BODY} from './goal-videos';
import {tr,teamTr,personTr,callName} from './i18n';
import './match-summary.css';

type Side='home'|'away';
type Ev=MatchReport['events'][number];
type Player=MatchReport['lineups']['home'][number]&{dateOfBirth?:string|null};
export type SummaryContext={competition:string;round:string;date:string;own?:string|null;rank?:Partial<Record<Side,{rank:number|null;points:number|null;form:string}>>};

const GOALS=new Set(['goal','penalty_goal','own_goal']);
const OFF=new Set(['red_card','second_yellow']);
/** "45+2" → 45.02 for ordering; base minute for minutes played. */
const order=(m:number|string)=>{const [a,b]=String(m).split('+');return Number(a)+Number(b??0)/100};
const base=(m:number|string)=>Number(String(m).split('+')[0]);
const forSide=(e:Ev):Side=>e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side as Side;
const titleCase=(s:string)=>s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu,c=>c.toUpperCase());
const shortName=(full:string)=>{const w=full.split(/\s+/);return full.length>22&&w.length>2?`${w[0]} ${w[w.length-1]}`:full};
const age=(dob:string|null|undefined,on:string)=>{if(!dob)return null;const a=new Date(dob+'T00:00:00Z'),b=new Date(on+'T00:00:00Z');let y=b.getUTCFullYear()-a.getUTCFullYear();if(b.getUTCMonth()<a.getUTCMonth()||(b.getUTCMonth()===a.getUTCMonth()&&b.getUTCDate()<a.getUTCDate()))y--;return y};

function analyse(r:MatchReport){
 const known=r.eventsAvailable!==false;
 const events=known?[...r.events].sort((a,b)=>order(a.minute)-order(b.minute)):[];
 const goals=events.filter(e=>GOALS.has(e.type));
 // Running score, half-time, biggest deficit each side overcame.
 let h=0,a=0,ht={home:0,away:0},trail={home:0,away:0},lead={home:0,away:0};
 const steps:{e:Ev;home:number;away:number}[]=[];
 for(const e of goals){if(forSide(e)==='home')h++;else a++;if(base(e.minute)<=45)ht={home:h,away:a};
  trail={home:Math.max(trail.home,a-h),away:Math.max(trail.away,h-a)};lead={home:Math.max(lead.home,h-a),away:Math.max(lead.away,a-h)};steps.push({e,home:h,away:a})}
 // Minutes on the pitch, from substitutions and sendings-off (stoppage time not counted).
 const mins=new Map<string,{on:number;off:number|null;in?:string|number;out?:string|number}>();
 const key=(s:Side,n:number)=>s+':'+n;
 for(const s of ['home','away'] as const)for(const p of r.lineups[s])if(p.starter)mins.set(key(s,p.number),{on:0,off:null});
 for(const e of events){const s=e.side as Side;
  if(e.type==='substitution'){mins.set(key(s,e.player),{on:base(e.minute),off:null,in:e.minute});if(e.out!==undefined){const o=mins.get(key(s,e.out));if(o){o.off=base(e.minute);o.out=e.minute}}}
  if(OFF.has(e.type)){const o=mins.get(key(s,e.player));if(o){o.off=base(e.minute);o.out=e.minute}}}
 const played=(s:Side,n:number)=>{const m=mins.get(key(s,n));return m?Math.max(1,(m.off??90)-m.on):null};
 const winner:Side|null=r.homeScore>r.awayScore?'home':r.awayScore>r.homeScore?'away':null;
 const decisive=winner?steps.find(x=>forSide(x.e)===winner&&(winner==='home'?x.home:x.away)===(winner==='home'?r.awayScore:r.homeScore)+1)?.e??null:null;
 return {known,events,goals,steps,ht,trail,lead,mins,played,winner,decisive,key};
}

export function MatchSummary({report:r,context,onClose,shareUrl}:{report:MatchReport;context:SummaryContext;onClose:()=>void;shareUrl:string}){
 const A=useMemo(()=>analyse(r),[r]);
 const videos=useMemo(()=>goalVideosForMatch(r),[r]);
 const video=useMemo(()=>videoGoalForEvents(A.goals,videos),[A.goals,videos]);
 const close=useRef<HTMLButtonElement>(null);
 const closing=useRef(onClose);closing.current=onClose;
 useEffect(()=>{const back=document.activeElement as HTMLElement|null;close.current?.focus();
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')closing.current()};window.addEventListener('keydown',key);
  const overflow=document.body.style.overflow;document.body.style.overflow='hidden';document.body.classList.add('ms-printing');
  return()=>{window.removeEventListener('keydown',key);document.body.style.overflow=overflow;document.body.classList.remove('ms-printing');back?.focus?.()}},[]);
 const person=(s:Side,n:number)=>{const p=r.lineups[s].find(x=>x.number===n);return p?personTr(p.name,p.nameTh??null):`#${n}`};
 const coaches=(r as MatchReport&{headCoaches?:Partial<Record<Side,string|null>>}).headCoaches;
 const ownSide:Side|null=context.own===r.home?'home':context.own===r.away?'away':null;
 const ownResult=ownSide?(A.winner===null?'D':A.winner===ownSide?'W':'L'):null;
 const scorers=(s:Side)=>{const m=new Map<string,string[]>();for(const e of A.goals){if(forSide(e)!==s)continue;const n=callName(person(e.side as Side,e.player))+(e.type==='own_goal'?` (${tr('og')})`:e.type==='penalty_goal'?` (${tr('pen')})`:'');m.set(n,[...(m.get(n)??[]),`${e.minute}′`])}return [...m].map(([n,ms])=>`${n} ${ms.join(', ')}`)};
 // What decided it — only lines the events support.
 const story:string[]=[];
 if(A.known&&A.goals.length){
  const first=A.goals[0];story.push(tr('{team} scored first ({m}′)',{team:teamTr(r[forSide(first)]),m:String(first.minute)}));
  if(A.winner&&A.trail[A.winner]>0)story.push(tr('{team} came from {n} down to win',{team:teamTr(r[A.winner]),n:A.trail[A.winner]}));
  for(const s of ['home','away'] as const)if(A.lead[s]>=2&&A.winner!==s)story.push(tr('{team} led by {n} and did not win',{team:teamTr(r[s]),n:A.lead[s]}));
  if(A.decisive&&base(A.decisive.minute)>=80)story.push(tr('Winner in the {m}′',{m:String(A.decisive.minute)}));
  const late=A.goals.filter(e=>base(e.minute)>=75).length;if(late>=2)story.push(tr('{n} goals from the 75th minute',{n:late}));
  const subGoals=A.goals.filter(e=>e.type!=='own_goal'&&A.mins.get(A.key(e.side as Side,e.player))?.in!==undefined);
  if(subGoals.length)story.push(tr('Substitutes scored {n}: {names}',{n:subGoals.length,names:subGoals.map(e=>callName(person(e.side as Side,e.player))).join(', ')}));
 }
 const count=(s:Side,types:string[])=>A.events.filter(e=>e.side===s&&types.includes(e.type)).length;
 const avgAge=(s:Side)=>{const ages=r.lineups[s].filter(p=>p.starter).map(p=>age((p as Player).dateOfBirth,r.date)).filter((x):x is number=>x!==null);return ages.length>=8?(ages.reduce((n,x)=>n+x,0)/ages.length).toFixed(1):'—'};
 const facts:[string,string,string][]=[
  [tr('Half-time'),String(A.ht.home),String(A.ht.away)],
  [tr('Yellow cards'),String(count('home',['yellow','second_yellow'])),String(count('away',['yellow','second_yellow']))],
  [tr('Red cards'),String(count('home',['red_card','second_yellow'])),String(count('away',['red_card','second_yellow']))],
  [tr('Substitutions'),String(count('home',['substitution'])),String(count('away',['substitution']))],
  [tr('Average age of the XI'),avgAge('home'),avgAge('away')],
 ];
 const copy=()=>{navigator.clipboard?.writeText(shareUrl).catch(()=>{})};
 const pos=(m:number|string)=>{const b=Math.min(base(m),90),extra=String(m).includes('+')?Math.min(Number(String(m).split('+')[1]),8):0;return b+extra*0.9};
 const pct=(m:number|string)=>`${(pos(m)/98)*100}%`;
 const level=(list:Ev[],e:Ev)=>{const i=list.indexOf(e),near=(x?:Ev)=>x!==undefined&&Math.abs(pos(x.minute)-pos(e.minute))<4.5;return near(list[i+1])?'l':near(list[i-1])?'r':undefined};
 const mark=(e:Ev)=>GOALS.has(e.type)?'goal':e.type==='yellow'?'yc':OFF.has(e.type)?'rc':e.type==='substitution'?'sub':null;
 const evText=(e:Ev)=>`${e.minute}′ ${e.type==='substitution'?`${tr('IN')} ${person(e.side as Side,e.player)}${e.out!==undefined?` · ${tr('OUT')} ${person(e.side as Side,e.out)}`:''}`:person(e.side as Side,e.player)}`;
 const icons=(s:Side,n:number)=>{const own=A.events.filter(e=>e.side===s&&e.player===n);
  const g=own.filter(e=>e.type==='goal'||e.type==='penalty_goal'),og=own.filter(e=>e.type==='own_goal');
  return <span className="ms-icons">{g.length>0&&<i className="ms-ball" title={g.map(e=>`${e.minute}′`).join(', ')}>⚽{g.length>1&&<b>×{g.length}</b>}</i>}
   {og.length>0&&<i className="ms-ball og" title={`${tr('Own goal')} ${og.map(e=>`${e.minute}′`).join(', ')}`}>⚽<b>{tr('og')}</b></i>}
   {own.filter(e=>e.type==='yellow'||e.type==='second_yellow').map((e,i)=><i key={'y'+i} className="ms-card y" title={`${e.minute}′`}/>)}
   {own.filter(e=>OFF.has(e.type)).map((e,i)=><i key={'r'+i} className="ms-card r" title={`${e.minute}′`}/>)}</span>};
 const lineup=(s:Side)=>{const list=r.lineups[s] as Player[];const starters=list.filter(p=>p.starter),bench=list.filter(p=>!p.starter);
  const used=bench.filter(p=>A.mins.has(A.key(s,p.number))).sort((a,b)=>order(A.mins.get(A.key(s,a.number))!.in!)-order(A.mins.get(A.key(s,b.number))!.in!)),unused=bench.filter(p=>!A.mins.has(A.key(s,p.number)));
  const row=(p:Player,sub:boolean)=>{const m=A.mins.get(A.key(s,p.number));return <tr key={p.number} data-off={m?.out!==undefined||undefined}>
   <td className="ms-no">{p.number}</td>
   <td className="ms-name"><span>{shortName(personTr(p.name,p.nameTh??null))}</span>{p.captain&&<b className="ms-c" title={tr('Captain')}>C</b>}{icons(s,p.number)}</td>
   <td className="ms-pos">{p.position??''}</td>
   <td className="ms-sub">{sub&&m?.in!==undefined?<em className="in">▲ {m.in}′</em>:null}{m?.out!==undefined?<em className="out">▼ {m.out}′</em>:null}</td>
   <td className="ms-min">{A.known?(A.played(s,p.number)??'—'):'—'}</td></tr>};
  return <section className="ms-xi" aria-label={teamTr(r[s])}>
   <h3><ClubCrest name={r[s]}/><span>{teamTr(r[s])}</span></h3>
   <table><thead><tr><th>#</th><th>{tr('Starting XI')}</th><th>{tr('Pos.')}</th><th/><th title={tr('Minutes played')}>{tr('Min')}</th></tr></thead>
    <tbody>{starters.map(p=>row(p,false))}</tbody>
    {used.length>0&&<tbody className="ms-used"><tr><th colSpan={5}>{tr('Came on')}</th></tr>{used.map(p=>row(p,true))}</tbody>}</table>
   {unused.length>0&&<p className="ms-unused"><b>{tr('Unused')}</b> {unused.map(p=>`${p.number} ${callName(personTr(p.name,p.nameTh??null))}`).join(' · ')}</p>}
  </section>};
 return createPortal(<div className="ms-overlay" role="dialog" aria-modal="true" aria-label={tr('Match summary')} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <article className="ms-page">
   <header className="ms-top">
    <span><b>{tr('Match summary')}</b> · {context.competition} · {context.round} · {context.date}{r.kickoff?` · ${r.kickoff}`:''}{r.venue?` · ${r.venue}`:''}{r.attendance?` · ${tr('Attendance')} ${r.attendance.toLocaleString()}`:''}</span>
    <nav className="ms-actions"><button type="button" onClick={copy} title={tr('Copy link')}><Link2 size={14}/>{tr('Copy link')}</button><button type="button" onClick={()=>window.print()}><Printer size={14}/>{tr('Print / PDF')}</button><button ref={close} type="button" className="ms-x" aria-label={tr('Close')} onClick={onClose}><X size={17}/></button></nav>
   </header>
   <section className="ms-score" data-result={ownResult??undefined}>
    {(['home','away'] as const).map(s=><div key={s} className={'ms-team '+s} data-won={A.winner===s||undefined}>
     <ClubCrest name={r[s]}/><div><h2>{teamTr(r[s])}</h2>
      <small>{coaches?.[s]?`${tr('Head coach')} ${titleCase(coaches[s]!)}`:''}{context.rank?.[s]?.rank?`${coaches?.[s]?' · ':''}${tr('Now #{n} · {p} pts',{n:context.rank[s]!.rank!,p:context.rank[s]!.points??'—'})}`:''}</small>
      <ul className="ms-scorers">{scorers(s).map(x=><li key={x}>{x}</li>)}</ul></div></div>)}
    <div className="ms-board"><strong>{r.homeScore}<i>–</i>{r.awayScore}</strong>
     {A.known&&<small>{tr('Half-time')} {A.ht.home}–{A.ht.away}</small>}
     {ownResult&&<em data-r={ownResult}>{tr(ownResult==='W'?'Win':ownResult==='D'?'Draw':'Loss')}</em>}</div>
   </section>
   {A.known?<section className="ms-strip" aria-label={tr('Match timeline')}>
    <div className="ms-axis">{[15,30,60,75].map(m=><span key={m} style={{left:pct(m)}}/>)}</div>
    <div className="ms-half" style={{left:pct(45)}}><small>{tr('HT')}</small></div><div className="ms-half ft" style={{left:pct(90)}}><small>90′</small></div>
    {(['home','away'] as const).map(s=>{const goalsHere=A.goals.filter(e=>forSide(e)===s);return <div key={s} className={'ms-lane '+s}>{A.events.filter(e=>(GOALS.has(e.type)?forSide(e):e.side)===s).map((e,i)=>{const k=mark(e);return k?<i key={i} className={'ms-m '+k} style={{left:pct(e.minute)}} title={evText(e)}>{k==='goal'?<b data-lv={level(goalsHere,e)}>{e.minute}′</b>:null}</i>:null})}</div>})}
   </section>:<p className="ms-note">{tr('Events not read from the official report yet.')}</p>}
   <div className="ms-body">
    {lineup('home')}
    <section className="ms-mid">
     {story.length>0&&<><h3>{tr('What decided it')}</h3><ul className="ms-story">{story.map(x=><li key={x}>{x}</li>)}</ul></>}
     <table className="ms-facts"><thead><tr><th><ClubCrest name={r.home}/></th><th/><th><ClubCrest name={r.away}/></th></tr></thead><tbody>{facts.map(([l,h,a])=><tr key={l}><td>{h}</td><th>{l}</th><td>{a}</td></tr>)}</tbody></table>
     {A.goals.length>0&&<><h3>{tr('Goals')}</h3><ol className="ms-goals">{A.steps.map(({e,home,away},i)=>{const v=video.get(e);const s=forSide(e);return <li key={i} data-side={s}>
      <b>{e.minute}′</b><span className="ms-run">{home}–{away}</span>
      <div><strong>{shortName(person(e.side as Side,e.player))}{e.type==='own_goal'?` (${tr('og')})`:e.type==='penalty_goal'?` (${tr('pen')})`:''}</strong>
       <small>{teamTr(r[s])}{v?<> · <SituationChip situation={v.situation}/>{v.finalAction?` ${tr(FINAL[v.finalAction])}`:''}{v.flank?` · ${tr('from the {side}',{side:tr(FLANK[v.flank])})}`:''}{v.bodyPart&&v.bodyPart!=='foot'?` · ${tr(BODY[v.bodyPart])}`:''}{v.assist!==null?` · ${tr('Assist {name}',{name:callName(person(e.side as Side,v.assist))})}`:assistState(v)==='none'?'':` · ${tr('Assist —')}`}</>:null}</small></div>
      {v&&<WatchGoal goal={v} goals={videos} label={false}/>}</li>})}</ol></>}
    </section>
    {lineup('away')}
   </div>
   <footer className="ms-foot">{tr('From the official Thai League match report and starting lists; goal details from the official highlight clip where read. Minutes played do not count stoppage time.')}</footer>
  </article>
 </div>,document.body);
}
