"use client";
/**
 * Coaches (owner, 3 Nov 2026: "โค้ชผมขอ tab ขึ้นมาเลย"): the Coaches tab — the head coaches of a league ranked by
 * points per league match in their current spell, the changes of coach this season and a search over every coach —
 * and a page per coach (/coaches?coach=…): current spell, recent matches with the coach on the other bench, career,
 * meetings with the viewer's own coach, formations, substitutions and the players who followed him. Also the small
 * pieces shown on other pages (team page, opposition report, transfers). Official starting lists only; names in their
 * official (English) spelling; unknown stays "—".
 *
 * 4 Nov 2026 (owner: "สถิติกับการค้นหาต้องดีกว่านี้"): a search over coach and club names (Thai or English) with the
 * coach's club, league and record in each result; League 3 by zone; leader tiles; a table sortable by any column with
 * a fair ranking minimum; before → after for each change of coach; and on a coach's page splits, the table halves,
 * the impact of his arrival and every result of the spell at a glance.
 */
import {useEffect,useId,useMemo,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import {ArrowRight,ClipboardList,Search,Star,SlidersHorizontal,X} from 'lucide-react';
import {loadCoachIndex,coachGames,allSpells,coachSpells,currentSpell,careerRows,leagueCoachTable,sharedRank,seasonChanges,headToHead,formationCounts,subHabits,record,coachDisplay,coachInitials,clubSpells,sameClub,
 rankMinimum,sortCoachTable,coachLeaders,clubScope,searchCoaches,splits,vsTableHalves,spellImpact,ASCENDING_SORTS,
 coachSummaries,findCoaches,emptyFinder,FINDER_ATTACK,FINDER_DEFENCE,type CoachSummary,type FinderFilters,type FinderSort,
 type CoachIndexFile,type CoachGame,type Spell,type OneOff,type Record_,type CoachSort,type CoachTableRow,type CoachLeader,type CoachHit} from '@/application/coaches';
import {coachSlug,coachTarget,withSeason} from '@/application/app-links';
import {competitionById,competitionShort,leagueOf,seasonData,seasonLoadState,teamThai} from '@/application/football-store';
import {zonesOf,zoneOfClub,zoneShort} from '@/application/league-zones';
import type {PublicDataset} from '@/application/public-dataset';
import {navigate} from './nav-trail';
import {usePublicFootballContext} from './public-football-context';
import {TeamLink,MatchLink,CompetitionLink,PlayerLink,CoachLink,fixtureKeyOf,squadFor,useLinkHref} from './app-links';
import {ClubCrest} from './club-crest';
import {useI18n} from './i18n';
import {displayLocale} from '../application/display-locale.mjs';
import './coaches-page.css';

export type Coaches={file:CoachIndexFile;games:CoachGame[];spells:Spell[];oneOffs:OneOff[];bySlug:Map<string,string>};
let store:{status:'idle'|'loading'|'ready'|'failed';data:Coaches|null}={status:'idle',data:null};
const listeners=new Set<()=>void>();
function start(){
 if(store.status!=='idle')return;
 store={status:'loading',data:null};
 loadCoachIndex().then(file=>{
  if(!file)store={status:'failed',data:null};
  else{const games=coachGames(file),{spells,oneOffs}=allSpells(games);store={status:'ready',data:{file,games,spells,oneOffs,bySlug:new Map([...Object.entries(file.spellings??{}).flatMap(([n,all])=>all.map(a=>[coachSlug(a),n] as [string,string])),...file.names.map(n=>[coachSlug(n),n] as [string,string])])}};}
  listeners.forEach(fn=>fn());
 });
}
const idle={status:'idle' as const,data:null};
/** The coach index, loaded once per tab (about 50 kB compressed). */
export function useCoaches(){
 return useSyncExternalStore(fn=>{listeners.add(fn);start();return()=>{listeners.delete(fn);};},()=>store,()=>idle);
}

const onAddress=(fn:()=>void)=>{addEventListener('popstate',fn);addEventListener('gm-navigation',fn);return()=>{removeEventListener('popstate',fn);removeEventListener('gm-navigation',fn);};};
const day=(d:string,o:Intl.DateTimeFormatOptions={day:'numeric',month:'short',year:'numeric'})=>new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const ppgText=(r:Record_)=>r.ppg===null?'—':r.ppg.toFixed(2);
const wdl=(r:Record_)=>`${r.w}-${r.d}-${r.l}`;
const leagueLabel=(kind:string)=>kind==='cup'?'Cups':`Thai League ${kind.slice(1)}`;

function Res({r}:{r:'W'|'D'|'L'}){const {t}=useI18n();return <i className="co-res" data-result={r}>{t(r)}</i>;}
/** A score: the match report when the match is in the loaded season, else plain. */
function Score({g}:{g:CoachGame}){
 const key=g.season===seasonData().seasonLabel?fixtureKeyOf(g.id):null;
 return <MatchLink fixtureKey={key} className="co-score"><b>{g.gf}–{g.ga}</b></MatchLink>;
}
function Comp({g}:{g:CoachGame}){
 const {t}=useI18n();const d=competitionById(g.tournament);
 const label=d?t(competitionShort(d)):t(leagueLabel(g.kind));
 return g.season===seasonData().seasonLabel?<CompetitionLink tournament={g.tournament}>{label}</CompetitionLink>:<>{label}</>;
}

export function CoachesRoute(){
 const context=usePublicFootballContext();
 const {t}=useI18n();
 const slug=useSyncExternalStore<string|null|undefined>(onAddress,()=>new URLSearchParams(window.location.search).get('coach'),()=>undefined);
 const view=useSyncExternalStore<string|null>(onAddress,()=>new URLSearchParams(window.location.search).get('view'),()=>null);
 const coaches=useCoaches();
 const season=context?.selection.season??seasonData().seasonLabel;
 const loading=<section className="co-page"><div className="co-state" role="status" aria-busy="true">{t('Loading coaches…')}</div></section>;
 if(slug===undefined||(context&&!context.ready)||coaches.status==='idle'||coaches.status==='loading')return loading;
 if(seasonData().seasonLabel!==season||seasonLoadState()==='pending')return loading;
 if(!coaches.data)return <section className="co-page"><div className="co-state" role="status"><h1>{t('Coaches')}</h1><p>{t('The coach list could not be loaded. Reload the page to try again.')}</p></div></section>;
 const club=context?.selection.club?.name??null;
 if(slug){
  const name=coaches.data.bySlug.get(slug);
  return name?<CoachProfile key={name} name={name} data={coaches.data} club={club}/>:<section className="co-page"><div className="co-state" role="status"><h1>{t('Coach not found')}</h1><p>{t('No official starting list names this coach.')}</p><a href={context?.href('/coaches')??'/coaches'}>{t('All coaches')}</a></div></section>;
 }
 return view==='find'?<CoachFinder data={coaches.data} season={season}/>:<CoachList data={coaches.data} club={club} season={season}/>;
}
/** The two ways into the coaches: the league tables of coaches, and the search for a coach to hire. */
function CoachViews({view}:{view:'list'|'find'}){
 const {t}=useI18n();
 const list=useLinkHref('/coaches'),find=useLinkHref('/coaches?view=find');
 return <nav className="co-views" aria-label={t('Coaches')}><a href={list} aria-current={view==='list'?'page':undefined}>{t('Coaches by league')}</a><a href={find} aria-current={view==='find'?'page':undefined}><Search size={14} aria-hidden/>{t('Find a coach to hire')}</a></nav>;
}

const readParam=(k:string)=>typeof window==='undefined'?null:new URLSearchParams(window.location.search).get(k);
/** The list's league and zone live in the address, so Back from a coach's page returns to the same view. */
function setParams(next:Record<string,string|null>){
 const u=new URL(window.location.href);
 for(const [k,v] of Object.entries(next)){if(v===null)u.searchParams.delete(k);else u.searchParams.set(k,v);}
 if(u.href!==window.location.href)window.history.replaceState(window.history.state,'',u);
}
const pct=(r:Record_)=>r.n?`${Math.round(r.w/r.n*100)}%`:'—';
const perMatch=(goals:number,n:number)=>n?(goals/n).toFixed(2):'—';
/** A club's place in its table now (League 3: in its zone) and the size of that table, from the official standings. */
function placeIn(d:PublicDataset|null,club:string):{rank:number;size:number}|null{
 if(!d)return null;
 const s=d.standings.find(x=>x.team&&sameClub(x.team,club));
 if(!s||s.rank===null)return null;
 return {rank:s.rank,size:d.standings.filter(x=>x.team&&x.group===s.group).length};
}
/** "Thai League 3 · Northeast" for a spell's latest league match (or the league and season when not loaded). */
function useSpellLeague(){
 const {t,locale}=useI18n();
 return (s:Spell|null)=>{
  if(!s)return null;
  const g=[...s.games].reverse().find(x=>x.kind!=='cup');if(!g)return t('Cups');
  const d=g.season===seasonData().seasonLabel?competitionById(g.tournament):null;
  if(!d)return `${t(leagueLabel(g.kind))} ${g.season}`;
  const zone=zoneOfClub(d,s.club);
  return t(competitionShort(d))+(zone?` · ${zoneShort(zone,locale)}`:'');
 };
}

/** Search over coach names and club names (Thai or English): a list under the box, keyboard and mouse. */
function CoachSearch({data}:{data:Coaches}){
 const {t,teamName}=useI18n();
 const context=usePublicFootballContext();
 const leagueOfSpell=useSpellLeague();
 const id=useId();
 const [query,setQuery]=useState('');
 const [open,setOpen]=useState(false);
 const [active,setActive]=useState(-1);
 const box=useRef<HTMLDivElement>(null);
 const newest=useMemo(()=>[...data.file.competitions].map(c=>c.season).sort().pop()??seasonData().seasonLabel,[data]);
 const hits=useMemo(()=>searchCoaches(data.file.names,data.spells,query,c=>[teamThai(c)],newest),[data,query,newest]);
 const shown=hits.slice(0,8);
 const q=query.trim();
 const hrefOf=(n:string)=>withSeason(context?.href(coachTarget(n))??coachTarget(n));
 const findHref=useLinkHref(`/coaches?view=find&q=${encodeURIComponent(query.trim())}`);
 useEffect(()=>{setActive(-1)},[query]);
 const go=(h:CoachHit)=>{setOpen(false);navigate(hrefOf(h.coach));};
 const onKey=(e:React.KeyboardEvent<HTMLInputElement>)=>{
  if(e.key==='Escape'){setOpen(false);return;}
  if(!shown.length)return;
  if(e.key==='ArrowDown'){e.preventDefault();setOpen(true);setActive(a=>(a+1)%shown.length);}
  else if(e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(a=>(a-1+shown.length)%shown.length);}
  else if(e.key==='Enter'&&open){e.preventDefault();go(shown[Math.max(0,active)]);}
 };
 const expanded=open&&q.length>=2;
 return <div className="co-searchbox" ref={box} onBlur={e=>{if(!box.current?.contains(e.relatedTarget as Node|null))setOpen(false)}}>
  <label className="co-search"><Search size={16} aria-hidden/>
   <input role="combobox" aria-expanded={expanded} aria-controls={id+'-list'} aria-autocomplete="list" aria-activedescendant={expanded&&shown.length&&active>=0?`${id}-o${active}`:undefined}
    value={query} onChange={e=>{setQuery(e.target.value);setOpen(true);}} onFocus={()=>setOpen(true)} onKeyDown={onKey}
    placeholder={t('Coach or club name')} aria-label={t('Find a coach by name or club')}/></label>
  {expanded&&<div className="co-drop">
   <p className="co-drop-head" aria-live="polite">{hits.length?t('{n} coaches found',{n:hits.length})+(hits.length>shown.length?` · ${t('first {n} shown',{n:shown.length})}`:''):t('No coach or club with that name in the official starting lists.')}</p>
   {shown.length>0&&<ul id={id+'-list'} role="listbox" aria-label={t('Coaches found')}>{shown.map((h,i)=>{
    const s=h.latest,rec=s?record(s.games.filter(g=>g.kind!=='cup')):null;
    return <li key={h.coach} id={`${id}-o${i}`} role="option" aria-selected={i===active} onMouseEnter={()=>setActive(i)}>
     <a href={hrefOf(h.coach)} onClick={()=>setOpen(false)} tabIndex={-1}>
      <span className="co-drop-av" aria-hidden>{coachInitials(h.coach)}</span>
      <span className="co-drop-main"><b>{coachDisplay(h.coach)}</b>
       <small>{s?<><span className="co-club"><ClubCrest name={s.club}/>{teamName(s.club)}</span>{leagueOfSpell(s)&&<> · {leagueOfSpell(s)}</>}</>:'—'}
        {h.club&&s&&!sameClub(h.club,s.club)&&<> · {t('formerly at {club}',{club:teamName(h.club)})}</>}</small></span>
      <span className="co-drop-side">{h.current?<em className="co-now">{t('In charge')}</em>:<em className="co-past">{s?t('Former · until {d}',{d:day(s.to,{month:'short',year:'numeric'})}):t('Former')}</em>}
       {rec&&<small>{t('{n} matches',{n:rec.n})} · {wdl(rec)} · {ppgText(rec)}</small>}</span>
     </a></li>;})}</ul>}
   {hits.length>shown.length&&<a className="co-drop-all" href={findHref} onClick={()=>setOpen(false)}>{t('See all in Find a coach')} →</a>}
  </div>}
 </div>;
}

function LeaderTile({label,leader,value,sub,date=false}:{label:string;leader:CoachLeader|null;value:(l:CoachLeader)=>ReactNode;sub:(l:CoachLeader)=>ReactNode;date?:boolean}){
 const {teamName}=useI18n();
 return <div className="co-leader" data-date={date||undefined}><small>{label}</small>
  {leader?<><div className="co-leader-who"><CoachLink name={leader.row.coach} className="co-strong"/><span className="co-club"><ClubCrest name={leader.row.club}/>{teamName(leader.row.club)}</span></div>
   <strong>{value(leader)}</strong><span>{sub(leader)}</span></>:<strong>—</strong>}
 </div>;
}
function Form({games}:{games:CoachGame[]}){
 const {t,teamName}=useI18n();
 return <span className="co-form">{games.map(g=><i key={g.id+(g.home?'h':'a')} className="co-res" data-result={g.result} title={`${day(g.date,{day:'numeric',month:'short'})} · ${g.home?t('Home'):t('Away')} ${teamName(g.opponent)} ${g.gf}–${g.ga}`}>{t(g.result)}</i>)}</span>;
}
const SORT_COLS:[CoachSort|null,string,string?][]=[[null,'#','co-n'],[null,'Coach'],[null,'Club'],['position','Table position','co-n'],['since','First match'],['n','P','co-n'],['wdl','W-D-L','co-n'],['winPct','Win %','co-n'],
 ['gfPm','Scored per match','co-n'],['gaPm','Conceded per match','co-n'],['cleanSheets','Clean sheets','co-n'],[null,'Last 5'],['ppg','Pts per match','co-n']];

function CoachList({data,club,season}:{data:Coaches;club:string|null;season:string}){
 const {t,teamName,locale}=useI18n();
 const leagues=data.file.competitions.filter(c=>c.season===season&&c.kind!=='cup').sort((a,b)=>a.kind.localeCompare(b.kind));
 const own=club?leagueOf(club)?.tournament??null:null;
 const [pick,setPick]=useState<number|null>(()=>{const v=Number(readParam('league'));return leagues.some(l=>l.tournament===v)?v:null});
 const tournament=pick??(leagues.some(l=>l.tournament===own)?own:leagues[0]?.tournament??null);
 const dataset=tournament!==null?competitionById(tournament):null;
 const zones=zonesOf(dataset);
 const [zonePick,setZonePick]=useState<string|null>(()=>readParam('zone'));
 const zone=zones.length>1?(zones.find(z=>z.id===zonePick)?.id??zoneOfClub(dataset,club)??zones[0].id):null;
 const scope=useMemo(()=>zone?clubScope(zones.find(z=>z.id===zone)?.teams):null,[zone,dataset]);// eslint-disable-line react-hooks/exhaustive-deps
 const min=useMemo(()=>tournament===null?3:rankMinimum(data.games,tournament,scope),[data,tournament,scope]);
 const rows=useMemo(()=>tournament===null?[]:leagueCoachTable(data.games,data.spells,tournament,min,scope).map(r=>({...r,position:placeIn(dataset,r.club)?.rank??null})),[data,tournament,min,scope,dataset]);
 const [sort,setSort]=useState<CoachSort>('ppg');
 const sorted=useMemo(()=>sortCoachTable(rows,sort,min),[rows,sort,min]);
 const leaders=useMemo(()=>coachLeaders(rows,min),[rows,min]);
 const changes=useMemo(()=>tournament===null?[]:seasonChanges(data.games,data.spells,tournament,scope),[data,tournament,scope]);
 const ranked=sorted.filter(r=>r.rank!==null),rest=sorted.filter(r=>r.rank===null);
 const label=(id:number)=>{const d=competitionById(id);return d?t(competitionShort(d)):String(id)};
 const scopeName=tournament===null?t('League'):label(tournament)+(zone?` · ${zoneShort(zone,locale)}`:'');
 const chooseLeague=(id:number)=>{setPick(id);setZonePick(null);setParams({league:String(id),zone:null});};
 const chooseZone=(z:string)=>{setZonePick(z);setParams({league:tournament!==null?String(tournament):null,zone:z});};
 const row=(r:CoachTableRow)=><tr key={r.club} aria-current={club&&sameClub(r.club,club)?'true':undefined}>
  <td className="co-n">{r.rank===null?'—':`${r.rank}${sharedRank(sorted,r.rank)?'=':''}`}</td>
  <td><CoachLink name={r.coach} className="co-strong"/></td>
  <td><span className="co-club"><ClubCrest name={r.club}/><TeamLink name={r.club}>{teamName(r.club)}</TeamLink></span></td>
  <td className="co-n" data-sorted={sort==='position'||undefined}>{r.position??'—'}</td>
  <td className="co-muted" data-sorted={sort==='since'||undefined}>{day(r.since)}</td>
  <td className="co-n" data-sorted={sort==='n'||undefined}>{r.record.n}</td>
  <td className="co-n" data-sorted={sort==='wdl'||undefined}>{wdl(r.record)}</td>
  <td className="co-n" data-sorted={sort==='winPct'||undefined}>{pct(r.record)}</td>
  <td className="co-n" data-sorted={sort==='gfPm'||undefined}>{perMatch(r.record.gf,r.record.n)}</td>
  <td className="co-n" data-sorted={sort==='gaPm'||undefined}>{perMatch(r.record.ga,r.record.n)}</td>
  <td className="co-n" data-sorted={sort==='cleanSheets'||undefined}>{r.cleanSheets}</td>
  <td><Form games={r.form}/></td>
  <td className="co-n co-strong" data-sorted={sort==='ppg'||undefined}>{ppgText(r.record)}</td></tr>;
 return <section className="co-page" aria-labelledby="co-title">
  <CoachViews view="list"/>
  <header className="co-head"><div><h1 id="co-title">{t('Coaches')}</h1><p>{t('Head coaches by points per league match this season, current spell')} · {season}</p></div>
   <CoachSearch data={data}/></header>
  <nav className="co-scope" aria-label={t('League')}>
   <div className="co-tabs" role="group" aria-label={t('League')}>{leagues.map(l=><button type="button" key={l.tournament} aria-pressed={l.tournament===tournament} onClick={()=>chooseLeague(l.tournament)}>{label(l.tournament)}</button>)}</div>
   {zones.length>1&&<div className="co-zones" role="group" aria-label={t('League zone')}>{zones.map(z=><button type="button" key={z.id} aria-pressed={z.id===zone} onClick={()=>chooseZone(z.id)}>{zoneShort(z.id,locale)}<small>{z.teams.length}</small></button>)}</div>}
  </nav>
  <section className="co-leaders" aria-label={t('Leaders · {scope}',{scope:scopeName})}>
   <LeaderTile label={t('Best points per league match')} leader={leaders.ppg} value={l=>l.value.toFixed(2)} sub={l=>`${t('{n} league matches',{n:l.row.record.n})} · ${wdl(l.row.record)}`}/>
   <LeaderTile label={t('Most goals scored per match')} leader={leaders.scored} value={l=>l.value.toFixed(2)} sub={l=>t('{g} goals in {n} matches',{g:l.row.record.gf,n:l.row.record.n})}/>
   <LeaderTile label={t('Fewest conceded per match')} leader={leaders.conceded} value={l=>l.value.toFixed(2)} sub={l=>t('{g} conceded in {n} matches',{g:l.row.record.ga,n:l.row.record.n})}/>
   <LeaderTile date label={t('Longest in charge')} leader={leaders.longest} value={l=>day(l.row.since,{day:'numeric',month:'short',year:'2-digit'})} sub={l=>t('{n} matches, all competitions',{n:l.row.spellGames})}/>
  </section>
  <article className="co-card co-table-card"><header><h2>{tournament!==null?<CompetitionLink tournament={tournament}>{scopeName}</CompetitionLink>:scopeName}</h2>
   <small>{t('League matches only, current spell with the club')} · {t('Ranked from {n} league matches',{n:min})} · {t('Click a column to sort')}</small></header>
   <div className="co-scroll"><table className="co-table co-sortable"><thead><tr>{SORT_COLS.map(([k,l,cls])=>{const on=k!==null&&sort===k;
    return <th key={l} className={cls} aria-sort={on?(ASCENDING_SORTS.has(k)?'ascending':'descending'):undefined}>{k===null?(l==='#'?'#':t(l)):<button type="button" aria-pressed={on} onClick={()=>setSort(k)}>{t(l)}{on&&<i aria-hidden>{ASCENDING_SORTS.has(k)?'▲':'▼'}</i>}</button>}</th>;})}</tr></thead>
    <tbody>{ranked.map(row)}{rest.length>0&&<tr className="co-sub"><th colSpan={SORT_COLS.length}>{t('Fewer than {n} league matches',{n:min})}</th></tr>}{rest.map(row)}</tbody></table></div>
  </article>
  <article className="co-card"><header><h2>{t('Changes of coach this season')}{changes.length>0&&<span className="co-count">{changes.length}</span>}</h2><small>{t('Date = first match with the new name on the sheet')} · {t('Points per league match before → after')}</small></header>
   {changes.length?<ul className="co-changes co-changes-grid">{changes.map(c=>{const up=c.before&&c.after&&c.before.ppg!==null&&c.after.ppg!==null?c.after.ppg-c.before.ppg:null;
    return <li key={c.club+c.date}><div><span className="co-club"><ClubCrest name={c.club}/><TeamLink name={c.club}>{teamName(c.club)}</TeamLink></span><small>{day(c.date,{day:'numeric',month:'short'})}{c.preseason?` · ${t('close season')}`:''}</small></div>
     <p>{c.from?<CoachLink name={c.from}/>:'—'} <ArrowRight size={13} aria-hidden/> <CoachLink name={c.to} className="co-strong"/></p>
     <p className="co-impact"><span>{c.before?<><b>{ppgText(c.before)}</b> <small>{t('{n} matches',{n:c.before.n})}</small></>:<b>—</b>}</span><ArrowRight size={12} aria-hidden/><span>{c.after?<><b>{ppgText(c.after)}</b> <small>{t('{n} matches',{n:c.after.n})}</small></>:<b>—</b>}</span>
      {up!==null&&<em data-up={up>0.005||undefined} data-down={up<-0.005||undefined}>{up>0?'+':''}{up.toFixed(2)}</em>}</p></li>;})}</ul>
   :<p className="co-muted">{t('No change of coach this season.')}</p>}
  </article>
  <p className="co-foot">{t('From the official starting lists: names as printed there. A match whose list names no head coach is not counted; a name on one list between two matches of the same coach is a note, not a change.')}</p>
 </section>;
}

function Tile({label,value,sub}:{label:string;value:ReactNode;sub?:ReactNode}){return <div className="co-tile"><small>{label}</small><strong>{value}</strong>{sub&&<span>{sub}</span>}</div>;}
/** "4–0 vs Chiang Mai · 12 Oct" with the score linking to the match report when it is in the loaded season. */
function BigGame({g}:{g:CoachGame}){
 const {t,teamName}=useI18n();
 return <span className="co-big"><span className="co-result"><Res r={g.result}/><Score g={g}/></span> <span>{g.home?t('Home'):t('Away')} <TeamLink name={g.opponent} season={g.season}>{teamName(g.opponent)}</TeamLink></span> <small className="co-muted">{day(g.date,{day:'numeric',month:'short',year:'2-digit'})}</small></span>;
}

function CoachProfile({name,data,club}:{name:string;data:Coaches;club:string|null}){
 const {t,teamName,personName}=useI18n();
 const season=seasonData().seasonLabel;
 const spells=coachSpells(data.spells,name);
 const latest=spells[0]??null;
 const current=latest&&currentSpell(data.spells,latest.club)?.coach===name?latest:null;
 const oneOffs=data.oneOffs.filter(o=>o.coach===name);
 const games=spells.flatMap(s=>s.games).sort((a,b)=>b.date.localeCompare(a.date));
 const shown=latest?latest.games:[];
 const rec=record(shown),league=shown.filter(g=>g.kind!=='cup');
 const leagueId=league.length?league[league.length-1].tournament:null;
 const inSeason=leagueId!==null&&league[league.length-1].season===season;
 const leagueData=inSeason?competitionById(leagueId!):null;
 // League 3: ranked among the coaches of his zone (same minimum as the Coaches list).
 const zone=latest?zoneOfClub(leagueData,latest.club):null;
 const scope=zone?clubScope(zonesOf(leagueData).find(z=>z.id===zone)?.teams):null;
 const table=current&&inSeason?leagueCoachTable(data.games,data.spells,leagueId!,rankMinimum(data.games,leagueId!,scope),scope):[];
 const mine=table.find(r=>r.coach===name);
 const [filter,setFilter]=useState<'all'|'league'|'cups'|'home'|'away'>('all');
 const [all,setAll]=useState(false);
 const listed=games.filter(g=>filter==='all'||(filter==='league'?g.kind!=='cup':filter==='cups'?g.kind==='cup':filter==='home'?g.home:!g.home));
 const split=splits(shown);
 // Against the top and bottom half of his league table as it stands (this season's league matches only).
 const halves=inSeason?vsTableHalves(league.filter(g=>g.tournament===leagueId),c=>placeIn(leagueData,c)):null;
 // A spell that began this season after another coach's (current or already over): both records at the club.
 const impact=latest?spellImpact(data.spells,latest,season):null;
 const {locale}=useI18n();
 const shape=formationCounts(shown.filter(g=>g.season===(latest?.games[latest.games.length-1].season??season)));
 const subs=subHabits(shown);
 const ours=club?currentSpell(data.spells,club)?.coach??null:null;
 const meet=ours&&ours!==name?headToHead(data.spells,name,ours):[];
 const meetRec=record(meet);
 const followers=data.file.followers[name]??[];
 const opposition=useLinkHref(latest?`/?opponent=${encodeURIComponent(latest.club)}#opposition`:'/#opposition');
 const showOpposition=Boolean(current&&club&&!sameClub(current.club,club)&&latest&&latest.games[latest.games.length-1].season===season);
 const leagueName=(g:CoachGame|undefined)=>{if(!g)return null;const d=competitionById(g.tournament);return d?t(competitionShort(d)):t(leagueLabel(g.kind))};
 return <article className="co-page co-profile" aria-labelledby="co-name">
  <header className="co-card co-hero">
   <span className="co-avatar" aria-hidden>{coachInitials(name)}</span>
   <div className="co-who"><p className="co-kicker"><ClipboardList size={15} aria-hidden/>{t('Head coach')}</p>
    <h1 id="co-name">{coachDisplay(name)}</h1>
    {latest&&<p className="co-line"><span className="co-club"><ClubCrest name={latest.club}/><TeamLink name={latest.club} season={latest.games[latest.games.length-1].season}>{teamName(latest.club)}</TeamLink></span>
     {leagueName(league[league.length-1])&&<span>{leagueName(league[league.length-1])}{zone?` · ${zoneShort(zone,locale)}`:''}{mine?.rank?` · ${t('#{n} of {m} coaches',{n:mine.rank,m:table.filter(r=>r.rank!==null).length})}`:''}</span>}
     <span>{current?t('First match with the club {d}',{d:day(latest.from)}):t('With the club {a} – {b}',{a:day(latest.from,{month:'short',year:'numeric'}),b:day(latest.to,{month:'short',year:'numeric'})})}</span></p>}</div>
   <div className="co-hero-side">{showOpposition&&<a className="co-cta" href={opposition}>{t('Opposition report: {club}',{club:teamName(latest!.club)})}<ArrowRight size={15} aria-hidden/></a>}
    <small>{t('Official starting-list spelling: {name}',{name:(data.file.spellings?.[name]??[name]).join(' / ')})}</small></div>
  </header>

  {latest&&<section className="co-tiles" aria-label={t('Current spell')}>
   <Tile label={current?t('Matches with {club}',{club:teamName(latest.club)}):t('Last spell')} value={rec.n} sub={<>{t('All competitions')} · <b data-r="W">{t('W')} {rec.w}</b> · <b data-r="D">{t('D')} {rec.d}</b> · <b data-r="L">{t('L')} {rec.l}</b></>}/>
   <Tile label={mine?t('Points per league match this season'):t('Points per league match')} value={ppgText(mine?mine.record:record(league))} sub={<>{mine?.rank?t(zone?'#{n} of {m} coaches in the zone':'#{n} of {m} coaches in the league',{n:`${mine.rank}${sharedRank(table,mine.rank)?'=':''}`,m:table.filter(r=>r.rank!==null).length}):t('{n} league matches',{n:mine?mine.record.n:league.length})}{mine&&mine.record.n!==league.length?<> · {t('whole spell {p} ({n} matches)',{p:ppgText(record(league)),n:league.length})}</>:null}</>}/>
   <Tile label={t('Scored – conceded')} value={`${rec.gf}–${rec.ga}`} sub={t('{n} matches',{n:rec.n})}/>
   <Tile label={t('Main formation')} value={shape.list[0]?.[0]??'—'} sub={shape.read?t('{n} of {m} matches with the formation read',{n:shape.list[0][1],m:shape.read}):t('No line-up graphic read')}/>
   <Tile label={t('First substitution (average)')} value={subs.firstAvg!==null?`${Math.round(subs.firstAvg)}′`:'—'} sub={subs.perMatch!==null?t('{n} changes per match',{n:subs.perMatch.toFixed(1)}):t('Events not read')}/>
  </section>}

  {latest&&shown.length>0&&<section className="co-card co-strip" aria-label={t('Every result of the spell')}><header><h2>{current?t('Every match with {club}',{club:teamName(latest.club)}):t('Every match of the last spell')}</h2>
   <small>{t('Oldest → newest · all competitions')} · {t('underlined = cup')} · <b data-r="W">{t('W')} {rec.w}</b> <b data-r="D">{t('D')} {rec.d}</b> <b data-r="L">{t('L')} {rec.l}</b></small></header>
   <div className="co-strip-row">{shown.map(g=><MatchLink key={g.id+(g.home?'h':'a')} fixtureKey={g.season===season?fixtureKeyOf(g.id):null} className="co-sq-link"
    title={`${day(g.date,{day:'numeric',month:'short',year:'2-digit'})} · ${g.kind==='cup'?t('Cup'):t('League')} · ${g.home?t('Home'):t('Away')} ${teamName(g.opponent)} ${g.gf}–${g.ga}`}>
    <i className="co-sq" data-result={g.result} data-cup={g.kind==='cup'||undefined}><span>{g.gf}–{g.ga}</span></i></MatchLink>)}</div>
  </section>}

  <div className="co-cols">
   <div className="co-col">
    <article className="co-card"><header><h2>{t('Recent matches')}</h2><small>{t('{n} matches on the official lists',{n:games.length})}</small></header>
     <div className="co-chips" role="group" aria-label={t('Filter matches')}>{(['all','league','cups','home','away'] as const).map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{t(f==='all'?'All':f==='league'?'League':f==='cups'?'Cups':f==='home'?'Home':'Away')}<small>{games.filter(g=>f==='all'||(f==='league'?g.kind!=='cup':f==='cups'?g.kind==='cup':f==='home'?g.home:!g.home)).length}</small></button>)}</div>
     <div className="co-scroll"><table className="co-table co-recent"><thead><tr><th>{t('Date')}</th><th>{t('Competition')}</th><th>{t('Opponent')}</th><th className="co-n">{t('Result')}</th><th>{t('Opponent coach')}</th></tr></thead>
      <tbody>{(all?listed:listed.slice(0,8)).map(g=><tr key={g.id+(g.home?'h':'a')} aria-current={club&&sameClub(g.opponent,club)?'true':undefined}><td className="co-muted">{day(g.date,{day:'numeric',month:'short',year:'2-digit'})}</td><td><Comp g={g}/></td>
       <td><small className="co-muted">{g.home?t('Home'):t('Away')}</small> <TeamLink name={g.opponent} season={g.season}>{teamName(g.opponent)}</TeamLink></td>
       <td className="co-n"><span className="co-result"><Res r={g.result}/><Score g={g}/></span></td><td>{g.opponentCoach?<CoachLink name={g.opponentCoach}/>:<span className="co-muted">—</span>}</td></tr>)}
       {!listed.length&&<tr><td colSpan={5} className="co-muted">{t('No matches with this filter.')}</td></tr>}</tbody></table></div>
     {listed.length>8&&<button type="button" className="co-showall" aria-expanded={all} onClick={()=>setAll(a=>!a)}>{all?t('Show fewer'):t('Show all {n} matches',{n:listed.length})}</button>}
    </article>
    {latest&&shown.length>0&&<article className="co-card"><header><h2>{t('Splits')}</h2><small>{current?t('With {club} · all competitions',{club:teamName(latest.club)}):t('Last spell · all competitions')}</small></header>
     <div className="co-scroll"><table className="co-table co-splits"><thead><tr><th/><th className="co-n">{t('P')}</th><th className="co-n">{t('W-D-L')}</th><th className="co-n">{t('Win %')}</th><th className="co-n">{t('Scored – conceded')}</th><th className="co-n">{t('Pts per match')}</th></tr></thead>
      <tbody>{([['Home',split.home],['Away',split.away],['League',split.league],['Cups',split.cups]] as const).map(([l,r])=><tr key={l}><th scope="row">{t(l)}</th><td className="co-n">{r.n||'—'}</td><td className="co-n">{r.n?wdl(r):'—'}</td><td className="co-n">{pct(r)}</td><td className="co-n">{r.n?`${r.gf}–${r.ga}`:'—'}</td><td className="co-n co-strong">{ppgText(r)}</td></tr>)}</tbody></table></div>
     <dl className="co-facts">
      <div><dt>{t('Clean sheets')}</dt><dd>{split.cleanSheets}<small> / {rec.n}</small></dd></div>
      <div><dt>{t('Failed to score')}</dt><dd>{split.failedToScore}<small> / {rec.n}</small></dd></div>
      <div className="co-facts-wide"><dt>{t('Biggest win')}</dt><dd>{split.biggestWin?<BigGame g={split.biggestWin}/>:'—'}</dd></div>
      <div className="co-facts-wide"><dt>{t('Heaviest defeat')}</dt><dd>{split.heaviestDefeat?<BigGame g={split.heaviestDefeat}/>:'—'}</dd></div>
     </dl>
    </article>}
    <article className="co-card"><header><h2>{t('Career')}</h2><small>{t('Official data from 2025/26')}</small></header>
     <div className="co-scroll"><table className="co-table co-career"><thead><tr><th>{t('Season')}</th><th>{t('Club')}</th><th>{t('Competition')}</th><th>{t('Spell')}</th><th className="co-n">{t('P')}</th><th className="co-n">{t('W-D-L')}</th><th className="co-n">{t('Goals')}</th><th className="co-n">{t('Pts per match')}</th></tr></thead>
      <tbody>{careerRows(data.spells,name).map(r=><tr key={r.season+r.club+r.kind}><td>{r.season}</td><td><span className="co-club"><ClubCrest name={r.club}/><TeamLink name={r.club} season={r.season}>{teamName(r.club)}</TeamLink></span></td><td>{r.league?(()=>{const d=competitionById(r.games[0].tournament);return d&&r.season===season?<CompetitionLink tournament={d.tournament}>{t(competitionShort(d))}</CompetitionLink>:t(leagueLabel(r.kind))})():t('Cups')}</td>
       <td className="co-muted">{day(r.from,{day:'numeric',month:'short'})} – {day(r.to,{day:'numeric',month:'short',year:'numeric'})}</td><td className="co-n">{r.record.n}</td><td className="co-n">{wdl(r.record)}</td><td className="co-n">{r.record.gf}–{r.record.ga}</td><td className="co-n co-strong">{r.league?ppgText(r.record):'—'}</td></tr>)}</tbody></table></div>
     {oneOffs.length>0&&<p className="co-note">{oneOffs.map(o=><span key={o.club+o.game.date}>{t('Named on the starting list of {club} for one match ({d}) during {coach}’s spell — not counted as a spell.',{club:teamName(o.club),d:day(o.game.date),coach:coachDisplay(o.between)})}</span>)}</p>}
    </article>
   </div>
   <div className="co-col co-col-side">
    {impact&&impact.before&&impact.after&&<article className="co-card"><header><h2>{current?t('Since he arrived'):t('His spell against the one before')}</h2><small>{t('{club} · league matches this season',{club:teamName(latest!.club)})}</small></header>
     <div className="co-pair co-impact-pair"><div><small>{t('Before · {coach}',{coach:coachDisplay(impact.predecessor)})}</small><strong>{ppgText(impact.before)}</strong><small>{t('pts per match')} · {t('{n} matches',{n:impact.before.n})} · {wdl(impact.before)}</small></div>
      <div data-up={(impact.after.ppg??0)>(impact.before.ppg??0)+0.005||undefined} data-down={(impact.after.ppg??0)<(impact.before.ppg??0)-0.005||undefined}><small>{t('With {coach}',{coach:coachDisplay(name)})}</small><strong>{ppgText(impact.after)}</strong><small>{t('pts per match')} · {t('{n} matches',{n:impact.after.n})} · {wdl(impact.after)}</small></div></div>
     <p className="co-muted co-small">{t('Goals per match {a} → {b} scored, {c} → {d} conceded',{a:perMatch(impact.before.gf,impact.before.n),b:perMatch(impact.after.gf,impact.after.n),c:perMatch(impact.before.ga,impact.before.n),d:perMatch(impact.after.ga,impact.after.n)})}</p>
    </article>}
    {halves&&halves.top.n+halves.bottom.n>=4&&<article className="co-card"><header><h2>{t('Against the table')}</h2><small>{t('League matches this season · opponents’ position now{zone}',{zone:zone?` (${zoneShort(zone,locale)})`:''})}</small></header>
     <table className="co-table co-splits"><thead><tr><th/><th className="co-n">{t('P')}</th><th className="co-n">{t('W-D-L')}</th><th className="co-n">{t('Pts per match')}</th></tr></thead>
      <tbody>{([['Top half',halves.top],['Bottom half',halves.bottom]] as const).map(([l,r])=><tr key={l}><th scope="row">{t(l)}</th><td className="co-n">{r.n||'—'}</td><td className="co-n">{r.n?wdl(r):'—'}</td><td className="co-n co-strong">{ppgText(r)}</td></tr>)}</tbody></table>
     {halves.unknown>0&&<p className="co-muted co-small">{t('{n} match(es) against a club not in the table now are left out.',{n:halves.unknown})}</p>}
    </article>}
    {ours&&ours!==name&&<article className="co-card"><header><h2>{t('Against our coach')}</h2><small>{t('vs')} <CoachLink name={ours}/></small></header>
     {meet.length?<><div className="co-pair"><div><strong>{meetRec.w}-{meetRec.d}-{meetRec.l}</strong><small>{t('{name}: W-D-L',{name:coachDisplay(name)})}</small></div><div><strong>{meetRec.gf}–{meetRec.ga}</strong><small>{t('Goals')}</small></div></div>
      <ul className="co-list">{meet.map(g=><li key={g.id}><span><small className="co-muted">{day(g.date)}</small><span><TeamLink name={g.club} season={g.season}>{teamName(g.club)}</TeamLink> – <TeamLink name={g.opponent} season={g.season}>{teamName(g.opponent)}</TeamLink></span></span><span className="co-result"><Res r={g.result}/><Score g={g}/></span></li>)}</ul></>
      :<p className="co-muted">{t('They have not met on the official lists since 2025/26.')}</p>}
    </article>}
    {shape.read>0&&<article className="co-card"><header><h2>{t('Formations this season')}</h2><small>{t('From the official highlight line-up graphics')}</small></header>
     <ul className="co-bars">{shape.list.map(([f,n])=><li key={f}><b>{f}</b><i><s style={{width:`${n/shape.read*100}%`}}/></i><span>{n}</span></li>)}</ul></article>}
    {subs.matches>0&&<article className="co-card"><header><h2>{t('Substitutions')}</h2><small>{t('{n} matches with events read',{n:subs.matches})}</small></header>
     <div className="co-pair co-pair3"><div><strong>{subs.perMatch!.toFixed(1)}</strong><small>{t('per match')}</small></div><div><strong>{subs.firstAvg!==null?`${Math.round(subs.firstAvg)}′`:'—'}</strong><small>{t('first change (average)')}</small></div><div><strong>{subs.halfTime}/{subs.total}</strong><small>{t('at half-time')}</small></div></div>
     {showOpposition&&<a className="co-more" href={opposition}>{t('More in the opposition report')}<ArrowRight size={13} aria-hidden/></a>}</article>}
    {followers.length>0&&<article className="co-card"><header><h2>{t('Players who followed him')}</h2><small>{t('Played under him at two or more clubs')}</small></header>
     <ul className="co-list co-followers">{followers.slice(0,6).map(f=>{const now=f.now&&f.now.season===season&&f.personId!==null?squadFor(f.now.team)?.find(p=>p.rowKey===`tl-person-${f.personId}`)??null:null;
      return <li key={f.key}><div><PlayerLink club={f.now?.team??''} player={now}>{f.name?personName(f.name,f.nameTh):'—'}</PlayerLink>{f.position&&<small className="co-muted"> · {f.position}</small>}</div>
       <p>{f.spells.map((s,i)=><span key={s.team+s.season}>{i>0&&<ArrowRight size={11} aria-hidden/>}<TeamLink name={s.team} season={s.season}>{teamName(s.team)}</TeamLink> <small>{s.season.slice(2)} · {t('{n} matches',{n:s.apps})}</small></span>)}</p></li>})}</ul></article>}
   </div>
  </div>
  <p className="co-foot">{t('From the official starting lists: names as printed there. A match whose list names no head coach is not counted; a name on one list between two matches of the same coach is a note, not a change.')}</p>
 </article>;
}

