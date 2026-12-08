"use client";
/**
 * บอล 7 สี (owner, 16 Nov 2026: "บอล 7 สี … เป็นอีกปุ่มแยกมาเลย"): the Channel 7HD schools 7-a-side competition
 * (ฟุตบอลนักเรียน 7 คน แชมป์กีฬา 7HD) on its own page, apart from the Thai League club pages. Everything comes from the
 * published file (scripts/champ7-sync): the day's matches by venue with the broadcast link, the lines of the draw,
 * each school's path, the site's top-scorer table and the hall of champions. Counts are plain sums of those rows.
 * Players are school students: only the names the competition site itself publishes appear, with no profiles.
 * One exception, adults only (20 Nov 2026): past award winners now registered in the Thai League link to their
 * Thai League profile (app/champ7-alumni-tab.tsx).
 */
import {useEffect,useMemo,useState} from 'react';
import {CalendarDays,ExternalLink,GitBranch,GraduationCap,Medal,Route,School,Search,Star,Trophy,Tv,X,ChevronLeft} from 'lucide-react';
import {useI18n} from './i18n';
import {changeError,changeMemberData,signInHref,useMemberData} from './member-account';
import {ScrollRow} from './scroll-row';
import {displayLocale} from '@/application/display-locale.mjs';
import {type Champ7Data,type Champ7Match,type SchoolPath,type SchoolStatus,currentRound,hasShootout,isPlayed,linesOf,matchDays,resultFor,
 roundLabel,schoolPaths,schoolsStillIn,searchKey,sideOf,totals,winnerOf,knockoutRounds} from '@/application/champ7';
import {loadChamp7 as loadShared} from './champ7-data';
import {Champ7Alumni} from './champ7-alumni-tab';

type Tab='matches'|'knockout'|'lines'|'schools'|'scorers'|'champions'|'alumni';
const TABS:{id:Tab;label:string;icon:typeof Trophy}[]=[
 {id:'matches',label:'Matches & results',icon:CalendarDays},
 {id:'knockout',label:'Road to the final',icon:Route},
 {id:'lines',label:'Lines of the draw',icon:GitBranch},
 {id:'schools',label:'Schools',icon:School},
 {id:'scorers',label:'Top scorers',icon:Medal},
 {id:'champions',label:'Past champions',icon:Trophy},
 {id:'alumni',label:'Now in the Thai League',icon:GraduationCap},
];
type View={tab:Tab;date:string|null;line:number|null;school:string|null};

let loaded:Champ7Data|null=null;
const loadChamp7=()=>loadShared().then(d=>(loaded=d));
const bangkokDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
const TABS_IDS=TABS.map(t=>t.id) as string[];
function readView():View{
 const q=new URLSearchParams(typeof location==='undefined'?'':location.search);
 const tab=(TABS_IDS.includes(q.get('tab')??'')?q.get('tab'):q.get('school')?'schools':'matches') as Tab;
 const line=Number(q.get('line'));
 return {tab,date:/^\d{4}-\d{2}-\d{2}$/.test(q.get('date')??'')?q.get('date'):null,line:Number.isInteger(line)&&line>0?line:null,school:q.get('school')?.slice(0,160)||null};
}
function hrefOf(v:Partial<View>){
 const q=new URLSearchParams();
 if(v.tab&&v.tab!=='matches')q.set('tab',v.tab);
 if(v.date)q.set('date',v.date);if(v.line)q.set('line',String(v.line));if(v.school)q.set('school',v.school);
 const s=q.toString();return '/champ7'+(s?'?'+s:'');
}
const schoolHref=(school:string)=>hrefOf({tab:'schools',school});

