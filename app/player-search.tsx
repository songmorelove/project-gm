"use client";
/**
 * Player search (design A): every Thai League 1–3 player of the season, with filters on the left, a paged
 * results table in the middle and the selected player on the right. Official figures only; unknown is "—".
 */
import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {ArrowLeft,ArrowRight,ChevronLeft,ChevronRight,Search,X} from 'lucide-react';
import {dataVersion,onSeasonData,seasonData} from '@/application/football-store';
import {activeChips,defaultFilters,filterRows,isThai,searchRows,sortRows,type LeagueKind,type SearchFilters,type SearchRow,type SearchSort} from '@/application/player-search';
import {countryShort} from '@/application/team-players';
import {bangkokToday} from '@/application/matchday-fixture-state.mjs';
import {ClubCrest} from './club-crest';
import {MatchdayViewport} from './matchday-hub';
import {OpponentPlayerProfile} from './opponent-player-profile';
import {useI18n} from './i18n';
import './team-players.css';
import './player-search.css';

const LEAGUES:LeagueKind[]=['T1','T2','T3'];
const leagueName=(k:LeagueKind)=>`Thai League ${k.slice(1)}`;
const titleCase=(s:string)=>s.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
const ROW=26,PHONE_ROWS=20;
const REGION_SHORT:Record<string,[string,string]>={NORTH:['North','เหนือ'],NORTHEAST:['Northeast','อีสาน'],EAST:['East','ตะวันออก'],WEST:['West','ตะวันตก'],CENTRAL:['Central','กลาง'],SOUTH:['South','ใต้']};
type Col={id:SearchSort|null;label:string;className?:string};
const COLS:Col[]=[{id:'name',label:'Player',className:'l'},{id:'club',label:'Team',className:'l'},{id:null,label:'League',className:'l'},{id:null,label:'Pos'},
 {id:'age',label:'Age'},{id:'height',label:'Height'},{id:'apps',label:'Apps'},{id:'minutes',label:'Min'},{id:'goals',label:'Goals'},{id:'goalsPer90',label:'Goals/90'},{id:'yellows',label:'YC'}];

function Seg<T extends string>({label,value,options,onChange}:{label:string;value:T;options:[T,string][];onChange:(v:T)=>void}){
 return <section><p className="psx-lbl">{label}</p><div className="psx-seg" role="group" aria-label={label}>{options.map(([v,text])=><button type="button" key={v} aria-pressed={value===v} onClick={()=>onChange(v)}>{text}</button>)}</div></section>;
}
function Photo({row,size}:{row:SearchRow;size:'s'|'l'}){
 const [failed,setFailed]=useState<string|null>(null);const p=row.player,src=p.photo&&failed!==p.photo?p.photo:null;
 return <span className={'psx-photo psx-photo-'+size} data-position={p.position}>{src?<>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(src)}/></>:<b>{p.shirtNumber??'—'}</b>}</span>;
}