/** Team page: the club's head coach now and every coach since 2025/26 (newest first). */
export function ClubCoaches({club}:{club:string}){
 const {t}=useI18n();
 const coaches=useCoaches();
 if(!coaches.data)return null;
 const {spells,oneOffs}=clubSpells(coaches.data.games,club);
 if(!spells.length)return null;
 const list=[...spells].reverse();
 return <article className="to-panel tom-card co-clubcard"><header><h2>{t('Head coaches')}</h2><small>{t('Since 2025/26 · matches')}</small></header>
  <ol className="co-timeline">{list.slice(0,4).map((s,i)=><li key={s.coach+s.from} data-now={i===0||undefined}><CoachLink name={s.coach} className={i===0?'co-strong':undefined}/><small>{day(s.from,{day:'numeric',month:'short',year:'2-digit'})} – {i===0?t('now'):day(s.to,{day:'numeric',month:'short',year:'2-digit'})} · {s.games.length}</small></li>)}</ol>
  {oneOffs.length>0&&<p className="co-note">{t('{n} match(es) with another name on the list, not counted as a change',{n:oneOffs.length})}</p>}
 </article>;
}
/** One line: "Head coach <name>" for a club now (team page header, Home). `named` says whose coach (Home's next-match
 *  card: testers took the opponent's coach for ours, 11 Nov 2026). */
