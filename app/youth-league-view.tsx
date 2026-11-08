"use client";
/**
 * League & Stats › U-21 (owner, 7 Nov 2026: "จัดเลยครับผม U-21"): the PEA U-21 Youngster League as its own competition
 * — its two group tables, results and fixtures, and its players next to their senior registrations this season.
 * Loaded on its own (application/youth-league.ts), never mixed into the senior pages. Official data only; an unknown
 * figure is "—".
 */
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,ChevronLeft,ChevronRight} from 'lucide-react';
import type {PublicDataset,PublicPlayer} from '@/application/public-dataset';
import {competitionShort} from '@/application/football-store';
import {loadYouthLeague,loadYouthLineups,youthGoals,youthGroups,youthCrossTable,youthMatches,youngsters,youthMinutesShare,youthRecords,type YoungsterRow,type YouthRecord} from '@/application/youth-league';
import type {StandingsRow} from '@/application/public-dataset';
import {competitionTotals,playerLeaders} from '@/application/competition-stats';
import {ageOn,toTeamPlayer} from '@/application/team-players';
import {ClubCrest as Crest} from './club-crest';
import {tr,teamTr,personTr,useI18n} from './i18n';
import {roundText} from './round-label';
import {OpponentPlayerProfile} from './opponent-player-profile';
import './team-players.css';
import './league-stats.css';
import './youth-league.css';

type Tab='table'|'results'|'players'|'chances';
const urlParam=(k:string)=>typeof window==='undefined'?null:new URLSearchParams(window.location?.search??'').get(k);
const show=(v:number|null|undefined)=>v===null||v===undefined?'—':String(v);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
/** A U-21 player's address in the page (?u21Player=), unique per club: "<team id>~<row key>". */
const playerKey=(p:PublicPlayer)=>`${p.teamId}~${toTeamPlayer(p).rowKey}`;
/** Opens a U-21 player's profile; `list` = the players the profile can step through (the list it was opened from). */
type OpenPlayer=(p:PublicPlayer,list?:PublicPlayer[])=>void;
/** Opens a U-21 club's page inside this view. */
type OpenClub=(team:string)=>void;
/** A senior player's profile on the senior club page (as League & Stats opens it). */
const openSeniorPlayer=(team:string,p:PublicPlayer)=>{const u=new URL(location.href);u.searchParams.set('team',team);u.searchParams.set('opponentPlayer',toTeamPlayer(p).rowKey);history.pushState(null,'',u);dispatchEvent(new PopStateEvent('popstate'));};