export function PlayerSearch({club,season}:{club:string;season:string}){
 useSyncExternalStore(onSeasonData,dataVersion,dataVersion);
 const {t,teamName,personName,locale}=useI18n();
 const ready=seasonData().seasonLabel===season;
 const all=useMemo(()=>ready?searchRows(bangkokToday()):[],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [ready,dataVersion()]);
 const [f,setF]=useState<SearchFilters>(defaultFilters);
 const [sort,setSort]=useState<SearchSort>('minutes');
 const [page,setPage]=useState(0);
 const [selected,setSelected]=useState<string|null>(null);
 const [open,setOpen]=useState<string|null>(null);
 const set=<K extends keyof SearchFilters>(k:K,v:SearchFilters[K])=>{setF(x=>({...x,[k]:v}));setPage(0)};
 const results=useMemo(()=>sortRows(filterRows(all,f,teamName),sort),[all,f,sort,teamName]);
 const groups=useMemo(()=>[...new Set(all.filter(r=>r.league==='T3'&&r.group).map(r=>r.group!))],[all]);
 const clubs=useMemo(()=>new Set(all.map(r=>r.club)).size,[all]);
 // Rows that fit the table box exactly, so the page never needs a scroll bar (phones page by 20).
 const box=useRef<HTMLDivElement>(null),[perPage,setPerPage]=useState(12);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;
  const measure=()=>{const head=el.querySelector('thead')?.getBoundingClientRect().height??24;
   const fit=matchMedia('(min-width: 761px) and (min-height: 480px)').matches;
   setPerPage(fit?Math.max(4,Math.floor((el.clientHeight-head-1)/ROW)):PHONE_ROWS)};
  measure();const ro=new ResizeObserver(measure);ro.observe(el);return()=>ro.disconnect()},[ready,open]);
 const pages=Math.max(1,Math.ceil(results.length/perPage)),current=Math.min(page,pages-1);
 const shown=results.slice(current*perPage,(current+1)*perPage);
 const pick=results.find(r=>r.key===selected)??shown[0]??null;
 const maxG90=Math.max(0.01,...results.map(r=>r.goalsPer90??0));
 // Full profile: its own history entry, so the browser Back button returns to the search.
 useEffect(()=>{const read=()=>setOpen(new URLSearchParams(location.search).get('dbPlayer'));read();addEventListener('popstate',read);return()=>removeEventListener('popstate',read)},[]);
 const openedHere=useRef(false);
 function openProfile(r:SearchRow){const u=new URL(location.href);u.searchParams.set('dbPlayer',r.key);history.pushState(null,'',u);openedHere.current=true;setSelected(r.key);setOpen(r.key);scrollTo({top:0})}
 function closeProfile(){if(openedHere.current){openedHere.current=false;history.back();return}const u=new URL(location.href);u.searchParams.delete('dbPlayer');history.replaceState(null,'',u);setOpen(null)}
 function stepProfile(r:SearchRow){const u=new URL(location.href);u.searchParams.set('dbPlayer',r.key);history.replaceState(null,'',u);setSelected(r.key);setOpen(r.key);setPage(Math.floor(results.indexOf(r)/perPage))}
 const title=useRef<HTMLHeadingElement>(null);
 useLayoutEffect(()=>{if(open)title.current?.focus({preventScroll:true})},[open]);
 function clearChip(id:keyof SearchFilters){set(id,defaultFilters[id]);if(id==='leagues')set('group','all')}
 const leagueLine=(r:SearchRow)=>t(leagueName(r.league))+(r.group?' · '+t(titleCase(r.group)):'');
 const share=(r:SearchRow)=>r.share===null?'—':`${Math.round(r.share*100)}%`;

 if(!ready)return <section className="psx" aria-label={t('Player search')}><header className="psx-head"><h1>{t('Player search')}</h1></header><div className="md-data-gap" role="status"><h2>{t('Loading {season}…',{season})}</h2></div></section>;
 const openRow=open?all.find(r=>r.key===open)??null:null;
 if(open){const i=openRow?results.indexOf(openRow):-1,prev=i>0?results[i-1]:null,next=i>=0&&i<results.length-1?results[i+1]:null;
  // Same frame as the squad profile, so the profile's one-screen layout (pagers, no scroll) applies here too.
  return <div className="gm-public-squad psx-profile-wrap"><article className="to-panel tp-profile-shell psx-profile" aria-label={t('Player profile')}>
   <div className="tp-profile-bar"><button className="to-back" onClick={closeProfile}><ArrowLeft size={16}/>{t('Back to Player search')}</button>
    {openRow&&<span className="tp-crumb">{t('Player search')} › {teamName(openRow.club)} › {personName(openRow.player.name,openRow.player.nameTh)}</span>}
    {i>=0&&<nav className="tp-step" aria-label={t('Players')}><button type="button" disabled={!prev} onClick={()=>prev&&stepProfile(prev)}><ChevronLeft size={16} aria-hidden/>{t('Previous player')}</button>
     <span>{i+1} / {results.length}</span><button type="button" disabled={!next} onClick={()=>next&&stepProfile(next)}>{t('Next player')}<ChevronRight size={16} aria-hidden/></button></nav>}
   </div>
   {openRow?<OpponentPlayerProfile key={openRow.key} player={openRow.player} club={openRow.club} titleRef={title}/>:<h2 ref={title} tabIndex={-1}>{t('Player unavailable')}</h2>}
  </article></div>;}

 const chips=activeChips(f);
 return <MatchdayViewport minHeight={760}><section className="psx" aria-label={t('Player search')}>
  <header className="psx-head"><h1>{t('Player search')}</h1>
   <span className="psx-sub">{t('{n} players · {c} teams · Thai League 1–3 · {season}',{n:all.length.toLocaleString('en'),c:clubs,season})}</span>
   <label className="psx-q"><Search size={14} aria-hidden/><input type="search" value={f.query} placeholder={t('Name, team or shirt number')} aria-label={t('Search players')} onChange={e=>set('query',e.target.value)}/></label>
  </header>
  <div className="psx-grid">
   <aside className="psx-card psx-filters" aria-label={t('Filters')}>
    <section><p className="psx-lbl">{t('League')}</p><div className="psx-ck">{LEAGUES.map(k=>{const on=f.leagues.includes(k);
     return <button type="button" key={k} aria-pressed={on} onClick={()=>{const next=on?f.leagues.filter(x=>x!==k):[...f.leagues,k].sort();set('leagues',next.length?next:[k]);if(k==='T3'&&on)set('group','all')}} title={t(leagueName(k))}>{t('League {n}',{n:k.slice(1)})}</button>})}</div>
     {f.leagues.includes('T3')&&groups.length>0&&<select className="psx-select" aria-label={t('Thai League 3 region')} value={f.group} onChange={e=>set('group',e.target.value)}>
      <option value="all">{t('Thai League 3')}: {t('All regions')}</option>{groups.map(g=><option key={g} value={g}>{t(titleCase(g))}</option>)}</select>}</section>
    <Seg label={t('Position')} value={f.position} onChange={v=>set('position',v)} options={[['All',t('All')],['GK','GK'],['DF','DF'],['MF','MF'],['FW','FW']]}/>
    <Seg label={t('Age')} value={f.age} onChange={v=>set('age',v)} options={[['all',t('All')],['u21','U21'],['u23','U23'],['24-29','24–29'],['30+','30+']]}/>
    <Seg label={t('Nationality')} value={f.nationality} onChange={v=>set('nationality',v)} options={[['all',t('All')],['thai',t('Thai')],['foreign',t('Foreign')]]}/>
    <Seg label={t('League minutes at least')} value={f.minutes} onChange={v=>set('minutes',v)} options={[['0','0′'],['180','180′'],['450','450′'],['900','900′'],['regular',t('Regular')]]}/>
    <Seg label={t('Height (cm)')} value={f.height} onChange={v=>set('height',v)} options={[['all',t('All')],['175','≥175'],['180','≥180'],['185','≥185']]}/>
    <section><p className="psx-lbl">{t('More')}</p><div className="psx-ck">
     <button type="button" aria-pressed={f.scored} onClick={()=>set('scored',!f.scored)}>{t('Scored')}</button>
     <button type="button" aria-pressed={f.noYellow} onClick={()=>set('noYellow',!f.noYellow)}>{t('No yellows')}</button>
     <button type="button" aria-pressed={f.fringe} onClick={()=>set('fringe',!f.fringe)} title={t('Played, but under 25% of the club’s league minutes')}>{t('Rarely used')}</button></div></section>
   </aside>
   <div className="psx-card psx-results">
    <div className="psx-chips"><b>{t('{n} players',{n:results.length.toLocaleString('en')})}</b>
     {chips.map(c=><button type="button" key={c.id} className="psx-chip" onClick={()=>clearChip(c.id)} aria-label={t('Remove filter')+': '+t(c.label,{n:c.value??''})}>{c.id==='leagues'?f.leagues.map(l=>t(leagueName(l))).join(' + '):c.id==='group'?t(titleCase(c.label)):c.id==='age'?(c.label==='u21'?'U21':c.label==='u23'?'U23':c.label==='24-29'?'24–29':'30+'):t(c.label,{n:c.value??''})}<X size={11} aria-hidden/></button>)}
     {(chips.length>0||f.query)&&<button type="button" className="psx-clear" onClick={()=>{setF(defaultFilters);setPage(0)}}>{t('Clear filters')}</button>}
    </div>
    <div className="psx-table" ref={box}><table>
     <colgroup>{COLS.map(c=><col key={c.label} className={'psx-c-'+(c.id??c.label.toLowerCase())}/>)}</colgroup>
     <thead><tr>{COLS.map(c=><th key={c.label} className={c.className} aria-sort={c.id&&c.id===sort?(c.id==='age'||c.id==='name'||c.id==='club'?'ascending':'descending'):undefined}>
      {c.id?<button type="button" aria-pressed={sort===c.id} onClick={()=>{setSort(c.id!);setPage(0)}}>{t(c.label)}</button>:t(c.label)}</th>)}</tr></thead>
     <tbody>{shown.map(r=>{const p=r.player;return <tr key={r.key} aria-selected={pick?.key===r.key} onClick={()=>setSelected(r.key)} onDoubleClick={()=>openProfile(r)}>
      <td className="l"><button type="button" className="psx-name" onClick={()=>setSelected(r.key)} onKeyDown={e=>{if(e.key==='Enter'&&pick?.key===r.key){e.preventDefault();openProfile(r)}}}><Photo row={r} size="s"/><b>{personName(p.name,p.nameTh)}</b></button></td>
      <td className="l"><span className="psx-team"><ClubCrest name={r.club}/><span className="psx-team-n">{teamName(r.club)}</span></span></td>
      <td className="l psx-muted" title={leagueLine(r)}>{r.league}{r.group?' · '+(REGION_SHORT[r.group]?.[locale==='th'?1:0]??t(titleCase(r.group))):''}</td>
      <td><span className="tp-position" data-position={p.position}>{p.position}</span></td>
      <td>{r.age??'—'}</td><td>{r.height??'—'}</td><td>{r.apps??'—'}</td><td>{r.minutes??'—'}</td>
      <td className={r.goals?'':'z'}>{r.goals??'—'}</td>
      <td>{r.goalsPer90===null?<span className="z">—</span>:<span className="psx-g90" style={{'--w':`${Math.round(r.goalsPer90/maxG90*100)}%`} as CSSProperties}>{r.goalsPer90.toFixed(2)}</span>}</td>
      <td className={r.yellows?'':'z'}>{r.yellows??'—'}{r.reds?<i className="psx-red" title={t('Red cards')}>{r.reds}</i>:null}</td>
     </tr>})}
     {shown.length===0&&<tr><td colSpan={COLS.length} className="psx-empty">{t('No players match these filters.')}</td></tr>}</tbody>
    </table></div>
    <div className="psx-pager"><button type="button" aria-label={t('Previous page')} disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={14}/></button><b>{current+1} / {pages}</b>
     <button type="button" aria-label={t('Next page')} disabled={current>=pages-1} onClick={()=>setPage(current+1)}><ChevronRight size={14}/></button>
     <span>{t('Click a column heading to sort · Goals/90 from 90 league minutes')}</span></div>
   </div>
   {pick?<aside className="psx-card psx-preview" aria-label={t('Selected player')}>
    <header><Photo row={pick} size="l"/><div><h2>{personName(pick.player.name,pick.player.nameTh)}</h2>
     <small><span className="psx-team"><ClubCrest name={pick.club}/><span className="psx-team-n">{teamName(pick.club)}</span></span></small>
     <small>{leagueLine(pick)}</small>
     <small><span className="tp-position" data-position={pick.player.position}>{pick.player.position}</span> · {pick.player.shirtNumber!==null?`#${pick.player.shirtNumber} · `:''}{countryShort(pick.player.countryCode)??t(pick.player.country)}{isThai(pick.player)?'':' · '+t('Foreign')}</small></div></header>
    <dl className="psx-kv">{([['Age',pick.age],['Height',pick.height],['Apps',pick.apps],['Min',pick.minutes],['Goals',pick.goals],['Goals/90',pick.goalsPer90===null?null:pick.goalsPer90.toFixed(2)]] as const).map(([k,v])=><div key={k}><dd>{v??'—'}</dd><dt>{t(k)}</dt></div>)}</dl>
    <ul className="psx-facts">
     {pick.age===null&&pick.player.dateOfBirth&&<li className="psx-warn"><span>{t('Birth date in official record')}</span><b>{pick.player.dateOfBirth} ⚠</b></li>}
     <li><span>{t('Starts')}</span><b>{pick.starts??'—'}</b></li>
     <li><span>{t('Share of league minutes')}</span><b>{share(pick)}</b></li>
     <li><span>{t('Yellow · red cards')}</span><b>{pick.yellows??'—'} · {pick.reds??'—'}</b></li>
     {pick.player.position==='GK'&&<li><span>{t('Clean sheets')}</span><b>{pick.cleanSheets??'—'}</b></li>}
     <li><span>{t('All competitions')}</span><b>{pick.player.seasonTotals?`${pick.player.seasonTotals.appearances??'—'} ${t('apps')} · ${pick.player.seasonTotals.goals??'—'} ${t('goals')}`:'—'}</b></li>
    </ul>
    <button type="button" className="psx-open" onClick={()=>openProfile(pick)}>{t('Open full profile')}<ArrowRight size={14} aria-hidden/></button>
    <p className="psx-note">{t('Table and card: league figures for {season}',{season})}{pick.club===club?' · '+t('Your club'):''}</p>
   </aside>:<aside className="psx-card psx-preview"><p className="psx-note">{t('No players match these filters.')}</p></aside>}
  </div>
 </section></MatchdayViewport>;
}