export function CoachLine({club,link=true,named=false}:{club:string;link?:boolean;named?:boolean}){
 const {t,teamName}=useI18n();
 const coaches=useCoaches();
 const s=coaches.data?currentSpell(coaches.data.spells,club):null;
 if(!s)return null;
 return <span className="co-inline">{named?t('{team} head coach',{team:teamName(club)}):t('Head coach')} {link?<CoachLink name={s.coach}/>:coachDisplay(s.coach)}</span>;
}
/** Opposition report › Side by side: both head coaches, since when, this season, formations, meetings. */
export function CoachesSideBySide({opponent,mainClub,fallback=null}:{opponent:string;mainClub:string;fallback?:ReactNode}){
 const {t}=useI18n();
 const coaches=useCoaches();
 if(!coaches.data)return <>{fallback}</>;
 const season=seasonData().seasonLabel;
 const side=(club:string)=>{const s=currentSpell(coaches.data!.spells,club);if(!s)return null;const now=s.games.filter(g=>g.season===season);return {s,rec:record(now),shape:formationCounts(now)}};
 const a=side(opponent),b=side(mainClub);
 if(!a)return <>{fallback}</>;
 const meet=b?headToHead(coaches.data.spells,a.s.coach,b.s.coach):[];
 const shape=(x:NonNullable<typeof a>)=>x.shape.list.length?x.shape.list.slice(0,3).map(([f,n])=>n>1?`${f} ×${n}`:f).join(' · '):'—';
 return <div className="co-sbs" aria-label={t('Head coaches')}>
  <div className="co-sbs-row"><CoachLink name={a.s.coach} className="co-strong"/><span>{t('Head coach')}</span>{b?<CoachLink name={b.s.coach} className="co-strong"/>:<b>—</b>}</div>
  <div className="co-sbs-row"><b>{day(a.s.from,{day:'numeric',month:'short',year:'numeric'})}</b><span>{t('First match with the club')}</span><b>{b?day(b.s.from,{day:'numeric',month:'short',year:'numeric'}):'—'}</b></div>
  <div className="co-sbs-row"><b>{t('{n} matches',{n:a.rec.n})} · {wdl(a.rec)}</b><span>{t('This season · all competitions')}</span><b>{b?`${t('{n} matches',{n:b.rec.n})} · ${wdl(b.rec)}`:'—'}</b></div>
  <div className="co-sbs-row"><b>{shape(a)}</b><span>{t('Formations')}</span><b>{b?shape(b):'—'}</b></div>
  <p className="co-sbs-meet">{meet.length?t('Met {n} times: {name} {w}-{d}-{l}',{n:meet.length,name:coachDisplay(a.s.coach),w:record(meet).w,d:record(meet).d,l:record(meet).l}):t('The two coaches have not met (since 2025/26)')}</p>
 </div>;
}
/** Transfers: the changes of coach in a league this season. */
export function CoachMoves({tournament}:{tournament:number}){
 const {t,teamName}=useI18n();
 const coaches=useCoaches();
 const href=useLinkHref('/coaches');
 if(!coaches.data)return null;
 const changes=seasonChanges(coaches.data.games,coaches.data.spells,tournament);
 if(!changes.length)return null;
 return <article className="tr-card co-moves"><header><h2><ClipboardList size={15} aria-hidden/>{t('Coaches in and out')}</h2><small>{t('From the official starting lists')} · <a className="gm-link" href={href}>{t('All coaches')}</a></small></header>
  <ul className="co-changes">{changes.slice(0,8).map(c=><li key={c.club+c.date}><div><span className="co-club"><ClubCrest name={c.club}/><TeamLink name={c.club}>{teamName(c.club)}</TeamLink></span><small>{day(c.date,{day:'numeric',month:'short'})}{c.preseason?` · ${t('close season')}`:''}</small></div>
   <p><span className="co-in">{t('In')}</span> <CoachLink name={c.to} className="co-strong"/>{c.from&&<> · <span className="co-out">{t('Out')}</span> <CoachLink name={c.from}/></>}</p></li>)}</ul>
 </article>;
}

