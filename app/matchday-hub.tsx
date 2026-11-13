"use client";

import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {ArrowUpRight,ChevronLeft,ChevronRight,FileText,MapPin,Play,ShieldCheck,Trophy,Hourglass} from 'lucide-react';
import type {PublicMatch,PublicDataset,StandingsRow} from '@/application/public-dataset';
import {competitions,competitionById,competitionKind,competitionShort,leagueOf,standingsGroups,seasonData} from '@/application/football-store';
import {seasonGames} from './use-fixture-catalog';
import './matchday-hub.css';
import './matchday-v2.css';
import {ClubCrest as Crest} from './club-crest';
import {roundText} from './round-label';
import {TeamOverview,openTeamPage,useTeamRoute} from './team-overview';
import {CompetitionLink} from './app-links';
import {LeagueStats} from './league-stats';
import {zonesOf,zoneOfClub,zoneName} from '@/application/league-zones';
import {getArchivedReportByReference,getMatchReport,type MatchReport} from '../application/match-report';
import {applyPublishedFixture} from '../application/matchday-catalog.mjs';
import {PublishedMatchReport} from './published-match-report';
import {reconcileReviewedEvents as projectReviewedEvents} from '../application/reviewed-event-projection.mjs';
import reviewedFixtures from '../application/reviewed-event-fixtures.json';
import {isFixtureResult as played,isFixtureUpcoming,fixtureDateLabel as dateLabel,fixtureStatusLabel,fixtureScoreLabel,compareFixtureDates,bangkokToday} from '../application/matchday-fixture-state.mjs';
import {useEventCatalog} from './use-event-catalog';
import {usePublicFootballContext} from './public-football-context';
import {tr,teamTr,personTr,useI18n,callName,venueTr} from './i18n';
import {matchFormation} from '../application/formations';
import {goalVideosForMatch} from '../application/goal-videos';
import {SituationChip,WatchGoal,goalKey} from './goal-videos';
import {YouthLeagueView} from './youth-league-view';

type Game = Omit<PublicMatch,'venue'|'date'> & {date:string|null;venue:string|null;fixtureKey:string;sourceReference:string|null;reportRevision:number|null;eventAvailability?:'available'|'unavailable';eventStatus?:'SCHEDULED'|'FINISHED'|'POSTPONED'|'CANCELLED'|'ABANDONED'};
// Tables, form and totals come from the official data of the selected competition (unknown stays "—").
const show=(v:number|string|null)=>v===null?'—':v;
const isCup=(d:PublicDataset|null)=>Boolean(d&&competitionKind(d)==='cup');
/** Competition name in the current language, from the official data. */
/** Competition name in the current language: one short name across the site ("Thai League 2", "FA Cup"),
 *  not the sponsor title of the official data (25 Oct, 1280 walkthrough). */
export function competitionLabel(id:number|null|undefined,_locale?:string){
 const d=id?competitionById(id):null;
 return d?tr(competitionShort(d)):'—';
}
function competitionTotals(d:PublicDataset){
 const finished=d.matches.filter(m=>m.eventStatus==='FINISHED'&&m.homeScore!==null&&m.awayScore!==null);
 const goals=finished.reduce((n,m)=>n+m.homeScore!+m.awayScore!,0);
 const rounds=[...new Set(d.matches.map(m=>m.round))];
 const completed=rounds.filter(r=>{const list=d.matches.filter(m=>m.round===r);return list.length>0&&list.every(m=>m.eventStatus==='FINISHED'||m.eventStatus==='CANCELLED');}).length;
 return {finished,goals,rounds,completed};
}
/** Official recent form from the club's league table (cups have no form line). */
function formRow(name:string):StandingsRow|null{
 const d=leagueOf(name);
 return d?standingsGroups(d).flatMap(g=>g.rows).find(r=>r[1]===name)??null:null;
}
/** League matchday number, or the cup round name. */
const roundLabel=(round:number|string)=>roundText(round);
const keyOf = (m:Game)=>m.fixtureKey;
const SC_EXTRA=14; // extra height of a result row that carries a scorers line
/** W/D/L for the chosen club in a finished match (undefined when no club is chosen or no result). */
const resultFor=(m:Game,club:string)=>!played(m)||club==='All clubs'||(m.home!==club&&m.away!==club)?undefined:(()=>{const f=(m.home===club?m.homeScore:m.awayScore)!,a=(m.home===club?m.awayScore:m.homeScore)!;return f>a?'W':f<a?'L':'D'})();
function Score({game}:{game:Pick<Game,'homeScore'|'awayScore'|'kickoffAsDisplayed'|'eventStatus'>}){return <strong className={'md-score '+(played(game)?'completed':isFixtureUpcoming(game)?'':'status')}>{played(game)||isFixtureUpcoming(game)?fixtureScoreLabel(game):tr(fixtureScoreLabel(game))}</strong>;}
function Form({name}:{name:string}){const row=formRow(name);return <span className="md-form" aria-label={`${tr('Recent form')}: ${row?.[10]||'—'}`}>{String(row?.[10]??'').split('').map((v,i)=><i key={i} data-result={v}>{tr(v)}</i>)}</span>;}