export function YouthLeagueView({season,competitions,onCompetition,onTeam,clubName}:{season:string;
 /** The senior competitions, for the competition chips. */ competitions:PublicDataset[];onCompetition:(id:number)=>void;
 /** The viewer's club (Youth minutes marks it and opens on its league). */ clubName:string;
 /** Opens a senior club's page (U-21 clubs are their senior clubs' youth teams). */ onTeam:(name:string)=>void}){
 const {locale}=useI18n();
 const [state,setState]=useState<{status:'loading'|'loaded'|'failed';league:PublicDataset|null}>({status:'loading',league:null});
 const [retry,setRetry]=useState(0);
 useEffect(()=>{let live=true;setState({status:'loading',league:null});
  loadYouthLeague(season).then(league=>{if(live)setState({status:'loaded',league})},()=>{if(live)setState({status:'failed',league:null})});
  return()=>{live=false};},[season,retry]);
 const [tab,setTab]=useState<Tab>(()=>{const t=urlParam('stats');return t==='results'||t==='players'||t==='chances'?t:'table'});
 const choose=(t:Tab)=>{setTab(t);const u=new URL(location.href);if(t==='table')u.searchParams.delete('stats');else u.searchParams.set('stats',t);history.replaceState(history.state,'',u);};
 const label=(d:PublicDataset)=>tr(competitionShort(d)).replace(/\s*\d{4}\/\d{2,4}$/,'');
 const league=state.league;
 // Player profile (owner, 8 Nov 2026: "สามารถกดและไปโผล่โปรไฟล์นักเตะได้"): opened from any name on this page, in the
 // same frame as Player search's profile; the address keeps it, so Back closes it.
 const [open,setOpen]=useState<string|null>(()=>urlParam('u21Player'));
 const [stepList,setStepList]=useState<string[]>([]);
 const openedHere=useRef(false);
 const title=useRef<HTMLHeadingElement|null>(null);
 useEffect(()=>{const read=()=>setOpen(new URLSearchParams(location.search).get('u21Player'));addEventListener('popstate',read);return()=>removeEventListener('popstate',read);},[]);
 useEffect(()=>{if(open)title.current?.focus();},[open]);
 const openPlayer:OpenPlayer=(p,list)=>{const k=playerKey(p);const u=new URL(location.href);u.searchParams.set('u21Player',k);history.pushState(history.state,'',u);openedHere.current=true;setStepList((list??[p]).map(playerKey));setOpen(k);scrollTo({top:0});};
 const closePlayer=()=>{if(openedHere.current){openedHere.current=false;history.back();return}const u=new URL(location.href);u.searchParams.delete('u21Player');history.replaceState(history.state,'',u);setOpen(null);};
 const stepPlayer=(k:string)=>{const u=new URL(location.href);u.searchParams.set('u21Player',k);history.replaceState(history.state,'',u);setOpen(k);};
 // U-21 club page (owner, 8 Nov 2026: "หน้าทีม U-21"): its records, results with scorers and squad, inside this view.
 const [club,setClub]=useState<string|null>(()=>urlParam('u21Club'));
 const clubHere=useRef(false);
 useEffect(()=>{const read=()=>setClub(new URLSearchParams(location.search).get('u21Club'));addEventListener('popstate',read);return()=>removeEventListener('popstate',read);},[]);
 const openClub:OpenClub=team=>{const u=new URL(location.href);u.searchParams.set('u21Club',team);history.pushState(history.state,'',u);clubHere.current=true;setClub(team);scrollTo({top:0});};
 const closeClub=()=>{if(clubHere.current){clubHere.current=false;history.back();return}const u=new URL(location.href);u.searchParams.delete('u21Club');history.replaceState(history.state,'',u);setClub(null);};
 const seniorNames=useMemo(()=>new Set(competitions.flatMap(d=>d.teams.map(t=>t.name))),[competitions]);
 if(open&&league){
  const all=league.teams.flatMap(t=>(league.squads[String(t.id)]??[]).map(p=>({p,team:t.name})));
  const hit=all.find(x=>playerKey(x.p)===open)??null;
  const i=stepList.indexOf(open),prev=i>0?stepList[i-1]:null,next=i>=0&&i<stepList.length-1?stepList[i+1]:null;
  return <div className="gm-public-squad psx-profile-wrap yl-profile"><article className="to-panel tp-profile-shell" aria-label={tr('Player profile')}>
   <div className="tp-profile-bar"><button className="to-back" onClick={closePlayer}><ArrowLeft size={16}/>{tr('Back to the U-21 league')}</button>
    {hit&&<span className="tp-crumb">{tr('U-21 League')} › {teamTr(hit.team)} › {personTr(hit.p.name,hit.p.nameTh)}</span>}
    {i>=0&&stepList.length>1&&<nav className="tp-step" aria-label={tr('Players')}><button type="button" disabled={!prev} onClick={()=>prev&&stepPlayer(prev)}><ChevronLeft size={16} aria-hidden/>{tr('Previous player')}</button>
     <span>{i+1} / {stepList.length}</span><button type="button" disabled={!next} onClick={()=>next&&stepPlayer(next)}>{tr('Next player')}<ChevronRight size={16} aria-hidden/></button></nav>}
   </div>
   {hit?<OpponentPlayerProfile key={open} player={toTeamPlayer(hit.p)} club={hit.team} titleRef={title} youth/>:<h2 ref={title} tabIndex={-1}>{tr('Player unavailable')}</h2>}
  </article></div>;
 }
 return <section className="ls yl" data-tab={tab} aria-label={tr('League & Stats')}>
  <header className="ls-head">
   <h1>{tr('League & Stats')}</h1>
   <div className="md-competitions ls-comps" role="group" aria-label={tr('Competition')}>
    {competitions.map(d=><button key={d.tournament} type="button" aria-pressed={false} onClick={()=>onCompetition(d.tournament)} title={label(d)}>{label(d)}</button>)}
    <button type="button" aria-pressed title={tr('U-21 Youngster League')}>U-21</button>
   </div>
   <nav className="ls-tabs" aria-label={tr('League & Stats sections')}>{([['table','Table'],['results','Results & fixtures'],['players','Young players'],['chances','Youth minutes']] as const).map(([k,l])=><button key={k} type="button" aria-pressed={tab===k} onClick={()=>choose(k)}>{tr(l)}</button>)}</nav>
  </header>
  {state.status==='loading'?<p className="md-empty-inline" role="status">{tr('Loading the U-21 league…')}</p>
  :state.status==='failed'?<p className="md-empty-inline" role="alert">{tr('The U-21 league did not load.')} <button type="button" onClick={()=>setRetry(n=>n+1)}>{tr('Try again')}</button></p>
  :!league?<p className="md-empty-inline">{tr('No U-21 league in the official data for {season}.',{season})}</p>
  :<>
   <p className="yl-format"><b>{locale==='th'?(league.competition?.nameTh??league.competition?.name):league.competition?.name}</b> {tr('Two groups of eight. Each club plays its own group home and away and the other group once (22 matches). A draw goes to penalties: the winner gets 2 points, the loser 1. Then the clubs placed the same in each group meet; 1st v 1st plays for the title.')}</p>
   {club?<YouthClub league={league} season={season} team={club} onBack={closeClub} onPlayer={openPlayer} onSenior={seniorNames.has(club)?()=>onTeam(club):null}/>
   :tab==='table'?<YouthTable league={league} season={season} onTeam={openClub} onPlayer={openPlayer}/>:tab==='results'?<YouthResults league={league} season={season} onPlayer={openPlayer} onClub={openClub}/>
   :tab==='players'?<YouthPlayers league={league} senior={competitions} onTeam={onTeam} onClub={openClub} onPlayer={openPlayer}/>
   :<YouthChances senior={competitions} clubName={clubName} onTeam={onTeam}/>}
  </>}
 </section>;
}