const SHORTLIST_KEY='gm-coach-shortlist';
/** The coaches a viewer has starred while searching: kept in this browser only (a convenience, not shared). */
function useShortlist(){
 const [list,setList]=useState<string[]>([]);
 useEffect(()=>{try{const v=JSON.parse(localStorage.getItem(SHORTLIST_KEY)??'[]');if(Array.isArray(v))setList(v.filter(x=>typeof x==='string'))}catch{}},[]);
 const save=(next:string[])=>{setList(next);try{localStorage.setItem(SHORTLIST_KEY,JSON.stringify(next))}catch{}};
 return {list,toggle:(n:string)=>save(list.includes(n)?list.filter(x=>x!==n):[...list,n]),clear:()=>save([])};
}
const FINDER_SORTS:[FinderSort,string][]=[['ppg','Pts per league match'],['n','League matches coached'],['gf','Scored per match'],['ga','Conceded per match'],['impact','Change after taking over'],['recent','Most recent match']];
const per=(x:number,r:Record_)=>r.n?(x/r.n).toFixed(2):'—';
const signed=(n:number)=>`${n>0?'+':''}${n.toFixed(2)}`;
const LEVELS=['T1','T2','T3'];
const levelShort=(k:string)=>`L${k.slice(1)}`;

/**
 * Find a coach to hire (owner, 4 Nov 2026: "ระบบค้นหาโค้ช … user คือผู้จัดการทีมไว้หาโค้ช"): every head coach on the
 * official starting lists since 2025/26, filtered by availability, league level, experience, results and style, ordered
 * by any measure; a shortlist kept in this browser and a side-by-side comparison of up to four.
 */
