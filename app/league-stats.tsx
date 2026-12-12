"use client";
/**
 * League & Stats (owner chose design B, 19 Oct 2026): competition picker, sub-tabs Table · Player stats · Team stats.
 * Every figure comes from the competition's official data (see application/competition-stats.ts).
 */
import {useEffect,useMemo,useRef,useState} from 'react';
import {Trophy} from 'lucide-react';
import {useShrinkRows} from './use-shrink-rows';
import type {PublicDataset,PublicPlayer,StandingsRow} from '@/application/public-dataset';
import {allMatches,competitionKind,competitionShort,standingsGroups} from '@/application/football-store';
import {positionHistory,movement} from '@/application/position-history';
import {archivedMatchReports} from '@/application/match-report';
import {toTeamPlayer} from '@/application/team-players';
import {leagueRules,tableZones,seasonFormat} from '@/application/discipline';
import {competitionTotals,playerLeaders,teamStats,venueTable,type PlayerLeader,type TeamStats} from '@/application/competition-stats';
import {zonesOf,zoneOfClub,zoneDataset,zoneShort,zoneName,nationalStage,zoneRace,type Tie} from '@/application/league-zones';
import {ClubCrest as Crest} from './club-crest';
import {tr,teamTr,personTr,useI18n} from './i18n';
import {MatchLink,fixtureKeyOf} from './app-links';
import {roundText} from './round-label';
import {PositionDepthLeague} from './position-depth';

const ZONE_SHORT:Record<string,string>={champion:'Champion',asia:'ACL Elite',asia2:'ACL Two',promotion:'Promoted',playoff:'Play-off',qualify:'Champions League stage',relegation:'Relegated'};
/** The national stage of a zoned league (Thai League 3's Champions League stage), picked like a zone. */
export const NATIONAL='NATIONAL';
const urlParam=(k:string)=>typeof window==='undefined'?null:new URLSearchParams(window.location.search).get(k);
export type LeagueTab='table'|'players'|'teams'|'positions';
const show=(v:number|string|null|undefined)=>v===null||v===undefined?'—':v;
const pct=(a:number,b:number)=>b?`${Math.round(a/b*100)}%`:'—';
const num=(v:number|null,locale:string)=>v===null?'—':v.toLocaleString(locale==='th'?'th-TH':'en-GB');

/** The official form line; each letter opens that match's report when the club's latest results in this competition
 *  give exactly the same letters (3 Nov) — otherwise the letters stay plain. */
function Form({value,club,competition}:{value:string;club?:string;competition?:PublicDataset|null}){
 const games=club&&competition&&value?competition.matches.filter(m=>m.eventStatus==='FINISHED'&&m.date&&m.homeScore!==null&&m.awayScore!==null&&(m.home===club||m.away===club)).sort((a,b)=>a.date!.localeCompare(b.date!)).slice(-value.length):[];
 const letter=(m:typeof games[number])=>{const f=m.home===club?m.homeScore!:m.awayScore!,a=m.home===club?m.awayScore!:m.homeScore!;return f>a?'W':f<a?'L':'D'};
 const linked=games.length===value.length&&games.every((m,i)=>letter(m)===value[i]);
 return <span className="ls-form" aria-label={`${tr('Recent form')}: ${value||'—'}`}>{value?value.split('').map((v,i)=>linked?<MatchLink key={i} fixtureKey={fixtureKeyOf(games[i].providerMatchId)} className="ls-form-link" title={`${teamTr(games[i].home)} ${games[i].homeScore}–${games[i].awayScore} ${teamTr(games[i].away)}`}><i data-result={v}>{tr(v)}</i></MatchLink>:<i key={i} data-result={v}>{tr(v)}</i>):'—'}</span>;
}

