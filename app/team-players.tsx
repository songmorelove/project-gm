"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ChevronLeft,ChevronRight,Search,X} from 'lucide-react';
import {ageOn,availableMinutes,filterTeamPlayers,getTeamPlayer,teamPlayerUrl,videoAssistRows,withScope,withVideoAssists,type StatScope,type TeamPlayer} from '@/application/team-players';
import {leagueOf,seasonData} from '@/application/football-store';
import {recentInvolvement,type Involvement} from '@/application/squad-involvement';
import {SquadSidePanel} from './squad-side-panel';
import './team-players.css';
import {OpponentPlayerProfile} from './opponent-player-profile';
import {useI18n,personFull} from './i18n';
import {useReportScope} from './opposition-briefing';
import {setReportScope} from '@/application/report-scope';
import {departedFor,isDeparted} from '@/application/departed-players';
import {playerTarget} from '@/application/app-links';
import {navigate} from './nav-trail';
import {clubSheets} from '@/application/player-positions';
import {squadRoles} from '@/application/squad-roles';
import {PLAYING_TIME_ORDER} from '@/application/playing-time';
import {Nation} from './flag';
import {PositionChip,PlayingTimeTag} from './position-chip';

export function TeamPlayers({players,club,backLabel='Back to Squad',profileLabel='Opponent player profile',initialView='table',paged=true}:{players:TeamPlayer[];club:string;backLabel?:string;profileLabel?:string;initialView?:'cards'|'table';
 /** false: the whole squad in one list that scrolls (own Squad page, owner 21 Oct); true: rows that fit + ‹ › pager. */
 paged?:boolean}){
 const [reference,setReference]=useState<string|null>(null);
 const openedHere=useRef(false),returnFocus=useRef<HTMLButtonElement|null>(null),savedScroll=useRef(0);
 const detailTitle=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{const read=()=>setReference(new URLSearchParams(location.search).get('opponentPlayer'));read();addEventListener('popstate',read);return()=>removeEventListener('popstate',read)},[]);
 useLayoutEffect(()=>{if(reference!==null){const title=detailTitle.current;title?.focus({preventScroll:true});
  // When the whole page scrolls (short windows), open the profile at its top, not where the table was.
  const shell=title?.closest?.('.tp-profile-shell');const top=shell?.getBoundingClientRect?.().top;if(top!==undefined&&top<0)window.scrollTo({top:Math.max(0,window.scrollY+top-80)});}else if(returnFocus.current){{const box=scroller();if(box)box.scrollTop=savedScroll.current;}returnFocus.current.focus({preventScroll:true})}},[reference]);
 function openPlayer(player:TeamPlayer,button:HTMLButtonElement){
  // A player who left has no profile here: open him at his new club when we know it (12 Nov 2026).
  if(isDeparted(player)){if(player.departed.to&&player.departed.toRowKey)navigate(playerTarget(player.departed.to,player.departed.toRowKey));return;}
  returnFocus.current=button;savedScroll.current=scroller()?.scrollTop??0;
  const url=teamPlayerUrl(location.href,club,player),value=url.searchParams.get('opponentPlayer')!;
  // Let the framework retain its own history state and synchronize this URL.
  history.pushState(null,'',url);openedHere.current=true;setReference(value);
  if(url.hash==='#opposition')dispatchEvent(new Event('gm-opposition-navigation'));
 }
 // Previous/next player keeps the list order (filters and sort) and replaces this history entry.
 function stepTo(p:TeamPlayer){
  const url=teamPlayerUrl(location.href,club,p),value=url.searchParams.get('opponentPlayer')!;
  history.replaceState(null,'',url);setReference(value);setSelected(p.rowKey);
 }
 function back(){
  if(openedHere.current){history.back();return}
  const url=new URL(location.href);url.searchParams.delete('opponentPlayer');history.replaceState(null,'',url);setReference(null);
  if(url.hash==='#opposition')dispatchEvent(new Event('gm-opposition-navigation'));
 }
 const player=reference===null?null:getTeamPlayer(club,reference);
 const {t,personName,teamName,locale}=useI18n();
 const [query,setQuery]=useState(''),[position,setPosition]=useState('All'),[sort,setSort]=useState('number');
 const scroll=useRef<HTMLDivElement>(null),tableScroll=useRef<HTMLDivElement>(null);
 // On laptops the table and the player panel scroll separately; the table box is the one to remember.
 const scroller=()=>tableScroll.current&&tableScroll.current.scrollHeight>tableScroll.current.clientHeight?tableScroll.current:scroll.current;
 // Season in every competition (league + cups) when the club played more than one; otherwise this competition.
 const multi=players.some(p=>p.seasonCompetitions.length>1);
 // League only by default and one choice for the visit, shared with Squad › Our team / Goals and the opposition report
 // (12 Nov 2026, owner: team numbers count league matches unless asked otherwise).
 const scope:StatScope=useReportScope()==='league'?'competition':'all';
 const setScope=(next:StatScope)=>setReportScope(next==='competition'?'league':'all');
 // Official assists are hidden (too few recorded); the league's assists read from the highlights stand in when complete.
 const officialAst=players.some(p=>p.stats.assists!==null||(p.seasonTotals?.assists??null)!==null);
 const videoAst=officialAst?null:videoAssistRows(club);
 // Players who played for the club this season and have left it are listed too, flagged, so the club's totals add up
 // (12 Nov 2026, tester at Buriram: three September starters had no row).
 const departed=useMemo(()=>departedFor(club,players,!multi||scope==='competition'),[club,players,multi,scope]);
 // Detailed position from the highlights' line-up graphics and playing time from the official reports (13 Nov 2026).
 const sheets=useMemo(()=>clubSheets(club,[...players,...departed]),[club,players,departed]);
 const info=useMemo(()=>squadRoles(club,players,scope,sheets),[club,players,scope,sheets]);
 const filtered=filterTeamPlayers([...withVideoAssists(withScope(players,multi?scope:'competition'),videoAst),...departed],query,position,sort);
 // Playing time sorts most used first (FM's order), then by minutes; rows without a label go last.
 const ptRank=(p:TeamPlayer)=>{const r=info.playingTime.get(p.rowKey);return r&&!isDeparted(p)?PLAYING_TIME_ORDER.indexOf(r.label):99;};
 const rows=sort==='playingTime'?[...filtered].sort((a,b)=>ptRank(a)-ptRank(b)||(b.stats.minutes??-1)-(a.stats.minutes??-1)||(a.shirtNumber??999)-(b.shirtNumber??999)):filtered;
 const profileRows=rows.filter(p=>!isDeparted(p));
 // Player cards were removed (owner, 19 Oct 2026): the table is the only view. (Tried again on phones on 10 Nov; the
 // owner asked for the table back the same night.)
 const [view]=useState<'cards'|'table'>(initialView);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
 const scoped=multi?scope:'competition';
 const POS=[['GK','Goalkeepers'],['DF','Defenders'],['MF','Midfielders'],['FW','Forwards'],['—','Position not recorded']] as const;
 useEffect(()=>{scroll.current?.scrollTo?.({top:0});tableScroll.current?.scrollTo?.({top:0})},[query,position,sort,scope]);
 // The chosen sort is remembered for this viewer (FM keeps your column sort between visits).
 const SORT_KEY='gm-squad-sort',sorts=['number','name','playingTime','appearances','starts','minutes','goals','assists','yellowCards'];
 useEffect(()=>{try{const saved=localStorage.getItem(SORT_KEY);if(saved&&sorts.includes(saved))setSort(saved)}catch{}},[]);// eslint-disable-line react-hooks/exhaustive-deps
 const chooseSort=(value:string)=>{setSort(value);try{localStorage.setItem(SORT_KEY,value)}catch{}};
 const recent=recentInvolvement(club,players,seasonData().lineups??[]);
 const [selected,setSelected]=useState<string|null>(null);
 // Laptops: the table shows the rows that fit and pages with ‹ › instead of scrolling (owner, 20–21 Oct).
 const [perPage,setPerPage]=useState<number|null>(null),[page,setPage]=useState(0);
 useLayoutEffect(()=>{const el=tableScroll.current;if(!el)return;
  const measure=()=>{if(!paged||!matchMedia('(min-width: 761px) and (min-height: 480px)').matches){setPerPage(null);return}
   const head=el.querySelector('thead')?.getBoundingClientRect().height??30,row=el.querySelector('tbody tr')?.getBoundingClientRect().height||30;
   setPerPage(Math.max(3,Math.floor((el.clientHeight-head-2)/row)))};
  measure();const ro=new ResizeObserver(measure);ro.observe(el);const tb=el.querySelector('tbody');if(tb)ro.observe(tb);return()=>ro.disconnect()},[view,reference,paged]);
 useEffect(()=>setPage(0),[query,position,sort,scope]);
 const pages=perPage?Math.max(1,Math.ceil(rows.length/perPage)):1,pg=Math.min(page,pages-1);
 const shown=perPage?rows.slice(pg*perPage,pg*perPage+perPage):rows;
 const current=profileRows.find(p=>p.rowKey===selected)??shown.find(p=>!isDeparted(p))??null;
 // Assists are hidden when the official data doesn't record them for most goals (withHonestAssists): no column of "—".
 const hasAst=rows.some(p=>p.stats.assists!==null);
 const ageOf=(p:TeamPlayer)=>ageOn(p.dateOfBirth,today);
 const shareOf=(p:TeamPlayer)=>{const min=p.stats.minutes,avail=availableMinutes(club,scoped==='all'?p.seasonCompetitions:leagueOf(club)?[leagueOf(club)!.tournament]:[]);return min!==null&&avail?Math.min(1,min/avail):null};
 const ROLE:Record<Involvement,string>={started:'Started',sub:'Came on',unused:'Unused substitute',bench:'On the bench',out:'Not in the matchday squad'};
 const sortHead=(key:string,label:string,title:string,cls='tp-num')=><th scope="col" className={cls} aria-sort={sort===key?(key==='number'||key==='name'?'ascending':'descending'):undefined}><button type="button" className="tp-sort" title={t(title)} onClick={()=>chooseSort(key)}>{t(label)}</button></th>;
 return <><article className="to-panel tp-panel" aria-label="Team players" style={reference!==null?{display:'none'}:undefined}>
  <header><h2 className="tp-title">{t('Players')} <small aria-live="polite">{profileRows.length===players.length?players.length:profileRows.length+' / '+players.length}{rows.length>profileRows.length?` · ${t('{n} not in the squad list',{n:rows.length-profileRows.length})}`:''}</small></h2>
   <div className="tp-posbar" role="group" aria-label={t('Position')}>{(['All','GK','DF','MF','FW'] as const).map(code=><button key={code} type="button" aria-pressed={position===code} onClick={()=>setPosition(code)}>{code==='All'?t('All'):code}<em>{code==='All'?players.length:players.filter(p=>p.position===code).length}</em></button>)}</div>
   <div className="tp-controls"><label className="tp-search"><Search size={16}/><input aria-label="Search team players" placeholder={t('Name or number')} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Clear player search" onClick={()=>setQuery('')}><X size={14}/></button>}</label>
    <select className="tp-pos-select" aria-label="Player position" value={position} onChange={e=>setPosition(e.target.value)}><option value="All">{t('All positions')}</option>{['GK','DF','MF','FW'].map(p=><option key={p}>{p}</option>)}</select>
    {multi&&<select aria-label="Stats scope" value={scope} onChange={e=>setScope(e.target.value as StatScope)}><option value="all">{t('All competitions')}</option><option value="competition">{t('League only')}</option></select>}
    <select className={view==='cards'?'tp-sort-select tp-show':'tp-sort-select'} aria-label="Sort players" value={sort} onChange={e=>chooseSort(e.target.value)}><option value="number">{t('Shirt number')}</option><option value="name">{t('Player name')}</option><option value="playingTime">{t('Playing time')}</option><option value="appearances">{t('Most appearances')}</option><option value="starts">{t('Most starts')}</option><option value="minutes">{t('Most minutes')}</option><option value="goals">{t('Most goals')}</option>{hasAst&&<option value="assists">{t('Most assists')}</option>}<option value="yellowCards">{t('Most yellow cards')}</option></select>

   </div>
  </header>
  <div className="to-scroll tp-scroll" ref={scroll} tabIndex={0} aria-label="Team players table">
   {view==='cards'?<div className="tp-cards">{POS.map(([code,label])=>{const group=rows.filter(p=>(p.position==='—'?'—':p.position)===code||(code==='—'&&!['GK','DF','MF','FW'].includes(p.position)));if(!group.length)return null;
    return <section key={code} aria-label={t(label)}><h3>{t(label)} <span>{group.length}</span></h3><div className="tp-card-grid">{group.map(p=>{
     const min=p.stats.minutes,avail=availableMinutes(club,scoped==='all'?p.seasonCompetitions:leagueOf(club)?[leagueOf(club)!.tournament]:[]),share=min!==null&&avail?Math.min(1,min/avail):null,age=ageOn(p.dateOfBirth,today);
     return <button key={p.rowKey} type="button" className="tp-card" onClick={e=>openPlayer(p,e.currentTarget)}>
      <span className="tp-card-no">{p.shirtNumber??'—'}</span>
      <span className="tp-card-name"><strong>{personName(p.name,p.nameTh)}</strong><small>{[t(p.country),age!==null?t('{n} yrs',{n:age}):null].filter(Boolean).join(' · ')}</small></span>
      <span className="tp-card-minutes"><span><b>{min??'—'}′</b></span><i><s style={{width:`${(share??0)*100}%`}}/></i></span>
      <span className="tp-card-stats"><span>{t('Apps')} <b>{p.stats.appearances??'—'}</b></span><span>{t('Starts')} <b>{p.stats.starts??'—'}</b></span><span>{t('Goals')} <b>{p.stats.goals??'—'}</b></span><span>{t('YC')} <b>{p.stats.yellowCards??'—'}</b></span></span>
     </button>;})}</div></section>;})}</div>:<>
   <p className="tp-swipe">{t('Swipe the table sideways for more columns')} →</p><div className="tp-table-layout"><div className="tp-table-scroll" data-paged={paged||undefined} ref={tableScroll}><table><thead><tr>{sortHead('number','No.','Shirt number','tp-c-no')}{sortHead('name','Player','Player name','tp-c-name')}<th scope="col" className="tp-c-pos">{t('Pos')}</th><th scope="col" className="tp-c-nat">{t('Country')}</th><th scope="col" className="tp-num tp-c-age">{t('Age')}</th>{sortHead('playingTime','Playing time','How the club has used him this season, from the official match reports','tp-c-pt')}<th scope="col" className="tp-c-last" title={t('Involvement in the last {n} matches',{n:recent.matches.length})}>{t('Last {n}',{n:recent.matches.length||5})}</th>{sortHead('appearances','Apps','Appearances')}{sortHead('starts','Starts','Starts')}{sortHead('minutes','Min','Minutes played','tp-num tp-c-min')}{sortHead('goals','Goals','Goals')}{hasAst&&sortHead('assists','Ast',videoAst?'Assists in the league, read from the official highlights':'Assists')}{sortHead('yellowCards','YC','Yellow cards')}</tr></thead>
    <tbody>{shown.map(p=>{const share=shareOf(p),age=ageOf(p),roles=recent.roles[p.rowKey]??[];return <tr key={p.rowKey} data-position={p.position} aria-selected={current?.rowKey===p.rowKey} onClick={e=>{
      // Phones and tablets have no side panel (≤979px): a tap anywhere on the row opens the player (10 Nov 2026).
      if(typeof matchMedia==='function'&&matchMedia('(max-width: 979px)').matches&&!(e.target as Element).closest('button,a,label,input,select')){const b=e.currentTarget.querySelector<HTMLButtonElement>('.tp-player-link');if(b){openPlayer(p,b);return}}
      setSelected(p.rowKey)}}><td>{p.shirtNumber??'—'}</td><td><button className="tp-player-link" title={personName(p.name,p.nameTh)} onClick={e=>openPlayer(p,e.currentTarget)}>{personName(p.name,p.nameTh)}</button>{p.nameTh&&/[\u0E00-\u0E7F]/.test(p.nameTh)&&<small className="tp-name-th tp-name-alt" lang={locale==='th'?'en':'th'}>{locale==='th'?personFull(p.name):p.nameTh}</small>}{isDeparted(p)&&<small className="tp-departed" title={t('Played for this club this season but is not in its official squad list; numbers from the official match reports')}>{p.departed.to?(()=>{const [before,after]=t('Left · now {team}',{team:'\u0001'}).split('\u0001');return <>{before}<span className="tp-departed-to">{teamName(p.departed.to)}</span>{after}</>;})():t('Not in the squad list')}</small>}</td><td className="tp-pos-cell"><PositionChip player={p} reading={info.positions.get(p.rowKey)??null}/></td><td className="tp-nat"><Nation code={p.countryCode} name={t(p.country)}/></td><td className="tp-num">{age??'—'}</td><td className="tp-pt">{isDeparted(p)?'—':<PlayingTimeTag reading={info.playingTime.get(p.rowKey)??null}/>}</td>
     <td className="tp-last-cell"><span className="tp-last" role="img" aria-label={roles.map((r,i)=>`${teamName(recent.matches[i].opponent)}: ${t(ROLE[r])}`).join(', ')}>{roles.map((r,i)=><i key={i} data-role={r} title={`${teamName(recent.matches[i].opponent)} · ${t(ROLE[r])}`}/>)}</span></td>
     {(['appearances','starts'] as const).map(k=><td key={k} className="tp-num" data-zero={p.stats[k]===0||undefined}>{p.stats[k]??'—'}</td>)}
     <td className="tp-num tp-min" data-zero={p.stats.minutes===0||undefined}><span><b>{p.stats.minutes??'—'}</b></span>{share!==null&&<i aria-hidden><s style={{width:`${share*100}%`}}/></i>}</td>
     {(hasAst?['goals','assists','yellowCards'] as const:['goals','yellowCards'] as const).map(k=><td key={k} className="tp-num" data-zero={p.stats[k]===0||undefined}>{p.stats[k]??'—'}</td>)}</tr>;})}</tbody>
   </table></div>{current&&<SquadSidePanel player={current} club={club} age={ageOf(current)} share={shareOf(current)} position={info.positions.get(current.rowKey)??null} playingTime={info.playingTime.get(current.rowKey)??null} recent={recent.matches} roles={recent.roles[current.rowKey]??[]} roleLabels={ROLE} onOpen={e=>openPlayer(current,e.currentTarget)}/>}</div>
   {(recent.matches.length>0||pages>1||videoAst)&&<p className="tp-legend tp-legend-foot">{recent.matches.length>0&&<>{(['started','sub','unused','out'] as const).map(r=><span key={r}><i data-role={r} aria-hidden/>{t(ROLE[r])}</span>)}<span className="tp-legend-note">{t('Last {n}',{n:recent.matches.length||5})}: {t('latest on the right')}</span></>}
    {videoAst&&<span className="tp-legend-note tp-ast-note" title={t('Assists from the official highlights: {read} of {all} league matches with goals read; the passer is not known for {n} of this team’s goals; cups are not counted.',{read:videoAst.info.matchesRead,all:videoAst.info.matchesWithGoals,n:videoAst.unknown})}>{t('Ast: league, from the official highlights')}{videoAst.info.matchesRead<videoAst.info.matchesWithGoals?` · ${t('{read} of {all} matches read',{read:videoAst.info.matchesRead,all:videoAst.info.matchesWithGoals})}`:''}{videoAst.unknown>0?` · ${t('passer not known for {n} goals',{n:videoAst.unknown})}`:''}</span>}
    {pages>1&&<span className="tp-pager" aria-label={t('Players')}><button type="button" aria-label={t('Previous page')} disabled={pg===0} onClick={()=>setPage(pg-1)}><ChevronLeft size={14}/></button><b>{pg+1} / {pages}</b><button type="button" aria-label={t('Next page')} disabled={pg>=pages-1} onClick={()=>setPage(pg+1)}><ChevronRight size={14}/></button></span>}</p>}</>}{rows.length===0&&<div className="tp-empty"><p>{t('No players match these filters.')}</p><button className="to-back" onClick={()=>{setQuery('');setPosition('All')}}>{t('Reset filters')}</button></div>}
  </div>
 </article>{reference!==null&&<article className="to-panel tp-profile-shell" aria-label={profileLabel}>
  <div className="tp-profile-bar"><button className="to-back" onClick={back}><ArrowLeft size={16}/>{backLabel}</button>
   {player&&<span className="tp-crumb">{t('Squad')} › {personName(player.name,player.nameTh)}</span>}
   {player&&(()=>{const i=profileRows.findIndex(p=>p.rowKey===player.rowKey);const prev=i>0?profileRows[i-1]:null,next=i>=0&&i<profileRows.length-1?profileRows[i+1]:null;
    return <nav className="tp-step" aria-label={t('Players')}><button type="button" disabled={!prev} onClick={()=>prev&&stepTo(prev)} title={prev?personName(prev.name,prev.nameTh):undefined}><ChevronLeft size={16} aria-hidden/>{t('Previous player')}</button>
     <span>{i+1} / {profileRows.length}</span><button type="button" disabled={!next} onClick={()=>next&&stepTo(next)} title={next?personName(next.name,next.nameTh):undefined}>{t('Next player')}<ChevronRight size={16} aria-hidden/></button></nav>;})()}
  </div>
  {player?<OpponentPlayerProfile player={player} club={club} titleRef={detailTitle}/>:<h2 ref={detailTitle} tabIndex={-1}>{t('Player unavailable')}</h2>}
 </article>}</>;
}