function CoachFinder({data,season}:{data:Coaches;season:string}){
 const {t,teamName}=useI18n();
 const leagueOfSpell=useSpellLeague();
 const newest=useMemo(()=>[...data.file.competitions].map(c=>c.season).sort().pop()??season,[data,season]);
 const all=useMemo(()=>coachSummaries(data.spells,newest),[data,newest]);
 const [f,setF]=useState<FinderFilters>(()=>({...emptyFinder,text:readParam('q')??''}));
 const [sort,setSort]=useState<FinderSort>('ppg');
 const [more,setMore]=useState(25);
 const [compare,setCompare]=useState(false);
 // Phone: the filters start folded so the results show first.
 const [filtersOpen,setFiltersOpen]=useState(()=>typeof window==='undefined'||window.innerWidth>760);
 const short=useShortlist();
 const MIN=10;
 const found=useMemo(()=>findCoaches(all,f,sort,c=>[teamThai(c)],MIN),[all,f,sort]);
 useEffect(()=>setMore(25),[f,sort]);
 const set=(p:Partial<FinderFilters>)=>setF(x=>({...x,...p}));
 const counts={all:all.length,available:all.filter(c=>!c.current).length,employed:all.filter(c=>c.current).length};
 const formations=useMemo(()=>{const m=new Map<string,number>();for(const c of all)if(c.formation)m.set(c.formation.name,(m.get(c.formation.name)??0)+1);return [...m.entries()].sort((a,b)=>b[1]-a[1])},[all]);
 const active=(f.status!=='all'?1:0)+(f.levels.length?1:0)+(f.minLeague?1:0)+(f.minPpg!==null?1:0)+(f.formation?1:0)+(f.attack?1:0)+(f.defence?1:0)+(f.improved?1:0)+(f.text.trim().length>=2?1:0);
 const starred=short.list.map(n=>all.find(c=>c.coach===n)).filter((c):c is CoachSummary=>Boolean(c));
 const status=(c:CoachSummary)=>c.current?<em className="co-now">{t('In charge')}</em>:<em className="co-free" title={t('No head-coach entry on the latest official lists of Thai League 1–3 and the cups; he may be working elsewhere.')}>{t('Not at a league club now')}</em>;
 const levels=(c:CoachSummary)=><span className="cf-levels">{LEVELS.filter(l=>c.levels[l]).map(l=><b key={l} title={t('{n} league matches',{n:c.levels[l]})}>{levelShort(l)}<small>{c.levels[l]}</small></b>)}{!LEVELS.some(l=>c.levels[l])&&<span className="co-muted">{t('Cups only')}</span>}</span>;
 const impact=(c:CoachSummary)=>c.impact?<span className="cf-impact" data-up={c.impact.delta>0.005||undefined} data-down={c.impact.delta<-0.005||undefined} title={t('{club} {season}: {a} → {b} points per league match after taking over from {coach}',{club:teamName(c.impact.club),season:c.impact.season,a:ppgText(c.impact.before),b:ppgText(c.impact.after),coach:coachDisplay(c.impact.predecessor)})}>{signed(c.impact.delta)}</span>:<span className="co-muted">—</span>;
 const shown=found.slice(0,more);
 return <section className="co-page cf" aria-labelledby="cf-title">
  <CoachViews view="find"/>
  <header className="co-head"><div><h1 id="cf-title">{t('Find a coach to hire')}</h1><p>{t('Every head coach on the official starting lists since 2025/26 · filter, compare, shortlist')}</p></div></header>
  <div className="cf-layout">
   <details className="co-card cf-filters" open={filtersOpen} onToggle={e=>setFiltersOpen((e.currentTarget as HTMLDetailsElement).open)}>
    <summary><SlidersHorizontal size={15} aria-hidden/>{t('Filters')}{active>0&&<span className="co-count">{active}</span>}</summary>
    <label className="cf-field cf-text"><span>{t('Coach or club name')}</span><span className="co-search"><Search size={15} aria-hidden/><input value={f.text} onChange={e=>set({text:e.target.value})} placeholder={t('e.g. Udon, โปลิศ, Santi')}/></span></label>
    <fieldset className="cf-field"><legend>{t('Status')}</legend><div className="cf-seg">{(['all','available','employed'] as const).map(k=><button key={k} type="button" aria-pressed={f.status===k} onClick={()=>set({status:k})}>{t(k==='all'?'All':k==='available'?'Not at a league club now':'In charge')}<small>{counts[k]}</small></button>)}</div></fieldset>
    <fieldset className="cf-field"><legend>{t('Has coached in')}</legend><div className="cf-seg">{LEVELS.map(l=><button key={l} type="button" aria-pressed={f.levels.includes(l)} onClick={()=>set({levels:f.levels.includes(l)?f.levels.filter(x=>x!==l):[...f.levels,l]})}>{t(`Thai League ${l.slice(1)}`)}</button>)}</div></fieldset>
    <label className="cf-field"><span>{t('League matches coached, at least')}</span><select value={f.minLeague} onChange={e=>set({minLeague:Number(e.target.value)})}>{[0,10,20,30,40].map(n=><option key={n} value={n}>{n?t('{n} matches',{n}):t('Any')}</option>)}</select></label>
    <label className="cf-field"><span>{t('Points per league match, at least')}</span><select value={f.minPpg??''} onChange={e=>set({minPpg:e.target.value===''?null:Number(e.target.value)})}><option value="">{t('Any')}</option>{[1,1.3,1.5,1.8,2].map(n=><option key={n} value={n}>{n.toFixed(1)}</option>)}</select></label>
    <label className="cf-field"><span>{t('Main formation')}</span><select value={f.formation??''} onChange={e=>set({formation:e.target.value||null})}><option value="">{t('Any')}</option>{formations.map(([name,n])=><option key={name} value={name}>{name} ({n})</option>)}</select></label>
    <fieldset className="cf-field"><legend>{t('Style and results')}</legend>
     <label className="cf-check"><input type="checkbox" checked={f.attack} onChange={e=>set({attack:e.target.checked})}/>{t('Teams score {n}+ per league match',{n:FINDER_ATTACK.toFixed(1)})}</label>
     <label className="cf-check"><input type="checkbox" checked={f.defence} onChange={e=>set({defence:e.target.checked})}/>{t('Teams concede {n} or fewer per league match',{n:FINDER_DEFENCE.toFixed(1)})}</label>
     <label className="cf-check"><input type="checkbox" checked={f.improved} onChange={e=>set({improved:e.target.checked})}/>{t('Results improved when he took over')}</label>
    </fieldset>
    {active>0&&<button type="button" className="cf-reset" onClick={()=>setF(emptyFinder)}><X size={14} aria-hidden/>{t('Clear filters')}</button>}
   </details>
   <div className="cf-main">
    {starred.length>0&&<article className="co-card cf-short"><header><h2><Star size={15} aria-hidden/>{t('Shortlist')}<span className="co-count">{starred.length}</span></h2>
     <div className="cf-short-tools">{starred.length>=2&&<button type="button" aria-pressed={compare} onClick={()=>setCompare(c=>!c)}>{compare?t('Hide comparison'):t('Compare side by side')}</button>}<button type="button" onClick={()=>{short.clear();setCompare(false)}}>{t('Clear')}</button></div></header>
     {!compare&&<ul className="cf-short-list">{starred.map(c=><li key={c.coach}><CoachLink name={c.coach} className="co-strong"/><small>{teamName(c.latest.club)}</small><button type="button" aria-label={t('Remove {name} from the shortlist',{name:coachDisplay(c.coach)})} onClick={()=>short.toggle(c.coach)}><X size={13}/></button></li>)}</ul>}
     {compare&&<CoachCompare list={starred.slice(0,4)} status={status} levels={levels} impact={impact}/>}
     {compare&&starred.length>4&&<p className="co-muted">{t('The first four of the shortlist are compared.')}</p>}
    </article>}
    <article className="co-card cf-results"><header><h2>{t('{n} coaches found',{n:found.length})}</h2>
     <label className="cf-sort"><span>{t('Order by')}</span><select value={sort} onChange={e=>setSort(e.target.value as FinderSort)}>{FINDER_SORTS.map(([k,l])=><option key={k} value={k}>{t(l)}</option>)}</select></label>
     <small>{sort==='ppg'||sort==='gf'||sort==='ga'?t('Coaches with fewer than {n} league matches are listed after the others',{n:MIN}):t('League matches only unless marked')}</small></header>
     {found.length?<div className="co-scroll"><table className="co-table cf-table"><thead><tr><th aria-label={t('Shortlist')}/><th>{t('Coach')}</th><th>{t('Latest club')}</th><th title={t('League matches at each level')}>{t('Leagues coached')}</th><th className="co-n">{t('W-D-L')}</th><th className="co-n">{t('Pts per match')}</th><th className="co-n" title={t('Goals scored and conceded per league match')}>{t('Scored–conceded per match')}</th><th>{t('Main formation')}</th><th className="co-n" title={t('First substitution')}>{t('First sub')}</th><th className="co-n" title={t('Points per league match at his latest club after he took over, against his predecessor that season')}>{t('After taking over')}</th></tr></thead>
      <tbody>{shown.map(c=>{const on=short.list.includes(c.coach);return <tr key={c.coach} data-few={c.league.n<MIN||undefined}>
       <td><button type="button" className="cf-star" aria-pressed={on} aria-label={on?t('Remove {name} from the shortlist',{name:coachDisplay(c.coach)}):t('Add {name} to the shortlist',{name:coachDisplay(c.coach)})} onClick={()=>short.toggle(c.coach)}><Star size={15}/></button></td>
       <td><div className="cf-who"><CoachLink name={c.coach} className="co-strong"/>{status(c)}</div></td>
       <td><span className="co-club"><ClubCrest name={c.latest.club}/><TeamLink name={c.latest.club} season={c.latest.games[c.latest.games.length-1].season}>{teamName(c.latest.club)}</TeamLink></span><small className="cf-sub">{leagueOfSpell(c.latest)}{c.current?'':` · ${t('until {d}',{d:day(c.latest.to,{month:'short',year:'numeric'})})}`}</small></td>
       <td>{levels(c)}</td>
       <td className="co-n">{wdl(c.league)}</td><td className="co-n co-strong" data-sorted={sort==='ppg'||undefined}>{ppgText(c.league)}</td>
       <td className="co-n" data-sorted={sort==='gf'||sort==='ga'||undefined}><span className="cf-gfga"><b data-on={sort==='gf'||undefined}>{per(c.league.gf,c.league)}</b>–<b data-on={sort==='ga'||undefined}>{per(c.league.ga,c.league)}</b></span></td>
       <td>{c.formation?<span title={t('{n} of {m} matches with the formation read',{n:c.formation.n,m:c.formation.read})}>{c.formation.name}</span>:<span className="co-muted">—</span>}</td>
       <td className="co-n">{c.firstSub!==null?`${Math.round(c.firstSub)}′`:'—'}</td>
       <td className="co-n" data-sorted={sort==='impact'||undefined}>{impact(c)}</td></tr>})}</tbody></table></div>
      :<p className="co-muted">{t('No coach matches these filters.')}</p>}
     {found.length>more&&<button type="button" className="cf-more" onClick={()=>setMore(m=>m+25)}>{t('Show {n} more',{n:Math.min(25,found.length-more)})}</button>}
    </article>
   </div>
  </div>
  <p className="co-foot">{t('From the official starting lists since 2025/26: names as printed there. "Not at a league club now" means no head-coach entry on the latest lists of Thai League 1–3 and the cups — he may be working elsewhere. Formations are read from the official highlight line-up graphics where available.')}</p>
 </section>;
}
/** Up to four shortlisted coaches side by side; the best figure in each row is marked. */
function CoachCompare({list,status,levels,impact}:{list:CoachSummary[];status:(c:CoachSummary)=>ReactNode;levels:(c:CoachSummary)=>ReactNode;impact:(c:CoachSummary)=>ReactNode}){
 const {t,teamName}=useI18n();
 const best=(f:(c:CoachSummary)=>number|null,low=false)=>{const v=list.map(f).filter((x):x is number=>x!==null);return v.length?(low?Math.min(...v):Math.max(...v)):null};
 const mark=(v:number|null,b:number|null)=>v!==null&&b!==null&&Math.abs(v-b)<1e-9&&list.length>1||undefined;
 const ppg=best(c=>c.league.ppg),gf=best(c=>c.league.n?c.league.gf/c.league.n:null),ga=best(c=>c.league.n?c.league.ga/c.league.n:null,true),n=best(c=>c.league.n),cs=best(c=>c.all.n?c.cleanSheets/c.all.n:null),im=best(c=>c.impact?.delta??null);
 const rows:[string,(c:CoachSummary)=>ReactNode,((c:CoachSummary)=>boolean|undefined)?][]=[
  ['Status',status],['Latest club',c=><span className="co-club"><ClubCrest name={c.latest.club}/>{teamName(c.latest.club)}</span>],['Leagues coached',levels],
  ['League matches',c=>c.league.n,c=>mark(c.league.n,n)],['W-D-L',c=>wdl(c.league)],['Pts per league match',c=>ppgText(c.league),c=>mark(c.league.ppg,ppg)],
  ['Scored per match',c=>per(c.league.gf,c.league),c=>mark(c.league.n?c.league.gf/c.league.n:null,gf)],['Conceded per match',c=>per(c.league.ga,c.league),c=>mark(c.league.n?c.league.ga/c.league.n:null,ga)],
  ['Clean sheets',c=>`${c.cleanSheets} / ${c.all.n}`,c=>mark(c.all.n?c.cleanSheets/c.all.n:null,cs)],['Main formation',c=>c.formation?.name??'—'],
  ['First substitution',c=>c.firstSub!==null?`${Math.round(c.firstSub)}′`:'—'],['After taking over',impact,c=>mark(c.impact?.delta??null,im)],
  ['On the lists',c=>`${day(c.firstMatch,{month:'short',year:'2-digit'})} – ${day(c.lastMatch,{month:'short',year:'2-digit'})}`]];
 return <div className="co-scroll"><table className="co-table cf-compare"><thead><tr><th/>{list.map(c=><th key={c.coach}><CoachLink name={c.coach} className="co-strong"/></th>)}</tr></thead>
  <tbody>{rows.map(([label,cell,isBest])=><tr key={label}><th scope="row">{t(label)}</th>{list.map(c=><td key={c.coach} data-best={isBest?.(c)}>{cell(c)}</td>)}</tr>)}</tbody></table></div>;
}