export function LeagueStats({competition,competitions,onCompetition,clubName,season,onTeam,roundPanel,onYouth}:{
 competition:PublicDataset|null;competitions:PublicDataset[];onCompetition:(id:number)=>void;clubName:string;season:string;onTeam:(name:string)=>void;
 /** Opens the U-21 league (its own view, 7 Nov 2026); no chip when absent. */ onYouth?:()=>void;
 /** Cup competitions have no table: their results by round. */ roundPanel:React.ReactNode;
}){
 const {locale}=useI18n();
 const [tab,setTab]=useState<LeagueTab>(()=>{const t=urlParam('stats');return t==='players'||t==='teams'||t==='positions'?t:'table';});
 const [venue,setVenue]=useState<'all'|'home'|'away'>('all');
 const [teamSort,setTeamSort]=useState<keyof TeamStats>('goalsForPerMatch');
 const cup=competition?competitionKind(competition)==='cup':false;
 const zoneKind=competition&&!cup?competitionKind(competition):null,zoneRules=leagueRules(zoneKind);
 // Leagues played in zones (owner, 4 Nov 2026: "ลีค 3 ต้องแยกโซนออกจากกัน"): one zone at a time is the league on this
 // page — table, totals, leaders and team stats — like a division of its own; the national stage is the last choice.
 const zones=useMemo(()=>competition&&!cup?zonesOf(competition):[],[competition,cup]);
 const [zonePick,setZonePick]=useState<Record<number,string>>(()=>{const z=urlParam('zone'),id=Number(urlParam('competition'));return z&&id?{[id]:z}:{}});
 // A link to a zone (team page header "ภาคตะวันออกเฉียงเหนือ", Back) changes the address while this page stays mounted.
 useEffect(()=>{const read=()=>{const z=urlParam('zone'),id=Number(urlParam('competition'));if(id)setZonePick(p=>{if((p[id]??null)===z)return p;const n={...p};if(z)n[id]=z;else delete n[id];return n;});};
  addEventListener('popstate',read);addEventListener('gm-navigation',read);return()=>{removeEventListener('popstate',read);removeEventListener('gm-navigation',read);};},[]);
 const picked=competition?zonePick[competition.tournament]:undefined;
 const zone=!zones.length||!competition?null:picked&&(picked===NATIONAL||zones.some(z=>z.id===picked))?picked:zoneOfClub(competition,clubName)??zones[0].id;
 const national=zone===NATIONAL;
 /** The competition as this page shows it: one zone of a zoned league, else the whole competition. */
 const view=competition&&zone&&!national?zoneDataset(competition,zone):competition;
 // A zone or competition picked here is a step Back returns to (QC 4 Nov: Back after a zone link went to Home).
 const chooseZone=(z:string)=>{if(!competition)return;setZonePick(p=>({...p,[competition.tournament]:z}));const u=new URL(location.href);u.searchParams.set('competition',String(competition.tournament));u.searchParams.set('zone',z);if(u.href!==location.href)history.pushState(history.state,'',u);};
 const chooseCompetition=(id:number)=>{onCompetition(id);const u=new URL(location.href);u.searchParams.set('competition',String(id));u.searchParams.delete('zone');if(u.href!==location.href)history.pushState(history.state,'',u);};
 const format=seasonFormat(zoneKind,season);
 // A zone rule not in this season's announcement (Thai League 3 relegation, 2026/27) is marked as last season's rule.
 const tentative=(z:{confirmed?:boolean}|null)=>Boolean(z&&z.confirmed===false&&format?.status!=='played');
 // A leader opens that player's profile on his team's page (team page › Squad › profile), with Back returning here.
 const openPlayer=(l:PlayerLeader)=>{const ref=toTeamPlayer(l.player).rowKey;const u=new URL(location.href);u.searchParams.set('team',l.team);u.searchParams.set('opponentPlayer',ref);history.pushState(null,'',u);dispatchEvent(new PopStateEvent('popstate'));};
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
 const upcoming=useMemo(()=>allMatches().filter(m=>m.date&&m.date>=today&&String(m.eventStatus??'SCHEDULED')==='SCHEDULED').sort((a,b)=>(a.date!+a.kickoffAsDisplayed).localeCompare(b.date!+b.kickoffAsDisplayed)),[today,competition]);
 const nextOf=(club:string)=>{const m=upcoming.find(x=>x.home===club||x.away===club);return m?{opp:m.home===club?m.away:m.home,home:m.home===club,date:m.date!}:null};
 const zoneOf=(rank:number|null,teams:number)=>rank===null?null:tableZones(zoneKind,teams).find(z=>rank>=z.from&&rank<=z.to)??null;
 const totals=useMemo(()=>view?competitionTotals(view,archivedMatchReports,season):null,[view,season]);
 // A zoned league shows one zone (above); the national-stage groups are on the national view, not in the table.
 const groups=useMemo(()=>view&&!cup?standingsGroups(view).filter(g=>!zones.length||g.group===zone):[],[view,cup,zones,zone]);
 const tableBox=useRef<HTMLDivElement>(null);
 useShrinkRows(tableBox,{min:13,max:28,deps:[tab,venue,zone,competition?.tournament]});
 const leaders=useMemo(()=>view?playerLeaders(view,20):null,[view]);
 // Player stats tab: a longer list (top 25) in each card, scrolling inside the card.
 const longLeaders=useMemo(()=>view?playerLeaders(view,25):null,[view]);
 const teams=useMemo(()=>view?teamStats(view,archivedMatchReports,season):[],[view,season]);
 const label=(d:PublicDataset)=>tr(competitionShort(d));
 const choose=(t:LeagueTab)=>{setTab(t);const u=new URL(location.href);if(t==='table')u.searchParams.delete('stats');else u.searchParams.set('stats',t);history.replaceState(history.state,'',u);};
 return <section className="ls" data-tab={tab} aria-label={tr('League & Stats')}>
  <header className="ls-head">
   <h1>{tr('League & Stats')}</h1>
   <div className="md-competitions ls-comps" role="group" aria-label={tr('Competition')}>{competitions.map(d=><button key={d.tournament} type="button" aria-pressed={d.tournament===competition?.tournament} onClick={()=>chooseCompetition(d.tournament)} title={label(d)}>{label(d).replace(/\s*\d{4}\/\d{2,4}$/,'')}</button>)}
    {onYouth&&<button type="button" aria-pressed={false} onClick={onYouth} title={tr('U-21 Youngster League')}>U-21</button>}</div>
   <nav className="ls-tabs" aria-label={tr('League & Stats sections')}>{([['table','Table'],['players','Player stats'],['teams','Team stats'],...(cup?[]:[['positions','Positions']] as const)] as const).map(([k,l])=><button key={k} type="button" aria-pressed={tab===k} onClick={()=>choose(k)}>{tr(l)}</button>)}</nav>
  </header>
  {competition&&zones.length>0&&<nav className="ls-zonebar" aria-label={tr('League zone')}>
   <span className="ls-zonebar-label">{tr('League zone')}</span>
   <div className="ls-zonechips" role="group" aria-label={tr('League zone')}>{zones.map(z=><button key={z.id} type="button" aria-pressed={zone===z.id} title={tr(zoneName(z.id))} onClick={()=>chooseZone(z.id)} data-own={z.teams.includes(clubName)||undefined}>{zoneShort(z.id,locale)}<small>{z.teams.length}</small></button>)}</div>
   <button type="button" className="ls-zone-national" aria-pressed={national} onClick={()=>chooseZone(NATIONAL)}><Trophy size={14} aria-hidden/>{tr('Champions League stage')}</button>
   {national&&tab!=='table'&&<span className="ls-zonebar-note">{tr('All zones')}</span>}
  </nav>}
  {!competition?<p className="md-empty-inline">{tr('No competition data available yet.')}</p>:tab==='table'&&national?<NationalStage competition={competition} season={season} clubName={clubName} onTeam={onTeam} onZone={chooseZone}/>:tab==='table'?<>
   {totals&&<dl className="ls-kpis">
    <div><dt>{tr('Played')}</dt><dd>{totals.played}<small> / {totals.scheduled} {tr('matches')}</small></dd></div>
    <div><dt>{tr('Goals')}</dt><dd>{totals.goals}<small> {totals.goalsPerMatch===null?'':tr('{n} per match',{n:totals.goalsPerMatch.toFixed(2)})}</small></dd></div>
    <div><dt>{tr('Home win · draw · away win')}</dt><dd>{pct(totals.homeWins,totals.played)} · {pct(totals.draws,totals.played)} · {pct(totals.awayWins,totals.played)}</dd></div>
    <div><dt>{tr('Average attendance')}</dt><dd>{num(totals.attendance,locale)}</dd></div>
    <div><dt>{tr('Yellow · red cards')}</dt><dd>{show(totals.yellow)} · {show(totals.red)}<small> {totals.eventMatches?tr('{n} match reports',{n:totals.eventMatches}):''}</small></dd></div>
   </dl>}
   <div className="ls-table-layout" data-cup={cup||undefined}>
    {cup?roundPanel:<>
    <article className="md-table-panel ls-card">
     <header><h2>{tr('League table')}{zone&&!national?<small className="ls-zone-name"> · {tr(zoneName(zone))}</small>:null}</h2>{!cup&&<div className="ls-seg" role="group" aria-label={tr('Table view')}>{(['all','home','away'] as const).map(v=><button key={v} type="button" aria-pressed={venue===v} onClick={()=>setVenue(v)}>{tr(v==='all'?'Overall':v==='home'?'Home':'Away')}</button>)}</div>}<span>{venue==='all'?tr('Official rank · results to {date}',{date:competition.latestResultDate??'—'}):tr('Computed from official results · points, goal difference, goals')}</span></header>
     <div className="ls-scroll" ref={tableBox} tabIndex={0} aria-label={tr('League standings table')}>{cup?<p className="md-empty-inline">{tr('Cup competition: no league table. Results by round are on the right.')}</p>:groups.map(g=>{
      const rows:StandingsRow[]=venue==='all'?g.rows:venueTable(view!,venue,g.rows.map(r=>r[1])).map((r,i)=>[i+1,r.team,r.played,r.won,r.drawn,r.lost,r.goalsFor,r.goalsAgainst,r.goalsFor-r.goalsAgainst,r.points,''] as const);
      const hist=venue==='all'?positionHistory(view!.matches,g.rows.map(r=>r[1]),new Map(g.rows.map(r=>[r[1],r[0]]))):null;
      return <section key={g.group??'table'}><table className="ls-table"><thead><tr>{['#','Club','P','W','D','L','GF','GA','GD','Pts'].map(t=><th key={t}>{tr(t)}</th>)}{venue==='all'&&<th>{tr('Last 5')}</th>}{venue==='all'&&<th className="ls-next-h">{tr('Next')}</th>}</tr></thead>
       <tbody>{rows.map(r=>{const zone=venue==='all'&&groups.length===1?zoneOf(r[0],g.rows.length):null;const mv=hist?movement(hist.get(r[1])):null,nx=venue==='all'?nextOf(r[1]):null;return <tr key={r[1]} className={r[1]===clubName?'selected':''} data-zone={zone?.kind} data-tentative={tentative(zone)||undefined} title={zone?tr(zone.label):undefined} onClick={e=>{if(!(e.target as HTMLElement).closest('button,a'))onTeam(r[1])}}><td>{show(r[0])}{mv?<i className="ls-move" data-up={mv>0||undefined} title={tr('{n} places since the previous matchday',{n:(mv>0?'+':'')+mv})}>{mv>0?'▲':'▼'}{Math.abs(mv)}</i>:null}</td><td><button className="md-club-button" type="button" onClick={()=>onTeam(r[1])}><Crest name={r[1]}/><span>{teamTr(r[1])}</span></button></td>{r.slice(2,10).map((v,i)=><td key={i} className={i===7?'ls-pts':i===6&&typeof v==='number'&&v>0?'ls-plus':undefined}>{i===6&&typeof v==='number'&&v>0?'+'+v:show(v as number|null)}</td>)}{venue==='all'&&<td><Form value={r[10]} club={r[1]} competition={view}/></td>}{venue==='all'&&<td className="ls-next">{nx?<span title={`${nx.date} · ${teamTr(nx.opp)} · ${nx.home?tr('Home'):tr('Away')}`}><Crest name={nx.opp}/><small>{nx.home?tr('H'):tr('A')}</small></span>:null}</td>}</tr>;})}</tbody></table></section>;})}</div>
     {zoneRules?.zones&&venue==='all'&&groups.length===1&&<p className="ls-zones">{zoneRules.zones.map(z=><span key={z.kind} data-zone={z.kind} data-tentative={tentative(z)||undefined} title={tr(z.label)}><i/>{tr(ZONE_SHORT[z.kind])}{tentative(z)?'*':''}</span>)}
      {zoneRules.status==='reported'?<small title={zoneRules.sources.map(x=>x.title).join(' · ')}>* {tr('Format of last season')}</small>
       :zoneRules.zones.some(z=>tentative(z))?<small>* {tr(zoneRules.zones.find(z=>tentative(z))!.label)}</small>:null}
      {zones.length>0&&<button type="button" className="ls-zones-more" onClick={()=>chooseZone(NATIONAL)}>{tr('How the season works')} →</button>}</p>}
    </article>
    </>}
    <aside className="ls-side">
     {cup?<LeaderCard compact onPlayer={openPlayer} title={tr('Top scorers')} unit={tr('goals')} list={leaders?.goals.slice(0,20)??[]} line={l=>teamTr(l.team)} onMore={()=>choose('players')}/>:<>
      <LeaderCard compact onPlayer={openPlayer} title={tr('Top scorers')} unit={tr('goals')} list={leaders?.goals.slice(0,20)??[]} line={l=>[teamTr(l.team),l.detail.minutes&&l.detail.goals?tr('{n} min per goal',{n:Math.round(l.detail.minutes/l.detail.goals)}):null].filter(Boolean).join(' · ')} onMore={()=>choose('players')}/>
      <TeamHighlights teams={teams} onMore={()=>choose('teams')}/>
     </>}
    </aside>
   </div>
  </>:tab==='positions'&&!cup&&!national?<PositionDepthLeague clubs={groups.flatMap(g=>g.rows.map(r=>r[1]))} season={season} onTeam={onTeam}/>:tab==='players'?<PlayerStats leaders={longLeaders} onPlayer={openPlayer}/>:<TeamTable reports={totals?.eventMatches??0} teams={teams} sort={teamSort} onSort={setTeamSort} clubName={clubName} onTeam={onTeam} locale={locale}/>}
 </section>;
}

