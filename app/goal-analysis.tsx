"use client";
/**
 * Goals analysis (owner, 25 Oct: "design it better"): how a club scores or concedes, read from the official highlight
 * clips. One view at a time (scored / conceded). Three pictures — a half pitch (flank the attack came down, where the
 * shot was taken), how the goals came (situation, final ball, finish) and when (a 0–90′ timeline) — then the goals
 * grouped by match. Every bar, zone and lane filters the list; every dot and row opens the clip.
 * Unknown readings are counted as "not seen", never guessed. Used by Squad › Goals and Opposition › Goals.
 */
import {useMemo,useState} from 'react';
import {periodPeak} from '../application/period-peak';
import {FileText,Play,X} from 'lucide-react';
import {goalVideosFor,type ClubGoalVideo,type GoalSituation} from '@/application/goal-videos';
import {allMatches,leagueOf,seasonData} from '@/application/football-store';
import {opponentPatterns} from '@/application/opponent-patterns';
import {reportsInScope,useReportScope} from './opposition-briefing';
import {GoalVideoLightbox,goalKey,SITUATION,FINAL,FLANK,ZONE,BODY} from './goal-videos';
import {SetPieceGoals} from './set-piece-goals';
import {useI18n,callName} from './i18n';
import './goal-analysis.css';

type Dim='situation'|'finalAction'|'flank'|'shotZone'|'bodyPart';
type Filter={dim:Dim;value:string}|null;
const LABEL:Record<Dim,Record<string,string>>={situation:SITUATION,finalAction:FINAL,flank:FLANK,shotZone:ZONE,bodyPart:BODY};
const SIT_ORDER:GoalSituation[]=['open-play','corner','free-kick','throw-in','penalty','own-goal'];

function count<T extends string>(list:ClubGoalVideo[],read:(g:ClubGoalVideo)=>T|null){
 const m=new Map<T,number>();let unseen=0;for(const g of list){const v=read(g);if(v)m.set(v,(m.get(v)??0)+1);else unseen++}
 return {items:[...m.entries()].sort((a,b)=>b[1]-a[1]),unseen,get:(k:T)=>m.get(k)??0};
}

/** Goals has two views (5 Nov 2026): every goal, or set pieces only (application/set-piece-goals.ts). The choice is
 *  kept while the page is open, so a clip's match report › Back returns to the same view. */
let lastView:'all'|'set'='all';
/** `scoped`: follow the opposition report's league / all-competitions switch (Squad › Goals keeps every match). */
export function GoalAnalysis({club,onReport,scoped=false}:{club:string;onReport:(g:ClubGoalVideo)=>void;scoped?:boolean}){
 const {t}=useI18n();
 const [view,setViewState]=useState<'all'|'set'>(()=>lastView);
 const setView=(v:'all'|'set')=>{lastView=v;setViewState(v);};
 return <div className="ga ga-wrap">
  <div className="ga-views" role="group" aria-label={t('Goals')}>
   <button type="button" aria-pressed={view==='all'} onClick={()=>setView('all')}>{t('All goals')}</button>
   <button type="button" aria-pressed={view==='set'} onClick={()=>setView('set')}>{t('Set pieces')}</button>
  </div>
  {view==='set'?<SetPieceGoals club={club} onReport={onReport}/>:<AllGoals club={club} onReport={onReport} scoped={scoped}/>}
 </div>;
}

