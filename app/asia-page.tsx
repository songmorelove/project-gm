"use client";
/**
 * Thai clubs in Asia (owner, 22 Nov 2026: "เพิ่ม รายการ asia ที่ทีมไทยไปแข่ง … พวก acl"): ACL Elite and ACL Two (AFC) and
 * the Shopee Cup (AFF) for this season's Thai clubs. Everything comes from the published file (scripts/asia-sync):
 * the sources' own fixtures, results, scorers and group tables. Thai clubs link to their Thai League team page.
 */
import {useEffect,useMemo,useState} from 'react';
import {CalendarDays,ExternalLink,Globe2,ListOrdered} from 'lucide-react';
import {useI18n} from './i18n';
import {ClubCrest} from './club-crest';
import {ScrollRow} from './scroll-row';
import {displayLocale} from '@/application/display-locale.mjs';
import {teamTarget} from '@/application/app-links';
import {type AsiaCompetition,type AsiaData,type AsiaMatch,type AsiaTeam,clubMatches,clubRow,finalScore,isPlayed,isThaiMatch,outcome,results,thaiClubs,upcoming} from '@/application/asia';
import {loadAsia} from './asia-data';
import './asia-page.css';

let loaded:AsiaData|null=null;
/** Full names for the headings (the shared translation of "AFC Champions League Elite" means "to the …", for the
 *  league tables' qualification lines). */
const FULL:{[id:string]:{en:string;th:string}}={
 'acl-elite':{en:'AFC Champions League Elite',th:'เอเอฟซี แชมเปี้ยนส์ลีก อีลิท'},
 'acl-two':{en:'AFC Champions League Two',th:'เอเอฟซี แชมเปี้ยนส์ลีก ทู'},
 'shopee-cup':{en:'Shopee Cup (ASEAN Club Championship)',th:'Shopee Cup (ชิงแชมป์สโมสรอาเซียน)'},
};
const bangkokDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
type View={tab:string|null;all:boolean};
function readView():View{const q=new URLSearchParams(typeof location==='undefined'?'':location.search);return {tab:q.get('tab'),all:q.get('show')==='all'}}
function hrefOf(v:View){const q=new URLSearchParams();if(v.tab)q.set('tab',v.tab);if(v.all)q.set('show','all');const s=q.toString();return '/asia'+(s?'?'+s:'')}

/** "East" → "โซนตะวันออก", "Group F" → "กลุ่ม F"; stage names the same way. */
export function useAsiaLabels(){
 const {t}=useI18n();
 const group=(g:string|null)=>!g?'':/^group\s+(\S+)/i.test(g)?t('Group {g}',{g:g.replace(/^group\s+/i,'')}):g==='East'?t('East region'):g==='West'?t('West region'):g;
 const stage=(s:string|null)=>!s?'':/league stage/i.test(s)?t('League stage'):/group stage/i.test(s)?t('Group stage'):/qualif|preliminary/i.test(s)?t('Qualifying'):s;
 return {group,stage};
}