const playerName=(p:PublicPlayer)=>personTr(p.name,p.nameTh);
/** Long official names shortened to first and last ("Pedro Henrique Cortes Oliveira Gois" → "Pedro Gois") in compact lists. */
const shortName=(full:string)=>{const w=full.split(/\s+/);return full.length>20&&w.length>2?`${w[0]} ${w[w.length-1]}`:full};
function LeaderCard({title,unit,list,line,value=l=>String(l.value),note,onMore,compact=false,asc=false,onPlayer}:{title:string;unit:string;list:PlayerLeader[];line:(l:PlayerLeader)=>string;value?:(l:PlayerLeader)=>React.ReactNode;note?:string;onMore?:()=>void;compact?:boolean;asc?:boolean;onPlayer?:(l:PlayerLeader)=>void}){
 const [top,...rest]=list;
 // Equal values share a rank (two players on 6 goals are both 1st), as a scorers' table reads.
 const rank=(l:PlayerLeader,i:number)=>compact&&typeof l.value==='number'?1+list.filter(x=>typeof x.value==='number'&&(asc?x.value<(l.value as number):x.value>(l.value as number))).length:i+2;
 const nm=(p:PublicPlayer)=>compact?shortName(playerName(p)):playerName(p);
 return <article className={'ls-card ls-leaders'+(compact?' ls-compact':'')} aria-label={title}><header><h2>{title}</h2>{note&&<span>{note}</span>}</header>
  {top?<><div className="ls-hero" role={onPlayer?'button':undefined} tabIndex={onPlayer?0:undefined} data-link={onPlayer?'':undefined} onClick={onPlayer?()=>onPlayer(top):undefined} onKeyDown={onPlayer?e=>{if(e.key==='Enter')onPlayer(top)}:undefined}><span className="ls-no">{top.player.shirtNumber===null?'—':'#'+top.player.shirtNumber}</span><div><b>{nm(top.player)}</b><small>{teamTr(top.team)}</small></div><strong>{value(top)}<small>{unit}</small></strong></div>
   <ol start={2}>{rest.map((l,i)=><li key={l.player.providerPersonId??i} role={onPlayer?'button':undefined} tabIndex={onPlayer?0:undefined} data-link={onPlayer?'':undefined} onClick={onPlayer?()=>onPlayer(l):undefined} onKeyDown={onPlayer?e=>{if(e.key==='Enter')onPlayer(l)}:undefined}><span className="ls-rank">{rank(l,i)}</span><Crest name={l.team}/><span className="ls-who"><b>{nm(l.player)}</b><small>{line(l)}</small></span><strong>{value(l)}</strong></li>)}</ol></>:<p className="md-empty-inline">{tr('Not recorded yet')}</p>}
  {onMore&&<button type="button" className="ls-more" onClick={onMore}>{tr('All player stats')} →</button>}
 </article>;
}