export function Champ7Page(){
 const {t,locale}=useI18n();
 const [data,setData]=useState<Champ7Data|null>(loaded);
 const [failed,setFailed]=useState(false);
 const [view,setView]=useState<View>({tab:'matches',date:null,line:null,school:null});
 useEffect(()=>{if(!loaded)loadChamp7().then(setData,()=>setFailed(true))},[]);
 // The address holds the view, so a school or a day can be shared and Back works (the shell turns links into
 // same-page address changes and fires popstate).
 useEffect(()=>{const read=()=>setView(readView());read();addEventListener('popstate',read);addEventListener('gm-navigation',read);
  return()=>{removeEventListener('popstate',read);removeEventListener('gm-navigation',read)}},[]);
 const go=(v:Partial<View>,push=true)=>{const next={...view,...v};const h=hrefOf(next);history[push?'pushState':'replaceState'](null,'',h);setView(next);dispatchEvent(new Event('gm-navigation'))};

 const derived=useMemo(()=>{if(!data)return null;
  const paths=schoolPaths(data),stillIn=schoolsStillIn(data),cur=currentRound(data),all=totals(data.matches);
  const byKey=new Map<string,string>();for(const s of paths.keys())byKey.set(searchKey(s),s);
  return {paths,stillIn,cur,all,byKey,lines:linesOf(data)}},[data]);

 if(failed)return <section className="c7"><div className="c7-empty" role="alert">{t('Couldn’t load the competition data. Try again in a moment.')}</div></section>;
 if(!data||!derived)return <section className="c7"><div className="c7-loading" role="status" aria-busy="true">{t('Loading…')}</div></section>;

 const L=locale==='th'?'th':'en';
 const today=bangkokDay();
 const fmt=(d:string,o:Intl.DateTimeFormatOptions={day:'numeric',month:'short'})=>new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
 const span=(a:string|null,b:string|null)=>!a?'—':a===b||!b?fmt(a):`${fmt(a)} – ${fmt(b)}`;
 const venueName=(id:number|null)=>id===null?'—':data.venues[id]?.name??'—';
 const updated=new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(new Date(data.generatedAt));
 const {cur,all,stillIn}=derived;
 const avg=all.played?(all.goals/all.played).toFixed(1):'—';
 const curIndex=cur?data.rounds.findIndex(r=>r.name===cur.name):-1;
 // The round the rounds row opens on (8 Dec 2026 mobile audit): the current one, else the last with dates.
 const focusIndex=curIndex>=0?curIndex:data.rounds.map(r=>!!r.first).lastIndexOf(true);
 const publishedDates=data.event.dates?.replace(/^เริ่มแข่งขัน\s*วันที่\s*/,'')??null;

 return <section className="c7" aria-labelledby="c7-title">
  <header className="c7-head">
   <div>
    <p className="c7-kicker">{t('Schools 7-a-side')}</p>
    <h1 id="c7-title">{t('Schools 7-a-side football · Champ 7HD {year}',{year:data.event.year??''})}</h1>
    <p className="c7-sub">{L==='th'&&publishedDates?publishedDates:t('Matches so far: {d}',{d:span(data.rounds[0]?.first??null,data.matches.at(-1)?.date??null)})}
     {' · '}{t('Data from the Channel 7HD competition site · updated {t}',{t:updated})}</p>
   </div>
   <a className="c7-site" href={data.event.site} target="_blank" rel="noopener noreferrer">{t('Competition site')}<ExternalLink size={13} aria-hidden/></a>
  </header>

  <dl className="c7-now">
   <div><dt>{t('Now')}</dt><dd>{cur?roundLabel(cur.name,L):'—'}</dd><small>{cur?span(cur.first,cur.last):''}</small></div>
   <div><dt>{t('Schools still in')}</dt><dd>{stillIn.length}</dd><small>{t('of {n} schools',{n:derived.paths.size})}</small></div>
   <div><dt>{t('Matches played so far')}</dt><dd>{all.played}</dd><small>{t('of {n} on the schedule',{n:all.matches})}</small></div>
   <div><dt>{t('Goals')}</dt><dd>{all.goals.toLocaleString(displayLocale())}</dd><small>{t('{n} a match',{n:avg})}</small></div>
   <div><dt>{t('Shoot-outs')}</dt><dd>{all.shootouts}</dd><small>{t('after a draw')}</small></div>
  </dl>

  <ScrollRow className="c7-rounds" label={t('Rounds')}>{data.rounds.map((r,i)=>{const state=i<curIndex||(r.matches>0&&r.played===r.matches)?'done':i===curIndex?'now':'next';
   return <button key={r.name} type="button" data-state={state} aria-current={state==='now'?'step':undefined} data-focus={i===focusIndex||undefined} disabled={!r.first} onClick={()=>r.first&&go({tab:'matches',date:r.first})} title={r.first?span(r.first,r.last):t('Dates not published yet')}>
    <span>{roundLabel(r.name,L)}</span><small>{r.first?span(r.first,r.last):t('dates to come')}</small></button>})}</ScrollRow>

  <nav className="c7-tabs" aria-label={t('Schools 7-a-side')}>{TABS.map(x=>{const Icon=x.icon;return <button key={x.id} type="button" aria-pressed={view.tab===x.id} onClick={()=>go({tab:x.id,school:null})}><Icon size={15} aria-hidden/><span>{t(x.label)}</span></button>})}</nav>

  {view.tab==='matches'&&<MatchesTab data={data} date={view.date} today={today} fmt={fmt} venueName={venueName} onDate={d=>go({date:d},false)}/>}
  {view.tab==='knockout'&&<KnockoutTab data={data} fmt={fmt} venueName={venueName}/>}
  {view.tab==='lines'&&<LinesTab data={data} lines={derived.lines} line={view.line} stillIn={stillIn} fmt={fmt} venueName={venueName} onLine={l=>go({line:l},false)}/>}
  {view.tab==='schools'&&<SchoolsTab data={data} paths={derived.paths} stillIn={stillIn} school={view.school} fmt={fmt} venueName={venueName} onBack={()=>go({school:null})}/>}
  {view.tab==='scorers'&&<ScorersTab data={data} byKey={derived.byKey}/>}
  {view.tab==='champions'&&<ChampionsTab data={data} byKey={derived.byKey}/>}
  {view.tab==='alumni'&&<Champ7Alumni data={data}/>}

  <p className="c7-foot">{t('Results, lines and the top-scorer table as the Channel 7HD competition site publishes them. Players are school students: only the names the site publishes are shown.')}</p>
 </section>;
}

