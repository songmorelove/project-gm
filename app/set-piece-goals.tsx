"use client";
/**
 * Set pieces ("ลูกตั้งเตะ", 5 Nov 2026): goals scored and conceded from corners, free kicks, penalties and throw-ins
 * against open play, how they were finished, when, and each goal's clip. Lives in Goals (Squad › Goals for our club,
 * Opposition › Goals for the opponent) as a second view. Read from the official highlight clips only
 * (application/set-piece-goals.ts): matches whose clip is not read are unknown and the page says how many were read.
 */
import {useMemo,useState} from 'react';
import {FileText,Play} from 'lucide-react';
import {goalVideosFor,type ClubGoalVideo} from '@/application/goal-videos';
import {allMatches,seasonData} from '@/application/football-store';
import {archivedMatchReports} from '@/application/match-report';
import {setPieceReport,SET_PIECE_KINDS,SET_PIECE_LABEL,PERIODS,goalKind,type SideSummary,type SetPieceKind} from '@/application/set-piece-goals';
import {GoalVideoLightbox,goalKey,FINAL} from './goal-videos';
import {useI18n,callName} from './i18n';
import './set-piece-goals.css';

/** Always listed, even at 0 (a real count in the matches read); the others only when they occur. */
const CORE:SetPieceKind[]=['corner','free-kick-direct','free-kick-played','penalty','throw-in'];