function PlayerStats({leaders,onPlayer}:{leaders:ReturnType<typeof playerLeaders>|null;onPlayer:(l:PlayerLeader)=>void}){
 if(!leaders)return null;
 const cards=(l:PlayerLeader)=><>{l.detail.yellow}<i className="ls-yc" aria-label={tr('Yellow cards')}/>{l.detail.red?<> {l.detail.red}<i className="ls-rc" aria-label={tr('Red cards')}/></>:null}</>;
 const ast=leaders.assists,va=leaders.videoAssists;
 return <><div className={'ls-grid4'+(ast?' ls-grid5':'')}>
  <LeaderCard compact onPlayer={onPlayer} title={tr('Top scorers')} unit={tr('goals')} list={leaders.goals} note={tr('Goals')} line={l=>[teamTr(l.team),l.detail.minutes&&l.detail.goals?tr('{n} min per goal',{n:Math.round(l.detail.minutes/l.detail.goals)}):null].filter(Boolean).join(' · ')}/>
  <LeaderCard compact onPlayer={onPlayer} title={tr('Clean sheets')} unit={tr('matches')} list={leaders.cleanSheets} note={tr('Goalkeepers')} line={l=>[teamTr(l.team),l.detail.apps!==null&&l.detail.apps!==undefined?tr('{n} apps',{n:l.detail.apps}):null].filter(Boolean).join(' · ')}/>
  <LeaderCard compact onPlayer={onPlayer} asc title={tr('Minutes per goal')} unit={tr('min')} list={leaders.minutesPerGoal} note={tr('At least 2 goals')} line={l=>`${teamTr(l.team)} · ${tr('{g} goals in {m} min',{g:l.detail.goals??0,m:l.detail.minutes??0})}`}/>
  <LeaderCard compact onPlayer={onPlayer} title={tr('Yellow · red cards')} unit="" list={leaders.cards} value={cards} note={tr('Yellow 1 point · red 2')} line={l=>[teamTr(l.team),l.player.position,l.detail.apps!==null&&l.detail.apps!==undefined?tr('{n} apps',{n:l.detail.apps}):null].filter(Boolean).join(' · ')}/>
  {ast&&<LeaderCard compact onPlayer={onPlayer} title={tr('Assists')} unit={tr('assists')} list={ast} note={leaders.assistSource==='video'?tr('From the highlights'):undefined} line={l=>[teamTr(l.team),l.detail.apps!==null&&l.detail.apps!==undefined?tr('{n} apps',{n:l.detail.apps}):null].filter(Boolean).join(' · ')}/>}
 </div>
 {leaders.assistSource==='video'&&va?<p className="ls-note"><b>{tr('Assists')}</b> {tr('Read from the official highlights ({read} of {all} matches with goals): the passer is known for {k} goals; {n} had no assist (penalty, rebound off a save, scramble, own goal…); for {u} a team-mate passed but who can’t be told, so they are not counted.',{read:va.matchesRead,all:va.matchesWithGoals,k:va.known,n:va.none,u:va.unknown})}</p>
 :ast===null?<p className="ls-note"><b>{tr('Assists')}</b> {tr('The official data records {a} assists for the {g} goals credited to players (own goals aside), so assists are not ranked to avoid a wrong order.',{a:leaders.assistsRecorded,g:leaders.goalsRecorded})}{va&&va.matchesWithGoals>0?' '+tr('The highlights have been read for {read} of {all} matches with goals — not enough to rank.',{read:va.matchesRead,all:va.matchesWithGoals}):''}</p>:null}</>;
}