type Fmt=(d:string,o?:Intl.DateTimeFormatOptions)=>string;

function SchoolName({name,mark}:{name:string;mark?:'win'|'lose'|'focus'}){
 return <a className="c7-school" href={schoolHref(name)} data-mark={mark}>{name}</a>;
}

/** One match: number, time, line, the two schools, the score (and the shoot-out after a draw). */
function MatchRow({m,focus,extra}:{m:Champ7Match;focus?:string|null;extra?:React.ReactNode}){
 const {t}=useI18n();
 const w=winnerOf(m),played=isPlayed(m);
 const mark=(side:'a'|'b',name:string)=>focus===name?'focus':w===side?'win':w?'lose':undefined;
 return <li className="c7-m" data-played={played||undefined}>
  <span className="c7-m-meta"><b>{t('Match {n}',{n:m.no})}</b><span>{m.time??'—'}</span>{m.line!=null?<span>{t('Line {n}',{n:m.line})}</span>:m.group?<span>{m.group}</span>:null}{extra}</span>
  <span className="c7-m-a"><SchoolName name={m.a} mark={mark('a',m.a)}/></span>
  <span className="c7-m-score" aria-label={played?`${m.sa}–${m.sb}`:t('To be played')}>{played?<>{m.sa}<i>–</i>{m.sb}</>:<em>{t('vs')}</em>}
   {hasShootout(m)&&<small title={t('Penalty shoot-out')}>{t('pens {a}–{b}',{a:m.pa!,b:m.pb!})}</small>}</span>
  <span className="c7-m-b"><SchoolName name={m.b} mark={mark('b',m.b)}/></span>
 </li>;
}