// Below this the calendar and match panels become unusable boxes; shorter windows scroll the page instead.
const MIN_MATCHDAY_HEIGHT=1000;
export function MatchdayViewport({children,minHeight=MIN_MATCHDAY_HEIGHT}:{children:ReactNode;minHeight?:number}){
 const host=useRef<HTMLDivElement>(null);
 const [size,setSize]=useState({width:typeof window==='undefined'?1100:Math.min(1100,window.innerWidth),height:720});
 useEffect(()=>{const el=host.current;if(!el)return;const measure=()=>{const r=el.getBoundingClientRect();
  // One-screen layout (a4-fit.css): use exactly the room left in the window.
  const fit=window.matchMedia('(min-width: 761px) and (min-height: 480px)').matches;
  const host=el.parentElement,hr=host?.getBoundingClientRect(),pad=host?parseFloat(getComputedStyle(host).paddingBottom)||0:0;
  // Never taller than the room the page shell gives us (its bottom padding included), so nothing scrolls.
  const room=hr&&hr.height>0?Math.floor(hr.bottom-pad-r.top):Infinity;
  setSize({width:r.width,height:fit?Math.max(300,Math.min(room,Math.floor(window.innerHeight-r.top-14))):Math.max(minHeight,window.innerHeight-(r.top+window.scrollY)-12)})};measure();const ro=new ResizeObserver(measure);ro.observe(el);window.addEventListener('resize',measure);return()=>{ro.disconnect();window.removeEventListener('resize',measure)}},[minHeight]);
 // Phones get a stacked, scrolling layout instead of a scaled-down desktop canvas.
 if(size.width<760)return <div className="md-compact" ref={host}>{children}</div>;
 const zoom=Math.min(1,size.width/1100);
 return <div className="md-viewport" ref={host} style={{height:size.height}}><div className="md-canvas-viewport"><div className="md-canvas" style={{zoom,width:Math.max(1100,size.width/zoom),height:size.height/zoom}}>{children}</div></div></div>;
}
type MatchdayMode='calendar'|'fixtures'|'competitions';
const TITLE:Record<MatchdayMode,string>={calendar:'Match calendar',fixtures:'Match results',competitions:'League & Stats'};
export function MatchdayHub({mode,clubName='Police Tero FC',season='2026/27'}:{mode:MatchdayMode;clubName?:string;season?:string}){
 if(seasonData().seasonLabel!==season)return <section className="md-hub" aria-label={tr(TITLE[mode])}><header className="md-heading"><h1>{tr(TITLE[mode])}</h1><p>{teamTr(clubName)} · {season}</p></header><div className="md-data-gap" role="status"><h2>{tr('Loading {season}…',{season})}</h2><p>{tr('If this does not finish, no official data has been downloaded for this season yet.')}</p></div></section>;
 // The league table needs room for a full 18-team table without an inner scroll box.
 return <MatchdayViewport minHeight={mode==='competitions'?1220:MIN_MATCHDAY_HEIGHT}><MatchdayContent key={JSON.stringify([clubName,season])} mode={mode} clubName={clubName}/></MatchdayViewport>;
}
function MatchdayContent({mode,clubName='Police Tero FC'}:{mode:'calendar'|'fixtures'|'competitions';clubName?:string}){
 const {locale}=useI18n();
  const teamRoute=useTeamRoute();
  const catalog=useEventCatalog();
  const workspaceId=catalog.workspaceId??catalog.readerClubId??'';
  const [saved,setSaved]=useState<{workspaceId:string;data:unknown;games:Game[]}>(()=>({workspaceId,data:null,games:seasonGames() as Game[]}));
  const savedGames=saved.workspaceId===workspaceId?saved.games:seasonGames() as Game[];
  const projection=useMemo(()=>{
    try{return {games:catalog.data?projectReviewedEvents(savedGames,catalog.data,catalog.readerClubId,reviewedFixtures):savedGames,error:false}}
    catch{return {games:savedGames,error:true}}
  },[savedGames,catalog.data,catalog.readerClubId]);
  const games:Game[]=projection.games;
  // Persist accepted read facts before rendering children. This conditional
  // adjustment avoids an effect's one-frame rollback and cannot loop on a render.
  if(saved.workspaceId!==workspaceId||saved.data!==catalog.data){
    setSaved({workspaceId,data:catalog.data,games});
  }
  // Competition: 'all' for the calendar and fixture list; the Competitions view defaults to the club's league.
  const comps=competitions();
  // A competition link (3 Nov: "ไทยลีก 2", "เอฟเอคัพ" anywhere on the site) opens League & Stats on that competition.
  const linkedCompetition=()=>{if(typeof window==='undefined'||mode==='calendar')return null;const id=Number(new URLSearchParams(window.location?.search??'').get('competition'));return comps.some(d=>d.tournament===id)?id:null};
  const [competition,setCompetition]=useState<number|'all'>(()=>linkedCompetition()??(mode==='calendar'?'all':(leagueOf(clubName)?.tournament??comps[0]?.tournament??'all')));
  useEffect(()=>{const read=()=>{const id=linkedCompetition();if(id!==null){setCompetition(id);setRound(null);}};addEventListener('popstate',read);return()=>removeEventListener('popstate',read);},[]);// eslint-disable-line react-hooks/exhaustive-deps
  const shownComp=competition==='all'?null:competitionById(competition);
  const tableComp=shownComp??leagueOf(clubName)??comps[0]??null;
  const groups=useMemo(()=>tableComp&&!isCup(tableComp)?standingsGroups(tableComp):[],[tableComp]);
  // Leagues played in zones (Thai League 3, owner 4 Nov 2026): the results list one zone at a time — the viewed club's
  // zone first — or every zone, each under its own heading.
  const zones=useMemo(()=>shownComp?zonesOf(shownComp):[],[shownComp]);
  const [zonePick,setZonePick]=useState<string|null>(()=>typeof window==='undefined'?null:new URLSearchParams(window.location?.search??'').get('zone'));
  const zone=!zones.length?null:zonePick==='all'||zones.some(z=>z.id===zonePick)?zonePick!:zoneOfClub(shownComp,clubName)??zones[0].id;
  const zoneTeams=useMemo(()=>zone&&zone!=='all'?new Set(zones.find(z=>z.id===zone)?.teams??[]):null,[zones,zone]);
  const zoneOfGame=useCallback((m:Game)=>zones.find(z=>z.teams.includes(m.home))?.id??null,[zones]);
  const table=useMemo(()=>groups.flatMap(g=>g.rows),[groups]);
  const totals=useMemo(()=>tableComp?competitionTotals(tableComp):null,[tableComp]);
  const clubs=useMemo(()=>[...new Set((competition==='all'?games:games.filter(m=>m.tournament===competition)).flatMap(m=>[m.home,m.away]))].filter(c=>!zoneTeams||zoneTeams.has(c)).sort((a,b)=>a.localeCompare(b,'en')),[games,competition,zoneTeams]);
  // Results (QC 4 Nov): competition, zone and club live in the address, so Back from a match report and a reload keep them.
  const linkedClub=()=>{if(typeof window==='undefined'||mode!=='fixtures')return null;const c=new URLSearchParams(window.location?.search??'').get('club');return c&&games.some(m=>m.home===c||m.away===c)?c:null};
  const [clubPick,setClub]=useState(()=>linkedClub()??(mode!=='fixtures'&&games.some(m=>m.home===clubName||m.away===clubName)?clubName:'All clubs'));
  const remember=(next:Record<string,string|null>)=>{if(mode!=='fixtures'||typeof window==='undefined'||!window.location?.href||!window.history)return;const u=new URL(window.location.href);for(const [k,v] of Object.entries(next)){if(v===null)u.searchParams.delete(k);else u.searchParams.set(k,v);}if(u.href!==window.location.href)window.history.replaceState(window.history.state,'',u);};
  // The calendar shows only the viewed club's matches (27 Oct, Film: the all-matches view removed).
  const club=mode==='calendar'?clubName:clubPick;
  const [status,setStatus]=useState('All matches');
  const [month,setMonth]=useState(()=>bangkokToday().slice(0,7));
  const rounds=totals?.rounds??[];
  const [roundChoice,setRound]=useState<number|string|null>(null);
  // Default: the latest round with a finished match.
  const finishedRounds=(tableComp?.matches??[]).filter(m=>m.eventStatus==='FINISHED').map(m=>m.round);
  const defaultRound=finishedRounds.length?(finishedRounds.every(r=>typeof r==='number')?Math.max(...finishedRounds as number[]):finishedRounds[finishedRounds.length-1]):rounds[0];
  const round=roundChoice!==null&&rounds.includes(roundChoice)?roundChoice:defaultRound;
  const roundIndex=rounds.indexOf(round as never);
  const [selected,setSelected]=useState<Game>(()=>{
   const mine=(m:Game)=>m.home===clubName||m.away===clubName;
   if(mode==='fixtures'){const inRound=games.filter(m=>m.tournament===tableComp?.tournament&&m.round===defaultRound).sort(compareFixtureDates);if(inRound.length)return inRound.find(mine)??inRound[0];}
   return [...games].filter(m=>mine(m)&&isFixtureUpcoming(m)&&m.date!==null&&m.date>=bangkokToday()).sort(compareFixtureDates)[0]??games[0];});
  const acceptReport=useCallback((report:MatchReport,revision:number)=>setSaved(current=>{
    if(current.workspaceId!==workspaceId||current.data!==catalog.data)return current;
    let base=current.games;
    try{if(catalog.data)base=projectReviewedEvents(base,catalog.data,catalog.readerClubId,reviewedFixtures)}catch{return current}
    const next=applyPublishedFixture(base,report,revision);
    return next===current.games?current:{...current,games:next};
  }),[catalog.data,catalog.readerClubId,workspaceId]);
  const displayed=games.find(m=>keyOf(m)===keyOf(selected))??selected;
  // QC 4 Nov: only the club's next match is "next"; later fixtures are "coming up".
  const nextOwnGame=games.filter(m=>(m.home===clubName||m.away===clubName)&&isFixtureUpcoming(m)&&m.date!==null&&m.date>=bangkokToday()).sort(compareFixtureDates)[0]??null;
  const [detail,setDetail]=useState<'overview'|'report'>('overview');
  const [sort,setSort]=useState<'rank'|'points'|'goals'>('rank');
  const [focusClub,setFocusClub]=useState(clubName);
  useEffect(()=>{const key=mode==='fixtures'?new URLSearchParams(window.location.search).get('match'):null;const g=key?(seasonGames() as Game[]).find(m=>m.fixtureKey===key):null;if(g){setSelected(g);setCompetition(g.tournament);setRound(g.round);}},[mode]);
  useEffect(()=>{if(mode==='fixtures'&&new URLSearchParams(window.location.search).get('matchday')==='reports'){setStatus('Results');setClub(clubName);const recent=(seasonGames() as Game[]).filter(m=>played(m)&&(m.home===clubName||m.away===clubName)).sort((a,b)=>compareFixtureDates(b,a))[0];if(recent){setSelected(recent);setDetail('report')}}},[mode,clubName]);
  const isLeague=mode==='competitions';
  // League & Stats › U-21 (7 Nov 2026): its own view and data (application/youth-league.ts); the address keeps it
  // (?competition=u21) so Back and a reload return to it.
  const [youth,setYouth]=useState(()=>isLeague&&typeof window!=='undefined'&&new URLSearchParams(window.location?.search??'').get('competition')==='u21');
  useEffect(()=>{if(!isLeague)return;const read=()=>setYouth(new URLSearchParams(window.location.search).get('competition')==='u21');addEventListener('popstate',read);return()=>removeEventListener('popstate',read);},[isLeague]);
  const openYouth=()=>{setYouth(true);const u=new URL(location.href);u.searchParams.set('competition','u21');u.searchParams.delete('zone');u.searchParams.delete('stats');if(u.href!==location.href){history.pushState(history.state,'',u);dispatchEvent(new Event('gm-navigation'));}};
  const leaveYouth=(id:number)=>{setYouth(false);setCompetition(id);setRound(null);const u=new URL(location.href);u.searchParams.set('competition',String(id));u.searchParams.delete('stats');if(u.href!==location.href){history.pushState(history.state,'',u);dispatchEvent(new Event('gm-navigation'));}};
  const filtered=useMemo(()=>games.filter(m=>(competition==='all'||m.tournament===competition)&&(!zoneTeams||m.tournament!==competition||zoneTeams.has(m.home))&&(club==='All clubs'||m.home===club||m.away===club)&&(status==='All matches'||(status==='Results'?played(m):status==='Upcoming'?isFixtureUpcoming(m):!played(m)&&!isFixtureUpcoming(m)))).sort((a,b)=>zone==='all'&&a.tournament===competition&&b.tournament===competition?zones.findIndex(z=>z.id===zoneOfGame(a))-zones.findIndex(z=>z.id===zoneOfGame(b))||compareFixtureDates(a,b):compareFixtureDates(a,b)),[games,club,status,competition,zoneTeams,zone,zones,zoneOfGame]);
  const monthGames=filtered.filter(m=>m.date?.startsWith(month));
  const undatedGames=filtered.filter(m=>m.date===null);
  const leagueRound=games.filter(m=>m.tournament===tableComp?.tournament&&m.round===round);
  const focus=table.find(r=>r[1]===focusClub)??table[0];
  /** Phones: after picking a match in the calendar, bring its card (below the grid and list) into view. */
  function revealDetail(){if(typeof matchMedia==='function'&&matchMedia('(max-width: 760px)').matches)requestAnimationFrame(()=>document.querySelector('.md-hub.md2[data-mode=calendar] .md-detail')?.scrollIntoView({behavior:'smooth',block:'start'}))}
  function choose(m:Game){setSelected(m);setDetail(isLeague?'report':played(m)?'report':'overview');
   // Phone (QC 4 Nov): the match panel is below the list; bring it into view.
   if(mode==='fixtures'&&typeof window!=='undefined'&&window.innerWidth<=760)requestAnimationFrame(()=>document.querySelector('.md-hub[data-mode=fixtures] .md-detail')?.scrollIntoView({behavior:'smooth',block:'start'}));}
  // Results (QC 4 Nov): after a filter change the side panel showed a match no longer in the list.
  useEffect(()=>{if(mode!=='fixtures'||!listed.length)return;if(listed.some(m=>keyOf(m)===keyOf(selected)))return;const own=listed.find(m=>m.home===clubName||m.away===clubName);setSelected(own??listed[0]);},[mode,competition,zone,club,status,round]);// eslint-disable-line react-hooks/exhaustive-deps
  function shiftMonth(delta:number){const [y,m]=month.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+delta,1));setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`);}
  const start=new Date(month+'-01T12:00:00Z');
  const offset=(start.getUTCDay()+6)%7;
  const days=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  const roundMode=mode==='fixtures'&&status==='All matches'&&club==='All clubs'&&competition!=='all'&&rounds.length>0;
  const listed=roundMode?filtered.filter(m=>m.round===round):filtered;
  // Every zone at once: one heading per zone and date.
  const byDate=useMemo(()=>{const out:{date:string|null;zone:string|null;games:Game[]}[]=[];for(const m of listed){const z=zone==='all'?zoneOfGame(m):null;const last=out[out.length-1];if(last&&last.date===m.date&&last.zone===z)last.games.push(m);else out.push({date:m.date,zone:z,games:[m]});}return out;},[listed,zone,zoneOfGame]);
  // One screen (21 Oct): a long list (one club's season, a status filter) pages with ‹ › instead of scrolling.
  const listBox=useRef<HTMLDivElement>(null);
  const reportOf=(m:Game)=>m.date?getMatchReport({date:m.date,home:m.home,away:m.away,homeScore:m.homeScore,awayScore:m.awayScore},seasonData().seasonLabel):null;
  // Two different players with the same short name in the list (13 Nov 2026, tester: "Willian 38′" for Uthai Thani and
  // "Willian 32′, 63′" for True Bangkok) are written with their second name too.
  type Sheet=NonNullable<ReturnType<typeof reportOf>>['lineups']['home'][number];
  const shortOf=(p:Sheet)=>callName(personTr(p.name,p.nameTh??null));
  const rowScorers=(m:Game,clash:ReadonlySet<string>=new Set())=>{const r=reportOf(m);if(!r)return null;
   if(!r||r.eventsAvailable===false)return null;
   const out:{home:Map<string,string[]>;away:Map<string,string[]>}={home:new Map(),away:new Map()};
   for(const e of r.events){const goal=e.type==='goal'||e.type==='penalty_goal',own=e.type==='own_goal',red=e.type==='red_card'||e.type==='second_yellow';if(!goal&&!own&&!red)continue;
    const side=(own?(e.side==='home'?'away':'home'):e.side) as 'home'|'away';const p=r.lineups[e.side as 'home'|'away'].find(x=>x.number===e.player);
    const n=(red?'\u0000':'')+(p?(clash.has(shortOf(p))?personTr(p.name,p.nameTh??null).split(/\s+/).slice(0,2).join(' '):shortOf(p)):`#${e.player}`)+(own?'\u0001OG':e.type==='penalty_goal'?'\u0001P':'');
    const map=red?out[e.side as 'home'|'away']:out[side];map.set(n,[...(map.get(n)??[]),`${e.minute}′`]);}
   const fmt=(mp:Map<string,string[]>)=>[...mp.entries()].map(([n,ms])=>{const [name,tag]=n.replace('\u0000','').split('\u0001');return {red:n.startsWith('\u0000'),text:`${name} ${ms.join(', ')}`,tag:tag??''}});
   return {home:fmt(out.home),away:fmt(out.away)};};
  const scMap=useMemo(()=>{const mp=new Map<string,NonNullable<ReturnType<typeof rowScorers>>>();
   const people=new Map<string,Set<string>>();
   for(const m of listed){if(!played(m))continue;const r=reportOf(m);if(!r||r.eventsAvailable===false)continue;
    for(const e of r.events){if(!['goal','penalty_goal','own_goal','red_card','second_yellow'].includes(e.type))continue;const p=r.lineups[e.side as 'home'|'away'].find(x=>x.number===e.player);
     if(p)people.set(shortOf(p),(people.get(shortOf(p))??new Set()).add(personTr(p.name,p.nameTh??null)));}}
   const clash=new Set([...people].filter(([,full])=>full.size>1).map(([k])=>k));
   for(const m of listed){if(!played(m))continue;const sc=rowScorers(m,clash);if(sc&&(sc.home.length||sc.away.length))mp.set(keyOf(m),sc)}return mp},[listed]);
  const [fit,setFit]=useState<{box:number;h3:number;btn:number}|null>(null);
  const [listPage,setListPage]=useState<number|null>(null);
  useEffect(()=>setListPage(null),[club,status,competition,roundMode,round]);
  useLayoutEffect(()=>{const el=listBox.current;if(!el)return;
   const measure=()=>{if(!matchMedia('(min-width: 761px) and (min-height: 480px)').matches){setFit(null);return}
    const h3=el.querySelector('h3'),b=el.querySelector('.md2-fixtures button');if(!h3||!b)return;
    const hs=getComputedStyle(h3);
    setFit(f=>{const n={box:el.clientHeight,h3:h3.getBoundingClientRect().height+parseFloat(hs.marginTop)+parseFloat(hs.marginBottom),btn:b.getBoundingClientRect().height-(b.hasAttribute('data-sc')?SC_EXTRA:0)};return f&&f.box===n.box&&f.h3===n.h3&&f.btn===n.btn?f:n})};
   measure();const ro=new ResizeObserver(measure);ro.observe(el);return()=>ro.disconnect()},[mode,listed.length]);
  const listPages=useMemo(()=>{if(!fit||fit.btn<=0)return [byDate];
   const pages:{date:string|null;zone:string|null;games:Game[]}[][]=[];let cur:{date:string|null;zone:string|null;games:Game[]}[]=[],used=0;
   const same=(a:{date:string|null;zone:string|null}|undefined,b:{date:string|null;zone:string|null})=>Boolean(a&&a.date===b.date&&a.zone===b.zone);
   for(const g of byDate)for(const m of g.games){const last=cur[cur.length-1];const rowH=fit.btn+(scMap.has(keyOf(m))?SC_EXTRA:0),need=rowH+(same(last,g)?0:fit.h3);
    if(used+need>fit.box-2&&cur.length){pages.push(cur);cur=[];used=0}
    const tail=cur[cur.length-1];if(tail&&same(tail,g))tail.games.push(m);else cur.push({date:g.date,zone:g.zone,games:[m]});used+=rowH+(tail&&same(tail,g)?0:fit.h3)}
   if(cur.length)pages.push(cur);return pages.length?pages:[[]]},[byDate,fit,scMap]);
  const selectedPage=Math.max(0,listPages.findIndex(p=>p.some(g=>g.games.some(m=>keyOf(m)===keyOf(selected)))));
  const lp=Math.min(listPage??selectedPage,listPages.length-1),shownDates=listPages[lp]??byDate;
  const roundGoals=listed.filter(played).reduce((t,m)=>t+m.homeScore!+m.awayScore!,0),roundCrowd=listed.reduce((t,m)=>t+(m.attendance??0),0);
  const roundPlayed=listed.filter(played),homeWins=roundPlayed.filter(m=>m.homeScore!>m.awayScore!).length,roundDraws=roundPlayed.filter(m=>m.homeScore===m.awayScore).length,awayWins=roundPlayed.length-homeWins-roundDraws;
  // Results list (26 Oct): who scored under each result (official events), red cards, and a mark when the goals are on video.
  const ownView=club!=='All clubs';
  // Calendar (26 Oct): days of rest before each of the club's matches (any competition), and a month summary.
  const clubDated=games.filter(m=>(m.home===club||m.away===club)&&m.date&&m.eventStatus!=='CANCELLED').sort(compareFixtureDates);
  const restBefore=(m:Game)=>{const i=clubDated.findIndex(x=>keyOf(x)===keyOf(m));const prev=i>0?clubDated[i-1]:null;return prev&&m.date&&prev.date?Math.round((Date.parse(m.date)-Date.parse(prev.date))/86400000)-1:null};
  const ours=(m:Game)=>m.home===club?[m.homeScore!,m.awayScore!]:[m.awayScore!,m.homeScore!];
  const monthOwn=ownView?monthGames.filter(m=>m.home===club||m.away===club):[];
  const monthPlayed=monthOwn.filter(played),monthRes=monthPlayed.map(m=>{const [f,a]=ours(m);return f>a?'W':f<a?'L':'D'});
  const monthNext=monthOwn.filter(m=>!played(m)&&isFixtureUpcoming(m));
  const shortRest=monthOwn.filter(m=>{const r=restBefore(m);return r!==null&&r<=2}).length;
  const refresh=<><button className="md-reset" type="button" aria-label={tr('Refresh matches')} disabled={catalog.status==='loading'} onClick={catalog.retry}>{catalog.status==='loading'?tr('Checking…'):tr('Refresh')}</button>{(projection.error||catalog.status==='error')&&<p role="status">{tr('Couldn’t refresh matches.')} <button type="button" onClick={catalog.retry}>{tr('Retry')}</button></p>}</>;
  const heading=(extra:ReactNode)=><header className="md-heading md2-head" data-catalog-state={projection.error?'error':catalog.status} data-catalog-count={catalog.count} data-catalog-edition={catalog.editionId}><h1>{tr(TITLE[mode])}</h1>{extra}{refresh}</header>;
  const competitionSelect=<select aria-label={tr('Filter competition')} value={String(competition)} onChange={e=>{setCompetition(e.target.value==='all'?'all':Number(e.target.value));setRound(null);setZonePick(null);setClub('All clubs');remember({competition:e.target.value==='all'?'all':e.target.value,zone:null,club:null});}}><option value="all">{tr('All competitions')}</option>{comps.map(d=><option key={d.tournament} value={d.tournament}>{competitionLabel(d.tournament,locale)}</option>)}</select>;
  const detailPanel=<aside className="md-detail"><div className="md-detail-kicker"><span><CompetitionLink tournament={displayed.tournament}>{competitionLabel(displayed.tournament,locale)}</CompetitionLink> · {typeof displayed.round==='number'?tr('MATCHWEEK {n}',{n:displayed.round}):roundText(displayed.round)}</span><span>{tr(isFixtureUpcoming(displayed)&&(displayed.home===clubName||displayed.away===clubName)?(keyOf(displayed)===keyOf(nextOwnGame??displayed)?'Next match':'Coming up'):fixtureStatusLabel(displayed)).toUpperCase()}</span></div><div className="md-scoreboard"><div><button type="button" className="md-sb-team" onClick={()=>openTeamPage(displayed.home,mode)} title={tr('Open team page')}><Crest name={displayed.home}/><strong>{teamTr(displayed.home)}</strong></button><small>{tr('HOME')}{shapeOf(displayed,'home')}</small></div><div><Score game={displayed}/><small>{dateLabel(displayed.date,{day:'numeric',month:'short',year:'numeric'})}</small></div><div><button type="button" className="md-sb-team" onClick={()=>openTeamPage(displayed.away,mode)} title={tr('Open team page')}><Crest name={displayed.away}/><strong>{teamTr(displayed.away)}</strong></button><small>{tr('AWAY')}{shapeOf(displayed,'away')}</small></div></div><p className="md-venue"><MapPin size={14}/>{venueTr(displayed.venue)??tr('Venue to be confirmed')}{typeof displayed.attendance==='number'&&displayed.attendance>0?` · ${tr('Attendance')} ${displayed.attendance.toLocaleString()}`:''}</p>
   {!played(displayed)&&<div className="md-versus-form"><div><span>{tr('{team} form',{team:teamTr(displayed.home)})} · {tr('league')}</span><Form name={displayed.home}/></div><div><span>{tr('{team} form',{team:teamTr(displayed.away)})} · {tr('league')}</span><Form name={displayed.away}/></div></div>}
   
   <div className="md-scroll md2-detail-body"><MatchDetail game={displayed} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'} compact={mode==='calendar'?'calendar':'results'} own={clubName} isNext={!!nextOwnGame&&keyOf(nextOwnGame)===keyOf(displayed)}/></div>

  </aside>;
  if(isLeague)return <>{teamRoute.name!==null&&<TeamOverview key={teamRoute.name} name={teamRoute.name} matches={games} onBack={teamRoute.back} backLabel={teamRoute.from==='calendar'||teamRoute.from==='fixtures'?TITLE[teamRoute.from]:teamRoute.from==='lineup'?'Line Up':teamRoute.from==='link'?'Back':'League & Stats'} onTeam={teamRoute.open} renderMatch={m=><MatchDetail game={m as Game} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/>}/>}<section hidden={teamRoute.name!==null} className="md-hub md2" data-mode="competitions" aria-label={tr('League & Stats')} data-catalog-state={projection.error?'error':catalog.status}>
    {youth?<YouthLeagueView season={seasonData().seasonLabel??''} competitions={comps} onCompetition={leaveYouth} clubName={clubName} onTeam={name=>{setFocusClub(name);teamRoute.open(name);}}/>
    :<LeagueStats competition={tableComp} competitions={comps} onCompetition={id=>{setCompetition(id);setRound(null);}} onYouth={openYouth} clubName={clubName} season={seasonData().seasonLabel??''} onTeam={name=>{setFocusClub(name);teamRoute.open(name);}}
     roundPanel={<article className="ls-card md-round-panel"><header><h2>{typeof round==='number'?tr('Matchweek {n}',{n:round}):roundText(round)}</h2><div className="md-round-controls"><button aria-label={tr('Previous matchweek')} disabled={roundIndex<=0} onClick={()=>setRound(rounds[roundIndex-1])}><ChevronLeft size={16}/></button><select aria-label={tr('Matchweek')} value={String(round)} onChange={e=>setRound(rounds.find(r=>String(r)===e.target.value)??null)}>{rounds.map(r=><option key={String(r)} value={String(r)}>{typeof r==='number'?tr('Matchweek {n}',{n:r}):roundText(r)}</option>)}</select><button aria-label={tr('Next matchweek')} disabled={roundIndex<0||roundIndex>=rounds.length-1} onClick={()=>setRound(rounds[roundIndex+1])}><ChevronRight size={16}/></button></div></header><div className="md-scroll">{leagueRound.map(m=><div className="md-mini-match" key={keyOf(m)}><small>{dateLabel(m.date)} · {tr(fixtureStatusLabel(m)).toUpperCase()}</small><span><span>{teamTr(m.home)}</span><b>{m.homeScore??'–'}</b></span><span><span>{teamTr(m.away)}</span><b>{m.awayScore??'–'}</b></span></div>)}</div></article>}/>}
    {detail==='report'&&<details className="md-league-detail" open><summary onClick={e=>{e.preventDefault();setDetail(d=>d==='report'?'overview':'report')}}>{tr('Selected match')}: {teamTr(selected.home)} {tr('vs')} {teamTr(selected.away)}</summary><MatchDetail game={displayed} onReport={acceptReport} onRetry={catalog.retry} checking={catalog.status==='loading'}/></details>}
  </section></>;
  if(mode==='calendar')return <section className="md-hub md2" data-mode="calendar" aria-label={tr('Match calendar')}>
    {heading(<><div className="md-month-controls"><button aria-label={tr('Previous month')} onClick={()=>shiftMonth(-1)}><ChevronLeft size={17}/></button><strong className="md2-month">{dateLabel(month+'-01',{month:'long',year:'numeric'})}</strong><input aria-label={tr('Calendar month')} type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)}/><button aria-label={tr('Next month')} onClick={()=>shiftMonth(1)}><ChevronRight size={17}/></button><button type="button" className="md2-today" onClick={()=>setMonth(bangkokToday().slice(0,7))}>{tr('Today')}</button></div>
     
     <label className="md2-select">{competitionSelect}</label>
     <span className="md2-legend" aria-hidden="true"><i data-r="W"/>{tr('Win')}<i data-r="D"/>{tr('Draw')}<i data-r="L"/>{tr('Loss')}<i data-r="next"/>{tr('Upcoming')}<Trophy size={12} className="md2-lg-cup"/>{tr('Cup')}<Hourglass size={12} className="md2-lg-rest"/>{tr('≤2 days rest')}</span></>)}
    <div className="md2-layout"><article className="md-schedule-panel md2-cal-panel">{ownView&&monthOwn.length>0&&<div className="md2-month-sum"><span><b>{monthOwn.length}</b> {tr('matches this month')}</span>{monthPlayed.length>0&&<span><b>{monthRes.filter(r=>r==='W').length}-{monthRes.filter(r=>r==='D').length}-{monthRes.filter(r=>r==='L').length}</b> {tr('W-D-L')}</span>}{monthPlayed.length>0&&<span><b>{monthPlayed.reduce((t,m)=>t+ours(m)[0],0)}–{monthPlayed.reduce((t,m)=>t+ours(m)[1],0)}</b> {tr('goals')}</span>}{monthNext.length>0&&<span><b>{monthNext.length}</b> {tr('still to play')}</span>}{shortRest>0&&<span className="md2-warn"><b>{shortRest}</b> {tr('with 2 days of rest or less')}</span>}</div>}<div className="md-weekdays">{['MON','TUE','WED','THU','FRI','SAT','SUN'].map(d=><span key={d}>{tr(d)}</span>)}</div>
     <div className="md-calendar" style={{gridTemplateRows:`repeat(${Math.ceil((offset+days)/7)},minmax(0,1fr))`}}>{Array.from({length:Math.ceil((offset+days)/7)*7},(_,i)=>{const day=i-offset+1;const date=`${month}-${String(day).padStart(2,'0')}`;const list=monthGames.filter(m=>m.date===date);const others=ownView?games.filter(m=>m.date===date&&m.tournament===leagueOf(clubName)?.tournament&&m.home!==club&&m.away!==club).length:0;
      const mine=ownView&&list.length>0;return <div className={'md-day'+(day<1||day>days?' outside':'')+(date===bangkokToday()?' today':'')+(mine?' has-match':'')+(!ownView&&list.length?' has-games':'')} key={i}>{day>=1&&day<=days&&<>{!mine&&<span className="md2-daynum">{day}{!ownView&&list.length>2&&<em className="md2-count" title={tr('{n} matches',{n:list.length})}>{tr('{n} matches',{n:list.length})}</em>}</span>}{(ownView?list:list.slice(0,2)).map(m=>{const opp=m.home===club?m.away:m.home;return <button aria-pressed={keyOf(m)===keyOf(selected)} className={played(m)?'result':isFixtureUpcoming(m)?'upcoming':''} data-result={resultFor(m,club)} data-own={ownView||undefined} key={keyOf(m)} onClick={()=>{choose(m);revealDetail()}}>{ownView?(()=>{const cup=m.tournament!==leagueOf(clubName)?.tournament,r=restBefore(m),rest=r!==null&&(!played(m)||r<=2)?r:null;return <>
 <span className="md2-cell-top"><b className="md2-day">{day}</b><i className="md2-ha" data-home={m.home===club||undefined}>{m.home===club?tr('Home'):tr('Away')}</i>{played(m)?<b className="md2-res" data-result={resultFor(m,club)}><i className="md2-res-k">{tr(resultFor(m,club)??'')} </i>{ours(m)[0]}–{ours(m)[1]}</b>:<b className="md2-time">{isFixtureUpcoming(m)?m.kickoffAsDisplayed:tr(fixtureStatusLabel(m))}</b>}</span>
 <strong className="md2-cell-club" title={teamTr(opp)}><span className="md-team-link md2-cell-team"><Crest name={opp}/><span className="md2-cell-name">{shortClub(teamTr(opp))}</span></span>{(cup||(rest!==null&&rest<=2))&&<span className="md2-flags">{cup&&<Trophy size={11} className="md2-f-cup" aria-label={tr(competitionShort(competitionById(m.tournament)))}/>}{rest!==null&&rest<=2&&<Hourglass size={11} className="md2-f-rest" aria-label={tr('{n}d rest',{n:rest})}/>}</span>}</strong>
 {(cup||rest!==null)&&<small className="md2-cell-tags">{cup&&<em>{tr(competitionShort(competitionById(m.tournament)))}</em>}{rest!==null&&<u data-short={rest<=2||undefined}>{tr('{n}d rest',{n:rest})}</u>}</small>}</>})():<span className="md2-mini" title={`${teamTr(m.home)} ${played(m)?`${m.homeScore}–${m.awayScore}`:tr('vs')} ${teamTr(m.away)}`}><Crest name={m.home}/><b>{played(m)?`${m.homeScore}–${m.awayScore}`:isFixtureUpcoming(m)?m.kickoffAsDisplayed:tr(fixtureStatusLabel(m))}</b><Crest name={m.away}/></span>}</button>;})}{list.length===0&&others>0&&<small className="md2-others">{others===1?tr('1 league match'):tr('{n} league matches',{n:others})}</small>}</>}</div>})}</div>
     {/* Phone (10 Nov 2026, owner: "หน้าปฏิทินไม่ค่อยสวยเลย"): the month's own matches as a list under the grid —
         a 50px cell holds only a crest and a score. Hidden on wider screens, where the cells show it all. */}
     {ownView&&monthOwn.length>0&&<ol className="md2-agenda" aria-label={tr('Matches this month')}>{[...monthOwn].sort(compareFixtureDates).map(m=>{const opp=m.home===club?m.away:m.home,res=resultFor(m,club),cup=m.tournament!==leagueOf(clubName)?.tournament;
      return <li key={keyOf(m)}><button type="button" aria-pressed={keyOf(m)===keyOf(selected)} data-result={res} className={played(m)?'result':isFixtureUpcoming(m)?'upcoming':''} onClick={()=>{choose(m);revealDetail()}}>
       <time><b>{m.date?dateLabel(m.date,{day:'numeric'}):'—'}</b><small>{m.date?dateLabel(m.date,{weekday:'short'}):''}</small></time>
       <span className="md2-ag-team"><Crest name={opp}/><span><strong>{teamTr(opp)}</strong><small>{m.home===club?tr('Home'):tr('Away')}{cup?' · '+tr(competitionShort(competitionById(m.tournament))):''}</small></span></span>
       {played(m)?<b className="md2-ag-res" data-result={res}>{ours(m)[0]}–{ours(m)[1]}</b>:<b className="md2-ag-time">{isFixtureUpcoming(m)?m.kickoffAsDisplayed:tr(fixtureStatusLabel(m))}</b>}
      </button></li>;})}</ol>}
     {undatedGames.length>0&&<section aria-label={tr('Undated fixtures')} className="md2-undated"><h3>{tr('Date to be confirmed')}</h3><div className="md-fixture-list">{undatedGames.map(m=><button key={keyOf(m)} onClick={()=>choose(m)}><time>{roundLabel(m.round)}</time><span className="md-match-team">{teamTr(m.home)}</span><Score game={m}/><span className="md-match-team away">{teamTr(m.away)}</span><ChevronRight size={15}/></button>)}</div></section>}
     {monthGames.length===0&&<p className="md-empty-inline">{tr('No matches for these filters this month. Choose another month or reset filters.')}</p>}
    </article>{detailPanel}</div>
  </section>;
  return <section className="md-hub md2" data-mode="fixtures" aria-label={tr('Match results')}>
    {heading(<><div className="md-controls md2-controls"><label className="md2-select">{competitionSelect}</label>{zones.length>0&&<label className="md2-select"><select aria-label={tr('League zone')} value={zone??'all'} onChange={e=>{setZonePick(e.target.value);setClub('All clubs');setRound(null);remember({zone:e.target.value,club:null});}}><option value="all">{tr('All zones')}</option>{zones.map(z=><option key={z.id} value={z.id}>{tr(zoneName(z.id))}</option>)}</select></label>}<label className="md2-select"><select aria-label={tr('Filter club')} value={club} onChange={e=>{setClub(e.target.value);remember({club:e.target.value==='All clubs'?null:e.target.value});}}><option value="All clubs">{tr('All clubs')}</option>{clubs.map(c=><option key={c} value={c}>{teamTr(c)}</option>)}</select></label><label className="md2-select"><select aria-label={tr('Filter match status')} value={status} onChange={e=>setStatus(e.target.value)}>{['All matches','Results','Upcoming','Other statuses'].map(s=><option key={s} value={s}>{tr(s)}</option>)}</select></label>{(club!=='All clubs'||status!=='All matches'||competition!==(leagueOf(clubName)?.tournament??'all'))&&<button className="md-reset" type="button" onClick={()=>{setClub('All clubs');setCompetition(leagueOf(clubName)?.tournament??'all');setStatus('All matches');setRound(null);setZonePick(null);remember({competition:null,zone:null,club:null});}}>{tr('Reset filters')}</button>}</div>
</>)}
    <div className="md2-layout"><article className="md-schedule-panel md2-list-panel"><header>{roundMode?<nav className="md2-rounds" aria-label={tr('Matchweek')}><button type="button" aria-label={tr('Previous matchweek')} disabled={roundIndex<=0} onClick={()=>setRound(rounds[roundIndex-1])}><ChevronLeft size={15}/></button>{rounds.slice(Math.max(0,Math.min(roundIndex-5,rounds.length-9)),Math.max(0,Math.min(roundIndex-5,rounds.length-9))+9).map(r=><button type="button" key={String(r)} aria-pressed={r===round} data-future={!(tableComp?.matches??[]).some(m=>m.round===r&&m.eventStatus==='FINISHED')||undefined} onClick={()=>setRound(r)}>{roundLabel(r)}</button>)}<button type="button" aria-label={tr('Next matchweek')} disabled={roundIndex<0||roundIndex>=rounds.length-1} onClick={()=>setRound(rounds[roundIndex+1])}><ChevronRight size={15}/></button></nav>:<h2>{roundMode?(typeof round==='number'?tr('Matchweek {n}',{n:round}):String(round)):club!=='All clubs'?teamTr(club):tr('Fixtures & results')}</h2>}<span>{tr('{n} matches',{n:listed.length})}{listed.some(played)?` · ${tr('{n} goals',{n:roundGoals})}`:''}{roundCrowd>0?` · ${tr('Attendance')} ${roundCrowd.toLocaleString()}`:''}{roundMode&&roundPlayed.length>0?` · ${tr('Home wins {h} · draws {d} · away wins {a}',{h:homeWins,d:roundDraws,a:awayWins})}`:''}</span>{listPages.length>1&&<span className="md2-pager"><button type="button" aria-label={tr('Previous page')} disabled={lp===0} onClick={()=>setListPage(lp-1)}><ChevronLeft size={14}/></button><b>{lp+1} / {listPages.length}</b><button type="button" aria-label={tr('Next page')} disabled={lp>=listPages.length-1} onClick={()=>setListPage(lp+1)}><ChevronRight size={14}/></button></span>}</header>
     <div className="md-scroll" ref={listBox} tabIndex={0} aria-label={tr('Fixture list')}><div className="md-fixture-list md2-fixtures">{listed.length===0?<p>{tr('No matches match your filters.')}</p>:shownDates.map(g=><section key={(g.zone??'')+(g.date??'tbc')}><h3>{g.zone&&<b className="md2-zone-h">{tr(zoneName(g.zone))}</b>}{g.date?dateLabel(g.date,{weekday:'long',day:'numeric',month:'short'}):tr('Date to be confirmed')}{g.games.some(m=>typeof m.attendance==='number'&&m.attendance>0)&&<span className="md2-crowd-h">{tr('Attendance')}</span>}</h3>{g.games.map(m=><button className={(keyOf(m)===keyOf(selected)?'selected':'')+(m.home===clubName||m.away===clubName?' own':'')} data-result={resultFor(m,club)} data-sc={scMap.has(keyOf(m))||undefined} key={keyOf(m)} onClick={()=>choose(m)}><time>{roundMode?(played(m)?m.kickoffAsDisplayed:''):<><b>{roundLabel(m.round)}</b><small>{competition==='all'&&comps.length>1?tr(competitionShort(competitionById(m.tournament))):m.kickoffAsDisplayed}</small></>}</time><span className="md-match-team" data-won={played(m)&&m.homeScore!>m.awayScore!||undefined}><TeamLink name={m.home} from={mode}><span>{teamTr(m.home)}</span><Crest name={m.home}/></TeamLink></span><Score game={m}/><span className="md-match-team away" data-won={played(m)&&m.awayScore!>m.homeScore!||undefined}><TeamLink name={m.away} from={mode}><Crest name={m.away}/><span>{teamTr(m.away)}</span></TeamLink></span><small className="md2-crowd">{typeof m.attendance==='number'&&m.attendance>0?m.attendance.toLocaleString():''}</small>{(()=>{const sc=scMap.get(keyOf(m));return sc?<span className="md2-scorers"><span>{sc.home.map((x,i)=><em key={i} data-red={x.red||undefined}>{x.red&&<b aria-label={tr('Red card')}/>}{x.text}{x.tag&&<i title={tr(x.tag==='OG'?'Own goal':'Penalty')}>{x.tag==='OG'?tr('og'):tr('pen')}</i>}</em>)}</span><span/><span>{sc.away.map((x,i)=><em key={i} data-red={x.red||undefined}>{x.red&&<b aria-label={tr('Red card')}/>}{x.text}{x.tag&&<i title={tr(x.tag==='OG'?'Own goal':'Penalty')}>{x.tag==='OG'?tr('og'):tr('pen')}</i>}</em>)}</span></span>:null})()}</button>)}</section>)}</div></div>
    </article>{detailPanel}</div>
  </section>;
}

