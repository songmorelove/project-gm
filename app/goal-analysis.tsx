"use client";
/**
 * Goals analysis (owner, 25 Oct: "design it better"): how a club scores or concedes, read from the official highlight
 * clips. One view at a time (scored / conceded). Three pictures — a half pitch (flank the attack came down, where the
 * shot was taken), how the goals came (situation, final ball, finish) and when (a 0–90′ timeline) — then the goals
 * grouped by match. Every bar, zone and lane filters the list; every dot and row opens the clip.
 * Unknown readings are counted as "not seen", never guessed. Used by Squad › Goals and Opposition › Goals.
 */
import {useMemo,useState} from 'react';
import {FileText,Play,X} from 'lucide-react';
import {goalVideosFor,type ClubGoalVideo,type GoalSituation} from '@/application/goal-videos';
import {allMatches} from '@/application/football-store';
import {GoalVideoLightbox,goalKey,SITUATION,FINAL,FLANK,ZONE,BODY} from './goal-videos';
import {useI18n,callName} from './i18n';
import './goal-analysis.css';

type Dim='situation'|'finalAction'|'flank'|'shotZone'|'bodyPart';
type Filter={dim:Dim;value:string}|null;
const LABEL:Record<Dim,Record<string,string>>={situation:SITUATION,finalAction:FINAL,flank:FLANK,shotZone:ZONE,bodyPart:BODY};
const SIT_ORDER:GoalSituation[]=['open-play','corner','free-kick','throw-in','penalty','own-goal'];
/** "45+1" → 45.5, "90+5" → 92.5: stoppage time drawn just after the half, compressed. */
const minuteX=(m:string)=>{const [b,e]=String(m).split('+').map(Number);return Math.min(95,(b||0)+Math.min(e||0,6)*0.5)};

function count<T extends string>(list:ClubGoalVideo[],read:(g:ClubGoalVideo)=>T|null){
 const m=new Map<T,number>();let unseen=0;for(const g of list){const v=read(g);if(v)m.set(v,(m.get(v)??0)+1);else unseen++}
 return {items:[...m.entries()].sort((a,b)=>b[1]-a[1]),unseen,get:(k:T)=>m.get(k)??0};
}