export function AsiaPage(){
 const {t,teamName}=useI18n();
 const [data,setData]=useState<AsiaData|null>(loaded);
 const [failed,setFailed]=useState(false);
 const [view,setView]=useState<View>({tab:null,all:false});
 useEffect(()=>{if(!loaded)loadAsia().then(d=>{loaded=d;setData(d)},()=>setFailed(true))},[]);
 useEffect(()=>{const read=()=>setView(readView());read();addEventListener('popstate',read);addEventListener('gm-navigation',read);
  return()=>{removeEventListener('popstate',read);removeEventListener('gm-navigation',read)}},[]);
 const go=(v:Partial<View>)=>{const next={...view,...v};history.replaceState(null,'',hrefOf(next));setView(next)};
 const today=bangkokDay();
 const clubs=useMemo(()=>data?thaiClubs(data):[],[data]);
 const next=useMemo(()=>data?upcoming(data.competitions.flatMap(c=>c.matches.filter(isThaiMatch)),today).slice(0,6):[],[data,today]);

 if(failed)return <section className="as"><div className="as-empty" role="alert">{t('Couldn’t load the competition data. Try again in a moment.')}</div></section>;
 if(!data)return <section className="as"><div className="as-loading" role="status" aria-busy="true">{t('Loading…')}</div></section>;

 const comp=data.competitions.find(c=>c.id===view.tab)??data.competitions[0];
 const updated=new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(new Date(data.generatedAt));
 return <section className="as" aria-labelledby="as-title">
  <header className="as-head">
   <div>
    <p className="as-kicker"><Globe2 size={14} aria-hidden/>{t('Asian club competitions {season}',{season:data.season})}</p>
    <h1 id="as-title">{t('Thai clubs in Asia')}</h1>
    <p className="as-sub">{data.competitions.map(c=>c.short).join(' · ')}{' · '}{t('Data from the AFC and AFF competition sites · updated {t}',{t:updated})}</p>
   </div>
  </header>

  {next.length>0&&<div className="as-next-wrap">
   <h2 className="as-h2"><CalendarDays size={16} aria-hidden/>{t('Next matches')}</h2>
   <ScrollRow className="as-next" label={t('Next matches')}>{next.map(m=><NextCard key={m.id} m={m} comp={data.competitions.find(c=>c.id===m.competition)!}/>)}</ScrollRow>
  </div>}

  <ul className="as-clubs" aria-label={t('Thai clubs')}>{clubs.map(({club,competitions})=>{
   const ms=clubMatches(data,club),form=results(ms).slice(0,5).reverse(),nx=upcoming(ms,today)[0];
   return <li key={club} className="as-club">
    <a className="as-club-name" href={teamTarget(club)}><ClubCrest name={club}/><strong>{teamName(club)}</strong></a>
    <ul className="as-club-comps">{competitions.map(c=>{const r=clubRow(c,club);return <li key={c.id}>
     <button type="button" className="as-comp-chip" onClick={()=>go({tab:c.id})}>{c.short}</button>
     {r?<span>{t('{rank} of {n}',{rank:r.row.rank,n:r.table.rows.length})} · {t('{n} pts',{n:r.row.points})}</span>:<span>—</span>}</li>})}</ul>
    <div className="as-form" aria-label={t('Last {n} results in Asia',{n:form.length})}>{form.map(m=>{const o=outcome(m,club);return <span key={m.id} data-o={o} title={`${teamName(m.home.club??m.home.name)} ${finalScore(m)?.join('–')} ${teamName(m.away.club??m.away.name)}`}>{o?t(o==='W'?'W':o==='D'?'D':'L'):'·'}</span>})}</div>
    {nx&&<p className="as-club-next">{t('Next')}: {fmtDay(nx.date)} · {teamName(nx.home.club===club?(nx.away.club??nx.away.name):(nx.home.club??nx.home.name))} ({nx.home.club===club?t('home'):t('away')})</p>}
   </li>})}</ul>

  <nav className="as-tabs" aria-label={t('Competitions')}>{data.competitions.map(c=><button key={c.id} type="button" aria-pressed={comp.id===c.id} onClick={()=>go({tab:c.id})}>{c.short}</button>)}</nav>
  <CompetitionView c={comp} all={view.all} today={today} onAll={all=>go({all})}/>

  <p className="as-foot">{t('Fixtures, results, scorers and tables as the AFC (ACL Elite, ACL Two) and the AFF (Shopee Cup) publish them. Kick-off times are Thailand time.')}</p>
 </section>;
}

const fmtDay=(d:string|null,o:Intl.DateTimeFormatOptions={weekday:'short',day:'numeric',month:'short'})=>d?new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):'—';

function TeamName({team,mark}:{team:AsiaTeam;mark?:'win'|'lose'}){
 const {teamName}=useI18n();
 if(team.club)return <a className="as-team as-team-th" href={teamTarget(team.club)} data-mark={mark}><ClubCrest name={team.club}/><span>{teamName(team.club)}</span></a>;
 return <span className="as-team" data-mark={mark}>{team.country&&<span className="as-cc" aria-hidden>{team.country}</span>}<span>{teamName(team.name)}</span></span>;
}

function NextCard({m,comp}:{m:AsiaMatch;comp:AsiaCompetition}){
 const {t}=useI18n();const {group}=useAsiaLabels();
 return <article className="as-nc">
  <p className="as-nc-meta"><b>{comp.short}</b>{m.group&&<span>{group(m.group)}</span>}</p>
  <p className="as-nc-when">{fmtDay(m.date)}{m.time&&<> · {m.time}</>}</p>
  <div className="as-nc-teams"><TeamName team={m.home}/><span className="as-vs">{t('vs')}</span><TeamName team={m.away}/></div>
  {m.venue&&<p className="as-nc-venue">{m.venue}</p>}
 </article>;
}

function MatchRow({m}:{m:AsiaMatch}){
 const {t}=useI18n();
 const played=isPlayed(m),s=finalScore(m);
 const win=played&&s?(s[0]!==s[1]?(s[0]>s[1]?'home':'away'):m.penalties&&m.penalties[0]!==m.penalties[1]?(m.penalties[0]>m.penalties[1]?'home':'away'):null):null;
 const mark=(side:'home'|'away')=>win?win===side?'win':'lose':undefined;
 const goals=(side:'home'|'away')=>m.goals.filter(g=>g.side===side);
 return <li className="as-m" data-thai={isThaiMatch(m)||undefined} data-played={played||undefined}>
  <span className="as-m-meta">{fmtDay(m.date,{day:'numeric',month:'short'})}{m.time&&<> · {m.time}</>}{m.leg&&<> · {m.leg}</>}</span>
  <span className="as-m-home"><TeamName team={m.home} mark={mark('home')}/></span>
  <span className="as-m-score" aria-label={played&&s?`${s[0]}–${s[1]}`:t('To be played')}>{played&&s?<>{s[0]}<i>–</i>{s[1]}</>:<em>{t('vs')}</em>}
   {m.extraTime&&<small>{t('after extra time')}</small>}
   {m.penalties&&<small>{t('pens {a}–{b}',{a:m.penalties[0],b:m.penalties[1]})}</small>}
   {m.aggregate&&<small>{t('agg. {a}–{b}',{a:m.aggregate[0],b:m.aggregate[1]})}</small>}</span>
  <span className="as-m-away"><TeamName team={m.away} mark={mark('away')}/></span>
  {played&&m.goals.length>0&&<span className="as-m-goals">
   <span>{goals('home').map((g,i)=><Goal key={i} g={g}/>)}</span><span>{goals('away').map((g,i)=><Goal key={i} g={g}/>)}</span></span>}
 </li>;
}
function Goal({g}:{g:AsiaMatch['goals'][number]}){
 const {t,personName}=useI18n();
 return <span className="as-goal">{personName(g.player??'')} {g.minute}{g.penalty&&<> ({t('pen.')})</>}{g.ownGoal&&<> ({t('o.g.')})</>}</span>;
}