function TeamHighlights({teams,onMore}:{teams:TeamStats[];onMore:()=>void}){
 const best=(k:keyof TeamStats,asc=false)=>[...teams].filter(t=>typeof t[k]==='number').sort((a,b)=>asc?(a[k] as number)-(b[k] as number):(b[k] as number)-(a[k] as number)).slice(0,3);
 const rows:[string,keyof TeamStats,boolean][]=[['Most goals','goalsFor',false],['Fewest conceded','goalsAgainst',true],['Clean sheets','cleanSheets',false],['Home attendance','homeAttendance',false]];
 return <article className="ls-card ls-highlights" aria-label={tr('Team stats')}><header><h2>{tr('Team stats')}</h2></header>
  {rows.map(([label,k,asc])=><section key={label}><h3>{tr(label)}</h3><ol>{best(k,asc).map((t,i)=><li key={t.team} className={i===0?'first':undefined}><Crest name={t.team}/><span>{teamTr(t.team)}</span><b>{typeof t[k]==='number'?(t[k] as number).toLocaleString():'—'}</b></li>)}</ol></section>)}
  <button type="button" className="ls-more" onClick={onMore}>{tr('All team stats')} →</button>
 </article>;
}

// Grouped (26 Oct, WingZab: "make it look good"): attack, defence, discipline, home and away.
const GROUPS:[string,[keyof TeamStats|'scoredFirstRecord',string][]][]=[
 ['Attack',[['goalsForPerMatch','Scored per match'],['failedToScore','Matches without a goal'],['scoredFirstRecord','Won after scoring first'],['lateGoals','Late goals (76′+)']]],
 ['Defence',[['goalsAgainstPerMatch','Conceded per match'],['cleanSheets','Matches without conceding']]],
 ['Discipline',[['yellow','Yellow cards'],['red','Red cards']]],
 ['Home & away',[['homePoints','Home pts'],['awayPoints','Away pts'],['homeAttendance','Avg home crowd']]]];
