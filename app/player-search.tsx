"use client";
/**
 * Player search (design A): every Thai League 1–3 player of the season, with filters on the left, a paged
 * results table in the middle and the selected player on the right. Official figures only; unknown is "—".
 */
import {TeamLink} from './app-links';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react';
import {ArrowLeft,ArrowRight,ChevronLeft,ChevronRight,Search,SlidersHorizontal,X} from 'lucide-react';
import {dataVersion,onSeasonData,seasonData} from '@/application/football-store';
import {AGE_RANGE,HEIGHT_RANGE,QUOTA_LABEL,activeChips,defaultFilters,filterRows,searchRows,sortRows,type LeagueKind,type Quota,type SearchFilters,type SearchRow,type SearchSort} from '@/application/player-search';
import {usePerson} from './player-career';
import {Nation} from './flag';
import {bangkokToday} from '@/application/matchday-fixture-state.mjs';
import {ClubCrest} from './club-crest';
import {MatchdayViewport} from './matchday-hub';
import {OpponentPlayerProfile} from './opponent-player-profile';
import {PickBox,PickButton,CompareBar,PlayerCompare,setPicks} from './player-compare';
import {readCompare,withCompare,resolveRows} from '@/application/player-compare';
import {useI18n} from './i18n';
import {loadYouthLeague} from '@/application/youth-league';
import type {PublicDataset} from '@/application/public-dataset';

const LEAGUES:LeagueKind[]=['T1','T2','T3'];
const leagueName=(k:LeagueKind)=>`Thai League ${k.slice(1)}`;
const titleCase=(s:string)=>s.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
const ROW=26,PHONE_ROWS=20;
const REGION_SHORT:Record<string,[string,string]>={NORTH:['North','เหนือ'],NORTHEAST:['Northeast','อีสาน'],EAST:['East','ตะวันออก'],WEST:['West','ตะวันตก'],CENTRAL:['Central','กลาง'],SOUTH:['South','ใต้']};
type Col={id:SearchSort|null;label:string;className?:string};
const COLS:Col[]=[{id:'name',label:'Player',className:'l'},{id:'club',label:'Team',className:'l'},{id:null,label:'League',className:'l'},{id:null,label:'Pos'},
 {id:'age',label:'Age'},{id:'height',label:'Height'},{id:'weight',label:'Weight'},{id:'apps',label:'Apps'},{id:'minutes',label:'Min'},{id:'goals',label:'Goals'},{id:'goalsPer90',label:'Goals/90'},{id:'yellows',label:'YC'}];

function Seg<T extends string>({label,value,options,onChange}:{label:string;value:T;options:[T,string][];onChange:(v:T)=>void}){
 return <section><p className="psx-lbl">{label}</p><div className="psx-seg" role="group" aria-label={label}>{options.map(([v,text])=><button type="button" key={v} aria-pressed={value===v} onClick={()=>onChange(v)}>{text}</button>)}</div></section>;
}
/** Two-handle range slider (owner, 21 Oct): the end values mean "no limit". */
function Range({label,min,max,lo,hi,unit,onChange,format,extra}:{label:string;min:number;max:number;lo:number;hi:number;unit:string;onChange:(lo:number,hi:number)=>void;format:(lo:number,hi:number)=>string;extra?:ReactNode}){
 const L=(lo-min)/(max-min)*100,H=(hi-min)/(max-min)*100,ticks=[0,1,2,3,4,5].map(i=>Math.round(min+(max-min)*i/5));
 return <div className="psx-range"><p className="psx-lbl">{label}{extra}<b>{format(lo,hi)}</b></p>
  <div className="psx-slider" style={{'--l':`${L}%`,'--h':`${H}%`} as CSSProperties}>
   <input type="range" min={min} max={max} value={lo} aria-label={`${label} ${unit} min`} onChange={e=>onChange(Math.min(Number(e.target.value),hi),hi)}/>
   <input type="range" min={min} max={max} value={hi} aria-label={`${label} ${unit} max`} onChange={e=>onChange(lo,Math.max(Number(e.target.value),lo))}/>
  </div>
  <div className="psx-ticks" aria-hidden>{ticks.map((v,i)=><span key={v}>{v}{i===5?'+':''}</span>)}</div></div>;
}
/** Last league season before this one, from the player's official career file. */
function LastSeason({row,season}:{row:SearchRow;season:string}){
 const {t,teamName}=useI18n();const {person,status}=usePerson(row.player.personKey);
 if(status==='loading')return <b>…</b>;
 const prev=(person?.entries??[]).filter(e=>e.kind&&e.kind!=='cup'&&e.seasonLabel&&e.seasonLabel<season).sort((a,b)=>String(b.seasonLabel).localeCompare(String(a.seasonLabel)));
 const last=prev.filter(e=>e.seasonLabel===prev[0]?.seasonLabel);
 return <b title={last.map(e=>`${e.seasonLabel} · ${teamName(e.team)}`).join(', ')}>{last.length?last.map(e=>`${e.kind} · ${e.stats?.minutes??'—'}′`).join(', '):t('Not in the data')}</b>;
}
function Photo({row,size}:{row:SearchRow;size:'s'|'l'}){
 const [failed,setFailed]=useState<string|null>(null);const p=row.player,src=p.photo&&failed!==p.photo?p.photo:null;
 return <span className={'psx-photo psx-photo-'+size} data-position={p.position}>{src?<>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(src)}/></>:<b>{p.shirtNumber??'—'}</b>}</span>;
}