function AllGoals({club,onReport,scoped}:{club:string;onReport:(g:ClubGoalVideo)=>void;scoped:boolean}){
 const {t,locale,teamName,personName}=useI18n();
 const chosen=useReportScope(),scope=scoped?chosen:'all';
 const leagueId=scope==='league'?leagueOf(club)?.tournament??null:null;
 const all=useMemo(()=>{const inSeason=new Set(allMatches().map(m=>`${m.date}|${m.home}|${m.away}`));
  return goalVideosFor(club).filter(g=>inSeason.has(`${g.match.date}|${g.match.home}|${g.match.away}`)&&(leagueId===null||g.match.tournament===leagueId))},[club,leagueId]);
 // When goals come is read from the official match reports, every goal, the same as the summary's chart (11 Nov 2026,
 // testers: the summary said "most 16–30" from 19 goals, this tab "no clear period" from the 8 with a clip).
 const reports=useMemo(()=>opponentPatterns(club,reportsInScope(club,scope),seasonData().seasonLabel),[club,scope]);
 // Goals in the official results this season, so the clip-based counts say what share they cover (11 Nov 2026,
 // testers: the summary said 19 goals, this tab 8, with nothing saying why).
 const official=useMemo(()=>{let f=0,a=0;for(const m of allMatches()){if(m.homeScore==null||m.awayScore==null)continue;
  if(leagueId!==null&&m.tournament!==leagueId)continue;
  if(m.home===club){f+=m.homeScore;a+=m.awayScore}else if(m.away===club){f+=m.awayScore;a+=m.homeScore}}return {for:f,against:a}},[club,leagueId]);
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

 const sit=count(list,g=>g.situation),fin=count(list,g=>g.finalAction),flank=count(list,g=>g.flank),zone=count(list,g=>g.shotZone);
 const matches=new Set(all.map(g=>g.match.providerMatchId)).size;

 const periods=reports.periods.map(p=>({label:p.label,n:side==='for'?p.scored:p.conceded}));
 const maxP=Math.max(1,...periods.map(p=>p.n));
 // A period or a side is called out only when it clearly leads (11 Nov 2026, testers: "most often 31–45" on a 3-3-3
 // tie, "mostly down the right" from 1 of 2): one leader, 3+ goals in it, 6+ goals in all; sides from 3+ seen goals.
 // Same rule as the summaries (application/period-peak.ts): one leader or two level leaders are named.
 const peak=periodPeak(periods.map(p=>p.n)),pTotal=peak.total;
 const leaders=peak.kind==='one'||peak.kind==='tie'?peak.at.map(i=>periods[i]):[],topP=leaders[0]??null;

 // Goals grouped by match, newest first.
 const byMatch=[...shown.reduce((m,g)=>m.set(g.match.providerMatchId,[...(m.get(g.match.providerMatchId)??[]),g]),new Map<number,ClubGoalVideo[]>()).values()];

 // Side of attack: the attacking team's own left / right. For goals conceded the lanes are named from our side
 // (their left = our right), the way a coach reads his own defence.
 const sideName=(k:'left'|'centre'|'right')=>side==='for'?t(FLANK[k]):k==='centre'?t('Centre'):t(k==='left'?'Our right':'Our left');
 const seenFlank=flank.items.reduce((n,[,v])=>n+v,0);
 const topFlank=seenFlank>=3&&flank.items[0]&&flank.items[0][1]>(flank.items[1]?.[1]??0)?flank.items[0]:null;
 const flankMajority=!!topFlank&&topFlank[1]*2>seenFlank;
 const flankSpread=flank.items.map(([k,n])=>`${sideName(k as 'left')} ${n}`).join(' · ');
 const total=list.length;
 const setPieces=['corner','free-kick','throw-in','penalty'].reduce((n,k)=>n+sit.get(k as GoalSituation),0);
 const inBox=zone.get('six-yard')+zone.get('box'),seenZone=inBox+zone.get('outside');
 const maxSit=Math.max(1,...SIT_ORDER.map(s=>sit.get(s)));
 const commonFinal=fin.items.slice(0,3).map(([k,n])=>`${t(FINAL[k])} (${n})`).join(' · ');

 // Plain version (27 Oct, Film: "hard to read for people who are not data people"): four plain statements, then three
 // simple pictures — side of the pitch, how the goals came, which part of the game — and the goals with their clips.
 return <section className="ga ga2" aria-label={t('Goals')}>
  <header className="ga-bar">
   <div className="ga-side" role="group" aria-label={t('Goals')}>
    <button type="button" aria-pressed={side==='for'} onClick={()=>{setSide('for');setFilter(null)}}>{t('Scored')} <b>{scored.length}</b></button>
    <button type="button" aria-pressed={side==='against'} onClick={()=>{setSide('against');setFilter(null)}}>{t('Conceded')} <b>{conceded.length}</b></button>
   </div>
   {filter&&<button type="button" className="ga-filter" onClick={()=>setFilter(null)}>{t('Showing')}: {filter.dim==='flank'?sideName(filter.value as 'left'):t(LABEL[filter.dim][filter.value])} · {shown.length}<X size={13} aria-label={t('Clear')}/></button>}
   <span className="ga-src">{t('From {n} matches with official highlight clips',{n:matches})}{(side==='for'?official.for:official.against)>list.length?' · '+t('{n} of {t} goals have a clip',{n:list.length,t:side==='for'?official.for:official.against}):''}</span>
  </header>

  <div className="ga2-facts">
   <div><small>{side==='for'?t(flankMajority||!topFlank?'Most of their goals come down':'Their goals come down most often'):t(flankMajority||!topFlank?'Most goals against them come down':'Goals against them come down most often')}</small><b>{topFlank?sideName(topFlank[0] as 'left'):'—'}</b><span>{topFlank?t('{n} of {t} goals',{n:topFlank[1],t:seenFlank}):seenFlank?flankSpread:t('Not seen in the clip')}</span></div>
   <div><small>{side==='for'?t('Goals from set pieces'):t('Conceded from set pieces')}</small><b>{t('{n} of {t}',{n:setPieces,t:total})}</b><span>{[['corner','Corners'],['free-kick','Free kicks'],['throw-in','Throw-ins'],['penalty','Penalties']].filter(([k])=>sit.get(k as GoalSituation)).map(([k,l])=>`${t(l)} ${sit.get(k as GoalSituation)}`).join(' · ')||t('None')}</span></div>
   <div><small>{side==='for'?t('They score most in'):t('They concede most in')}</small><b>{topP?t('Minutes {p}',{p:leaders.map(p=>p.label).join(', ')}):'—'}</b><span>{topP?t(leaders.length>1?'{n} goals in each':'{n} goals',{n:topP.n}):pTotal?t('No period stands out yet'):''}</span></div>
   <div><small>{t('Shot from inside the box')}</small><b>{seenZone?t('{n} of {t}',{n:inBox,t:seenZone}):'—'}</b><span>{seenZone?t('Outside the box {n}',{n:zone.get('outside')}):''}</span></div>
  </div>

  <div className="ga2-viz">
   <article className="ga-card ga2-lanes">
    <h3>{side==='for'?t('Which side do they attack?'):t('Which side are they attacked?')}</h3>
    <div className="ga2-lane-row">{(['left','centre','right'] as const).map(k=>{const n=flank.get(k);return <button type="button" key={k} data-on={on('flank',k)||undefined} data-top={topFlank&&topFlank[0]===k&&n>0||undefined} onClick={()=>toggle('flank',k)} style={{'--f':`${seenFlank?n/Math.max(1,...(['left','centre','right'] as const).map(x=>flank.get(x)))*100:0}%`} as React.CSSProperties}>
     <span className="ga2-fill"/><b>{seenFlank?n:'—'}</b><span className="ga2-arrow" aria-hidden>↑</span><small>{sideName(k)}</small></button>})}</div>
    <p className="ga2-note">{side==='for'?t('Left and right are their own left and right, attacking upwards.'):t('Named from our side: their left is our right.')}{flank.unseen?` ${t('Not seen in the clip')}: ${flank.unseen}`:''}</p>
   </article>
   <article className="ga-card ga2-how">
    <h3>{t('How did the goals come?')}</h3>
    <ul>{SIT_ORDER.filter(s=>sit.get(s)).map(s=><li key={s}><button type="button" data-on={on('situation',s)||undefined} onClick={()=>toggle('situation',s)}><span>{t(SITUATION[s])}</span><i><s data-s={s} style={{width:`${sit.get(s)/maxSit*100}%`}}/></i><b>{sit.get(s)}</b></button></li>)}
     {sit.unseen>0&&<li className="ga2-unseen"><span>{t('Not seen in the clip')}</span><b>{sit.unseen}</b></li>}</ul>
    {commonFinal&&<p className="ga2-note">{t('Most common final action')}: {commonFinal}</p>}
   </article>
   <article className="ga-card ga2-when">
    <h3>{side==='for'?t('When do they score?'):t('When do they concede?')}</h3>
    <ol>{periods.map(p=><li key={p.label} data-top={leaders.includes(p)&&p.n>0||undefined}><b>{p.n}</b><i><s style={{height:`${Math.max(3,p.n/maxP*100)}%`}}/></i><small>{p.label}′</small></li>)}</ol>
    <p className="ga2-note">{t('Goals in each 15 minutes of the match')} · {t(scope==='league'?'League · {n} official match reports':'All competitions · {n} official match reports',{n:reports.eventMatches})}</p>
   </article>
  </div>

  <div className="ga-list">
   {byMatch.map(goals=>{const m=goals[0].match,opp=goals[0].forClub?goals[0].concedingTeam:goals[0].scoringTeam,home=m.home===club;
    return <section key={m.providerMatchId} className="ga-match">
     <header><span className="ga-date">{date(m.date)}</span><strong>{t('vs {team}',{team:teamName(opp)})}</strong><span className="ga-ha" data-home={home||undefined}>{home?t('Home'):t('Away')}</span>{(()=>{const [h,a]=m.score.split('-').map(Number),f=home?h:a,ag=home?a:h,r=f>ag?'W':f<ag?'L':'D';return <span className="ga-final"><i data-result={r}>{t(r)}</i>{f}–{ag}</span>})()}
      <button type="button" className="ga-report" onClick={()=>onReport(goals[0])}><FileText size={13}/>{t('Match report')}</button></header>
     <ol>{goals.map(g=><li key={goalKey(g)}><button type="button" onClick={()=>setWatch(goalKey(g))}>
      <b className="ga-min">{g.minute}′</b>
      {/* QC 4 Nov: an own goal is credited to the other side's player — say so instead of listing him as their scorer. */}
      <span className="ga-who">{g.situation==='own-goal'?<><strong>{t('Own goal')}</strong><small>{t('by {name} ({team})',{name:first(g.scorerPerson),team:teamName(g.concedingTeam)})} · {g.score.replace('-','–')}</small></>
       :<><strong>{first(g.scorerPerson)}</strong><small>{g.assistPerson?t('Assist {name}',{name:first(g.assistPerson)}):t('Assist —')} · {g.score.replace('-','–')}</small></>}</span>
      <span className="ga-tags"><i className="ga-flank" data-none={!g.flank||undefined}>↑ {g.flank?sideName(g.flank):'—'}</i><i data-s={g.situation??'unknown'}>{g.situation?t(SITUATION[g.situation]):'—'}</i>{g.finalAction&&!(g.situation==='own-goal'&&(FINAL as Record<string,string>)[g.finalAction]===SITUATION['own-goal'])&&<i>{t((FINAL as Record<string,string>)[g.finalAction])}</i>}</span>
      <span className="ga-play"><Play size={13}/>{t('Watch clip')}</span></button></li>)}</ol>
    </section>})}
   {!byMatch.length&&<p className="ga-none">{t('No goal matches this filter.')}</p>}
  </div>
  {watch&&<GoalVideoLightbox goals={shown.some(g=>goalKey(g)===watch)?shown:list} initialKey={watch} club={club} onClose={()=>setWatch(null)} onReport={onReport}/>}
 </section>;
}