const COLS:[keyof TeamStats|'scoredFirstRecord',string][]=[['played','P'],...GROUPS.flatMap(g=>g[1])];
const LOW_FIRST=new Set<string>(['goalsAgainstPerMatch','failedToScore','yellow','red']);
function TeamTable({reports,teams,sort,onSort,clubName,onTeam,locale}:{reports:number;teams:TeamStats[];sort:keyof TeamStats;onSort:(k:keyof TeamStats)=>void;clubName:string;onTeam:(n:string)=>void;locale:string}){
 const teamBox=useRef<HTMLDivElement>(null);
 useShrinkRows(teamBox,{min:13,max:28,deps:[sort,teams.length]});
 const sorted=[...teams].sort((a,b)=>{const x=a[sort],y=b[sort];if(typeof x!=='number')return 1;if(typeof y!=='number')return -1;return LOW_FIRST.has(sort)?x-y:y-x;});
 const top=(k:keyof TeamStats,asc=false)=>[...teams].filter(t=>typeof t[k]==='number').sort((a,b)=>asc?(a[k] as number)-(b[k] as number):(b[k] as number)-(a[k] as number))[0];
 const cards:[string,keyof TeamStats,boolean,(t:TeamStats)=>string][]=[['Most goals','goalsFor',false,t=>tr('{n} goals',{n:t.goalsFor})],['Fewest conceded','goalsAgainst',true,t=>tr('{n} conceded',{n:t.goalsAgainst})],['Most clean sheets','cleanSheets',false,t=>tr('{n} matches',{n:t.cleanSheets})],['Biggest home crowd','homeAttendance',false,t=>num(t.homeAttendance,locale)]];
 return <><div className="ls-tops">{cards.map(([label,k,asc,fmt])=>{const t=top(k,asc);return t?<div key={label}><Crest name={t.team}/><span><small>{tr(label)}</small><b>{teamTr(t.team)}</b></span><strong>{fmt(t)}</strong></div>:null;})}</div>
 <article className="ls-card ls-teams"><header><h2>{tr('All teams')}</h2><span>{tr('Click a column to sort · goals, cards and first goals from official match reports')}</span></header>
  <div className="ls-scroll" ref={teamBox} tabIndex={0} aria-label={tr('Team statistics table')}><table className="ls-team-table ls-tt">
   <colgroup><col className="ls-tt-rank"/><col className="ls-tt-club"/>{COLS.map(([k])=><col key={k} data-sorted={sort===k||undefined}/>)}</colgroup>
   <thead><tr className="ls-tt-groups"><th colSpan={3}/>{GROUPS.map(([g,cols])=><th key={g} colSpan={cols.length} data-g={g}><span>{tr(g)}</span></th>)}</tr>
    <tr><th>#</th><th>{tr('Club')}</th>{COLS.map(([k,l])=><th key={k} data-sorted={sort===k||undefined}>{k==='scoredFirstRecord'?<span className="ls-tt-static">{tr(l)}</span>:<button type="button" aria-pressed={sort===k} onClick={()=>onSort(k as keyof TeamStats)}>{k==='yellow'||k==='red'?<i className={k==='yellow'?'ls-yc':'ls-rc'} aria-hidden/>:null}{tr(l)}{sort===k?<i aria-hidden>{LOW_FIRST.has(k)?'▲':'▼'}</i>:null}</button>}</th>)}</tr></thead>
   <tbody>{sorted.map((t,i)=><tr key={t.team} className={t.team===clubName?'selected':''} onClick={e=>{if(!(e.target as HTMLElement).closest('button,a'))onTeam(t.team)}}><td className="ls-tt-n">{typeof t[sort]==='number'?i+1:'—'}</td><td><button className="md-club-button" type="button" onClick={()=>onTeam(t.team)}><Crest name={t.team}/><span>{teamTr(t.team)}</span></button></td>
    {COLS.map(([k])=>{const on=sort===k||undefined;if(k==='scoredFirstRecord')return <td key={k} data-sorted={on}>{t.scoredFirst===null?'—':<span className="ls-tt-frac">{t.scoredFirstWon}<small>/{t.scoredFirst}</small></span>}</td>;
     const v=t[k];if(k==='goalsForPerMatch'||k==='goalsAgainstPerMatch')return <td key={k} data-sorted={on}>{v===null?'—':(v as number).toFixed(1)}</td>;
     if(k==='homeAttendance')return <td key={k} data-sorted={on}>{num(v as number|null,locale)}</td>;
     if(k==='yellow'||k==='red')return <td key={k} data-sorted={on} data-zero={v===0||undefined}>{v===null||v===undefined?'—':v as number}</td>;
     return <td key={k} data-sorted={on} data-zero={v===0||undefined}>{show(v as number|null)}</td>;})}</tr>)}</tbody></table></div>
  <p className="ls-foot">{tr('{n} official match reports with events read for this competition.',{n:reports})}</p>
 </article></>;
}

