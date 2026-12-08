"use client";
/**
 * Opposition report on phones (9 Dec 2026, owner approved the design "หน้าคู่แข่งแบบใหม่ (มือถือ)": FotMob's match
 * preview as the model). Pieces shown only at phone width (app/matches-feed.css, `.or-phone`):
 * dangerous players, goals by period as mirrored rows, how they score (last ball before the shot, from the goal clips)
 * and how they concede. All from official data in the same scope as the rest of the report; silent when empty.
 */
import {useMemo} from 'react';
import {opponentPatterns} from '../application/opponent-patterns';
import {allMatches,leagueOf} from '../application/football-store';
import {withScope,type TeamPlayer} from '../application/team-players';
import {goalVideosFor,type GoalFinalAction,type GoalSituation} from '../application/goal-videos';
import {reportsInScope,useReportScope} from './opposition-briefing';
import {FINAL,SITUATION} from './goal-videos';
import {tr,personTr,callName} from './i18n';

const POS:Record<string,string>={GK:'GK',DF:'DF',MF:'MF',FW:'FW'};

/** The three leading scorers (joint scorers included up to three), with shirt number, position and goals. */
export function DangerPlayers({players}:{players:TeamPlayer[]|null}){
 const scope=useReportScope();
 const top=useMemo(()=>players?withScope(players,scope==='league'?'competition':'all').filter(x=>(x.stats.goals??0)>0)
  .sort((a,b)=>(b.stats.goals??0)-(a.stats.goals??0)||(b.stats.minutes??0)-(a.stats.minutes??0)).slice(0,3):[],[players,scope]);
 if(!top.length)return null;
 return <section className="or-phone or-ph-card or-ph-danger" aria-label={tr('Dangerous players')}>
  <header><h2>{tr('Dangerous players')}</h2><span>{scope==='league'?tr('League goals'):tr('Goals · all competitions')}</span></header>
  <ul>{top.map(p=><li key={p.rowKey}>
   <b className="or-ph-no">{p.shirtNumber??'—'}</b>
   <span className="or-ph-name">{callName(personTr(p.name,p.nameTh))}</span>
   <small>{POS[p.position]?`${POS[p.position]} · `:''}<strong>{tr('{n} goals',{n:p.stats.goals!})}</strong></small>
  </li>)}</ul>
 </section>;
}

/** Goals for and against per 15 minutes as mirrored rows: scored to the left, conceded to the right. */
export function GoalsByPeriodRows({club,season}:{club:string;season:string}){
 const scope=useReportScope();
 const p=useMemo(()=>opponentPatterns(club,reportsInScope(club,scope),season),[club,season,scope]);
 if(!p.eventMatches)return null;
 const scored=p.periods.reduce((t,x)=>t+x.scored,0),conceded=p.periods.reduce((t,x)=>t+x.conceded,0);
 const max=Math.max(1,...p.periods.flatMap(x=>[x.scored,x.conceded]));
 return <section className="or-phone or-ph-card or-ph-periods" aria-label={tr('Goals by period')}>
  <header><h2>{tr('Goals by period')}</h2><span>{tr('{n} official match reports',{n:p.eventMatches})}</span></header>
  <p className="or-ph-legend"><span data-side="for">{tr('Scored')} {scored}</span><span data-side="against">{tr('Conceded')} {conceded}</span></p>
  <ol role="img" aria-label={p.periods.map(x=>`${x.label}′: ${tr('Scored')} ${x.scored}, ${tr('Conceded')} ${x.conceded}`).join('; ')}>
   {p.periods.map(x=><li key={x.label}>
    <small>{x.label}′</small>
    <span className="for"><b>{x.scored}</b><i style={{width:`${Math.round(x.scored/max*100)}%`}}/></span>
    <span className="against"><i style={{width:`${Math.round(x.conceded/max*100)}%`}}/><b>{x.conceded}</b></span>
   </li>)}
  </ol>
 </section>;
}

type Count<K extends string>=[K|null,number][];
function count<K extends string>(values:(K|null)[]):Count<K>{
 const m=new Map<K|null,number>();for(const v of values)m.set(v,(m.get(v)??0)+1);
 return [...m.entries()].sort((a,b)=>(a[0]===null?1:0)-(b[0]===null?1:0)||b[1]-a[1]);
}
/** The season's goals with an official clip, for and against the club, in the report's scope. */
function useClipGoals(club:string){
 const scope=useReportScope();
 const leagueId=scope==='league'?leagueOf(club)?.tournament??null:null;
 return useMemo(()=>{const inSeason=new Set(allMatches().map(m=>`${m.date}|${m.home}|${m.away}`));
  return goalVideosFor(club).filter(g=>inSeason.has(`${g.match.date}|${g.match.home}|${g.match.away}`)&&(leagueId===null||g.match.tournament===leagueId))},[club,leagueId]);
}

/** How they score: the last ball before the shot, read from the official highlight clips. */
export function HowTheyScore({club}:{club:string}){
 const goals=useClipGoals(club).filter(g=>g.forClub);
 if(goals.length<3)return null;
 const all=count<GoalFinalAction>(goals.map(g=>g.finalAction));
 // The design (9 Dec 2026): ways seen twice or more get a row each; the single ones share an "Others" row, named below.
 const main=all.filter(([k,n])=>k!==null&&n>=2),single=all.filter(([k,n])=>k!==null&&n<2),unseen=all.find(([k])=>k===null);
 const rows:[string,number,boolean][]=[...main.map(([k,n])=>[tr(FINAL[k!]),n,false] as [string,number,boolean]),
  ...(single.length?[[tr('Others'),single.length,false] as [string,number,boolean]]:[]),...(unseen?[[tr('Not seen'),unseen[1],true] as [string,number,boolean]]:[])];
 const max=Math.max(...rows.map(r=>r[1]));
 return <section className="or-phone or-ph-card or-ph-bars" aria-label={tr('How they score')}>
  <header><h2>{tr('How they score')}</h2><span>{tr('Last ball before the shot · {n} goals with a clip',{n:goals.length})}</span></header>
  <ul>{rows.map(([label,n,none])=><li key={label} data-none={none||undefined}><span>{label}</span><i style={{width:`${Math.round(n/max*100)}%`}}/><b>{n}</b></li>)}</ul>
  {single.length>0&&<p>{tr('Others')}: {single.map(([k])=>tr(FINAL[k!])).join(' · ')} · {tr('1 each')}</p>}
 </section>;
}

/** How they concede: the situation of each goal against them, from the same clips. */
export function HowTheyConcede({club}:{club:string}){
 const goals=useClipGoals(club).filter(g=>!g.forClub);
 if(goals.length<3)return null;
 const rows=count<GoalSituation>(goals.map(g=>g.situation));
 const max=Math.max(...rows.map(r=>r[1]));
 return <section className="or-phone or-ph-card or-ph-bars" data-side="against" aria-label={tr('How they concede')}>
  <header><h2>{tr('How they concede')}</h2><span>{tr('{n} goals with a clip',{n:goals.length})}</span></header>
  <ul>{rows.map(([k,n])=><li key={k??'none'} data-none={k===null||undefined}><span>{k?tr(SITUATION[k]):tr('Not seen')}</span><i style={{width:`${Math.round(n/max*100)}%`}}/><b>{n}</b></li>)}</ul>
 </section>;
}

