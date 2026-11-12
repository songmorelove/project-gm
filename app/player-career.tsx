"use client";
/**
 * Player profile sections built on the one-player-across-competitions index: this season with the club in
 * every competition, earlier seasons/clubs, and the official match log. Unknown figures render as "—".
 */
import React,{useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {careerSections,loadPerson,matchLog,type CareerEntry,type CareerStats,type Person} from '@/application/player-career';
import {seasonData,allMatches} from '@/application/football-store';
import {clipAssistsOf,type TeamPlayer} from '@/application/team-players';
import {displayLocale} from '../application/display-locale.mjs';
import {useI18n} from './i18n';
import './player-career.css';
import {TeamLink,MatchLink,CompetitionLink,fixtureKeyOf,useLinkHref} from './app-links';
import {loadYouthLineups} from '@/application/youth-league';

const COLS=[['appearances','Apps'],['starts','Starts'],['minutes','Min'],['goals','Goals'],['assists','Ast'],['yellowCards','YC']] as const;
const cell=(v:number|null|undefined)=>v??'—';

function competitionLabel(e:Pick<CareerEntry,'kind'|'competition'>){
 if(e.kind==='U21')return 'U-21 League';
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

function StatsRow({label,sub,stats,strong}:{label:React.ReactNode;sub?:string;stats:CareerStats|null;strong?:boolean}){
 return <tr className={strong?'pc-total':undefined}><th scope="row">{label}{sub&&<small>{sub}</small>}</th>{COLS.map(([k])=><td key={k} data-zero={stats?.[k]===0||undefined}>{cell(stats?.[k])}</td>)}</tr>;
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

/** Rows that fit in the element's height (no inner scrolling on laptop screens); null = no limit (phones). */
function useFitRows(row:number,reserve:number){
 const ref=useRef<HTMLDivElement>(null),[rows,setRows]=useState<number|null>(null);
 useEffect(()=>{const el=ref.current;if(!el)return;
  const measure=()=>{if(!matchMedia('(min-width: 761px) and (min-height: 480px)').matches){setRows(null);return;}
   // Use the real row height once rows exist (two-line rows are taller than the estimate).
   const tr=el.querySelector('tbody tr'),rh=tr?Math.max(row,tr.getBoundingClientRect().height):row;
   setRows(Math.max(1,Math.floor((el.clientHeight-reserve)/rh)));};
  // Runs after every render: the table appears only once the career has loaded.
  measure();const ro=new ResizeObserver(measure);ro.observe(el);const tb=el.querySelector('tbody');if(tb)ro.observe(tb);return()=>ro.disconnect();});
 return [ref,rows] as const;
}
function Pager({page,pages,onPage,label}:{page:number;pages:number;onPage:(p:number)=>void;label:string}){
 if(pages<=1)return null;
 return <span className="pc-pager" aria-label={label}><button type="button" aria-label="Newer" disabled={page===0} onClick={()=>onPage(page-1)}><ChevronLeft size={14}/></button><b>{page+1}/{pages}</b><button type="button" aria-label="Older" disabled={page>=pages-1} onClick={()=>onPage(page+1)}><ChevronRight size={14}/></button></span>;
}

export function PlayerCareer({player,club,state,part='all'}:{player:TeamPlayer;club:string;state:ReturnType<typeof usePerson>;part?:'all'|'tables'|'log'}){
 const {t,teamName}=useI18n();
 const youthHref=useLinkHref('/?competition=u21#competitions');
 const [showAll,setShowAll]=useState(false);
 const [logRef,logRows]=useFitRows(36,42),[careerRef,careerRows]=useFitRows(40,34);
 const [logPage,setLogPage]=useState(0),[careerPage,setCareerPage]=useState(0);
 const {seasonLabel,lineups}=seasonData();
 const person=state.person;
 // A player with U-21 games this season: the U-21 match reports are loaded too, so the log lists those games
 // (labelled "U-21 League"; 7–8 Nov 2026).
 const hasYouth=!!person?.entries.some(e=>e.seasonLabel===seasonLabel&&e.kind==='U21');
 const [youthLineups,setYouthLineups]=useState<Record<string,unknown>|null>(null);
 useEffect(()=>{if(!hasYouth||part==='tables')return;let live=true;loadYouthLineups(seasonLabel).then(l=>{if(live)setYouthLineups(l)},()=>{});return()=>{live=false};},[hasYouth,seasonLabel,part]);
 if(state.status==='loading')return part==='log'?null:<section className="pc-block" aria-busy="true"><p className="pc-note">{t('Loading career…')}</p></section>;
 if(!person)return null;
 const sections=careerSections(person,seasonLabel,club),{youth,career}=sections;
 // Assists the league does not record: its row and the total show the count read from the highlights, as in the squad
 // table (12 Nov 2026), with a note. Cup assists stay unknown.
 const clipAst=clipAssistsOf(club,player);
 const leagueRow=clipAst===null?-1:sections.now.findIndex(e=>e.kind!=='cup'&&e.kind!=='U21'&&e.stats?.assists==null);
 const now=leagueRow<0?sections.now:sections.now.map((e,i)=>i===leagueRow&&e.stats?{...e,stats:{...e.stats,assists:clipAst}}:e);
 const total=leagueRow<0||!sections.total?sections.total:{...sections.total,assists:sections.total.assists??clipAst};
 const log=matchLog(person,seasonLabel,club,youthLineups?[...lineups,youthLineups]:lineups);
 // The league's minutes can differ from the match log (11 Nov 2026, tester: 305′ official, 262′ adding up the log; the
 // match where he was sent off at 47′ counts 90 in the official total). The official figure stays; a note says so when
 // the log has every appearance, so the gap is in the minutes and not a missing match.
 const seniorIds=new Set(now.map(e=>e.tournament));
 const logged=log.filter(r=>seniorIds.has(r.tournament)&&(r.role==='started'||r.role==='sub'));
 const officialMin=now.every(e=>e.stats?.minutes!=null)?now.reduce((a,e)=>a+(e.stats?.minutes??0),0):null;
 const officialApps=now.reduce((a,e)=>a+(e.stats?.appearances??0),0);
 const logMin=logged.every(r=>r.minutes!=null)?logged.reduce((a,r)=>a+(r.minutes??0),0):null;
 const minutesGap=officialMin!==null&&logMin!==null&&logged.length===officialApps&&logged.length>0&&officialMin!==logMin;
 // The profile's log column scrolls on its own, so it lists every match.
 // Paging only when at least four rows fit; on very short screens (opponent profile under the report banner) the log
 // scrolls instead of showing one match per page (26 Oct).
 const fit=logRows??0,paging=part==='log'&&fit>=4;
 const logPages=paging?Math.max(1,Math.ceil(log.length/fit)):1,lp=Math.min(logPage,logPages-1);
 const shown=part==='log'?(paging?log.slice(lp*fit,lp*fit+fit):log):showAll?log:log.slice(0,8);
 const careerPages=careerRows?Math.max(1,Math.ceil(career.length/careerRows)):1,cp=Math.min(careerPage,careerPages-1);
 const careerShown=careerRows?career.slice(cp*careerRows,cp*careerRows+careerRows):career;
 const date=(d:string)=>new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
 const roleText=(r:(typeof log)[number])=>r.role==='started'?t('Started'):r.role==='sub'?t('Came on {m}′',{m:String(r.onMinute??'')}):r.role==='unused'?t('Unused substitute'):t('On the bench');
 const tag=(id:number)=>{const e=person.entries.find(x=>x.tournament===id);return e?t(competitionLabel(e)):''};
 return <>
  {part!=='log'&&(now.length>0||youth.length>0)&&<section className="pc-block"><h2>{t('This season by competition')}</h2>
   <div className="pc-scroll"><table className="pc-table"><thead><tr><th scope="col">{t('Competition')}</th>{COLS.map(([k,l])=><th scope="col" key={k}>{t(l)}</th>)}</tr></thead>
    <tbody>{now.map(e=><StatsRow key={e.tournament} label={<CompetitionLink tournament={e.tournament}>{t(competitionLabel(e))}</CompetitionLink>} sub={e.shirtNumber!==null?`#${e.shirtNumber}`:undefined} stats={e.stats}/>)}
     {now.length>1&&<StatsRow label={t('All competitions')} stats={total} strong/>}
     {youth.map(e=><StatsRow key={e.tournament} label={<a className="gm-link gm-competition-link" href={youthHref}>{t('U-21 League')}</a>} sub={[teamName(e.team),e.shirtNumber!==null?`#${e.shirtNumber}`:null,now.length?t('not in the total'):null].filter(Boolean).join(' · ')} stats={e.stats}/>)}</tbody></table></div>
   {leagueRow>=0&&<p className="pc-note">{t('Assists in {league} are read from the official highlights (the league does not record them); cup assists are not known.',{league:t(competitionLabel(sections.now[leagueRow]))})}</p>}
   {minutesGap&&<p className="pc-note">{t('Minutes are the league’s official figures ({o}′); the match log adds up to {l}′. The official count can differ, for example a player sent off may be counted for the whole match.',{o:officialMin!,l:logMin!})}</p>}
  </section>}
  {part!=='log'&&<section className="pc-block pc-careerblock"><h2>{t('Other seasons and clubs')}<Pager page={cp} pages={careerPages} onPage={setCareerPage} label={t('Other seasons and clubs')}/></h2>
   {career.length?<div className="pc-scroll"><table className="pc-table"><thead><tr><th scope="col">{t('Season')} · {t('Club')}</th>{COLS.map(([k,l])=><th scope="col" key={k}>{t(l)}</th>)}</tr></thead>
    <tbody>{careerShown.map(c=><StatsRow key={`${c.seasonLabel}|${c.team}|${c.youth?'U21':''}`} label={<>{c.seasonLabel} · <TeamLink name={c.team} season={c.seasonLabel}>{teamName(c.team)}</TeamLink>{c.youth?' U-21':''}</>} sub={c.entries.map(e=>t(competitionLabel(e))).join(' · ')} stats={c.stats}/>)}</tbody></table></div>
   :<p className="pc-note">{t('No other season or club in the official data.')}</p>}
  </section>}
  {part!=='tables'&&<section className="pc-block pc-logblock"><h2>{t('Match log')} · {seasonLabel}{part==='log'&&log.length>0&&<small>{t('{n} matches',{n:log.length})} · {t('From official team sheets and match reports.')}</small>}{part==='log'&&<Pager page={lp} pages={logPages} onPage={setLogPage} label={t('Match log')}/>}</h2>
   {log.length?<><div className="pc-scroll" data-scroll={part==='log'&&!paging||undefined} ref={part==='log'?logRef:undefined}><table className="pc-table pc-log"><thead><tr><th scope="col">{t('Date')}</th><th scope="col">{t('Opponent')}</th><th scope="col">{t('Result')}</th><th scope="col">{t('Role')}</th><th scope="col">{t('Min')}</th><th scope="col">{t('Goals')}</th><th scope="col">{t('YC')}</th></tr></thead>
    <tbody>{shown.map(r=><tr key={r.id}><td>{date(r.date)}<small>{tag(r.tournament)}</small></td><td><TeamLink name={r.opponent}>{teamName(r.opponent)}</TeamLink><small>{t(r.venue==='home'?'Home':'Away')}</small></td>
     <td><MatchLink fixtureKey={fixtureKeyOf(r.id)} className="pc-score-link" title={t('Match report')}><span className="pc-score" data-result={r.goalsFor>r.goalsAgainst?'W':r.goalsFor<r.goalsAgainst?'L':'D'}>{r.goalsFor}–{r.goalsAgainst}</span></MatchLink></td>
     <td><span className="pc-role" data-role={r.role}><i aria-hidden/>{roleText(r)}</span></td><td className="pc-min" data-zero={r.minutes===0||undefined}>{r.minutes!=null?<>{r.minutes}′<i aria-hidden><s style={{width:`${Math.min(100,r.minutes/90*100)}%`}}/></i></>:'—'}</td><td data-zero={r.goals===0||undefined}>{r.goals?<>⚽ {r.goals}</>:cell(r.goals)}</td><td data-zero={r.yellow===0||undefined}>{cell(r.yellow)}</td></tr>)}</tbody></table></div>
    {part!=='log'&&log.length>8&&<button className="pc-more" onClick={()=>setShowAll(v=>!v)}>{showAll?t('Show fewer'):t('Show all {n} matches',{n:log.length})}</button>}
    {part!=='log'&&<p className="pc-note">{t('From official team sheets and match reports.')}</p>}</>
   :<p className="pc-note">{t('No official team sheet lists this player for {club} this season.',{club:teamName(club)})}</p>}
  </section>}
 </>;
}

/**
 * The club's results with this player in the starting XI and without (bench, came on, not in the squad), from the
 * official results and team sheets of this season, all competitions. Facts only — no claim of cause.
 */
export function PlayerTeamSplit({club,state}:{club:string;state:ReturnType<typeof usePerson>}){
 const {t}=useI18n();
 const {seasonLabel,lineups}=seasonData();
 const person=state.person;
 if(!person)return null;
 const log=matchLog(person,seasonLabel,club,lineups);
 const games=allMatches().filter(m=>m.eventStatus==='FINISHED'&&m.date&&(m.home===club||m.away===club)&&m.homeScore!=null&&m.awayScore!=null);
 if(games.length<3)return null;
 const started=new Set(log.filter(r=>r.role==='started').map(r=>`${r.date}|${r.opponent}`));
 const split=(on:boolean)=>{const list=games.filter(m=>started.has(`${m.date}|${m.home===club?m.away:m.home}`)===on);
  const f=list.map(m=>m.home===club?m.homeScore!:m.awayScore!),a=list.map(m=>m.home===club?m.awayScore!:m.homeScore!);
  const w=f.filter((x,i)=>x>a[i]).length,d=f.filter((x,i)=>x===a[i]).length,l=list.length-w-d;
  return {n:list.length,w,d,l,pts:list.length?((3*w+d)/list.length):null,gf:list.length?f.reduce((s,x)=>s+x,0)/list.length:null,ga:list.length?a.reduce((s,x)=>s+x,0)/list.length:null}};
 const rows=[[t('In the starting XI'),split(true)],[t('Not in the starting XI'),split(false)]] as const;
 const fmt=(v:number|null)=>v==null?'—':v.toFixed(1);
 return <section className="pc-block pc-split"><h2>{t('Team results with him')}<small>{t('{n} matches · all competitions',{n:games.length})}</small></h2>
  <table className="pc-table"><thead><tr><th scope="col"></th><th scope="col">{t('Matches played')}</th><th scope="col">{t('W-D-L')}</th><th scope="col">{t('Pts per match')}</th><th scope="col">{t('Scored per match')}</th><th scope="col">{t('Conceded per match')}</th></tr></thead>
   <tbody>{rows.map(([label,s])=><tr key={label}><th scope="row">{label}</th><td>{s.n}</td><td>{s.n?`${s.w}-${s.d}-${s.l}`:'—'}</td><td>{fmt(s.pts)}</td><td>{fmt(s.gf)}</td><td>{fmt(s.ga)}</td></tr>)}</tbody></table>
 </section>;
}