function PlayerName({p,onPlayer,list,children}:{p:PublicPlayer;onPlayer:OpenPlayer;list?:PublicPlayer[];children?:ReactNode}){
 return <button type="button" className="yl-player" onClick={()=>onPlayer(p,list)} title={tr('Open the player profile')}>{children??personTr(p.name,p.nameTh)}</button>;
}

function Club({name,onTeam,u21=true}:{name:string;onTeam?:(name:string)=>void;/** The link opens the U-21 club page (else the senior one). */u21?:boolean}){
 const body=<><Crest name={name}/><span>{teamTr(name)}</span></>;
 return onTeam?<button type="button" className="md-club-button" onClick={()=>onTeam(name)} title={tr(u21?'Open the U-21 club page':'Open the senior club page')}>{body}</button>:<span className="md-club-button">{body}</span>;
}

function Standings({rows,onTeam}:{rows:StandingsRow[];onTeam:(name:string)=>void}){
 return <table className="ls-table"><thead><tr>{['#','Club','P','W','D','L','GF','GA','GD','Pts'].map(t=><th key={t}>{tr(t)}</th>)}<th>{tr('Last 5')}</th></tr></thead>
  <tbody>{rows.map(r=><tr key={r[1]}><td>{show(r[0])}</td><td><Club name={r[1]} onTeam={onTeam}/></td>
   {[r[2],r[3],r[4],r[5],r[6],r[7]].map((v,i)=><td key={i}>{show(v)}</td>)}<td>{r[8]===null?'—':r[8]>0?`+${r[8]}`:r[8]}</td><td className="ls-pts">{show(r[9])}</td>
   <td><span className="ls-form">{(r[10]||'').split('').map((c,i)=><i key={i} data-result={c}>{tr(c)}</i>)}</span></td></tr>)}</tbody></table>;
}

function YouthTable({league,season,onTeam,onPlayer}:{league:PublicDataset;season:string;onTeam:(name:string)=>void;onPlayer:OpenPlayer}){
 const groups=useMemo(()=>youthGroups(league),[league]);
 const cross=useMemo(()=>youthCrossTable(league),[league]);
 const [view,setView]=useState<'groups'|'cross'>('groups');
 const totals=useMemo(()=>competitionTotals(league,[],season),[league,season]);
 const leaders=useMemo(()=>playerLeaders(league,12),[league]);
 return <>
  <dl className="ls-kpis">
   <div><dt>{tr('Played')}</dt><dd>{totals.played}<small> / {totals.scheduled} {tr('matches')}</small></dd></div>
   <div><dt>{tr('Goals')}</dt><dd>{totals.goals}<small> {totals.goalsPerMatch===null?'':tr('{n} per match',{n:totals.goalsPerMatch.toFixed(2)})}</small></dd></div>
   <div><dt>{tr('Clubs')}</dt><dd>{league.teams.length}</dd></div>
  </dl>
  {cross&&<div className="ls-seg yl-view" role="group" aria-label={tr('Table view')}>
   <button type="button" aria-pressed={view==='groups'} onClick={()=>setView('groups')}>{tr('Group matches')}</button>
   <button type="button" aria-pressed={view==='cross'} onClick={()=>setView('cross')}>{tr('Cross-group matches')}</button>
   <small>{tr('The official data keeps the group matches and the cross-group matches in separate tables.')}</small></div>}
  <div className="yl-layout" data-view={view}>
   {view==='cross'&&cross?<article className="ls-card yl-group yl-cross"><header><h2>{tr('Cross-group matches')}</h2><span>{tr('Official table')}</span></header>
    <div className="ls-scroll"><Standings rows={cross} onTeam={onTeam}/></div></article>
   :groups.map(g=><article key={g.group} className="ls-card yl-group">
    <header><h2>{tr(g.group==='GROUP A'?'Group A':g.group==='GROUP B'?'Group B':g.group)}</h2><span>{tr('Official table')}</span></header>
    <div className="ls-scroll"><Standings rows={g.rows} onTeam={onTeam}/></div>
   </article>)}
   <article className="ls-card yl-scorers"><header><h2>{tr('Top scorers')}</h2><span>{tr('goals')}</span></header>
    <ol className="yl-list">{leaders.goals.map(l=><li key={toTeamPlayer(l.player).rowKey}><span><b><PlayerName p={l.player} onPlayer={onPlayer} list={leaders.goals.map(x=>x.player)}/></b><small>{teamTr(l.team)}{l.detail.minutes?` · ${l.detail.minutes}′`:''}</small></span><strong>{l.value}</strong></li>)}
     {!leaders.goals.length&&<li className="md-empty-inline">{tr('No goals recorded yet.')}</li>}</ol>
   </article>
  </div>
 </>;
}