/** Pre-match formation from the official highlight's line-up graphic (data/formations), shown under HOME/AWAY in the
 *  side panel; none when it was not shown. (Tags on the rows and the matchweek summary were removed, owner 29 Oct.) */
type ShapeGame={tournament?:number;date:string|null;home:string;away:string};
const shapeOf=(m:ShapeGame,side:'home'|'away')=>{const f=matchFormation(m)?.sides[side];return f?` · ${f.formation}`:''};
/** Calendar cells: the club name without the generic suffix (FC, United) so it fits on one line; the full name is the title. */
function shortClub(name:string){const s=name.replace(/\s+(F\.?C\.?|FC|เอฟซี|เอฟ\.ซี\.|ยูไนเต็ด|United)$/i,'').trim();return s.length>=3?s:name}
/** A club's crest or name inside a match row (itself a button): opens the club's team page instead of the match. */
function TeamLink({name,from,className,children}:{name:string;from:string;className?:string;children:ReactNode}){
 return <span className={'md-team-link'+(className?' '+className:'')} role="link" title={tr('Open team page')} aria-label={tr('Open team page')+': '+teamTr(name)}
  onClick={e=>{e.stopPropagation();openTeamPage(name,from)}}>{children}</span>;
}
function MatchDetail({game,onReport,onRetry,checking=false,compact,own,isNext=false}:{game:Game;onReport?:(report:MatchReport,revision:number)=>void;onRetry?:()=>void;checking?:boolean;compact?:'calendar'|'results';own?:string;isNext?:boolean}){
 const context=usePublicFootballContext();
 const {locale}=useI18n();
 const [panel,setPanel]=useState('Summary');
 if(game.eventAvailability==='unavailable')return <section className="md-report" aria-label={tr('Match report')}><div className="md-data-gap" role="status"><h4>{tr('Current match details unavailable.')}</h4><p>{tr('The fixture shows the last available details.')}</p>{onRetry&&<button type="button" disabled={checking} onClick={onRetry}>{checking?tr('Checking…'):tr('Check again')}</button>}</div></section>;
 const reference=game.sourceReference;
 if(reference&&(!game.eventStatus||game.eventStatus==='FINISHED'))return <PublishedMatchReport key={reference} target={{reference,home:game.home,away:game.away,minimumRevision:game.reportRevision}} archive={getArchivedReportByReference(reference)} onReport={onReport} renderReport={compact?(report=><CompactReport report={report} game={game} mode={compact} own={own}/>):undefined}/>;
 if(compact&&isFixtureUpcoming(game)){const opp=own&&(game.home===own||game.away===own)?(game.home===own?game.away:game.home):null;const oppHref=opp?`/?opponent=${encodeURIComponent(opp)}#opposition`:'/#opposition';
  return <div className="md2-prep"><a className="md-primary" href={context?.href(oppHref)??oppHref}>{tr('Open opposition report')} <ArrowUpRight size={15}/></a><a href={context?.href('/tactics')??'/tactics'}>{tr('Open Line Up & Tactical Board')} <ArrowUpRight size={15}/></a>{isNext&&<a href={context?.href('/matchday')??'/matchday'}>{tr('Matchday mode')} <ArrowUpRight size={15}/></a>}</div>;}
 return <section className="md-report" aria-label={tr('Match report')}><h3>{played(game)?tr('Match report'):isFixtureUpcoming(game)?tr('Match preparation'):tr('Match details')}</h3><p>{teamTr(game.home)} {tr('vs')} {teamTr(game.away)}</p><div className="md-report-nav">{(['Summary','Lineups','Events','Statistics'] as const).map(t=><button key={t} aria-pressed={panel===t} onClick={()=>setPanel(t)}>{tr(t)}</button>)}</div>{panel==='Summary'?<><dl><div><dt>{tr('Competition')}</dt><dd>{competitionLabel(game.tournament,locale)}</dd></div><div><dt>{tr('Matchweek')}</dt><dd>{typeof game.round==='number'?game.round:roundText(game.round)}</dd></div><div><dt>{tr('Date')}</dt><dd>{dateLabel(game.date,{day:'numeric',month:'long',year:'numeric'})}</dd></div><div><dt>{tr('Kick-off')}</dt><dd>{game.kickoffAsDisplayed} </dd></div><div><dt>{tr('Venue')}</dt><dd>{venueTr(game.venue)??tr('To be confirmed')}</dd></div><div><dt>{tr('Result')}</dt><dd>{played(game)?`${game.homeScore} – ${game.awayScore}`:tr(fixtureStatusLabel(game))}</dd></div></dl>{isFixtureUpcoming(game)&&<a className="md-primary" href={context?.href('/tactics')??'/tactics'}>{tr('Open Line Up & Tactical Board')} <ArrowUpRight size={16}/></a>}{isFixtureUpcoming(game)&&<p className="md-caption">{tr('Club tactics · not linked to this match')}</p>}</>:<div className="md-data-gap"><ShieldCheck size={23}/><h4>{tr('{panel} unavailable',{panel:tr(panel)})}</h4><p>{tr('Match details will appear here when available.')}</p></div>}</section>;
}

