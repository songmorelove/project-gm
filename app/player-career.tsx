"use client";
/**
 * Player profile sections built on the one-player-across-competitions index: this season with the club in
 * every competition, earlier seasons/clubs, and the official match log. Unknown figures render as "—".
 */
import {useEffect,useState} from 'react';
import {careerSections,loadPerson,matchLog,type CareerEntry,type CareerStats,type Person} from '@/application/player-career';
import {seasonData} from '@/application/football-store';
import type {TeamPlayer} from '@/application/team-players';
import {displayLocale} from '../application/display-locale.mjs';
import {useI18n} from './i18n';
import './player-career.css';

const COLS=[['appearances','Apps'],['starts','Starts'],['minutes','Min'],['goals','Goals'],['assists','Ast'],['yellowCards','YC']] as const;
const cell=(v:number|null|undefined)=>v??'—';

function competitionLabel(e:Pick<CareerEntry,'kind'|'competition'>){
 if(e.kind&&e.kind!=='cup')return `Thai League ${e.kind.slice(1)}`;
 return /FA CUP/i.test(e.competition??'')?'FA Cup':'League Cup';
}

export function PlayerSeasonTotals({player,club}:{player:TeamPlayer;club:string}){
 const {t,teamName}=useI18n();
 const season=seasonData().seasonLabel;
 const stats=player.seasonTotals??player.stats;
 return <section className="dossier-season"><h2>{t('Current season')} · {season}</h2>
  <dl>{([['Appearances','appearances'],['Starts','starts'],['Minutes','minutes'],['Goals','goals'],['Assists','assists'],['Yellow cards','yellowCards']] as const).map(([label,k])=><div key={label}><dt>{t(label)}</dt><dd>{cell(stats[k])}</dd></div>)}</dl>
  <p>{player.seasonTotals?t('Official totals for {club} in every competition this season.',{club:teamName(club)}):t('Official Thai League totals for this competition.')}</p>
 </section>;
}

function StatsRow({label,sub,stats,strong}:{label:string;sub?:string;stats:CareerStats|null;strong?:boolean}){
 return <tr className={strong?'pc-total':undefined}><th scope="row">{label}{sub&&<small>{sub}</small>}</th>{COLS.map(([k])=><td key={k}>{cell(stats?.[k])}</td>)}</tr>;
}

/** The player's person record (loaded once per profile); null while loading or when unknown. */
export function usePerson(key:string|null){
 const [state,setState]=useState<{key:string|null;person:Person|null;status:'loading'|'ready'|'none'}>({key:null,person:null,status:'loading'});
 useEffect(()=>{
  let live=true;
  if(!key){setState({key:null,person:null,status:'none'});return;}
  setState({key,person:null,status:'loading'});
  loadPerson(key).then(person=>{if(live)setState({key,person,status:person?'ready':'none'})});
  return()=>{live=false};
 },[key]);
 return state.key===key?state:{key,person:null,status:key?'loading' as const:'none' as const};
}

export function PlayerCareer({player,club,state}:{player:TeamPlayer;club:string;state:ReturnType<typeof usePerson>}){
 const {t,teamName}=useI18n();
 const [showAll,setShowAll]=useState(false);
 const {seasonLabel,lineups}=seasonData();
 const person=state.person;
 if(state.status==='loading')return <section className="pc-block" aria-busy="true"><p className="pc-note">{t('Loading career…')}</p></section>;
 if(!person)return null;
 const {now,total,career}=careerSections(person,seasonLabel,club);
 const log=matchLog(person,seasonLabel,club,lineups);
 const shown=showAll?log:log.slice(0,8);
 const date=(d:string)=>new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
 const roleText=(r:(typeof log)[number])=>r.role==='started'?t('Started'):r.role==='sub'?t('Came on {m}′',{m:String(r.onMinute??'')}):r.role==='unused'?t('Unused substitute'):t('On the bench');
 const tag=(id:number)=>{const e=person.entries.find(x=>x.tournament===id);return e?t(competitionLabel(e)):''};
 return <>
  {now.length>0&&<section className="pc-block"><h2>{t('This season by competition')}</h2>
   <div className="pc-scroll"><table className="pc-table"><thead><tr><th scope="col">{t('Competition')}</th>{COLS.map(([k,l])=><th scope="col" key={k}>{t(l)}</th>)}</tr></thead>
    <tbody>{now.map(e=><StatsRow key={e.tournament} label={t(competitionLabel(e))} sub={e.shirtNumber!==null?`#${e.shirtNumber}`:undefined} stats={e.stats}/>)}
     {now.length>1&&<StatsRow label={t('All competitions')} stats={total} strong/>}</tbody></table></div>
  </section>}
  <section className="pc-block"><h2>{t('Other seasons and clubs')}</h2>
   {career.length?<div className="pc-scroll"><table className="pc-table"><thead><tr><th scope="col">{t('Season')} · {t('Club')}</th>{COLS.map(([k,l])=><th scope="col" key={k}>{t(l)}</th>)}</tr></thead>
    <tbody>{career.map(c=><StatsRow key={`${c.seasonLabel}|${c.team}`} label={`${c.seasonLabel} · ${teamName(c.team)}`} sub={c.entries.map(e=>t(competitionLabel(e))).join(' · ')} stats={c.stats}/>)}</tbody></table></div>
   :<p className="pc-note">{t('No other season or club in the official data.')}</p>}
  </section>
  <section className="pc-block"><h2>{t('Match log')} · {seasonLabel}</h2>
   {log.length?<><div className="pc-scroll"><table className="pc-table pc-log"><thead><tr><th scope="col">{t('Date')}</th><th scope="col">{t('Opponent')}</th><th scope="col">{t('Result')}</th><th scope="col">{t('Role')}</th><th scope="col">{t('Min')}</th><th scope="col">{t('Goals')}</th><th scope="col">{t('YC')}</th></tr></thead>
    <tbody>{shown.map(r=><tr key={r.id}><td>{date(r.date)}<small>{tag(r.tournament)}</small></td><td>{teamName(r.opponent)}<small>{t(r.venue==='home'?'Home':'Away')}</small></td>
     <td><span className="pc-score" data-result={r.goalsFor>r.goalsAgainst?'W':r.goalsFor<r.goalsAgainst?'L':'D'}>{r.goalsFor}–{r.goalsAgainst}</span></td>
     <td>{roleText(r)}</td><td>{cell(r.minutes)}</td><td>{cell(r.goals)}</td><td>{cell(r.yellow)}</td></tr>)}</tbody></table></div>
    {log.length>8&&<button className="pc-more" onClick={()=>setShowAll(v=>!v)}>{showAll?t('Show fewer'):t('Show all {n} matches',{n:log.length})}</button>}
    <p className="pc-note">{t('From official team sheets and match reports.')}</p></>
   :<p className="pc-note">{t('No official team sheet lists this player for {club} this season.',{club:teamName(club)})}</p>}
  </section>
 </>;
}