/**
 * The national stage of a zoned league (Thai League 3's Champions League stage), next to the season's format as the
 * league announced it. Before the stage starts: the race in each zone ("if the season ended today", the places that go
 * through and the gap to the next club). Once played: its group tables and two-legged knockout ties from the data.
 */
function NationalStage({competition,season,clubName,onTeam,onZone}:{competition:PublicDataset;season:string;clubName:string;onTeam:(name:string)=>void;onZone:(zone:string)=>void}){
 const {locale}=useI18n();
 const kind=competitionKind(competition);
 const format=seasonFormat(kind,season);
 const stage=nationalStage(competition);
 const places=tableZones(kind,99).find(z=>z.kind==='qualify')?.to??2;
 const race=zoneRace(competition,places);
 const zones=zonesOf(competition);
 const played=stage.groups.length>0||stage.rounds.length>0;
 const through=new Set(stage.rounds[0]?.ties.flatMap(t=>[t.a,t.b])??[]);
 const final=stage.rounds.find(r=>/^FINAL/i.test(r.round))?.ties[0]??null,third=stage.rounds.find(r=>/THIRD/i.test(r.round))?.ties[0]??null;
 const podium:[string,string|null][]=[['Champion',final?.winner??null],['Runner-up',final?.winner?(final.winner===final.a?final.b:final.a):null],['Third place',third?.winner??null]];
 const club=(name:string)=><button className="md-club-button" type="button" title={teamTr(name)} onClick={()=>onTeam(name)}><Crest name={name}/><span>{teamTr(name)}</span></button>;
 const groupName=(g:string)=>{const x=/GROUP\s+(\w+)/i.exec(g);return x?tr('Group {x}',{x:x[1]}):g};
 const host=(u:string)=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return u}};
 const tie=(t:Tie)=><li key={t.a+t.b} className="ls-tie">
  <span className="ls-tie-team" data-won={t.winner===t.a||undefined}>{club(t.a)}</span>
  <span className="ls-tie-legs">{t.legs.map(m=><MatchLink key={m.providerMatchId} fixtureKey={fixtureKeyOf(m.providerMatchId)} title={`${teamTr(m.home)} ${m.homeScore??'–'}–${m.awayScore??'–'} ${teamTr(m.away)}`}>{m.home===t.a?`${m.homeScore??'–'}–${m.awayScore??'–'}`:`${m.awayScore??'–'}–${m.homeScore??'–'}`}</MatchLink>)}</span>
  <b className="ls-tie-agg" title={tr('Aggregate')}>{t.aggA===null?'–':`${t.aggA}–${t.aggB}`}{t.decided==='penalties'?<small> {tr('pens')}</small>:null}</b>
  <span className="ls-tie-team away" data-won={t.winner===t.b||undefined}>{club(t.b)}</span>
 </li>;
 return <div className="ls-national">
  <article className="ls-card ls-nat-main">
   {played?<>
    <header><h2>{tr('Champions League stage')}</h2><span>{tr('Official results · {season}',{season})}</span></header>
    <div className="ls-nat-scroll">
     {podium.some(p=>p[1])&&<ol className="ls-podium">{podium.map(([label,name])=><li key={label}><small>{tr(label)}</small>{name?club(name):<b>—</b>}</li>)}</ol>}
     <div className="ls-nat-groups">{stage.groups.map(g=><section key={g.group}><h3>{groupName(g.group)}</h3><table className="ls-table ls-mini"><thead><tr><th>#</th><th>{tr('Club')}</th><th>{tr('P')}</th><th>{tr('GD')}</th><th>{tr('Pts')}</th></tr></thead>
      <tbody>{g.rows.map(r=><tr key={r[1]} data-through={through.has(r[1])||undefined} className={r[1]===clubName?'selected':''}><td>{show(r[0])}</td><td>{club(r[1])}</td><td>{show(r[2])}</td><td>{typeof r[8]==='number'&&r[8]>0?'+'+r[8]:show(r[8])}</td><td className="ls-pts">{show(r[9])}</td></tr>)}</tbody></table></section>)}</div>
     {stage.rounds.map(r=><section key={r.round} className="ls-ko"><h3>{roundText(r.round)}<small>{tr('Two legs · aggregate')}</small></h3><ul>{r.ties.map(tie)}</ul></section>)}
    </div>
   </>:<>
    <header><h2>{tr('Race for the Champions League stage')}</h2><span>{tr('If the season ended today: the top {n} of each zone',{n:places})}</span></header>
    <div className="ls-race">{race.map(z=><section key={z.zone}>
     <h3><button type="button" onClick={()=>onZone(z.zone)} title={tr('Open the {zone} table',{zone:tr(zoneName(z.zone))})}>{tr(zoneName(z.zone))}</button><small>{tr('{n} clubs',{n:zones.find(x=>x.id===z.zone)?.teams.length??'—'})}</small></h3>
     <ol><li className="ls-race-head" aria-hidden><span/><span/><small>{tr('P')}</small><small>{tr('Pts')}</small></li>{z.rows.map((r,i)=><li key={r[1]} data-in={i<places||undefined} className={r[1]===clubName?'selected':''}><span className="ls-race-rank">{show(r[0])}</span>{club(r[1])}<small>{show(r[2])}</small><b>{show(r[9])}</b></li>)}</ol>
     <p>{z.gap===null?'—':z.gap===0?tr('Place {r} is level on points',{r:places+1}):tr(z.gap===1?'Place {r} is 1 point behind':'Place {r} is {n} points behind',{r:places+1,n:z.gap})}</p>
    </section>)}</div>
    <ZoneCompare competition={competition} season={season} onZone={onZone}/>
   </>}
  </article>
  <article className="ls-card ls-format">
   <header><h2>{tr('How the season works')}</h2><span>{season}{format?` · ${tr(format.status==='played'?'Season played':'As announced')}`:''}</span></header>
   {format?<ol className="ls-steps">{format.steps.map(s=><li key={s.kind} data-kind={s.kind}><b>{tr(STEP_TITLE[s.kind]??s.kind)}</b><span>{tr(s.text)}</span>
     {s.kind==='zones'&&<span className="ls-step-zones">{zones.map(z=><button key={z.id} type="button" onClick={()=>onZone(z.id)}>{zoneShort(z.id,locale)} <small>{z.teams.length}</small></button>)}</span>}</li>)}</ol>
    :<p className="md-empty-inline">{tr('The format of this season is not recorded yet.')}</p>}
   {format&&<p className="ls-sources">{tr('Sources')}: {format.sources.map((x,i)=>{const h=host(x.url),n=format.sources.slice(0,i).filter(y=>host(y.url)===h).length;return <span key={x.url}>{i?' · ':''}<a href={x.url} target="_blank" rel="noreferrer" title={x.title}>{h}{n?` (${n+1})`:''}</a></span>})}</p>}
  </article>
 </div>;
}
const STEP_TITLE:Record<string,string>={dates:'Season',zones:'Zone stage',qualify:'Who goes through',groups:'Champions League stage',knockout:'Knockout',promotion:'Promotion',relegation:'Relegation'};