function YouthResults({league,season,onPlayer,onClub}:{league:PublicDataset;season:string;onPlayer:OpenPlayer;onClub:OpenClub}){
 const {locale}=useI18n();
 const all=useMemo(()=>youthMatches(league),[league]);
 // Scorers come from the official match reports (loaded with this tab; 8 Nov 2026).
 const [reports,setReports]=useState<Record<string,unknown>|null>(null);
 useEffect(()=>{let live=true;loadYouthLineups(season).then(r=>{if(live)setReports(r)},()=>{});return()=>{live=false};},[season]);
 const [group,setGroup]=useState<'all'|'GROUP A'|'GROUP B'|'cross'>('all');
 const shown=all.filter(m=>group==='all'||(group==='cross'?m.group===null:m.group===group));
 // Matchweeks as the official data numbers them (a rearranged game keeps its own label), in date order.
 const rounds=useMemo(()=>{const first=new Map<string,string>();for(const m of shown){const k=String(m.round);const d=m.date??'9999';if(!first.has(k)||d<first.get(k)!)first.set(k,d);}
  return [...first.entries()].sort((a,b)=>a[1].localeCompare(b[1])).map(([k])=>k);},[shown]);
 const t=today();
 // Opens on the matchweek of the latest result, a regular matchweek first (a lone rearranged game makes a thin page).
 const results=shown.filter(m=>m.homeScore!==null&&m.date&&m.date<=t).sort((x,y)=>(y.date??'').localeCompare(x.date??''));
 const latest=results.find(m=>typeof m.round==='number')??results[0];
 const lastPlayed=latest?String(latest.round):undefined;
 const [pick,setPick]=useState<string|null>(null);
 const current=pick&&rounds.includes(pick)?pick:lastPlayed??rounds[0]??'';
 const i=rounds.indexOf(current);
 // "4 (ตกค้าง)" = a game of matchweek 4 played later: "Matchweek 4 (rearranged)".
 const roundLabel=(r:string)=>{const m=/^(\d+)\s*(\(ตกค้าง\))?$/.exec(r);return m?`${tr('Matchweek {n}',{n:m[1]})}${m[2]?` ${tr('(rearranged)')}`:''}`:roundText(r)};
 const dateLabel=(d:string)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
 const games=shown.filter(m=>String(m.round)===current);
 return <article className="ls-card yl-results">
  <header><h2>{current?roundLabel(current):tr('Results & fixtures')}</h2>
   <div className="ls-seg" role="group" aria-label={tr('Group')}>{([['all','All'],['GROUP A','Group A'],['GROUP B','Group B'],['cross','Cross-group']] as const).map(([k,l])=><button key={k} type="button" aria-pressed={group===k} onClick={()=>{setGroup(k);setPick(null)}}>{tr(l)}</button>)}</div>
   <div className="md-round-controls"><button type="button" aria-label={tr('Previous matchweek')} disabled={i<=0} onClick={()=>setPick(rounds[i-1])}><ChevronLeft size={16}/></button>
    <select aria-label={tr('Matchweek')} value={current} onChange={e=>setPick(e.target.value)}>{rounds.map(r=><option key={r} value={r}>{roundLabel(r)}</option>)}</select>
    <button type="button" aria-label={tr('Next matchweek')} disabled={i<0||i>=rounds.length-1} onClick={()=>setPick(rounds[i+1])}><ChevronRight size={16}/></button></div>
  </header>
  <div className="ls-scroll"><ul className="yl-games">{games.map(m=>{const done=m.homeScore!==null&&m.awayScore!==null;const pens=done&&m.homePenalties!==null&&m.awayPenalties!==null&&m.homeScore===m.awayScore;
   return <li key={m.providerMatchId}>
    <span className="yl-tag">{m.date?dateLabel(m.date):'—'}{m.kickoffAsDisplayed?` · ${m.kickoffAsDisplayed}`:''}<br/>{m.group===null?tr('Cross-group'):tr(m.group==='GROUP A'?'Group A':'Group B')}</span>
    <button type="button" className="yl-side yl-home yl-club-link" onClick={()=>onClub(m.home)} title={tr('Open the U-21 club page')}><span>{teamTr(m.home)}</span><Crest name={m.home}/></button>
    <strong className="yl-score" data-pending={!done&&!!m.date&&m.date<t||undefined}>{done?`${m.homeScore}–${m.awayScore}`:m.date&&m.date<t?tr('No result yet'):tr('vs')}{pens?<small>{tr('pens {h}–{a}',{h:m.homePenalties!,a:m.awayPenalties!})}</small>:null}</strong>
    <button type="button" className="yl-side yl-club-link" onClick={()=>onClub(m.away)} title={tr('Open the U-21 club page')}><Crest name={m.away}/><span>{teamTr(m.away)}</span></button>
    <small className="yl-venue">{locale==='th'?m.venueTh??m.venue??'':m.venue??''}</small>
    {done&&reports&&<Scorers league={league} report={reports[String(m.providerMatchId)]} onPlayer={onPlayer}/>}
   </li>})}
   {!games.length&&<li className="md-empty-inline">{tr('No matches.')}</li>}</ul></div>
 </article>;
}

