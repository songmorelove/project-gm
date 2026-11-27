"use client";
/**
 * Thai clubs in Asia (owner, 22 Nov 2026: "เพิ่ม รายการ asia ที่ทีมไทยไปแข่ง … พวก acl"): ACL Elite and ACL Two (AFC) and
 * the Shopee Cup (AFF) for this season's Thai clubs. Everything comes from the published file (scripts/asia-sync):
 * the sources' own fixtures, results, scorers and group tables. Thai clubs link to their Thai League team page.
 *
 * Same data, same look (owner, 28 Nov 2026: "ช่วยลองดูหน้าอื่นด้วยนะครับ ให้ uxui ไปทิศทางเดียวกัน"): the header and the
 * competition chips of League & Stats, the Thai clubs as a League & Stats table (place, points, last five, next), the
 * matches as Match results shows them (by day, the match panel beside them) and the groups as League & Stats tables —
 * the same pieces as the Thailand national team page.
 */
import {Fragment,useEffect,useMemo,useState} from 'react';
import {ExternalLink,Globe2,MapPin} from 'lucide-react';
import {useI18n,callName} from './i18n';
import {ClubCrest} from './club-crest';
import {Flag} from './flag';
import {FLAG_CODES} from './flag-codes';
import {displayLocale} from '@/application/display-locale.mjs';
import {teamTarget} from '@/application/app-links';
import {type AsiaCompetition,type AsiaData,type AsiaMatch,type AsiaTeam,byKickoff,clubMatches,clubRow,finalScore,isPlayed,isThaiMatch,outcome,results,thaiClubs,upcoming} from '@/application/asia';
import {flagCode} from '@/application/thailand';
import {loadAsia} from './asia-data';

let loaded:AsiaData|null=null;
/** Full names for the headings (the shared translation of "AFC Champions League Elite" means "to the …", for the
 *  league tables' qualification lines). */
const FULL:{[id:string]:{en:string;th:string}}={
 'acl-elite':{en:'AFC Champions League Elite',th:'เอเอฟซี แชมเปี้ยนส์ลีก อีลิท'},
 'acl-two':{en:'AFC Champions League Two',th:'เอเอฟซี แชมเปี้ยนส์ลีก ทู'},
 'shopee-cup':{en:'Shopee Cup (ASEAN Club Championship)',th:'Shopee Cup (ชิงแชมป์สโมสรอาเซียน)'},
};
const bangkokDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
type Tab='matches'|'table';
type View={tab:string|null;section:Tab;all:boolean};
function readView():View{const q=new URLSearchParams(typeof location==='undefined'?'':location.search);
 return {tab:q.get('tab'),section:q.get('view')==='table'?'table':'matches',all:q.get('show')==='all'}}