function MatchesTab({data,date,today,fmt,venueName,onDate}:{data:Champ7Data;date:string|null;today:string;fmt:Fmt;venueName:(id:number|null)=>string;onDate:(d:string)=>void}){
 const {t,locale}=useI18n();
 const {days,open}=matchDays(data,today);
 const day=date&&days.includes(date)?date:open;
 if(!day)return <div className="c7-empty">{t('No matches published yet.')}</div>;
 const list=data.matches.filter(m=>m.date===day);
 const sessions=data.sessions.filter(s=>s.date===day&&list.some(m=>m.session===s.id))
  .sort((x,y)=>(list.find(m=>m.session===x.id)?.time??'').localeCompare(list.find(m=>m.session===y.id)?.time??'')||x.id-y.id);
 const rounds=[...new Set(list.map(m=>m.round))].map(r=>roundLabel(r,locale==='th'?'th':'en'));
 const played=list.filter(isPlayed).length;
 return <div className="c7-tab">
  <ScrollRow className="c7-days" label={t('Match days')}>{days.map(d=><button key={d} type="button" aria-pressed={d===day} onClick={()=>onDate(d)} data-today={d===today||undefined}>
   <small>{fmt(d,{weekday:'short'})}</small><b>{fmt(d,{day:'numeric'})}</b><small>{d===today?t('Today'):fmt(d,{month:'short'})}</small></button>)}</ScrollRow>
  <p className="c7-day-title"><strong>{fmt(day,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</strong><span>{rounds.join(' · ')}</span>
   <span>{played===list.length?t('{n} matches, all played',{n:list.length}):t('{p} of {n} matches played',{p:played,n:list.length})}</span></p>
  <div className="c7-grid">{sessions.map(s=><section key={s.id} className="c7-card">
   <header><h2>{venueName(s.venue)}{s.venue!==null&&data.venues[s.venue]?.label?<small>{data.venues[s.venue]!.label}</small>:null}</h2>
    {s.watch&&<a className="c7-watch" href={s.watch} target="_blank" rel="noopener noreferrer"><Tv size={14} aria-hidden/>{t('Watch on CH7')}<ExternalLink size={12} aria-hidden/></a>}</header>
   <ol className="c7-list">{list.filter(m=>m.session===s.id).map(m=><MatchRow key={m.no} m={m}/>)}</ol>
  </section>)}</div>
 </div>;
}

function LinesTab({data,lines,line,stillIn,fmt,venueName,onLine}:{data:Champ7Data;lines:ReturnType<typeof linesOf>;line:number|null;stillIn:string[];fmt:Fmt;venueName:(id:number|null)=>string;onLine:(l:number)=>void}){
 const {t,locale}=useI18n();
 if(!lines.length)return <div className="c7-empty">{t('No lines published yet.')}</div>;
 const pick=lines.find(l=>l.line===line)??lines[0];
 const inLine=new Set(pick.rounds[0]?.matches.flatMap(m=>[m.a,m.b])??[]);
 const still=stillIn.filter(s=>inLine.has(s));
 return <div className="c7-tab">
  <ScrollRow className="c7-chips" label={t('Lines of the draw')}>{lines.map(l=><button key={l.line} type="button" aria-pressed={l.line===pick.line} onClick={()=>onLine(l.line)}>{t('Line {n}',{n:l.line})}</button>)}</ScrollRow>
  <div className="c7-line-head"><h2>{t('Line {n}',{n:pick.line})}</h2>
   <p>{still.length?<>{t('Still in')}: {still.map((s,i)=><span key={s}>{i>0?', ':''}<SchoolName name={s}/></span>)}</>:t('No school of this line is still in.')}</p></div>
  {pick.rounds.map(r=>{const d=[...new Set(r.matches.map(m=>m.date))].sort();return <section key={r.round} className="c7-card">
   <header><h2>{roundLabel(r.round,locale==='th'?'th':'en')}</h2><small>{d.length?(d.length>1?`${fmt(d[0])} – ${fmt(d.at(-1)!)}`:fmt(d[0])):''} · {t('{n} matches',{n:r.matches.length})}</small></header>
   <ol className="c7-list">{r.matches.map(m=><MatchRow key={m.no} m={m} extra={<span className="c7-m-where">{fmt(m.date)} · {venueName(m.venue)}</span>}/>)}</ol>
  </section>})}
 </div>;
}

function statusText(st:SchoolStatus,school:string,t:ReturnType<typeof useI18n>['t'],L:'th'|'en',fmt:Fmt,venueName:(id:number|null)=>string){
 switch(st.kind){
  case 'next':{const m=st.match,opp=sideOf(m,school)==='a'?m.b:m.a;
   return {tone:'next',text:t('Next: match {n} · {round} · {date} {time} · {venue} · v {opp}',{n:m.no,round:roundLabel(m.round,L),date:fmt(m.date,{weekday:'short',day:'numeric',month:'short'}),time:m.time??'',venue:venueName(m.venue),opp})}}
  case 'out':{const m=st.match,own=sideOf(m,school)==='a',score=`${own?m.sa:m.sb}–${own?m.sb:m.sa}`+(hasShootout(m)?` (${t('pens {a}–{b}',{a:own?m.pa!:m.pb!,b:own?m.pb!:m.pa!})})`:'');
   return {tone:'out',text:t('Out in {round}: lost {score} to {opp}',{round:roundLabel(st.round,L),score,opp:own?m.b:m.a})}}
  case 'through':return {tone:'next',text:t('Through to {round} · fixtures not published yet',{round:roundLabel(st.round,L)})};
  case 'not-in-next':return {tone:'info',text:t('Won its last match; this name does not appear in {round} on the site (it may be written differently there)',{round:roundLabel(st.round,L)})};
  case 'won-last':return {tone:'next',text:t('Won its last match')};
  default:return {tone:'info',text:'—'};
 }
}

function SchoolsTab({data,paths,stillIn,school,fmt,venueName,onBack}:{data:Champ7Data;paths:Map<string,SchoolPath>;stillIn:string[];school:string|null;fmt:Fmt;venueName:(id:number|null)=>string;onBack:()=>void}){
 const {t,locale}=useI18n();
 const L=locale==='th'?'th':'en';
 const [q,setQ]=useState('');
 const path=school?paths.get(school)??null:null;
 if(school&&path){
  const st=statusText(path.status,path.school,t,L,fmt,venueName);
  const key=searchKey(path.school);
  const titles=data.champions.filter(c=>searchKey(c.school)===key).map(c=>c.year).sort((a,b)=>b-a);
  const scorers=data.scorers.filter(s=>searchKey(s.school)===key);
  return <div className="c7-tab">
   <button type="button" className="c7-back" onClick={onBack}><ChevronLeft size={15} aria-hidden/>{t('All schools')}</button>
   <section className="c7-card c7-school-card">
    <header><h2>{path.school}</h2><FollowSchool school={path.school}/>{titles.length>0&&<span className="c7-badge"><Trophy size={13} aria-hidden/>{t('Champions {years}',{years:titles.join(', ')})}</span>}</header>
    <p className="c7-status" data-tone={st.tone}>{st.text}</p>
    <dl className="c7-kpis">
     <div><dt>{t('Played')}</dt><dd>{path.played}</dd></div><div><dt>{t('Won')}</dt><dd>{path.won}</dd></div><div><dt>{t('Lost')}</dt><dd>{path.lost}</dd></div>
     <div><dt>{t('Goals for–against')}</dt><dd>{path.goalsFor}–{path.goalsAgainst}</dd></div>
     <div><dt>{t('Shoot-outs (won)')}</dt><dd>{path.shootouts} ({path.shootoutsWon})</dd></div>
     {path.lines.length>0&&<div><dt>{t('Line')}</dt><dd>{path.lines.join(', ')}</dd></div>}
    </dl>
    {scorers.length>0&&<p className="c7-note"><Medal size={14} aria-hidden/>{t('In the site’s top-scorer table')}: {scorers.map(s=>t('{name} ({n} goals)',{name:s.name,n:s.goals})).join(', ')}</p>}
    <ol className="c7-path">{path.matches.map(m=>{const own=sideOf(m,path.school)==='a',r=resultFor(m,path.school),opp=own?m.b:m.a,played=isPlayed(m);
     return <li key={m.no} data-result={r??undefined}>
      <span className="c7-path-round">{roundLabel(m.round,L)}<small>{t('Match {n}',{n:m.no})}{m.line!=null?` · ${t('Line {n}',{n:m.line})}`:''}</small></span>
      <span className="c7-path-when">{fmt(m.date,{weekday:'short',day:'numeric',month:'short'})}{m.time?` · ${m.time}`:''}<small>{venueName(m.venue)}</small></span>
      <span className="c7-path-opp"><small>{t('v')}</small> <SchoolName name={opp}/></span>
      <span className="c7-path-score">{played?`${own?m.sa:m.sb}–${own?m.sb:m.sa}`:t('vs')}{hasShootout(m)&&<small>{t('pens {a}–{b}',{a:own?m.pa!:m.pb!,b:own?m.pb!:m.pa!})}</small>}</span>
      <span className="c7-path-res">{r?<b data-result={r}>{t(r==='W'?'Won':'Lost')}</b>:<em>{t('To play')}</em>}</span>
     </li>})}</ol>
   </section>
  </div>;
 }
 const k=searchKey(q.trim());
 const results=k?[...paths.values()].filter(p=>searchKey(p.school).includes(k)).sort((a,b)=>a.school.localeCompare(b.school,'th')).slice(0,80):null;
 const still=stillIn.map(s=>paths.get(s)!).filter(Boolean).sort((a,b)=>(a.lines[a.lines.length-1]??99)-(b.lines[b.lines.length-1]??99)||a.school.localeCompare(b.school,'th'));
 const Row=({p}:{p:SchoolPath})=>{const st=statusText(p.status,p.school,t,L,fmt,venueName);return <li><a href={schoolHref(p.school)}><b>{p.school}</b><small data-tone={st.tone}>{st.text}</small></a></li>};
 return <div className="c7-tab">
  {school&&!path&&<p className="c7-empty" role="status">{t('No school named “{name}” in this competition’s data.',{name:school})}</p>}
  <label className="c7-search"><Search size={15} aria-hidden/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={t('Find a school ({n})',{n:paths.size})} aria-label={t('Find a school')}/>
   {q&&<button type="button" onClick={()=>setQ('')} aria-label={t('Clear')}><X size={13}/></button>}</label>
  {!results&&<Followed paths={paths} Row={Row}/>}
  {results?<section className="c7-card"><header><h2>{t('{n} schools found',{n:results.length})}</h2></header>
   {results.length?<ul className="c7-schools">{results.map(p=><Row key={p.school} p={p}/>)}</ul>:<p className="c7-empty">{t('No school matches “{q}”.',{q})}</p>}</section>
  :<section className="c7-card"><header><h2>{t('Still in · {n} schools',{n:still.length})}</h2><small>{t('with their next match')}</small></header>
   <ul className="c7-schools">{still.map(p=><Row key={p.school} p={p}/>)}</ul></section>}
 </div>;
}

function ScorersTab({data,byKey}:{data:Champ7Data;byKey:Map<string,string>}){
 const {t}=useI18n();
 const src=data.sources.find(s=>s.name==='home-features');
 const when=src?new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(new Date(src.retrievedAt)):'—';
 if(!data.scorers.length)return <div className="c7-empty">{t('The site has not published a top-scorer table yet.')}</div>;
 return <div className="c7-tab"><section className="c7-card">
  <header><h2>{t('Top scorers')}</h2><small>{t('As the competition site publishes it · read {t}',{t:when})}</small></header>
  <div className="c7-scroll"><table className="c7-table"><thead><tr><th>{t('Rank')}</th><th>{t('Player')}</th><th>{t('School')}</th><th>{t('Goals')}</th></tr></thead>
   <tbody>{data.scorers.map(s=>{const linked=byKey.get(searchKey(s.school));return <tr key={s.name+s.school}><td>{s.rank}</td><td>{s.name}</td><td>{linked?<SchoolName name={linked}/>:s.school}</td><td><b>{s.goals}</b></td></tr>})}</tbody></table></div>
 </section></div>;
}

const HIGHLIGHT_EN:Record<string,string>={'นักฟุตบอลยอดเยี่ยม':'Best player','ดาวซัลโว':'Top scorer'};
/** Road to the final (17 Nov 2026): the last 32 onward, one column per round; places not yet drawn say so. */
function KnockoutTab({data,fmt,venueName}:{data:Champ7Data;fmt:Fmt;venueName:(id:number|null)=>string}){
 const {t,locale}=useI18n();const L=locale==='th'?'th':'en';
 const rounds=knockoutRounds(data);
 if(!rounds.length)return <div className="c7-empty">{t('The knockout rounds have not been published yet.')}</div>;
 return <div className="c7-tab">
  {/* QC 22 Nov 2026: the quarter-final pairs are now published, so the note no longer says the draw after the last 16 is unknown. */}
  <p className="c7-ko-note">{t('Each match is knockout: the winner goes on to the next round. Places not drawn yet are shown as such.')}</p>
  <div className="c7-ko">{rounds.map(({round,matches,expected})=>{const left=expected!==null?Math.max(0,expected-matches.length):0;
   return <section key={round.name} className="c7-ko-col" aria-label={roundLabel(round.name,L)}>
    <header><h2>{roundLabel(round.name,L)}</h2><small>{round.first?(round.first===round.last?fmt(round.first):`${fmt(round.first)} – ${fmt(round.last!)}`):t('dates to come')}{expected!==null?` · ${t('{n} matches',{n:expected})}`:''}</small></header>
    <ol>{matches.map(m=><li key={m.no} className="c7-ko-card"><ol className="c7-list"><MatchRow m={m} extra={<span className="c7-m-where">{fmt(m.date)} · {venueName(m.venue)}</span>}/></ol></li>)}
     {Array.from({length:left},(_,i)=><li key={'tbd'+i} className="c7-ko-card c7-ko-tbd">{t('To be drawn')}</li>)}
     {/* Phones (owner, 18 Nov 2026): one line for the places not drawn yet instead of a long run of empty cards. */}
     {left>0&&<li className="c7-ko-card c7-ko-tbd c7-ko-tbd-sum">{matches.length?t('{n} more matches to be drawn',{n:left}):t('{n} matches to be drawn',{n:left})}</li>}</ol>
   </section>})}</div>
 </div>;
}

function ChampionsTab({data,byKey}:{data:Champ7Data;byKey:Map<string,string>}){
 const {t,locale}=useI18n();
 if(!data.champions.length)return <div className="c7-empty">{t('No past champions published.')}</div>;
 return <div className="c7-tab"><ol className="c7-champs">{data.champions.map(c=>{const linked=byKey.get(searchKey(c.school));return <li key={c.year} className="c7-card">
  <header><span className="c7-year">{c.year}</span><h2>{linked?<SchoolName name={linked}/>:c.school}</h2>{linked&&<small>{t('in this year’s competition')}</small>}</header>
  {c.highlights.length>0&&<dl>{c.highlights.map(h=><div key={h.label}><dt>{locale==='en'?HIGHLIGHT_EN[h.label]??h.label:h.label}</dt><dd>{h.value}</dd></div>)}</dl>}
  {c.results&&<a className="c7-watch" href={c.results} target="_blank" rel="noopener noreferrer">{t('All results (PDF)')}<ExternalLink size={12} aria-hidden/></a>}
 </li>})}</ol></div>;
}

/** Follow a school (free mode, signed in; kept on the account). Signed out: the way to sign in, back to this school. */
function FollowSchool({school}:{school:string}){
 const {t}=useI18n();
 const {free,signedIn,data}=useMemberData();
 const [busy,setBusy]=useState(false),[problem,setProblem]=useState<string|null>(null);
 if(!free)return null;
 if(!signedIn)return <a className="c7-follow" href={signInHref(schoolHref(school))} title={t('Sign in to follow this school')}><Star size={14} aria-hidden/>{t('Follow')}</a>;
 const on=!!data?.schools.includes(school);
 const flip=async()=>{setBusy(true);setProblem(null);const r=await changeMemberData({action:'school',school,follow:!on});setBusy(false);if(!r.ok)setProblem(t(changeError(r.error)))};
 return <><button type="button" className="c7-follow" data-on={on||undefined} aria-pressed={on} disabled={busy||!data} onClick={()=>void flip()}><Star size={14} aria-hidden fill={on?'currentColor':'none'}/>{on?t('Following'):t('Follow')}</button>
  {problem&&<small className="c7-follow-problem" role="alert">{problem}</small>}</>;
}
/** The schools this person follows, first on the schools tab (signed in only). */
function Followed({paths,Row}:{paths:Map<string,SchoolPath>;Row:(props:{p:SchoolPath})=>React.ReactNode}){
 const {t}=useI18n();
 const {signedIn,data}=useMemberData();
 if(!signedIn||!data?.schools.length)return null;
 const mine=data.schools.map(s=>paths.get(s)).filter((p):p is SchoolPath=>!!p);
 if(!mine.length)return null;
 return <section className="c7-card"><header><h2><Star size={15} aria-hidden fill="currentColor"/> {t('Schools I follow')}</h2></header><ul className="c7-schools">{mine.map(p=><Row key={p.school} p={p}/>)}</ul></section>;
}