function CompetitionView({c,all,today,onAll}:{c:AsiaCompetition;all:boolean;today:string;onAll:(all:boolean)=>void}){
 const {t,locale}=useI18n();const {group,stage}=useAsiaLabels();
 const list=c.matches.filter(m=>all||isThaiMatch(m));
 const past=results(list),ahead=upcoming(list,today),gap=list.filter(m=>!isPlayed(m)&&(m.date??'')<today);
 return <div className="as-comp">
  <div className="as-comp-head">
   <div><h2 className="as-h2">{FULL[c.id]?.[locale==='th'?'th':'en']??c.name}</h2>
    <p className="as-sub">{[...new Set(c.tables.map(x=>stage(x.stage)))].map(st=>`${st} · ${c.tables.filter(x=>stage(x.stage)===st).map(x=>group(x.group)).join(', ')}`).join(' · ')}{c.stale&&<> · <b className="as-stale">{t('Latest update failed: showing the last good copy')}</b></>}</p></div>
   <a className="as-site" href={c.page} target="_blank" rel="noopener noreferrer">{c.organiser==='AFF'?t('Competition site (AFF)'):t('Competition site (AFC)')}<ExternalLink size={13} aria-hidden/></a>
  </div>

  {c.tables.map(tb=><div key={`${tb.stage}|${tb.group}`} className="as-table-wrap">
   <h3 className="as-h3"><ListOrdered size={15} aria-hidden/>{group(tb.group)}</h3>
   <div className="as-scroll"><table className="as-table">
    <thead><tr><th scope="col">#</th><th scope="col">{t('Team')}</th><th scope="col" title={t('Played')}>{t('P')}</th><th scope="col" className="as-mid">{t('W')}</th><th scope="col" className="as-mid">{t('D')}</th><th scope="col" className="as-mid">{t('L')}</th>
     <th scope="col" className="as-wide">{t('GF')}</th><th scope="col" className="as-wide">{t('GA')}</th><th scope="col">{t('GD')}</th><th scope="col">{t('Pts')}</th></tr></thead>
    <tbody>{tb.rows.map(r=><tr key={r.team.id??r.team.name} data-thai={r.team.club?'':undefined}>
     <td>{r.rank}</td><td><TeamName team={r.team}/></td><td>{r.played}</td><td className="as-mid">{r.won}</td><td className="as-mid">{r.drawn}</td><td className="as-mid">{r.lost}</td>
     <td className="as-wide">{r.goalsFor}</td><td className="as-wide">{r.goalsAgainst}</td><td>{r.goalsFor-r.goalsAgainst>0?'+':''}{r.goalsFor-r.goalsAgainst}</td><td><b>{r.points}</b></td></tr>)}</tbody>
   </table></div>
  </div>)}

  <div className="as-filter" role="group" aria-label={t('Matches to show')}>
   <button type="button" aria-pressed={!all} onClick={()=>onAll(false)}>{t('Thai clubs only')}</button>
   <button type="button" aria-pressed={all} onClick={()=>onAll(true)}>{t('Every match in the group')}</button>
  </div>
  {ahead.length>0&&<><h3 className="as-h3">{t('Fixtures')}</h3><ol className="as-ms">{ahead.map(m=><MatchRow key={m.id} m={m}/>)}</ol></>}
  {gap.length>0&&<><h3 className="as-h3">{t('Result not in yet')}</h3><ol className="as-ms">{gap.map(m=><MatchRow key={m.id} m={m}/>)}</ol></>}
  {past.length>0&&<><h3 className="as-h3">{t('Results')}</h3><ol className="as-ms">{past.map(m=><MatchRow key={m.id} m={m}/>)}</ol></>}
  {!list.length&&<p className="as-empty">{t('No matches yet.')}</p>}
  {c.organiser==='AFF'&&<p className="as-note">{t('The Shopee Cup site publishes scorers on each match page, not in its match list: open the competition site for them.')}</p>}
 </div>;
}