function hrefOf(v:View){const q=new URLSearchParams();if(v.tab)q.set('tab',v.tab);if(v.section!=='matches')q.set('view',v.section);if(v.all)q.set('show','all');const s=q.toString();return '/asia'+(s?'?'+s:'')}
const fmtDay=(d:string|null,o:Intl.DateTimeFormatOptions={weekday:'short',day:'numeric',month:'short'})=>d?new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):'—';
const minute=(m:string|null)=>m?m.replace(/'/g,'′'):'';

/** "East" → "โซนตะวันออก", "Group F" → "กลุ่ม F"; stage names the same way. */
export function useAsiaLabels(){
 const {t}=useI18n();
 const group=(g:string|null)=>!g?'':/^group\s+(\S+)/i.test(g)?t('Group {g}',{g:g.replace(/^group\s+/i,'')}):g==='East'?t('East region'):g==='West'?t('West region'):g;
 const stage=(s:string|null)=>!s?'':/league stage/i.test(s)?t('League stage'):/group stage/i.test(s)?t('Group stage'):/qualif|preliminary/i.test(s)?t('Qualifying'):s;
 return {group,stage};
}

/** A team's mark: a Thai club's crest, else its country's flag (else the country code). */
function Mark({team}:{team:AsiaTeam}){
 if(team.club)return <ClubCrest name={team.club}/>;
 const iso=flagCode(team.country);
 return iso&&FLAG_CODES.has(iso)?<Flag code={iso}/>:team.country?<span className="nt-cc" aria-hidden>{team.country}</span>:null;
}

export function AsiaPage(){
 const {t,locale}=useI18n();
 const [data,setData]=useState<AsiaData|null>(loaded);
 const [failed,setFailed]=useState(false);
 const [view,setView]=useState<View>({tab:null,section:'matches',all:false});
 useEffect(()=>{if(!loaded)loadAsia().then(d=>{loaded=d;setData(d)},()=>setFailed(true))},[]);
 useEffect(()=>{const read=()=>setView(readView());read();addEventListener('popstate',read);addEventListener('gm-navigation',read);
  return()=>{removeEventListener('popstate',read);removeEventListener('gm-navigation',read)}},[]);
 const go=(v:Partial<View>)=>{const next={...view,...v};history.replaceState(null,'',hrefOf(next));setView(next)};
 const today=bangkokDay();

 if(failed)return <section className="ls nt as"><div className="nt-empty" role="alert">{t('Couldn’t load the competition data. Try again in a moment.')}</div></section>;
 if(!data)return <section className="ls nt as"><div className="nt-loading" role="status" aria-busy="true">{t('Loading…')}</div></section>;

 const comp=data.competitions.find(c=>c.id===view.tab)??data.competitions[0];
 const updated=new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(new Date(data.generatedAt));
 const section:Tab=view.section==='table'&&comp.tables.length?'table':'matches';
 return <section className="ls nt as" aria-labelledby="as-title">
  <header className="ls-head nt-head">
   <h1 id="as-title"><Globe2 size={20} aria-hidden/>{t('Thai clubs in Asia')}</h1>
   <div className="md-competitions ls-comps" role="group" aria-label={t('Competitions')}>{data.competitions.map(c=><button key={c.id} type="button" aria-pressed={comp.id===c.id} onClick={()=>go({tab:c.id})} title={FULL[c.id]?.[locale==='th'?'th':'en']??c.name}>{c.short}</button>)}</div>
   <nav className="ls-tabs" aria-label={t('Thai clubs in Asia')}>{([['matches','Fixtures & results'],...(comp.tables.length?[['table','Table']]:[])] as [Tab,string][]).map(([k,l])=><button key={k} type="button" aria-pressed={section===k} onClick={()=>go({section:k})}>{t(l)}</button>)}</nav>
  </header>
  <p className="nt-sub">{t('Asian club competitions {season}',{season:data.season})} · {t('Data from the AFC and AFF competition sites · updated {t}',{t:updated})}{comp.stale&&<> · <b className="nt-stale">{t('Latest update failed: showing the last good copy')}</b></>}</p>

  <Clubs data={data} today={today} onComp={id=>go({tab:id})}/>

  <div className="as-comp-line"><h2>{FULL[comp.id]?.[locale==='th'?'th':'en']??comp.name}</h2>
   <a className="as-site" href={comp.page} target="_blank" rel="noopener noreferrer">{comp.organiser==='AFF'?t('Competition site (AFF)'):t('Competition site (AFC)')}<ExternalLink size={13} aria-hidden/></a></div>
  {section==='table'?<Tables c={comp}/>:<Matches key={comp.id+(view.all?':all':'')} c={comp} all={view.all} onAll={all=>go({all})}/>}

  <p className="nt-foot">{t('Fixtures, results, scorers and tables as the AFC (ACL Elite, ACL Two) and the AFF (Shopee Cup) publish them. Kick-off times are Thailand time.')}</p>
 </section>;
}

/** The Thai clubs as a League & Stats table: each competition they play in, their place and points, the last five, next. */
function Clubs({data,today,onComp}:{data:AsiaData;today:string;onComp:(id:string)=>void}){
 const {t,teamName}=useI18n();const {group}=useAsiaLabels();
 const rows=thaiClubs(data).flatMap(({club,competitions})=>competitions.map(c=>({club,c})));
 return <article className="md-table-panel ls-card as-clubs">
  <header><h2>{t('Thai clubs')}</h2><span>{t('The sources’ own tables')}</span></header>
  <div className="ls-scroll"><table className="ls-table"><thead><tr><th>{t('Club')}</th><th>{t('Competition')}</th><th>{t('Group')}</th><th>#</th><th>{t('P')}</th><th>{t('Pts')}</th><th>{t('Last 5')}</th><th className="ls-next-h">{t('Next')}</th></tr></thead>
   <tbody>{rows.map(({club,c})=>{const r=clubRow(c,club),ms=clubMatches(data,club).filter(m=>m.competition===c.id),form=results(ms).slice(0,5).reverse(),nx=upcoming(ms,today)[0];
    const opp=nx?(nx.home.club===club?nx.away:nx.home):null;
    return <tr key={club+c.id}>
     <td><a className="md-club-button" href={teamTarget(club)}><ClubCrest name={club}/><span>{teamName(club)}</span></a></td>
     <td><button type="button" className="as-comp-chip" onClick={()=>onComp(c.id)}>{c.short}</button></td>
     <td>{r?group(r.table.group):'—'}</td><td>{r?`${r.row.rank}/${r.table.rows.length}`:'—'}</td><td>{r?.row.played??'—'}</td><td className="ls-pts">{r?.row.points??'—'}</td>
     <td><span className="ls-form">{form.length?form.map(m=>{const o=outcome(m,club)!;return <i key={m.id} data-result={o} title={`${teamName(m.home.club??m.home.name)} ${finalScore(m)?.join('–')} ${teamName(m.away.club??m.away.name)}`}>{t(o)}</i>}):'—'}</span></td>
     <td className="ls-next">{nx&&opp?<span title={`${fmtDay(nx.date)} · ${teamName(opp.club??opp.name)} · ${nx.home.club===club?t('Home'):t('Away')}`}><Mark team={opp}/><small>{fmtDay(nx.date,{day:'numeric',month:'short'})} · {nx.home.club===club?t('H'):t('A')}</small></span>:null}</td>
    </tr>})}</tbody></table></div>
 </article>;
}

/** Scorers under the names, as Match results writes them: the short name, then the minutes. */
function scorers(m:AsiaMatch){
 const out={home:new Map<string,string[]>(),away:new Map<string,string[]>()};
 for(const g of m.goals){const k=callName((g.player??'').replace(/\s*\((OG|P)\)\s*$/i,''))+(g.ownGoal?'\u0001OG':g.penalty?'\u0001P':'');out[g.side].set(k,[...(out[g.side].get(k)??[]),minute(g.minute)])}
 const fmt=(mp:Map<string,string[]>)=>[...mp.entries()].map(([k,ms])=>{const [name,tag]=k.split('\u0001');return {text:`${name} ${ms.join(', ')}`,tag:tag??''}});
 return {home:fmt(out.home),away:fmt(out.away)};
}
function Score({m}:{m:AsiaMatch}){
 const {t}=useI18n();const s=finalScore(m);
 return <strong className={'md-score '+(s?'completed':'')}>{s?`${s[0]} – ${s[1]}`:m.time??t('vs')}</strong>;
}
/** A Thai club's result in the row's colour (the first Thai club, when two meet). */
const thaiResult=(m:AsiaMatch)=>{const club=m.home.club??m.away.club;return club?outcome(m,club):null};

/** Fixtures and results the way Match results shows them: by day, the chosen match in the panel beside them. */
function Matches({c,all,onAll}:{c:AsiaCompetition;all:boolean;onAll:(all:boolean)=>void}){
 const {t,teamName}=useI18n();const {group}=useAsiaLabels();
 const list=useMemo(()=>c.matches.filter(m=>all||isThaiMatch(m)).sort(byKickoff),[c,all]);
 const days=useMemo(()=>{const out:{date:string|null;matches:AsiaMatch[]}[]=[];for(const m of list){const last=out.at(-1);if(last&&last.date===m.date)last.matches.push(m);else out.push({date:m.date,matches:[m]})}return out},[list]);
 const [picked,setPicked]=useState<string|null>(null);
 const today=bangkokDay();
 const selected=list.find(m=>m.id===picked)??results(list.filter(isThaiMatch))[0]??upcoming(list,today)[0]??list[0]??null;
 const goals=list.filter(isPlayed).reduce((s,m)=>s+(finalScore(m)?.[0]??0)+(finalScore(m)?.[1]??0),0);
 const [compact,setCompact]=useState(false);
 useEffect(()=>{const q=matchMedia('(max-width: 759px)');const f=()=>setCompact(q.matches);f();q.addEventListener('change',f);return()=>q.removeEventListener('change',f)},[]);
 const choose=(id:string)=>{setPicked(id);
  if(typeof window!=='undefined'&&window.innerWidth<=760)requestAnimationFrame(()=>document.querySelector('.nt-md .md-detail')?.scrollIntoView({behavior:'smooth',block:'start'}))};
 const hub=<section className="md-hub md2 nt-md" data-mode="fixtures" aria-label={t('Fixtures & results')}>
  <div className="md2-layout">
   <article className="md-schedule-panel md2-list-panel">
    <header><div className="ls-seg" role="group" aria-label={t('Matches to show')}><button type="button" aria-pressed={!all} onClick={()=>onAll(false)}>{t('Thai clubs only')}</button><button type="button" aria-pressed={all} onClick={()=>onAll(true)}>{t('Every match in the group')}</button></div>
     <span>{t('{n} matches',{n:list.length})} · {t('{n} goals',{n:goals})}</span></header>
    <div className="md-scroll" tabIndex={0} aria-label={t('Fixture list')}><div className="md-fixture-list md2-fixtures">
     {!list.length&&<p>{t('No matches yet.')}</p>}
     {days.map(d=><section key={d.date??'tbc'}><h3>{d.date?fmtDay(d.date,{weekday:'long',day:'numeric',month:'short'}):t('Date to be confirmed')}</h3>
      {d.matches.map(m=>{const s=finalScore(m),sc=s&&m.goals.length?scorers(m):null;
       const won=(side:'home'|'away')=>s&&(side==='home'?s[0]>s[1]:s[1]>s[0])||undefined;
       return <button type="button" key={m.id} className={(m.id===selected?.id?'selected':'')+(all&&isThaiMatch(m)?' own':'')} data-result={thaiResult(m)??undefined} data-sc={sc?'':undefined} onClick={()=>choose(m.id)}>
        <time><b>{m.time??'—'}</b><small>{[group(m.group),m.leg].filter(Boolean).join(' · ')}</small></time>
        <span className="md-match-team" data-won={won('home')}><span className="md-team-link"><span>{teamName(m.home.club??m.home.name)}</span><Mark team={m.home}/></span></span>
        <Score m={m}/>
        <span className="md-match-team away" data-won={won('away')}><span className="md-team-link"><Mark team={m.away}/><span>{teamName(m.away.club??m.away.name)}</span></span></span>
        <small className="md2-crowd">{m.penalties?t('pens {a}–{b}',{a:m.penalties[0],b:m.penalties[1]}):m.aggregate?t('agg. {a}–{b}',{a:m.aggregate[0],b:m.aggregate[1]}):''}</small>
        {sc&&<span className="md2-scorers">{(['home','away'] as const).map((side,i)=><Fragment key={side}>{i===1&&<span/>}<span>{sc[side].map((x,j)=><em key={j}>{x.text}{x.tag&&<i title={t(x.tag==='OG'?'Own goal':'Penalty')}>{x.tag==='OG'?t('og'):t('pen')}</i>}</em>)}</span></Fragment>)}</span>}
       </button>;})}
     </section>)}
    </div></div>
   </article>
   {selected&&<MatchPanel key={selected.id} m={selected} c={c}/>}
  </div>
  {c.organiser==='AFF'&&<p className="nt-note">{t('The Shopee Cup site publishes scorers on each match page, not in its match list: open the competition site for them.')}</p>}
 </section>;
 return compact?<div className="md-compact">{hub}</div>:hub;
}

function MatchPanel({m,c}:{m:AsiaMatch;c:AsiaCompetition}){
 const {t,teamName,personName}=useI18n();const {group,stage}=useAsiaLabels();
 const s=finalScore(m);
 const order=(x:string|null)=>{const [a,b]=String(x??'').replace(/'/g,'').split('+');return Number(a)+Number(b??0)/100};
 const events=[...m.goals.map(g=>({...g,red:false})),...m.redCards.map(r=>({...r,ownGoal:false,penalty:false,red:true}))].sort((a,b)=>order(a.minute)-order(b.minute));
 const short=(x:string)=>{const w=x.split(/\s+/);return x.length>22&&w.length>2?`${w[0]} ${w[w.length-1]}`:x};
 const who=(name:string|null)=>short(personName((name??'').replace(/\s*\((OG|P)\)\s*$/i,'')));
 return <aside className="md-detail" aria-label={t('Selected match')}>
  <div className="md-detail-kicker"><span>{c.short} · {[stage(m.stage),group(m.group),m.leg].filter(Boolean).join(' · ')}</span><span>{(s?t('Result'):t('Upcoming')).toUpperCase()}</span></div>
  <div className="md-scoreboard">
   {(['home','away'] as const).map((side,i)=>{const team=m[side];return <Fragment key={side}>{i===1&&<div><Score m={m}/><small>{fmtDay(m.date,{day:'numeric',month:'short',year:'numeric'})}{m.time&&s?<> · {m.time}</>:null}</small></div>}
    <div>{team.club?<a className="md-sb-team" href={teamTarget(team.club)} title={t('Open team page')}><Mark team={team}/><strong>{teamName(team.club)}</strong></a>:<span className="md-sb-team"><Mark team={team}/><strong>{teamName(team.name)}</strong></span>}<small>{t(side==='home'?'HOME':'AWAY')}</small></div></Fragment>})}
  </div>
  {(m.venue||!s)&&<p className="md-venue"><MapPin size={14} aria-hidden/>{m.venue??t('Venue to be confirmed')}</p>}
  <section className="md2-compact" aria-label={t('Match report')}>
   {s?<>
    <div className="md2-ctabs" role="group"><button type="button" aria-pressed>{t('Events')}</button></div>
    <div className="md2-cbody">{events.length?<ol className="md2-events">{events.map((e,i)=>{const label=<>{e.red?<i className="md2-rc"/>:'⚽'} {who(e.player)}{e.ownGoal?` (${t('OG')})`:e.penalty?` (${t('pen.')})`:''}</>;
      return <li key={i}><span>{e.side==='home'?label:null}</span><b>{minute(e.minute)}</b><span>{e.side==='away'?label:null}</span></li>})}</ol>
     :<p className="md-caption">{s[0]+s[1]>0?(c.organiser==='AFF'?t('The Shopee Cup site publishes scorers on each match page, not in its match list: open the competition site for them.'):t('No scorers published for this match.')):t('No goals')}</p>}</div>
    {(m.extraTime||m.penalties||m.aggregate)&&<p className="md2-cfoot">{m.extraTime&&<span>{t('after extra time')}</span>}{m.penalties&&<span>{t('pens {a}–{b}',{a:m.penalties[0],b:m.penalties[1]})}</span>}{m.aggregate&&<span>{t('agg. {a}–{b}',{a:m.aggregate[0],b:m.aggregate[1]})}</span>}</p>}
   </>:<p className="md-caption">{t('Kick-off {time}, Thailand time.',{time:m.time??'—'})}</p>}
  </section>
 </aside>;
}

/** The groups as League & Stats tables; Thai clubs' rows marked as the viewed club's is there. */
function Tables({c}:{c:AsiaCompetition}){
 const {t,teamName}=useI18n();const {group,stage}=useAsiaLabels();
 return <div className="as-tables">{c.tables.map(tb=><article key={`${tb.stage}|${tb.group}`} className="md-table-panel ls-card">
  <header><h2>{group(tb.group)}</h2><span>{stage(tb.stage)} · {t('As the {org} publishes it',{org:c.organiser})}</span></header>
  <div className="ls-scroll"><table className="ls-table"><thead><tr>{['#','Team','P','W','D','L','GF','GA','GD','Pts'].map(h=><th key={h}>{t(h)}</th>)}</tr></thead>
   <tbody>{tb.rows.map(r=>{const gd=r.goalsFor-r.goalsAgainst;return <tr key={r.team.id??r.team.name} className={r.team.club?'selected':''}>
    <td>{r.rank}</td><td>{r.team.club?<a className="md-club-button" href={teamTarget(r.team.club)}><Mark team={r.team}/><span>{teamName(r.team.club)}</span></a>:<span className="md-club-button"><Mark team={r.team}/><span>{teamName(r.team.name)}</span></span>}</td>
    <td>{r.played}</td><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td><td>{r.goalsFor}</td><td>{r.goalsAgainst}</td><td className={gd>0?'ls-plus':undefined}>{gd>0?'+':''}{gd}</td><td className="ls-pts">{r.points}</td></tr>})}</tbody></table></div>
 </article>)}</div>;
}