/** A match's goals under its score, home side on the left; a name opens the profile. */
function Scorers({league,report,onPlayer}:{league:PublicDataset;report:unknown;onPlayer:OpenPlayer}){
 const goals=youthGoals(league,report);
 if(!goals?.length)return null;
 const side=(s:'home'|'away')=>goals.filter(g=>g.side===s).map((g,i)=><span key={i}>{g.player?<PlayerName p={g.player} onPlayer={onPlayer}/>:g.name}<small> {g.minute}′{g.type==='penalty_goal'?` ${tr('(pen)')}`:g.type==='own_goal'?` ${tr('(og)')}`:''}</small></span>);
 return <div className="yl-scorers-line"><p className="yl-home">{side('home')}</p><i aria-hidden>⚽</i><p>{side('away')}</p></div>;
}

type SortKey='minutes'|'goals'|'apps'|'age';
type SeniorFilter='all'|'played'|'not';
function YouthPlayers({league,senior,onTeam,onClub,onPlayer}:{league:PublicDataset;senior:PublicDataset[];onTeam:(name:string)=>void;onClub:OpenClub;onPlayer:OpenPlayer}){
 const rows=useMemo(()=>youngsters(league,senior,d=>competitionShort(d)),[league,senior]);
 // Senior football: all / has played / not yet — "not yet" with U-21 minutes is the list of who might be ready next.
 const [seniorFilter,setSeniorFilter]=useState<SeniorFilter>('all');
 // Clubs also field over-age players in this league (7 Nov 2026: 72 of 436 who played were 22 or older).
 const [young,setYoung]=useState(true);
 // Most U-21 players are on a senior registration list; what a coach wants is who has actually played senior football.
 const played=(r:YoungsterRow)=>r.senior.filter(x=>(x.apps??0)>0);
 const [query,setQuery]=useState('');
 const [sort,setSort]=useState<SortKey>('minutes');
 const t=today();
 const q=query.trim().toLocaleLowerCase();
 const val=(r:YoungsterRow,k:SortKey)=>k==='age'?ageOn(r.player.dateOfBirth??null,t):k==='apps'?r.player.stats.appearances??null:k==='goals'?r.player.stats.goals??null:r.player.stats.minutes??null;
 const isYoung=(r:YoungsterRow)=>{const a=ageOn(r.player.dateOfBirth??null,t);return a!==null&&a<=21};
 const bySenior=(r:YoungsterRow)=>seniorFilter==='all'||(seniorFilter==='played'?played(r).length>0:played(r).length===0);
 const shown=rows.filter(r=>(!young||isYoung(r))&&bySenior(r)&&(!q||[r.player.name,r.player.nameTh??'',r.team,teamTr(r.team)].some(s=>s.toLocaleLowerCase().includes(q))))
  .sort((a,b)=>{const x=val(a,sort),y=val(b,sort);if(x===null)return 1;if(y===null)return -1;return sort==='age'?x-y:y-x;});
 const base=rows.filter(r=>!young||isYoung(r));
 const counts={all:base.length,played:base.filter(r=>played(r).length>0).length,not:base.filter(r=>played(r).length===0).length};
 const youngCount=rows.filter(isYoung).length;
 const openSenior=(r:YoungsterRow)=>{const s=r.senior[0];if(!s)return;onTeam(s.team);};
 return <article className="ls-card yl-players">
  <header><h2>{tr('U-21 players')}</h2>
   <label className="yl-check"><input type="checkbox" checked={young} onChange={e=>setYoung(e.target.checked)}/>{tr('Aged 21 or under ({n})',{n:youngCount})}</label>
   <div className="ls-seg yl-senior-seg" role="group" aria-label={tr('Senior football this season')}>{([['all','All ({n})'],['played','Has played senior football ({n})'],['not','No senior game yet ({n})']] as const).map(([k,l])=>
    <button key={k} type="button" aria-pressed={seniorFilter===k} onClick={()=>setSeniorFilter(k)}>{tr(l,{n:counts[k]})}</button>)}</div>
   <input className="yl-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Search player or club')} aria-label={tr('Search player or club')}/>
   <span>{tr('{n} players',{n:shown.length})}</span></header>
  <div className="ls-scroll"><table className="ls-team-table yl-table"><thead><tr>
   <th>{tr('Player')}</th><th>{tr('U-21 club')}</th>
   {(['age','apps','minutes','goals'] as const).map(k=><th key={k} aria-sort={sort===k?'descending':undefined}><button type="button" onClick={()=>setSort(k)}>{tr(k==='age'?'Age':k==='apps'?'Apps':k==='minutes'?'Minutes':'Goals')}</button></th>)}
   <th>{tr('Senior squad this season')}</th></tr></thead>
   <tbody>{shown.map(r=>{const p=r.player,s=p.stats;return <tr key={`${r.team}|${toTeamPlayer(p).rowKey}`}>
    <td className="yl-name"><b><PlayerName p={p} onPlayer={onPlayer} list={shown.map(x=>x.player)}/></b>{p.position?<small>{p.position}</small>:null}</td>
    <td><Club name={r.team} onTeam={onClub} u21/></td>
    <td>{show(ageOn(p.dateOfBirth??null,t))}</td><td>{show(s.appearances)}</td><td>{show(s.minutes)}</td><td>{show(s.goals)}</td>
    <td className="yl-senior">{played(r).length?played(r).map((x,i)=><button key={i} type="button" onClick={()=>openSenior({...r,senior:[x]})} title={tr('Open the senior club page')}>
     {teamTr(x.team)} · {tr(x.competition)} <small>{tr('{a} apps · {m} min',{a:show(x.apps),m:show(x.minutes)})}</small></button>)
     :r.senior.length?<small>{tr('Registered, no senior game yet')}</small>:<small>—</small>}</td>
   </tr>})}</tbody></table>
   {!shown.length&&<p className="md-empty-inline">{tr('No players match.')}</p>}</div>
 </article>;
}