/** The zones side by side (national view): clubs, matches played, goals per match, home wins, crowds. */
function ZoneCompare({competition,season,onZone}:{competition:PublicDataset;season:string;onZone:(zone:string)=>void}){
 const {locale}=useI18n();
 const rows=zonesOf(competition).map(z=>{const d=zoneDataset(competition,z.id);return {z,t:competitionTotals(d,archivedMatchReports,season)}});
 if(!rows.length)return null;
 const best=(f:(t:ReturnType<typeof competitionTotals>)=>number|null)=>Math.max(...rows.map(r=>f(r.t)??-1));
 const gpm=best(t=>t.goalsPerMatch),crowd=best(t=>t.attendance);
 return <section className="ls-zcompare" aria-label={tr('Zones compared')}><h3>{tr('Zones compared')}<small>{tr('Zone stage so far')}</small></h3>
  <div className="ls-zcompare-scroll"><table className="ls-table ls-mini"><thead><tr><th>{tr('League zone')}</th><th>{tr('Clubs')}</th><th>{tr('Played')}</th><th>{tr('Goals per match')}</th><th>{tr('Home win · draw · away win')}</th><th>{tr('Average attendance')}</th></tr></thead>
   <tbody>{rows.map(({z,t})=><tr key={z.id}><td><button type="button" className="ls-zlink" onClick={()=>onZone(z.id)}>{tr(zoneName(z.id))}</button></td><td>{z.teams.length}</td><td>{t.played}<small> / {t.scheduled}</small></td>
    <td data-best={t.goalsPerMatch!==null&&t.goalsPerMatch===gpm||undefined}>{t.goalsPerMatch===null?'—':t.goalsPerMatch.toFixed(2)}</td><td>{pct(t.homeWins,t.played)} · {pct(t.draws,t.played)} · {pct(t.awayWins,t.played)}</td>
    <td data-best={t.attendance!==null&&t.attendance===crowd||undefined}>{num(t.attendance,locale)}</td></tr>)}</tbody></table></div></section>;
}