export function SetPieceGoals({club,onReport}:{club:string;onReport:(g:ClubGoalVideo)=>void}){
 const {t,locale,teamName,personName}=useI18n();
 const r=useMemo(()=>setPieceReport({club,finished:allMatches(),goals:goalVideosFor(club),reports:archivedMatchReports,season:seasonData().seasonLabel}),[club]);
 const [watch,setWatch]=useState<string|null>(null);
 const who=(p:ClubGoalVideo['scorerPerson'])=>p?(p.name?`#${p.number} ${callName(personName(p.name,p.nameTh))}`:`#${p.number}`):'—';
 const date=(d:string)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
 const pct=(x:number|null)=>x===null?'—':`${Math.round(x*100)}%`;
 const all=[...(r.scored?.list??[]),...(r.conceded?.list??[])];

 const side=(s:SideSummary|null,forClub:boolean)=>{
  const seen=s?s.setPieces+s.openPlay+s.ownGoals:0;
  const kinds=s?SET_PIECE_KINDS.filter(k=>CORE.includes(k)||s.byKind[k]>0):[];
  const max=Math.max(1,...kinds.map(k=>s?.byKind[k]??0));
  const maxP=Math.max(1,...(s?.periods??[]));
  return <article className="spg-side" data-side={forClub?'for':'against'}>
   <header>
    <h3>{forClub?t('Scored from set pieces'):t('Conceded from set pieces')}</h3>
    <p className="spg-big"><b>{s?s.setPieces:'—'}</b>{s&&<small>{t('of {n} goals whose start the clip shows',{n:seen})}</small>}<span>{pct(s?.share??null)}</span></p>
    {s&&seen>0&&<div className="spg-split" aria-hidden="true"><i data-k="set" style={{flexGrow:s.setPieces}}/><i data-k="open" style={{flexGrow:s.openPlay}}/><i data-k="og" style={{flexGrow:s.ownGoals}}/></div>}
    {s&&<p className="spg-mix"><span><i data-k="set"/>{t('Set pieces')} {s.setPieces}</span><span><i data-k="open"/>{t('Open play')} {s.openPlay}</span>{s.ownGoals>0&&<span><i data-k="og"/>{t('Own goal')} {s.ownGoals}</span>}{s.unseen>0&&<span title={t('The clip starts after the restart.')}>{t('Not seen in the clip')} {s.unseen}</span>}</p>}
   </header>
   <ul className="spg-kinds" aria-label={t('By type')}>{kinds.map(k=>{const n=s?.byKind[k]??0;return <li key={k} data-k={k}><span>{t(SET_PIECE_LABEL[k])}</span><i><s style={{width:`${s?n/max*100:0}%`}}/></i><b>{s?n:'—'}</b></li>})}</ul>
   {s&&s.setPieces>0&&<>
    <dl className="spg-finish">
     <div><dt>{t('Finish')}</dt><dd>{t('Header')} <b>{s.finish.head}</b> · {t('Foot')} <b>{s.finish.foot}</b>{s.finish.other>0&&<> · {t('Other')} <b>{s.finish.other}</b></>}{s.finish.unseen>0&&<> · {t('Not seen in the clip')} <b>{s.finish.unseen}</b></>}<small>{t('not counting penalties')}</small></dd></div>
     {s.lastAction.length>0&&<div><dt>{t('Last action')}</dt><dd>{s.lastAction.slice(0,4).map(([a,n],i)=><span key={a}>{i?' · ':''}{t((FINAL as Record<string,string>)[a]??a)} <b>{n}</b></span>)}</dd></div>}
    </dl>
    <div className="spg-when"><h4>{t('Minutes')}</h4><ol>{s.periods.map((n,i)=><li key={PERIODS[i]}><b>{n||''}</b><i><s style={{height:`${n?Math.max(8,n/maxP*100):0}%`}}/></i><small>{PERIODS[i]}′</small></li>)}</ol></div>
    <ol className="spg-list">{s.list.map(g=>{const k=goalKind(g) as SetPieceKind,opp=forClub?g.concedingTeam:g.scoringTeam;return <li key={goalKey(g)}>
     <button type="button" className="spg-goal" onClick={()=>setWatch(goalKey(g))} aria-label={`${t('Watch clip')}: ${g.minute}′ ${who(g.scorerPerson)}`}>
      <b className="spg-min">{g.minute}′</b>
      <span className="spg-who"><strong>{who(g.scorerPerson)}</strong><small>{date(g.match.date)} · {forClub?t('vs {team}',{team:teamName(opp)}):t('by {team}',{team:teamName(opp)})}</small></span>
      <span className="spg-tags"><i data-k={k}>{t(SET_PIECE_LABEL[k])}</i>{k!=='penalty'&&<i>{g.bodyPart==='head'?t('Header'):g.bodyPart==='foot'?t('Foot'):g.bodyPart==='other'?t('Other'):'—'}</i>}</span>
      <span className="spg-play"><Play size={12}/>{t('Watch clip')}</span>
     </button>
     <button type="button" className="spg-report" onClick={()=>onReport(g)} title={t('Match report')} aria-label={t('Match report')}><FileText size={13}/></button>
    </li>})}</ol>
   </>}
  </article>;
 };

 return <section className="spg" aria-label={t('Set pieces')}>
  <p className="spg-src"><b>{t('Clips read: {n} of {m} matches',{n:r.read,m:r.matches})}</b>{r.goalless>0&&<span> · {t('including {n} goalless (no clip needed)',{n:r.goalless})}</span>}<span> · {t('Read from the official highlight clips; a match not read yet is unknown, not zero.')}</span></p>
  {!r.read&&<div className="spg-none"><h3>{t('No clips read for this club yet')}</h3><p>{t('Set-piece goals stay unknown until the official highlight clips are read.')}</p></div>}
  <div className="spg-cols">{side(r.scored,true)}{side(r.conceded,false)}</div>
  <article className="spg-pens">
   <h3>{t('Penalties')}</h3>
   <dl><div><dt>{t('Penalty goals for')}</dt><dd>{r.penalties.scored??'—'}</dd></div><div><dt>{t('Penalty goals against')}</dt><dd>{r.penalties.conceded??'—'}</dd></div></dl>
   <p>{t('From {n} of {m} matches (clips, else official match events). Missed or saved penalties are not recorded, so penalties won or given away can be more.',{n:r.penalties.matches,m:r.matches})}</p>
  </article>
  {watch&&<GoalVideoLightbox goals={all} initialKey={watch} club={club} onClose={()=>setWatch(null)} onReport={onReport}/>}
 </section>;
}