/**
 * Youth minutes (owner, 8 Nov 2026: "ทีมไหนให้โอกาสเด็ก"): in each senior league, the share of the club's league minutes
 * played by players aged 21 or under today, from the official season stats. The viewer's club is marked; the page
 * opens on its league.
 */
function YouthChances({senior,clubName,onTeam}:{senior:PublicDataset[];clubName:string;onTeam:(name:string)=>void}){
 const leagues=senior.filter(d=>{const k=d.competition?.kind;return k==='T1'||k==='T2'||k==='T3'});
 const own=leagues.find(d=>d.teams.some(t=>t.name===clubName))??leagues[0]??null;
 const [pick,setPick]=useState<number|null>(null);
 const d=leagues.find(x=>x.tournament===pick)??own;
 const t=today();
 const rows=useMemo(()=>d?youthMinutesShare(d,t):[],[d,t]);
 if(!d)return <p className="md-empty-inline">{tr('No senior league data.')}</p>;
 const total=rows.reduce((a,r)=>a+(r.minutes??0),0),young=rows.reduce((a,r)=>a+r.youthMinutes,0);
 const avg=total?young/total:null;
 const mine=rows.findIndex(r=>r.team===clubName);
 const max=Math.max(0.0001,...rows.map(r=>r.share??0));
 const pct=(v:number|null)=>v===null?'—':`${(v*100).toFixed(1)}%`;
 return <article className="ls-card yl-chances">
  <header><h2>{tr('Who gives young players minutes')}</h2>
   <div className="ls-seg" role="group" aria-label={tr('League')}>{leagues.map(x=><button key={x.tournament} type="button" aria-pressed={x.tournament===d.tournament} onClick={()=>setPick(x.tournament)}>{tr(competitionShort(x)).replace(/\s*\d{4}\/\d{2,4}$/,'')}</button>)}</div>
   <span>{tr('League average {p}',{p:pct(avg)})}{mine>=0?` · ${tr('{club}: {rank} of {n}',{club:teamTr(clubName),rank:mine+1,n:rows.length})}`:''}</span></header>
  <p className="yl-note">{tr('Share of each club\'s league minutes this season played by players aged 21 or under today, from the official season stats. Weighted age = the age of the players who played, weighted by their minutes.')}</p>
  <div className="ls-scroll"><table className="ls-team-table yl-table yl-chance-table"><thead><tr>
   <th>#</th><th>{tr('Club')}</th><th>{tr('Minutes to players 21 or under')}</th><th>{tr('Minutes')}</th><th>{tr('Players used')}</th><th>{tr('Weighted age')}</th><th>{tr('Most-used young player')}</th></tr></thead>
   <tbody>{rows.map((r,i)=><tr key={r.team} data-own={r.team===clubName||undefined}>
    <td>{i+1}</td><td><Club name={r.team} onTeam={onTeam} u21={false}/></td>
    <td className="yl-share"><span><i style={{width:`${((r.share??0)/max)*100}%`}}/></span><b>{pct(r.share)}</b></td>
    <td>{r.minutes===null?'—':`${r.youthMinutes.toLocaleString()} / ${r.minutes.toLocaleString()}`}</td>
    <td>{r.players}</td><td>{r.avgAge===null?'—':r.avgAge.toFixed(1)}</td>
    <td className="yl-name">{r.top?<><button type="button" className="yl-player" onClick={()=>openSeniorPlayer(r.team,r.top!.player)} title={tr('Open the player profile')}>{personTr(r.top.player.name,r.top.player.nameTh)}</button><small>{tr('{m} min · {a} yrs',{m:r.top.minutes,a:ageOn(r.top.player.dateOfBirth??null,t)??'—'})}</small></>:<small>—</small>}</td>
   </tr>)}</tbody></table></div>
 </article>;
}

