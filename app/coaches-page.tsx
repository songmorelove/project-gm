"use client";
/**
 * Coaches (owner, 3 Nov 2026: "โค้ชผมขอ tab ขึ้นมาเลย"): the Coaches tab — the head coaches of a league ranked by
 * points per league match in their current spell, the changes of coach this season and a search over every coach —
 * and a page per coach (/coaches?coach=…): current spell, recent matches with the coach on the other bench, career,
 * meetings with the viewer's own coach, formations, substitutions and the players who followed him. Also the small
 * pieces shown on other pages (team page, opposition report, transfers). Official starting lists only; names in their
 * official (English) spelling; unknown stays "—".
 */
import {useMemo,useState,useSyncExternalStore,type ReactNode} from 'react';
import {ArrowRight,ClipboardList,Search} from 'lucide-react';
import {loadCoachIndex,coachGames,allSpells,coachSpells,currentSpell,careerRows,leagueCoachTable,sharedRank,seasonChanges,headToHead,formationCounts,subHabits,record,coachDisplay,coachInitials,clubSpells,sameClub,type CoachIndexFile,type CoachGame,type Spell,type OneOff,type Record_} from '@/application/coaches';
import {coachSlug} from '@/application/app-links';
import {competitionById,competitionShort,leagueOf,seasonData,seasonLoadState} from '@/application/football-store';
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
 return <CoachList data={coaches.data} club={club} season={season}/>;
}

function CoachList({data,club,season}:{data:Coaches;club:string|null;season:string}){
 const {t,teamName}=useI18n();
 const leagues=data.file.competitions.filter(c=>c.season===season&&c.kind!=='cup').sort((a,b)=>a.kind.localeCompare(b.kind));
 const own=club?leagueOf(club)?.tournament??null:null;
 const [pick,setPick]=useState<number|null>(null);
 const tournament=pick??(leagues.some(l=>l.tournament===own)?own:leagues[0]?.tournament??null);
 const rows=useMemo(()=>tournament===null?[]:leagueCoachTable(data.games,data.spells,tournament),[data,tournament]);
 const changes=useMemo(()=>tournament===null?[]:seasonChanges(data.games,data.spells,tournament),[data,tournament]);
 const [query,setQuery]=useState('');
 const found=useMemo(()=>{const q=query.trim().toUpperCase();if(q.length<2)return [];
  return data.file.names.filter(n=>n.includes(q)).slice(0,12).map(n=>({name:n,spell:coachSpells(data.spells,n)[0]??null}));},[query,data]);
 const ranked=rows.filter(r=>r.rank!==null),rest=rows.filter(r=>r.rank===null);
 const label=(id:number)=>{const d=competitionById(id);return d?t(competitionShort(d)):String(id)};
 const row=(r:typeof rows[number])=><tr key={r.club} aria-current={club&&sameClub(r.club,club)?'true':undefined}>
  <td className="co-n">{r.rank===null?'—':`${r.rank}${sharedRank(rows,r.rank)?'=':''}`}</td>
  <td><CoachLink name={r.coach} className="co-strong"/></td>
  <td><span className="co-club"><ClubCrest name={r.club}/><TeamLink name={r.club}>{teamName(r.club)}</TeamLink></span></td>
  <td className="co-muted">{day(r.since)}</td><td className="co-n">{r.record.n}</td><td className="co-n">{wdl(r.record)}</td><td className="co-n">{r.record.gf}–{r.record.ga}</td><td className="co-n co-strong">{ppgText(r.record)}</td></tr>;
 return <section className="co-page" aria-labelledby="co-title">
  <header className="co-head"><div><h1 id="co-title">{t('Coaches')}</h1><p>{t('Head coaches by points per league match since they took over')} · {season}</p></div>
   <label className="co-search"><Search size={16} aria-hidden/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Find a coach')} aria-label={t('Find a coach')}/></label></header>
  {found.length>0&&<ul className="co-found" aria-label={t('Coaches found')}>{found.map(f=><li key={f.name}><CoachLink name={f.name} className="co-strong"/>{f.spell&&<small>{teamName(f.spell.club)} · {day(f.spell.to,{month:'short',year:'numeric'})}</small>}</li>)}</ul>}
  {query.trim().length>=2&&!found.length&&<p className="co-muted">{t('No coach with that name in the official starting lists.')}</p>}
  <div className="co-tabs" role="group" aria-label={t('League')}>{leagues.map(l=><button type="button" key={l.tournament} aria-pressed={l.tournament===tournament} onClick={()=>setPick(l.tournament)}>{label(l.tournament)}</button>)}</div>
  <div className="co-grid">
   <article className="co-card"><header><h2>{tournament!==null?<CompetitionLink tournament={tournament}>{label(tournament)}</CompetitionLink>:t('League')}</h2><small>{t('League matches only, current spell with the club')}</small></header>
    <div className="co-scroll"><table className="co-table"><thead><tr><th className="co-n">#</th><th>{t('Coach')}</th><th>{t('Club')}</th><th>{t('First match')}</th><th className="co-n">{t('P')}</th><th className="co-n">{t('W-D-L')}</th><th className="co-n">{t('Goals')}</th><th className="co-n">{t('Pts per match')}</th></tr></thead>
     <tbody>{ranked.map(row)}{rest.length>0&&<tr className="co-sub"><th colSpan={8}>{t('Fewer than {n} league matches',{n:3})}</th></tr>}{rest.map(row)}</tbody></table></div>
   </article>
   <article className="co-card"><header><h2>{t('Changes of coach this season')}</h2><small>{t('Date = first match with the new name on the sheet')}</small></header>
    {changes.length?<ul className="co-changes">{changes.map(c=><li key={c.club+c.date}><div><span className="co-club"><ClubCrest name={c.club}/><TeamLink name={c.club}>{teamName(c.club)}</TeamLink></span><small>{day(c.date,{day:'numeric',month:'short'})}{c.preseason?` · ${t('close season')}`:''}</small></div>
     <p>{c.from?<CoachLink name={c.from}/>:'—'} <ArrowRight size={13} aria-hidden/> <CoachLink name={c.to} className="co-strong"/> <small>{t('{n} matches',{n:c.games})}</small></p></li>)}</ul>:<p className="co-muted">{t('No change of coach this season.')}</p>}
   </article>
  </div>
  <p className="co-foot">{t('From the official starting lists: names as printed there. A match whose list names no head coach is not counted; a name on one list between two matches of the same coach is a note, not a change.')}</p>
 </section>;
}