/** Goals and cards (both teams) or the two starting XIs, sized to the panel: pages instead of scrolling. */
function CompactReport({report,game,mode,own}:{report:MatchReport;game:Game;mode:'calendar'|'results';own?:string}){
 const context=usePublicFootballContext();
 const reportHref=context?.href(`/match-report?match=${encodeURIComponent(game.fixtureKey)}`)??`/match-report?match=${encodeURIComponent(game.fixtureKey)}`;
 const [tab,setTab]=useState<'events'|'lineups'|'videos'>('events');
 // Goals linked to the official highlight video get their own tab: each opens the video at that goal.
 const videoGoals=useMemo(()=>mode==='results'?goalVideosForMatch(report):[],[report,mode]);
 const [page,setPage]=useState(0);
 const box=useRef<HTMLDivElement>(null),[cap,setCap]=useState(12);
 useEffect(()=>{const el=box.current;if(!el)return;const m=()=>setCap(Math.max(3,Math.floor(el.clientHeight/20)));m();const ro=new ResizeObserver(m);ro.observe(el);return()=>ro.disconnect();},[tab]);
 const order=(x:number|string)=>{const [a,b]=String(x).split('+');return Number(a)+Number(b??0)/100;};
 // The side panel is narrow: very long names show first and last name ("Pedro Henrique Cortes Oliveira Gois" → "Pedro Gois").
 const who=(side:'home'|'away',n:number)=>{const p=report.lineups[side].find(x=>x.number===n);if(!p)return `#${n}`;const full=personTr(p.name,p.nameTh),w=full.split(/\s+/);return full.length>22&&w.length>2?`${w[0]} ${w[w.length-1]}`:full;};
 const kinds=mode==='calendar'?['goal','penalty_goal','own_goal']:['goal','penalty_goal','own_goal','yellow','second_yellow','red_card'];
 const events=report.eventsAvailable===false?[]:report.events.filter(e=>kinds.includes(e.type)).sort((a,b)=>order(a.minute)-order(b.minute));
 const icon=(t:string)=>t==='yellow'?<i className="md2-yc"/>:t==='second_yellow'?<><i className="md2-yc"/><i className="md2-rc"/></>:t==='red_card'?<i className="md2-rc"/>:'⚽';
 const pages=Math.max(1,Math.ceil(events.length/cap)),p=Math.min(page,pages-1);
 const subs=report.eventsAvailable===false?null:report.events.filter(e=>e.type==='substitution').length;
 const link=context?.href(`/?match=${encodeURIComponent(game.fixtureKey)}#fixtures`)??`/?match=${encodeURIComponent(game.fixtureKey)}#fixtures`;
 return <section className="md2-compact" aria-label={tr('Match report')}>
  {mode==='results'&&<div className="md2-ctabs" role="group"><button type="button" aria-pressed={tab==='events'} onClick={()=>setTab('events')}>{tr('Events')}</button><button type="button" aria-pressed={tab==='lineups'} onClick={()=>setTab('lineups')}>{tr('Lineups')}</button>{videoGoals.length>0&&<button type="button" className="md2-vtab" aria-pressed={tab==='videos'} onClick={()=>setTab('videos')}><Play size={11}/>{tr('Goal videos')}</button>}
   {tab==='events'&&pages>1&&<span className="md2-cpager"><button type="button" aria-label={tr('Previous')} disabled={p===0} onClick={()=>setPage(p-1)}><ChevronLeft size={13}/></button>{p+1}/{pages}<button type="button" aria-label={tr('Next')} disabled={p>=pages-1} onClick={()=>setPage(p+1)}><ChevronRight size={13}/></button></span>}</div>}
  <div className="md2-cbody" ref={box}>{tab==='events'?(report.eventsAvailable===false?<p className="md-caption">{tr('Events not read from the official report yet.')}</p>:events.length?<ol className="md2-events">{events.slice(p*cap,p*cap+cap).map((e,i)=>{const label=<>{icon(e.type)} {who(e.side as 'home'|'away',e.player)}{e.type==='own_goal'?` (${tr('OG')})`:e.type==='penalty_goal'?` (${tr('pen.')})`:''}</>;return <li key={i}><span>{e.side==='home'?label:null}</span><b>{e.minute}′</b><span>{e.side==='away'?label:null}</span></li>;})}</ol>:<p className="md-caption">{mode==='calendar'?tr('No goals'):tr('No goals or cards')}</p>)
   :tab==='videos'?<ol className="md2-videos">{videoGoals.map(g=><li key={goalKey(g)}><b>{g.minute}′</b><span><strong>{g.scorerPerson?.name?personTr(g.scorerPerson.name,g.scorerPerson.nameTh):'#'+g.scorer}</strong><small><SituationChip situation={g.situation}/> {teamTr(g.scoringTeam)} · {g.score.replace('-','–')}</small></span><WatchGoal goal={g} goals={videoGoals} label={false}/></li>)}</ol>
   :<div className="md2-xi">{(['home','away'] as const).map(side=><ol key={side}>{report.lineups[side].filter(x=>x.starter).map(x=><li key={x.number}><b>{x.number}</b><span>{personTr(x.name,x.nameTh)}</span></li>)}</ol>)}</div>}</div>
  <p className="md2-cfoot">{subs!==null&&mode==='results'?<span>{tr('{n} substitutions',{n:subs})}</span>:null}{mode==='calendar'?<a href={reportHref}>{tr('Match report')} <ArrowUpRight size={13}/></a>:<a className="md2-sumbtn" href={reportHref}><FileText size={13}/>{tr('Match report')}</a>}</p>
 </section>;
}