function Record({label,r}:{label:string;r:YouthRecord|null}){
 if(!r)return null;
 return <div className="yl-record"><span>{label}{r.rank!==null?<b> · {tr('#{n}',{n:r.rank})}</b>:null}</span>
  <dl>{([['P',r.played],['W',r.won],['D',r.drawn],['L',r.lost],['GF',r.goalsFor],['GA',r.goalsAgainst],['Pts',r.points]] as const).map(([k,v])=><div key={k}><dt>{tr(k)}</dt><dd>{show(v)}</dd></div>)}</dl></div>;
}

/** A U-21 club's page (owner, 8 Nov 2026): official records, every match with its scorers, and the squad. */
function YouthClub({league,season,team,onBack,onPlayer,onSenior}:{league:PublicDataset;season:string;team:string;onBack:()=>void;onPlayer:OpenPlayer;
 /** Opens the senior club page; null when the club has no senior team in this season's data. */ onSenior:(()=>void)|null}){
 const {locale}=useI18n();
 const [reports,setReports]=useState<Record<string,unknown>|null>(null);
 useEffect(()=>{let live=true;loadYouthLineups(season).then(r=>{if(live)setReports(r)},()=>{});return()=>{live=false};},[season]);
 const t=today();
 const info=league.teams.find(x=>x.name===team)??null;
 const rec=useMemo(()=>youthRecords(league,team),[league,team]);
 const games=useMemo(()=>youthMatches(league).filter(m=>m.home===team||m.away===team),[league,team]);
 const squad=useMemo(()=>[...(info?league.squads[String(info.id)]??[]:[])].sort((a,b)=>(b.stats.minutes??-1)-(a.stats.minutes??-1)||a.name.localeCompare(b.name,'en')),[league,info]);
 const used=squad.filter(p=>(p.stats.appearances??0)>0);
 const [showAll,setShowAll]=useState(false);
 const list=showAll?squad:used;
 const dateLabel=(d:string)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
 const scorers=[...used].filter(p=>(p.stats.goals??0)>0).sort((a,b)=>(b.stats.goals??0)-(a.stats.goals??0)).slice(0,3);
 if(!info)return <article className="ls-card"><button className="to-back" onClick={onBack}><ArrowLeft size={16}/>{tr('Back to the U-21 league')}</button><p className="md-empty-inline">{tr('This club is not in the U-21 league.')}</p></article>;
 return <div className="yl-club">
  <header className="ls-card yl-club-head">
   <button className="to-back" onClick={onBack}><ArrowLeft size={16}/>{tr('Back to the U-21 league')}</button>
   <div className="yl-club-who"><Crest name={team}/><div><h2>{teamTr(team)} U-21</h2>
    <p>{rec.group?.group?tr(rec.group.group==='GROUP A'?'Group A':'Group B'):''}{scorers.length?<> · {tr('Top scorers')}: {scorers.map((p,i)=><span key={p.name}>{i?', ':''}<PlayerName p={p} onPlayer={onPlayer} list={scorers}/> {p.stats.goals}</span>)}</>:null}</p></div>
    {onSenior&&<button type="button" className="yl-senior-link" onClick={onSenior}>{tr('Senior club page')} ›</button>}</div>
   <div className="yl-records"><Record label={tr('Group matches')} r={rec.group}/><Record label={tr('Cross-group matches')} r={rec.cross}/></div>
  </header>
  <div className="yl-club-body">
   <article className="ls-card yl-club-games"><header><h2>{tr('Results & fixtures')}</h2><span>{tr('{n} matches',{n:games.length})}</span></header>
    <div className="ls-scroll"><ul className="yl-club-list">{games.map(m=>{const home=m.home===team,opp=home?m.away:m.home,done=m.homeScore!==null&&m.awayScore!==null;
     const f=home?m.homeScore:m.awayScore,a=home?m.awayScore:m.homeScore;
     const pf=home?m.homePenalties:m.awayPenalties,pa=home?m.awayPenalties:m.homePenalties;
     const res=!done?null:f!>a!?'W':f!<a!?'L':pf!==null&&pa!==null&&pf!==undefined&&pa!==undefined&&pf!==pa?(pf>pa?'W':'L'):'D';
     const goals=done&&reports?youthGoals(league,reports[String(m.providerMatchId)])?.filter(g=>g.side===(home?'home':'away'))??null:null;
     return <li key={m.providerMatchId}>
      <span className="yl-tag">{m.date?dateLabel(m.date):'—'}<br/>{tr(home?'Home':'Away')} · {m.group===null?tr('Cross-group'):tr(m.group==='GROUP A'?'Group A':'Group B')}</span>
      <span className="yl-side"><Crest name={opp}/><span>{teamTr(opp)}</span></span>
      <strong className="yl-result" data-result={res??undefined}>{done?`${f}–${a}`:m.date&&m.date<t?tr('No result yet'):tr('vs')}{done&&f===a&&pf!==null&&pa!==null&&pf!==undefined&&pa!==undefined?<small>{tr('pens {h}–{a}',{h:pf,a:pa})}</small>:null}</strong>
      <p className="yl-club-goals">{goals?.map((g,i)=><span key={i}>{g.player?<PlayerName p={g.player} onPlayer={onPlayer}/>:g.name}<small> {g.minute}′{g.type==='penalty_goal'?` ${tr('(pen)')}`:g.type==='own_goal'?` ${tr('(og)')}`:''}</small></span>)}</p>
     </li>})}</ul></div>
   </article>
   <article className="ls-card yl-club-squad"><header><h2>{tr('Squad')}</h2>
    <label className="yl-check"><input type="checkbox" checked={showAll} onChange={e=>setShowAll(e.target.checked)}/>{tr('Show all registered ({n})',{n:squad.length})}</label>
    <span>{tr('{n} players used',{n:used.length})}</span></header>
    <div className="ls-scroll"><table className="ls-team-table yl-table"><thead><tr><th>{tr('Player')}</th><th>{tr('Age')}</th><th>{tr('Apps')}</th><th>{tr('Minutes')}</th><th>{tr('Goals')}</th></tr></thead>
     <tbody>{list.map(p=><tr key={toTeamPlayer(p).rowKey}><td className="yl-name"><b><PlayerName p={p} onPlayer={onPlayer} list={list}/></b>{p.position?<small>{p.position}</small>:null}</td>
      <td>{show(ageOn(p.dateOfBirth??null,t))}</td><td>{show(p.stats.appearances)}</td><td>{show(p.stats.minutes)}</td><td>{show(p.stats.goals)}</td></tr>)}</tbody></table>
     {!list.length&&<p className="md-empty-inline">{tr('No players match.')}</p>}</div>
   </article>
  </div>
 </div>;
}