function Tile({label,value,sub}:{label:string;value:ReactNode;sub?:ReactNode}){return <div className="co-tile"><small>{label}</small><strong>{value}</strong>{sub&&<span>{sub}</span>}</div>;}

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
 const table=current&&leagueId!==null&&league[league.length-1].season===season?leagueCoachTable(data.games,data.spells,leagueId):[];
 const mine=table.find(r=>r.coach===name);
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
     {leagueName(league[league.length-1])&&<span>{leagueName(league[league.length-1])}{mine?.rank?` · ${t('#{n} of {m} coaches',{n:mine.rank,m:table.filter(r=>r.rank!==null).length})}`:''}</span>}
     <span>{current?t('First match with the club {d}',{d:day(latest.from)}):t('With the club {a} – {b}',{a:day(latest.from,{month:'short',year:'numeric'}),b:day(latest.to,{month:'short',year:'numeric'})})}</span></p>}</div>
   <div className="co-hero-side">{showOpposition&&<a className="co-cta" href={opposition}>{t('Opposition report: {club}',{club:teamName(latest!.club)})}<ArrowRight size={15} aria-hidden/></a>}
    <small>{t('Official starting-list spelling: {name}',{name:(data.file.spellings?.[name]??[name]).join(' / ')})}</small></div>
  </header>

  {latest&&<section className="co-tiles" aria-label={t('Current spell')}>
   <Tile label={current?t('Matches with {club}',{club:teamName(latest.club)}):t('Last spell')} value={rec.n} sub={<>{t('All competitions')} · <b data-r="W">{t('W')} {rec.w}</b> · <b data-r="D">{t('D')} {rec.d}</b> · <b data-r="L">{t('L')} {rec.l}</b></>}/>
   <Tile label={t('Points per league match')} value={ppgText(record(league))} sub={mine?.rank?t('#{n} of {m} coaches in the league',{n:`${mine.rank}${sharedRank(table,mine.rank)?'=':''}`,m:table.filter(r=>r.rank!==null).length}):t('{n} league matches',{n:league.length})}/>
   <Tile label={t('Scored – conceded')} value={`${rec.gf}–${rec.ga}`} sub={t('{n} matches',{n:rec.n})}/>
   <Tile label={t('Main formation')} value={shape.list[0]?.[0]??'—'} sub={shape.read?t('{n} of {m} matches with the formation read',{n:shape.list[0][1],m:shape.read}):t('No line-up graphic read')}/>
   <Tile label={t('First substitution (average)')} value={subs.firstAvg!==null?`${Math.round(subs.firstAvg)}′`:'—'} sub={subs.perMatch!==null?t('{n} changes per match',{n:subs.perMatch.toFixed(1)}):t('Events not read')}/>
  </section>}

  <div className="co-cols">
   <div className="co-col">
    <article className="co-card"><header><h2>{t('Recent matches')}</h2><small>{t('{n} matches on the official lists',{n:games.length})}</small></header>
     <div className="co-scroll"><table className="co-table"><thead><tr><th>{t('Date')}</th><th>{t('Competition')}</th><th>{t('Opponent')}</th><th className="co-n">{t('Result')}</th><th>{t('Opponent coach')}</th></tr></thead>
      <tbody>{games.slice(0,8).map(g=><tr key={g.id+(g.home?'h':'a')} aria-current={club&&sameClub(g.opponent,club)?'true':undefined}><td className="co-muted">{day(g.date,{day:'numeric',month:'short',year:'2-digit'})}</td><td><Comp g={g}/></td>
       <td><small className="co-muted">{g.home?t('Home'):t('Away')}</small> <TeamLink name={g.opponent} season={g.season}>{teamName(g.opponent)}</TeamLink></td>
       <td className="co-n"><span className="co-result"><Res r={g.result}/><Score g={g}/></span></td><td>{g.opponentCoach?<CoachLink name={g.opponentCoach}/>:<span className="co-muted">—</span>}</td></tr>)}</tbody></table></div>
    </article>
    <article className="co-card"><header><h2>{t('Career')}</h2><small>{t('Official data from 2025/26')}</small></header>
     <div className="co-scroll"><table className="co-table"><thead><tr><th>{t('Season')}</th><th>{t('Club')}</th><th>{t('Competition')}</th><th>{t('Spell')}</th><th className="co-n">{t('P')}</th><th className="co-n">{t('W-D-L')}</th><th className="co-n">{t('Goals')}</th><th className="co-n">{t('Pts per match')}</th></tr></thead>
      <tbody>{careerRows(data.spells,name).map(r=><tr key={r.season+r.club+r.kind}><td>{r.season}</td><td><span className="co-club"><ClubCrest name={r.club}/><TeamLink name={r.club} season={r.season}>{teamName(r.club)}</TeamLink></span></td><td>{r.league?(()=>{const d=competitionById(r.games[0].tournament);return d&&r.season===season?<CompetitionLink tournament={d.tournament}>{t(competitionShort(d))}</CompetitionLink>:t(leagueLabel(r.kind))})():t('Cups')}</td>
       <td className="co-muted">{day(r.from,{day:'numeric',month:'short'})} – {day(r.to,{day:'numeric',month:'short',year:'numeric'})}</td><td className="co-n">{r.record.n}</td><td className="co-n">{wdl(r.record)}</td><td className="co-n">{r.record.gf}–{r.record.ga}</td><td className="co-n co-strong">{r.league?ppgText(r.record):'—'}</td></tr>)}</tbody></table></div>
     {oneOffs.length>0&&<p className="co-note">{oneOffs.map(o=><span key={o.club+o.game.date}>{t('Named on the starting list of {club} for one match ({d}) during {coach}’s spell — not counted as a spell.',{club:teamName(o.club),d:day(o.game.date),coach:coachDisplay(o.between)})}</span>)}</p>}
    </article>
   </div>
   <div className="co-col co-col-side">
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
/** One line: "Head coach <name>" for a club now (team page header, Home). */
export function CoachLine({club,link=true}:{club:string;link?:boolean}){
 const {t}=useI18n();
 const coaches=useCoaches();
 const s=coaches.data?currentSpell(coaches.data.spells,club):null;
 if(!s)return null;
 return <span className="co-inline">{t('Head coach')} {link?<CoachLink name={s.coach}/>:coachDisplay(s.coach)}</span>;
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
  <div className="co-sbs-row"><b>{t('{n} matches',{n:a.rec.n})} · {wdl(a.rec)}</b><span>{t('This season')}</span><b>{b?`${t('{n} matches',{n:b.rec.n})} · ${wdl(b.rec)}`:'—'}</b></div>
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