export function PlayerSearch({club,season}:{club:string;season:string}){
 useSyncExternalStore(onSeasonData,dataVersion,dataVersion);
 const {t,teamName,personName,locale}=useI18n();
 const ready=seasonData().seasonLabel===season;
 // The U-21 league (7 Nov 2026) is loaded on its own, for the "Plays U-21 league" filter and the U-21 line.
 const [youth,setYouth]=useState<PublicDataset|null>(null);
 useEffect(()=>{let live=true;loadYouthLeague(season).then(d=>{if(live)setYouth(d)},()=>{});return()=>{live=false};},[season]);
 const all=useMemo(()=>ready?searchRows(bangkokToday(),youth):[],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [ready,dataVersion(),youth]);
 const [f,setF]=useState<SearchFilters>(defaultFilters);
 const [sort,setSort]=useState<SearchSort>('minutes');
 const [page,setPage]=useState(0);
 const [selected,setSelected]=useState<string|null>(null);
 const [open,setOpen]=useState<string|null>(null);
 // Player comparison (5 Nov 2026): ?compare=id1,id2[,id3] opens the players side by side; the link can be shared.
 const [cmp,setCmp]=useState<string[]>([]);
 const [showFilters,setShowFilters]=useState(false);
 // Phones (10 Nov 2026): the preview card sits below the table, out of sight, so a tap on a player opens the profile.
 const phone=()=>typeof matchMedia==='function'&&matchMedia('(max-width: 760px)').matches;
 const set=<K extends keyof SearchFilters>(k:K,v:SearchFilters[K])=>{setF(x=>({...x,[k]:v}));setPage(0)};
 const results=useMemo(()=>sortRows(filterRows(all,f,teamName),sort),[all,f,sort,teamName]);
 const groups=useMemo(()=>[...new Set(all.filter(r=>r.league==='T3'&&r.group).map(r=>r.group!))],[all]);
 const clubs=useMemo(()=>new Set(all.map(r=>r.club)).size,[all]);
 const teams=useMemo(()=>{const m=new Map<string,{club:string;league:LeagueKind}>();for(const r of all)if(f.leagues.includes(r.league)&&(f.group==='all'||r.group===f.group))m.set(r.club,{club:r.club,league:r.league});return [...m.values()].sort((a,b)=>teamName(a.club).localeCompare(teamName(b.club),locale))},[all,f.leagues,f.group,teamName,locale]);
 // Rows that fit the table box exactly, so the page never needs a scroll bar (phones page by 20).
 const box=useRef<HTMLDivElement>(null),[perPage,setPerPage]=useState(12);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;
  const measure=()=>{const head=el.querySelector('thead')?.getBoundingClientRect().height??24;
   const fit=matchMedia('(min-width: 761px) and (min-height: 480px)').matches;
   setPerPage(fit?Math.max(4,Math.floor((el.clientHeight-head-1)/ROW)):PHONE_ROWS)};
  measure();const ro=new ResizeObserver(measure);ro.observe(el);return()=>ro.disconnect()},[ready,open,cmp.length>=2]);
 const pages=Math.max(1,Math.ceil(results.length/perPage)),current=Math.min(page,pages-1);
 const shown=results.slice(current*perPage,(current+1)*perPage);
 const pick=results.find(r=>r.key===selected)??shown[0]??null;
 const maxG90=Math.max(0.01,...results.map(r=>r.goalsPer90??0));
 // Full profile: its own history entry, so the browser Back button returns to the search.
 useEffect(()=>{const read=()=>{setOpen(new URLSearchParams(location.search).get('dbPlayer'));setCmp(readCompare(location.search))};read();addEventListener('popstate',read);return()=>removeEventListener('popstate',read)},[]);
 const comparedHere=useRef(false);
 function openCompare(ids:string[]){history.pushState(null,'',withCompare(location.href,ids));dispatchEvent(new Event('gm-navigation'));comparedHere.current=true;setCmp(ids);scrollTo({top:0})}
 function closeCompare(){setPicks(cmp);if(comparedHere.current){comparedHere.current=false;history.back();return}history.replaceState(null,'',withCompare(location.href,[]));setCmp([])}
 function changeCompare(ids:string[]){if(ids.length<2){setPicks(ids);if(comparedHere.current){comparedHere.current=false;history.back();return}history.replaceState(null,'',withCompare(location.href,[]));setCmp([]);return}history.replaceState(null,'',withCompare(location.href,ids));setCmp(ids)}
 const openedHere=useRef(false);
 function openProfile(r:SearchRow){const u=new URL(location.href);u.searchParams.set('dbPlayer',r.key);history.pushState(null,'',u);openedHere.current=true;setSelected(r.key);setOpen(r.key);scrollTo({top:0})}
 function closeProfile(){if(openedHere.current){openedHere.current=false;history.back();return}const u=new URL(location.href);u.searchParams.delete('dbPlayer');history.replaceState(null,'',u);setOpen(null)}
 function stepProfile(r:SearchRow){const u=new URL(location.href);u.searchParams.set('dbPlayer',r.key);history.replaceState(null,'',u);setSelected(r.key);setOpen(r.key);setPage(Math.floor(results.indexOf(r)/perPage))}
 const title=useRef<HTMLHeadingElement>(null);
 useLayoutEffect(()=>{if(open)title.current?.focus({preventScroll:true})},[open]);

 const leagueLine=(r:SearchRow)=>t(leagueName(r.league))+(r.group?' · '+t(titleCase(r.group)):'');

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

 if(cmp.length>=2)return <div className="pc-wrap"><PlayerCompare rows={resolveRows(all,cmp)} ids={cmp} onBack={closeCompare} onOpen={openProfile} onChange={changeCompare}/></div>;
 const chips=activeChips(f);
 return <MatchdayViewport minHeight={760}><section className="psx" aria-label={t('Player search')}>
  <header className="psx-head"><h1>{t('Player search')}</h1>
   <span className="psx-sub">{t('{n} players · {c} teams · Thai League 1–3 · {season}',{n:all.length.toLocaleString('en'),c:clubs,season})}</span>
   <label className="psx-q"><Search size={14} aria-hidden/><input type="search" value={f.query} placeholder={t('Name, team or shirt number')} aria-label={t('Search players')} onChange={e=>set('query',e.target.value)}/></label>
   {/* Phone (9 Nov 2026): the filters fold away behind one button so the players come first. */}
   <button type="button" className="psx-filter-toggle" aria-expanded={showFilters} aria-controls="psx-filters" onClick={()=>setShowFilters(v=>!v)}><SlidersHorizontal size={15} aria-hidden/>{showFilters?t('Hide filters'):t('Filters')}{chips.length>0&&<b>{chips.length}</b>}</button>
  </header>
  <div className="psx-grid">
   <aside className="psx-card psx-filters" id="psx-filters" data-open={showFilters?'':undefined} aria-label={t('Filters')}>
    <section><p className="psx-lbl">{t('League')}</p><div className="psx-ck">{LEAGUES.map(k=>{const on=f.leagues.includes(k);
     return <button type="button" key={k} aria-pressed={on} onClick={()=>{const next=on?f.leagues.filter(x=>x!==k):[...f.leagues,k].sort();setF(x=>({...x,leagues:next.length?next:[k],team:'all',group:k==='T3'&&on?'all':x.group}));setPage(0)}} title={t(leagueName(k))}>{t('League {n}',{n:k.slice(1)})}</button>})}</div>
     {f.leagues.includes('T3')&&groups.length>0&&<select className="psx-select" aria-label={t('Thai League 3 region')} value={f.group} onChange={e=>{setF(x=>({...x,group:e.target.value,team:'all'}));setPage(0)}}>
      <option value="all">{t('League 3: every region')}</option>{groups.map(g=><option key={g} value={g}>{t(titleCase(g))}</option>)}</select>}</section>
    <section><p className="psx-lbl">{t('Team')}</p><select className="psx-select" aria-label={t('Team')} value={f.team} onChange={e=>set('team',e.target.value)}>
     <option value="all">{t('All teams ({n})',{n:teams.length})}</option>
     {LEAGUES.filter(k=>f.leagues.includes(k)).map(k=><optgroup key={k} label={t(leagueName(k))}>{teams.filter(x=>x.league===k).map(x=><option key={x.club} value={x.club}>{teamName(x.club)}</option>)}</optgroup>)}</select></section>
    <Seg label={t('Position')} value={f.position} onChange={v=>set('position',v)} options={[['All',t('All')],['GK','GK'],['DF','DF'],['MF','MF'],['FW','FW']]}/>
    <section><Range label={t('Age')} min={AGE_RANGE[0]} max={AGE_RANGE[1]} lo={f.ageMin} hi={f.ageMax} unit="" onChange={(lo,hi)=>{setF(x=>({...x,ageMin:lo,ageMax:hi}));setPage(0)}}
      format={(lo,hi)=>lo<=AGE_RANGE[0]&&hi>=AGE_RANGE[1]?t('All'):t('{a}–{b} yrs',{a:lo,b:hi>=AGE_RANGE[1]?`${hi}+`:hi})}
      extra={<span className="psx-sub psx-sub-inline" role="group" aria-label={t('Official age group')}>{(['U21','U23'] as const).map(g=><button type="button" key={g} aria-pressed={f.ageGroups.includes(g)} title={t('Official age group (youth quota)')} onClick={()=>set('ageGroups',f.ageGroups.includes(g)?f.ageGroups.filter(x=>x!==g):[...f.ageGroups,g])}>{g}</button>)}</span>}/></section>
    <section><Seg label={t('Nationality')} value={f.nationality} onChange={v=>{setF(x=>({...x,nationality:v,quota:v==='foreign'?x.quota:[]}));setPage(0)}} options={[['all',t('All')],['thai',t('Thai')],['foreign',t('Foreign')]]}/>
     <div className="psx-sub" role="group" aria-label={t('Foreign player quota')}>{(['S','A','F'] as Quota[]).map(q=><button type="button" key={q} aria-pressed={f.quota.includes(q)} onClick={()=>{const next=f.quota.includes(q)?f.quota.filter(x=>x!==q):[...f.quota,q];setF(x=>({...x,quota:next,nationality:next.length?'foreign':x.nationality}));setPage(0)}}>{t(QUOTA_LABEL[q])}</button>)}</div></section>
    <section><Range label={t('Height')} min={HEIGHT_RANGE[0]} max={HEIGHT_RANGE[1]} lo={f.heightMin} hi={f.heightMax} unit="cm" onChange={(lo,hi)=>{setF(x=>({...x,heightMin:lo,heightMax:hi}));setPage(0)}}
      format={(lo,hi)=>lo<=HEIGHT_RANGE[0]&&hi>=HEIGHT_RANGE[1]?t('All'):t('{a}–{b} cm',{a:lo<=HEIGHT_RANGE[0]?`≤${lo}`:lo,b:hi>=HEIGHT_RANGE[1]?`${hi}+`:hi})}/></section>
    <section><div className="psx-ck psx-more" role="group" aria-label={t('More')}>
     <button type="button" aria-pressed={f.scored} onClick={()=>set('scored',!f.scored)}>{t('Scored')}</button>
     <button type="button" aria-pressed={f.noYellow} onClick={()=>set('noYellow',!f.noYellow)}>{t('No yellows')}</button>
     <button type="button" aria-pressed={f.loan} onClick={()=>set('loan',!f.loan)} title={t('Registered on loan from another club')}>{t('On loan')}</button>
     {youth&&<button type="button" aria-pressed={!!f.u21} onClick={()=>set('u21',!f.u21)} title={t('Also played in the U-21 Youngster League this season')}>{t('Plays U-21 league')}</button>}</div></section>
   </aside>
   <div className="psx-card psx-results">
    <div className="psx-chips"><b>{t('{n} players',{n:results.length.toLocaleString('en')})}</b>
     {chips.map(c=>{const text=c.id==='leagues'?f.leagues.map(l=>t(leagueName(l))).join(' + '):c.id==='group'?t(titleCase(c.label)):c.id==='team'?teamName(c.label):c.id==='quota'?f.quota.map(q=>t(QUOTA_LABEL[q])).join(' + '):t(c.label,c.vars);
      return <button type="button" key={c.id} className="psx-chip" onClick={()=>{setF(x=>({...x,...c.clear}));setPage(0)}} aria-label={t('Remove filter')+': '+text}>{text}<X size={11} aria-hidden/></button>})}
     {(chips.length>0||f.query)&&<button type="button" className="psx-clear" onClick={()=>{setF(defaultFilters);setPage(0)}}>{t('Clear filters')}</button>}
    </div>
    <CompareBar rows={all} onCompare={openCompare}/>
    {/* Phones (8 Dec 2026, FotMob-style rows): the column headings are hidden, so the sort is a picker here. */}
    <label className="psx-phone-sort"><span>{t('Sort by')}</span><select value={sort} onChange={e=>{setSort(e.target.value as SearchSort);setPage(0)}}>
     {COLS.filter(c=>c.id).map(c=><option key={c.id!} value={c.id!}>{t(c.label)}</option>)}</select></label>
    <div className="psx-table" ref={box}><table>
     <colgroup>{COLS.map(c=><col key={c.label} className={'psx-c-'+(c.id??c.label.toLowerCase())}/>)}</colgroup>
     <thead><tr>{COLS.map(c=><th key={c.label} className={c.className} aria-sort={c.id&&c.id===sort?(c.id==='age'||c.id==='name'||c.id==='club'?'ascending':'descending'):undefined}>
      {c.id?<button type="button" aria-pressed={sort===c.id} onClick={()=>{setSort(c.id!);setPage(0)}}>{t(c.label)}</button>:t(c.label)}</th>)}</tr></thead>
     <tbody>{shown.map(r=>{const p=r.player;return <tr key={r.key} aria-selected={pick?.key===r.key} onClick={e=>{if(phone()&&!(e.target as Element).closest('a,label,input')){openProfile(r);return}setSelected(r.key)}} onDoubleClick={()=>openProfile(r)}>
      <td className="l"><span className="psx-namecell"><PickBox row={r}/><button type="button" className="psx-name" onClick={e=>{if(phone()){e.stopPropagation();openProfile(r);return}setSelected(r.key)}} onKeyDown={e=>{if(e.key==='Enter'&&pick?.key===r.key){e.preventDefault();openProfile(r)}}}><Photo row={r} size="s"/><b>{personName(p.name,p.nameTh)}</b></button></span></td>
      <td className="l"><span className="psx-team"><ClubCrest name={r.club}/><span className="psx-team-n"><TeamLink name={r.club}>{teamName(r.club)}</TeamLink></span></span></td>
      <td className="l psx-muted" title={leagueLine(r)}>{r.league}{r.group?' · '+(REGION_SHORT[r.group]?.[locale==='th'?1:0]??t(titleCase(r.group))):''}</td>
      <td data-l={t('Pos')}><span className="tp-position" data-position={p.position}>{p.position}</span></td>
      <td data-l={t('Age')}>{r.age??'—'}</td><td>{r.height??'—'}</td><td>{r.weight??'—'}</td><td data-l={t('Apps')}>{r.apps??'—'}</td><td data-l={t('Min')}>{r.minutes??'—'}</td>
      <td data-l={t('Goals')} className={r.goals?'':'z'}>{r.goals??'—'}</td>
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
     <small><span className="psx-team"><ClubCrest name={pick.club}/><span className="psx-team-n"><TeamLink name={pick.club}>{teamName(pick.club)}</TeamLink></span></span></small>
     <small>{leagueLine(pick)}</small>
     <small><span className="tp-position" data-position={pick.player.position}>{pick.player.position}</span> · {pick.player.shirtNumber!==null?`#${pick.player.shirtNumber} · `:''}<Nation code={pick.player.countryCode} name={t(pick.player.country)}/>{pick.quota&&pick.quota!=='TH'?' · '+t(QUOTA_LABEL[pick.quota]):''}</small></div></header>
    <dl className="psx-kv">{([['Age',pick.age],['Height',pick.height],['Weight',pick.weight],['Apps',pick.apps],['Min',pick.minutes],['Goals',pick.goals]] as const).map(([k,v])=><div key={k}><dd>{v??'—'}</dd><dt>{t(k)}</dt></div>)}</dl>
    <ul className="psx-facts">
     {pick.age===null&&pick.player.dateOfBirth&&<li className="psx-warn"><span>{t('Birth date in official record')}</span><b>{pick.player.dateOfBirth} ⚠</b></li>}
     <li><span>{t('Official age group')}</span><b>{pick.ageGroup??'—'}</b></li>
     {pick.loanFrom&&<li><span>{t('On loan from')}</span><b>{teamName(pick.loanFrom)}</b></li>}
     {pick.u21&&(pick.u21.apps??0)>0&&<li><span>{t('U-21 League')}</span><b>{t('{a} apps · {m} min · {g} goals',{a:pick.u21.apps??'—',m:pick.u21.minutes??'—',g:pick.u21.goals??'—'})}</b></li>}
     <li><span>{t('Starts')} · {t('Goals/90')}</span><b>{pick.starts??'—'} · {pick.goalsPer90===null?'—':pick.goalsPer90.toFixed(2)}</b></li>
     <li><span>{t('Yellow · red cards')}</span><b>{pick.yellows??'—'} · {pick.reds??'—'}</b></li>
     {pick.player.position==='GK'?<li><span>{t('Clean sheets')}</span><b>{pick.cleanSheets??'—'}</b></li>:<li><span>{t('Man of the match')}</span><b>{pick.motm??'—'}</b></li>}
     <li><span>{t('Last season')}</span><LastSeason key={pick.key} row={pick} season={season}/></li>
    </ul>
    <div className="psx-actions"><PickButton row={pick}/><button type="button" className="psx-open" onClick={()=>openProfile(pick)}>{t('Open full profile')}<ArrowRight size={14} aria-hidden/></button></div>
    <p className="psx-note">{t('Table and card: league figures for {season}',{season})}{pick.club===club?' · '+t('Your club'):''}</p>
   </aside>:<aside className="psx-card psx-preview"><p className="psx-note">{t('No players match these filters.')}</p></aside>}
  </div>
 </section></MatchdayViewport>;
}