export function GoalAnalysis({club,onReport}:{club:string;onReport:(g:ClubGoalVideo)=>void}){
 const {t,locale,teamName,personName}=useI18n();
 const all=useMemo(()=>{const inSeason=new Set(allMatches().map(m=>`${m.date}|${m.home}|${m.away}`));
  return goalVideosFor(club).filter(g=>inSeason.has(`${g.match.date}|${g.match.home}|${g.match.away}`))},[club]);
 const [side,setSide]=useState<'for'|'against'>('for');
 const [filter,setFilter]=useState<Filter>(null);
 const [watch,setWatch]=useState<string|null>(null);
 if(!all.length)return <div className="ga-empty"><h2>{t('No goal videos for this club in this season yet')}</h2><p>{t('Goals are linked to the official highlight video one match at a time.')}</p></div>;

 const scored=all.filter(g=>g.forClub),conceded=all.filter(g=>!g.forClub);
 const list=side==='for'?scored:conceded;
 const shown=filter?list.filter(g=>String(g[filter.dim])===filter.value):list;
 const toggle=(dim:Dim,value:string)=>setFilter(f=>f&&f.dim===dim&&f.value===value?null:{dim,value});
 const on=(dim:Dim,value:string)=>filter?.dim===dim&&filter.value===value;
 const first=(p:ClubGoalVideo['scorerPerson'])=>p?(p.name?`#${p.number} ${callName(personName(p.name,p.nameTh))}`:`#${p.number}`):'—';
 const date=(d:string)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));

 const sit=count(list,g=>g.situation),fin=count(list,g=>g.finalAction),flank=count(list,g=>g.flank),zone=count(list,g=>g.shotZone),body=count(list,g=>g.bodyPart);
 const matches=new Set(all.map(g=>g.match.providerMatchId)).size;
 const maxFin=Math.max(1,...fin.items.map(([,n])=>n));
 const shade=(n:number,max:number)=>n?0.18+0.62*(n/Math.max(1,max)):0.04;
 const maxLane=Math.max(1,flank.get('left'),flank.get('centre'),flank.get('right')),maxZone=Math.max(1,zone.get('six-yard'),zone.get('box'),zone.get('outside'));

 // Timeline dots, stacked when close.
 const dots=[...list].sort((a,b)=>minuteX(a.minute)-minuteX(b.minute));
 const rows:number[]=[];const placed=dots.map(g=>{const x=minuteX(g.minute);let r=0;while(rows[r]!==undefined&&x-rows[r]<2.6)r++;rows[r]=x;return {g,x,r}});
 const periods=[0,15,30,45,60,75].map((s,i)=>({label:i===5?'76–90+':i===2?'31–45+':`${s+1}–${s+15}`,n:list.filter(g=>{const b=Number(String(g.minute).split('+')[0]);return i===5?b>75:i===2?b>30&&b<=45:b>s&&b<=s+15}).length}));
 const maxP=Math.max(1,...periods.map(p=>p.n));

 // Goals grouped by match, newest first.
 const byMatch=[...shown.reduce((m,g)=>m.set(g.match.providerMatchId,[...(m.get(g.match.providerMatchId)??[]),g]),new Map<number,ClubGoalVideo[]>()).values()];

 // Side of attack (26 Oct, Film: "show which side a team likes to attack"): the pitch is drawn with the goal at the
 // top and the attack going up, so the attacking team's left is on the left. For goals conceded the lanes are also
 // named from our side (their left = our right), the way a coach reads his own defence.
 const sideName=(k:'left'|'centre'|'right')=>side==='for'?t(FLANK[k]):k==='centre'?t('Centre'):t(k==='left'?'Our right':'Our left');
 const sideSub=(k:'left'|'centre'|'right')=>side==='for'||k==='centre'?null:t(k==='left'?'their left':'their right');
 const seenFlank=flank.items.reduce((n,[,v])=>n+v,0),topFlank=flank.items[0];
 const LANE_X={left:6,centre:90,right:174} as const,LANE_C={left:46,centre:130,right:214} as const,ZONE_Y={'six-yard':18,'box':56,'outside':104} as const;
 const Lane=({k}:{k:'left'|'centre'|'right'})=>{const n=flank.get(k),x=LANE_X[k];return <g className="ga-hit" data-on={on('flank',k)||undefined} onClick={()=>toggle('flank',k)} role="button" aria-label={`${sideName(k)}: ${n}`}>
  <rect x={x} y={140} width={80} height={86} rx={6} fill="#B5122F" fillOpacity={shade(n,maxLane)}/>
  <path d={`M${x+40} 172 l-7 9 h4.5 v12 h5 v-12 h4.5 z`} fill={n?'#fff':'#94a3b8'} opacity={n?0.9:0.5}/>
  <text x={x+40} y={165} className="ga-n" data-light={n>0&&shade(n,maxLane)>0.5||undefined}>{n}</text>
  <text x={x+40} y={207} className="ga-l" data-light={n>0&&shade(n,maxLane)>0.5||undefined}>{sideName(k)}</text>
  {sideSub(k)&&<text x={x+40} y={219} className="ga-l ga-sub" data-light={n>0&&shade(n,maxLane)>0.5||undefined}>{sideSub(k)}</text>}</g>};
 const Zone=({k,x,y,w,h,bx,by}:{k:'six-yard'|'box'|'outside';x:number;y:number;w:number;h:number;bx:number;by:number})=><g className="ga-hit" data-on={on('shotZone',k)||undefined} onClick={()=>toggle('shotZone',k)} role="button" aria-label={`${t(ZONE[k])}: ${zone.get(k)}`}>
  <rect x={x} y={y} width={w} height={h} fill="#193047" fillOpacity={shade(zone.get(k),maxZone)*0.75}/>
  <circle cx={bx} cy={by} r={10} className="ga-badge"/><text x={bx} y={by+4} className="ga-badge-n">{zone.get(k)}</text></g>;
 // One faint arrow per goal: from the side it came down to where it was finished.
 const arrows=list.filter(g=>g.flank&&g.shotZone).map((g,i)=>{const x0=LANE_C[g.flank!],x1=130+((i%5)-2)*9+(g.flank==='left'?-14:g.flank==='right'?14:0),y1=ZONE_Y[g.shotZone!];return {k:goalKey(g),d:`M${x0} 168 Q${(x0+x1)/2} ${(168+y1)/2+18} ${x1} ${y1}`,dim:!!filter&&String(g[filter.dim])!==filter.value}});

 return <section className="ga" aria-label={t('Goals')}>
  <header className="ga-bar">
   <div className="ga-side" role="group" aria-label={t('Goals')}>
    <button type="button" aria-pressed={side==='for'} onClick={()=>{setSide('for');setFilter(null)}}>{t('Scored')} <b>{scored.length}</b></button>
    <button type="button" aria-pressed={side==='against'} onClick={()=>{setSide('against');setFilter(null)}}>{t('Conceded')} <b>{conceded.length}</b></button>
   </div>
   {filter&&<button type="button" className="ga-filter" onClick={()=>setFilter(null)}>{t('Showing')}: {t(LABEL[filter.dim][filter.value])} · {shown.length}<X size={13} aria-label={t('Clear')}/></button>}
   <span className="ga-src">{t('{n} matches with official highlight clips · click a bar or area to filter',{n:matches})}</span>
  </header>

  <div className="ga-viz">
   <article className="ga-card ga-pitch">
    <h3>{side==='for'?t('Which side they attack'):t('Which side they were attacked')}</h3>
    {seenFlank>0&&topFlank?<p className="ga-headline"><b>{sideName(topFlank[0])}</b> {t('{n} of {t} goals',{n:topFlank[1],t:seenFlank})}{flank.items.length>1&&flank.items[1][1]===topFlank[1]?<span> · {t('tied with')} {sideName(flank.items[1][0])}</span>:null}</p>:<p className="ga-headline ga-muted">{t('Not seen in the clip')}</p>}
    <svg viewBox="0 0 260 232" role="img" aria-label={t('Which side they attack')}>
     <rect x="2" y="2" width="256" height="228" rx="6" className="ga-turf"/>
     <Zone k="outside" x={4} y={4} w={252} h={128} bx={236} by={112}/>
     <Zone k="box" x={44} y={4} w={172} h={80} bx={200} by={70}/>
     <Zone k="six-yard" x={92} y={4} w={76} h={30} bx={156} by={20}/>
     <path d="M44 4V84H216V4M92 4V34H168V4M106 84a26 18 0 0 0 48 0" className="ga-line"/><rect x="112" y="0" width="36" height="4" className="ga-goal"/>
     {arrows.map(a=><path key={a.k} d={a.d} className="ga-arrow" data-dim={a.dim||undefined} markerEnd="url(#ga-head)"/>)}
     <defs><marker id="ga-head" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L6 3L0 6z" fill="#B5122F"/></marker></defs>
     <Lane k="left"/><Lane k="centre"/><Lane k="right"/>
    </svg>
    <p className="ga-key"><i className="ga-k-lane"/>{t('Side the attack came down')} <i className="ga-k-zone"/>{t('Shot from')}{(flank.unseen||zone.unseen)?<span> · {t('Not seen in the clip')}: {t('Flank')} {flank.unseen}, {t('Shot from')} {zone.unseen}</span>:null}</p>
   </article>

   <article className="ga-card ga-how">
    <h3>{t('How the goals came')}</h3>
    <div className="ga-stack" role="group" aria-label={t('Situation')}>{SIT_ORDER.filter(s=>sit.get(s)).map(s=><button type="button" key={s} data-s={s} data-on={on('situation',s)||undefined} style={{flexGrow:sit.get(s)}} onClick={()=>toggle('situation',s)} title={`${t(SITUATION[s])}: ${sit.get(s)}`}><span>{t(SITUATION[s])}</span><b>{sit.get(s)}</b></button>)}{sit.unseen>0&&<span className="ga-stack-unseen" style={{flexGrow:sit.unseen}} title={t('Not seen in the clip')}>— {sit.unseen}</span>}</div>
    <h4>{t('Final ball')}</h4>
    <ul className="ga-bars">{fin.items.map(([k,n])=><li key={k}><button type="button" data-on={on('finalAction',k)||undefined} onClick={()=>toggle('finalAction',k)}><span>{t(FINAL[k])}</span><i><s style={{width:`${n/maxFin*100}%`}}/></i><b>{n}</b></button></li>)}
     {fin.unseen>0&&<li className="ga-unseen"><span>{t('Not seen in the clip')}</span><b>{fin.unseen}</b></li>}</ul>
    <p className="ga-finish">{t('Finish')}: {body.items.map(([k,n])=><button type="button" key={k} data-on={on('bodyPart',k)||undefined} onClick={()=>toggle('bodyPart',k)}>{t(BODY[k])} <b>{n}</b></button>)}{body.unseen>0&&<span>— {body.unseen}</span>}</p>
   </article>

   <article className="ga-card ga-when">
    <h3>{t('When')}</h3>
    <div className="ga-line-chart" style={{height:`${Math.max(3,rows.length)*14+30}px`}}>
     <div className="ga-axis">{[0,15,30,45,60,75,90].map(m=><span key={m} style={{left:`${m/95*100}%`}}>{m}′</span>)}</div>
     <div className="ga-half" style={{left:`${45.8/95*100}%`}}/>
     {placed.map(({g,x,r})=><button type="button" key={goalKey(g)} className="ga-dot" data-s={g.situation??'unknown'} data-dim={filter&&String(g[filter.dim])!==filter.value||undefined} style={{left:`${x/95*100}%`,bottom:`${22+r*14}px`}} title={`${g.minute}′ · ${first(g.scorerPerson)} · ${t(g.situation?SITUATION[g.situation]:'Not seen in the clip')}`} onClick={()=>setWatch(goalKey(g))}/>)}
    </div>
    <ol className="ga-periods">{periods.map(p=><li key={p.label}><i><s style={{height:`${p.n/maxP*100}%`}}/></i><b>{p.n}</b><small>{p.label}′</small></li>)}</ol>
   </article>
  </div>

  <div className="ga-list">
   {byMatch.map(goals=>{const m=goals[0].match,opp=goals[0].forClub?goals[0].concedingTeam:goals[0].scoringTeam,home=m.home===club;
    return <section key={m.providerMatchId} className="ga-match">
     <header><span className="ga-date">{date(m.date)}</span><strong>{t('vs {team}',{team:teamName(opp)})}</strong><span className="ga-ha" data-home={home||undefined}>{home?t('Home'):t('Away')}</span>{(()=>{const [h,a]=m.score.split('-').map(Number),f=home?h:a,ag=home?a:h,r=f>ag?'W':f<ag?'L':'D';return <span className="ga-final"><i data-result={r}>{t(r)}</i>{f}–{ag}</span>})()}
      <button type="button" className="ga-report" onClick={()=>onReport(goals[0])}><FileText size={13}/>{t('Match report')}</button></header>
     <ol>{goals.map(g=><li key={goalKey(g)}><button type="button" onClick={()=>setWatch(goalKey(g))}>
      <b className="ga-min">{g.minute}′</b>
      <span className="ga-who"><strong>{first(g.scorerPerson)}</strong><small>{g.assistPerson?t('Assist {name}',{name:first(g.assistPerson)}):t('Assist —')} · {g.score.replace('-','–')}</small></span>
      <span className="ga-tags"><i className="ga-flank" data-none={!g.flank||undefined}>↑ {g.flank?sideName(g.flank):'—'}</i><i data-s={g.situation??'unknown'}>{g.situation?t(SITUATION[g.situation]):'—'}</i>{g.finalAction&&<i>{t(FINAL[g.finalAction])}</i>}</span>
      <span className="ga-play"><Play size={13}/>{t('Watch clip')}</span></button></li>)}</ol>
    </section>})}
   {!byMatch.length&&<p className="ga-none">{t('No goal matches this filter.')}</p>}
  </div>
  {watch&&<GoalVideoLightbox goals={shown.some(g=>goalKey(g)===watch)?shown:list} initialKey={watch} club={club} onClose={()=>setWatch(null)} onReport={onReport}/>}
 </section>;
}
