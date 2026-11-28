"use client";
/**
 * ทีมชาติไทย (owner, 28 Nov 2026: "ขอหน้าทีมชาติไทยทีครับ เป็นปุ่มเพิ่มมาอีกปุ่ม … ที่แน่ๆเลยคือตารางแข่ง ผลการแข่งขันล่าสุด
 * อันดับต่างๆถ้าแข่งอยู่ รูปแบบให้เหมือนๆกับเว็บเรา … และก็รายชื่อชุดทีมชาติล่าสุด ลิงค์ไปโปรไฟล์ได้ ถ้าเป็นเล่นต่างชาติก็
 * ออกแบบมา"; U23 too, as far as the data goes). Everything comes from the published file (scripts/thailand-sync): FIFA's
 * results, scorers, line-ups and world ranking, the AFC's Asian Cup feeds, and the squad the FA of Thailand announced.
 *
 * Same data, same look (owner, the same evening: "รายชื่อผมอยากให้เป็นตารางเหมือนหน้าผู้เล่น ใช้รูปแบบเดียวกันทั้งเว็บ …
 * หน้าแมตแข่งขันก็ให้มันเหมือนกัน … คนใช้เว็บเค้าจะได้คุ้นเคย"): the header, the headline numbers and the group tables are
 * those of League & Stats, the matches those of Match results (a list by competition and the match panel beside it), and
 * the squad that of Squad (a sortable table with the player panel). Thai League players open their profile; players at
 * clubs abroad get one here (?player=<slug>).
 */
import {Fragment,useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {ArrowLeft,ArrowRight,ExternalLink,MapPin,Plane,Search,Shirt,Star,X} from 'lucide-react';
import {useI18n,callName} from './i18n';
import {ClubCrest} from './club-crest';
import {Flag} from './flag';
import {FLAG_CODES} from './flag-codes';
import {displayLocale} from '@/application/display-locale.mjs';
import {dataVersion,onSeasonData,seasonData,seasonLoadState} from '@/application/football-store';
import {searchRows,type SearchRow} from '@/application/player-search';
import {bangkokToday} from '@/application/matchday-fixture-state.mjs';
import {teamTarget} from '@/application/app-links';
import {type NtData,type NtMatch,type NtSquadPlayer,type NtTeam,type NtTeamData,aggregates,baseName,byKickoff,flagCode,isPlayed,opponent,outcome,
 playerMatches,postponed,record,results,squadTotals,thaiSide,upcoming} from '@/application/thailand';
import {loadThailand} from './thailand-data';

let loaded:NtData|null=null;
type Tab='matches'|'table'|'players';
type View={team:'senior'|'u23';player:string|null;tab:Tab};
type T=(s:string,v?:Record<string,string|number>)=>string;
type Who=(english:string|null)=>{label:string;href:string|null};
function readView():View{const q=new URLSearchParams(typeof location==='undefined'?'':location.search);const tab=q.get('tab');
 return {team:q.get('team')==='u23'?'u23':'senior',player:q.get('player'),tab:tab==='table'||tab==='players'?tab:'matches'}}
function hrefOf(v:View){const q=new URLSearchParams();if(v.team!=='senior')q.set('team',v.team);if(v.tab!=='matches')q.set('tab',v.tab);if(v.player)q.set('player',v.player);
 const s=q.toString();return '/thailand'+(s?'?'+s:'')}
const profileHref=(r:SearchRow)=>`/?dbPlayer=${encodeURIComponent(r.key)}#players`;
const nameKey=(s:string|null|undefined)=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z]+/g,' ').trim();
const fmtDay=(d:string|null,o:Intl.DateTimeFormatOptions={day:'numeric',month:'short',year:'numeric'})=>d?new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):'—';
/** FIFA writes minutes with a straight quote (15'); the site writes 15′. */
const minute=(m:string|null)=>m?m.replace(/'/g,'′'):'';

/** A competition's name in the reader's language (the file keeps FIFA's and the AFC's English names). */
function competitionLabel(id:string,fallback:string,t:T){
 const y=(/(20\d\d)/.exec(id)??[])[1]??'';
 if(/^asian-cup-\d+-q$/.test(id))return t('AFC Asian Cup {year} qualifiers',{year:y});
 if(/^asian-cup-/.test(id))return t('AFC Asian Cup {year}',{year:y});
 if(/^u23-asian-cup-/.test(id))return t('AFC U23 Asian Cup {year}',{year:y});
 if(/^fifa-asean-cup-/.test(id))return t('FIFA ASEAN Cup {year}',{year:y});
 if(/^asean-championship-/.test(id))return t('ASEAN Championship {year}',{year:y});
 if(/^kings-cup-/.test(id))return t('King’s Cup {year}',{year:y});
 if(/^friendlies-/.test(id))return t('International friendlies {year}',{year:y});
 return fallback;
}
function roundLabel(m:NtMatch,t:T){
 return [m.stage,m.group].filter((x):x is string=>!!x).filter(x=>!/^(tournament|friendlies\b.*|group stage|fifa asean cup)$/i.test(x)).map(x=>
  /^group\s+(\S+)$/i.test(x)?t('Group {g}',{g:x.replace(/^group\s+/i,'')}):/semi/i.test(x)?t('Semi-final'):/^finals?$/i.test(x)?t('Final'):/third|3rd/i.test(x)?t('Third place')
  :/round three/i.test(x)?t('Round 3'):x).filter((x,i,a)=>a.indexOf(x)===i).join(' · ');
}
const teamLabel=(team:NtTeam,t:T)=>t(baseName(team.name));
function TeamFlag({team}:{team:NtTeam}){const iso=flagCode(team.code);return iso&&FLAG_CODES.has(iso)?<Flag code={iso}/>:<span className="nt-cc" aria-hidden>{team.code}</span>}

export function ThailandPage(){
 const {t,locale,personName}=useI18n();
 const [data,setData]=useState<NtData|null>(loaded);
 const [failed,setFailed]=useState(false);
 const [view,setView]=useState<View>({team:'senior',player:null,tab:'matches'});
 useEffect(()=>{if(!loaded)loadThailand().then(d=>{loaded=d;setData(d)},()=>setFailed(true))},[]);
 useEffect(()=>{const read=()=>setView(readView());read();addEventListener('popstate',read);addEventListener('gm-navigation',read);
  return()=>{removeEventListener('popstate',read);removeEventListener('gm-navigation',read)}},[]);
 const go=(v:Partial<View>,push=false)=>{const next={...view,...v};if(push)history.pushState(null,'',hrefOf(next));else history.replaceState(null,'',hrefOf(next));setView(next);
  if(push)scrollTo({top:0})};
 // This season's Thai League players, for links to their profiles (by the official person id, else the English name).
 useSyncExternalStore(onSeasonData,dataVersion,dataVersion);
 const ready=seasonLoadState()!=='pending'&&!!seasonData().seasonLabel;
 const rows=useMemo(()=>ready?searchRows(bangkokToday()):[],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [ready,dataVersion()]);
 const people=useMemo(()=>{const byId=new Map<number,SearchRow>(),byName=new Map<string,SearchRow|null>();
  for(const r of rows){const id=r.player.providerPersonId;if(id!==null&&id!==undefined){const o=byId.get(id);if(!o||(r.minutes??0)>(o.minutes??0))byId.set(id,r)}
   const k=nameKey(r.player.name);if(k){const o=byName.get(k);byName.set(k,o===undefined||o?.player.providerPersonId===id?r:null)}}
  return {byId,byName}},[rows]);

 if(failed)return <section className="ls nt"><div className="nt-empty" role="alert">{t('Couldn’t load the national team data. Try again in a moment.')}</div></section>;
 if(!data)return <section className="ls nt"><div className="nt-loading" role="status" aria-busy="true">{t('Loading…')}</div></section>;
 const team=data.teams.find(x=>x.id===view.team)??data.teams[0];
 const senior=data.teams.find(x=>x.id==='senior')??null;
 const squad=senior?.squad??null;
 /** How a player is named and linked: the squad list, else this season's Thai League data, else FIFA's spelling. */
 const who:Who=english=>{
  const k=nameKey(english);
  const sp=squad?.players.find(p=>nameKey(p.en)===k||(p.fifaNames??[]).some(n=>nameKey(n)===k));
  if(sp)return {label:locale==='th'?sp.th:sp.en,href:sp.abroad&&sp.slug?hrefOf({team:'senior',player:sp.slug,tab:'players'}):sp.personId!==null&&people.byId.get(sp.personId)?profileHref(people.byId.get(sp.personId)!):null};
  const r=people.byName.get(k);
  if(r)return {label:personName(r.player.name,r.player.nameTh),href:profileHref(r)};
  return {label:english??'',href:null};
 };
 const abroad=view.player&&squad?squad.players.find(p=>p.slug===view.player&&p.abroad)??null:null;
 const updated=new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(new Date(data.generatedAt));
 const coach=team.id==='senior'?(squad?(locale==='th'?squad.coachTh:squad.coach):team.coach):null;
 // The sections a team has: matches always; the table when it plays in a group; the squad when one is on the site.
 const tabs:[Tab,string][]=[['matches','Fixtures & results'],...(team.tables.length?[['table','Table'] as [Tab,string]]:[]),...(team.squad?[['players','Players'] as [Tab,string]]:[])];
 const tab:Tab=tabs.some(([k])=>k===view.tab)?view.tab:'matches';

 return <section className="ls nt" data-nt-tab={tab} aria-labelledby="nt-title">
  <header className="ls-head nt-head">
   <h1 id="nt-title"><Flag code="TH"/>{t('Thailand national team')}</h1>
   <div className="md-competitions ls-comps" role="group" aria-label={t('Teams')}>{data.teams.map(x=><button key={x.id} type="button" aria-pressed={x.id===team.id}
    onClick={()=>go({team:x.id==='u23'?'u23':'senior',player:null},!!abroad)}>{x.id==='u23'?t('U-23'):t('Senior team')}</button>)}</div>
   {!abroad&&<nav className="ls-tabs" aria-label={t('Thailand national team sections')}>{tabs.map(([k,l])=><button key={k} type="button" aria-pressed={tab===k} onClick={()=>go({tab:k})}>{t(l)}</button>)}</nav>}
  </header>
  <p className="nt-sub">{coach&&<>{t('Head coach {name}',{name:coach})} · </>}{t('Data from FIFA and the AFC · updated {t}',{t:updated})}{team.stale&&<> · <b className="nt-stale">{t('Latest update failed: showing the last good copy')}</b></>}</p>

  {abroad?<AbroadProfile p={abroad} team={senior!} squadTitle={squad?(locale==='th'?squad.titleTh:squad.title):''} announced={squad?.announced??null} onBack={()=>history.length>1?history.back():go({player:null})}/>
   :<>
    <Kpis team={team}/>
    {tab==='table'?<Tables team={team}/>
     :tab==='players'?<SquadTable team={team} people={people.byId} onAbroad={slug=>go({player:slug},true)}/>
     :<Matches key={team.id} team={team} who={who}/>}
    {team.id==='u23'&&<p className="nt-note">{t('The U-23 squad list is not on the site yet.')}</p>}
   </>}

  <p className="nt-foot">{t('Results, scorers and line-ups as FIFA publishes them; the Asian Cup feeds of the AFC; the squad as the Football Association of Thailand announced it. Kick-off times are Thailand time.')}</p>
 </section>;
}

/** The headline numbers, in the navy strip League & Stats shows above its table. */
function Kpis({team}:{team:NtTeamData}){
 const {t}=useI18n();
 const today=bangkokToday();
 const done=results(team.matches),next=upcoming(team.matches,today),later=postponed(team.matches);
 const year=today.slice(0,4),rec=record(done.filter(m=>(m.date??'').startsWith(year)));
 const yearLabel=new Intl.DateTimeFormat(displayLocale(),{year:'numeric',timeZone:'UTC'}).format(new Date(`${year}-07-01T12:00:00Z`));
 const form=done.slice(0,5).reverse();
 const r=team.ranking,n=next[0]??null,p=later[0]??null;
 const points=r?r.points.toLocaleString(displayLocale(),{minimumFractionDigits:2,maximumFractionDigits:2}):'';
 return <dl className="ls-kpis nt-kpis">
  {r&&<div title={r.official.rank!==null&&r.official.date?t('Last official ranking ({date}): {rank}',{date:fmtDay(r.official.date),rank:r.official.rank}):undefined}>
   <dt>{t('FIFA world ranking')}</dt><dd>{r.rank}<small> / {r.teams} · {t('{pts} points',{pts:points})}</small></dd></div>}
  {r?.asiaRank&&<div><dt>{t('In Asia')}</dt><dd>{r.asiaRank}</dd></div>}
  <div><dt>{t('Last {n} results',{n:form.length})}</dt><dd><span className="ls-form">{form.map(m=>{const o=outcome(m)!;const s=thaiSide(m)==='home'?m.score!:[m.score![1],m.score![0]];
   return <i key={m.id} data-result={o} title={`${fmtDay(m.date)} · ${teamLabel(opponent(m),t)} ${s[0]}–${s[1]}`}>{t(o)}</i>})}</span></dd></div>
  <div><dt>{t('{year}: won · drawn · lost',{year:yearLabel})}</dt><dd>{rec.won} · {rec.drawn} · {rec.lost}<small> {t('{n} matches',{n:rec.played})}</small></dd></div>
  <div><dt>{t('Goals {year}',{year:yearLabel})}</dt><dd>{rec.goalsFor}–{rec.goalsAgainst}</dd></div>
  <div className="nt-kpi-next"><dt>{t('Next')}</dt><dd>{n?<>{t('vs {team}',{team:teamLabel(opponent(n),t)})}<small> {fmtDay(n.date,{day:'numeric',month:'short'})}{n.time&&<> · {n.time}</>}</small></>
   :p?<>{competitionLabel(p.competition,p.competitionName,t)}<small> {t('Postponed')}</small></>:<small>{t('No fixture announced yet.')}</small>}</dd></div>
 </dl>;
}

/** Scorers under the names, as Match results writes them: the short name, then the minutes. */
function scorers(m:NtMatch,who:Who){
 const side=thaiSide(m);
 const out={home:new Map<string,string[]>(),away:new Map<string,string[]>()};
 for(const g of m.goals){const thai=(g.side===side)!==g.ownGoal;// a Thai player: for Thailand, or an own goal for the other side
  const k=callName(thai?who(g.player).label:g.player??'')+(g.ownGoal?'\u0001OG':'');out[g.side].set(k,[...(out[g.side].get(k)??[]),minute(g.minute)])}
 const fmt=(mp:Map<string,string[]>)=>[...mp.entries()].map(([k,ms])=>{const [name,tag]=k.split('\u0001');return {text:`${name} ${ms.join(', ')}`,og:!!tag}});
 return {home:fmt(out.home),away:fmt(out.away)};
}
function Score({m}:{m:NtMatch}){
 const {t}=useI18n();const played=isPlayed(m);
 return <strong className={'md-score '+(played?'completed':m.status==='postponed'?'status':'')}>{played?`${m.score![0]} – ${m.score![1]}`:m.status==='postponed'?t('Postponed'):m.time??t('vs')}</strong>;
}

/** Fixtures and results the way Match results shows them: rows under each competition, the chosen match in the panel. */
function Matches({team,who}:{team:NtTeamData;who:Who}){
 const {t}=useI18n();
 const agg=useMemo(()=>aggregates(team.matches),[team]);
 // Competitions, the latest first; inside one, in the order they were played.
 const groups=useMemo(()=>{const map=new Map<string,NtMatch[]>();for(const m of [...team.matches].sort(byKickoff))map.set(m.competition,[...(map.get(m.competition)??[]),m]);
  const last=(ms:NtMatch[])=>ms.map(m=>m.date??'9999').sort().at(-1)!;
  return [...map.entries()].map(([id,ms])=>({id,name:ms[0].competitionName,matches:ms})).sort((a,b)=>last(b.matches).localeCompare(last(a.matches)))},[team]);
 const done=results(team.matches);
 const [picked,setPicked]=useState<string|null>(null);
 const selected=team.matches.find(m=>m.id===picked)??done[0]??team.matches[0]??null;
 const goals=done.reduce((s,m)=>s+m.score![0]+m.score![1],0);
 // Phones get Match results' stacked layout (md-compact): the list, then the match panel under it.
 const [compact,setCompact]=useState(false);
 useEffect(()=>{const q=matchMedia('(max-width: 759px)');const f=()=>setCompact(q.matches);f();q.addEventListener('change',f);return()=>q.removeEventListener('change',f)},[]);
 const choose=(id:string)=>{setPicked(id);
  // Phones show the panel under the list: bring it into view, as Match results does.
  if(typeof window!=='undefined'&&window.innerWidth<=760)requestAnimationFrame(()=>document.querySelector('.nt-md .md-detail')?.scrollIntoView({behavior:'smooth',block:'start'}))};
 const hub=<section className="md-hub md2 nt-md" data-mode="fixtures" aria-label={t('Fixtures & results')}>
  <div className="md2-layout">
   <article className="md-schedule-panel md2-list-panel">
    <header><h2>{t('Fixtures & results')}</h2><span>{t('{n} matches',{n:team.matches.length})} · {t('{n} goals',{n:goals})}</span></header>
    <div className="md-scroll" tabIndex={0} aria-label={t('Fixture list')}><div className="md-fixture-list md2-fixtures">
     {groups.map(g=><section key={g.id}><h3>{competitionLabel(g.id,g.name,t)}{g.matches.every(m=>m.status==='postponed')&&<b className="nt-postponed">{t('Postponed')}</b>}</h3>
      {g.matches.map(m=>{const played=isPlayed(m),sc=played&&m.goals.length?scorers(m,who):null,round=roundLabel(m,t);
       const won=(s:'home'|'away')=>played&&(s==='home'?m.score![0]>m.score![1]:m.score![1]>m.score![0])||undefined;
       return <button type="button" key={m.id} className={m.id===selected?.id?'selected':''} data-result={outcome(m)??undefined} data-sc={sc?'':undefined} onClick={()=>choose(m.id)}>
        <time><b>{m.date?fmtDay(m.date,{day:'numeric',month:'short'}):t('TBC')}</b><small>{round||(m.date?fmtDay(m.date,{year:'numeric'}):'')}</small></time>
        <span className="md-match-team" data-won={won('home')}><span className="md-team-link"><span>{teamLabel(m.home,t)}</span><TeamFlag team={m.home}/></span></span>
        <Score m={m}/>
        <span className="md-match-team away" data-won={won('away')}><span className="md-team-link"><TeamFlag team={m.away}/><span>{teamLabel(m.away,t)}</span></span></span>
        <small className="md2-crowd">{m.penalties?t('pens {a}–{b}',{a:m.penalties[0],b:m.penalties[1]}):''}</small>
        {sc&&<span className="md2-scorers">{(['home','away'] as const).map((s,i)=><Fragment key={s}>{i===1&&<span/>}<span>{sc[s].map((x,j)=><em key={j}>{x.text}{x.og&&<i title={t('Own goal')}>{t('og')}</i>}</em>)}</span></Fragment>)}</span>}
       </button>;})}
     </section>)}
    </div></div>
   </article>
   {selected&&<MatchPanel key={selected.id} m={selected} who={who} agg={agg.get(selected.id)}/>}
  </div>
 </section>;
 return compact?<div className="md-compact">{hub}</div>:hub;
}

function MatchPanel({m,who,agg}:{m:NtMatch;who:Who;agg?:{thailand:number;opponent:number}}){
 const {t}=useI18n();
 const played=isPlayed(m),side=thaiSide(m),round=roundLabel(m,t);
 // Only what there is to show: events when FIFA lists the scorers (or it ended 0–0), the line-up when it lists one.
 // A score without scorers shows no tab and no "not published" note (owner, 28 Nov 2026: "คำนี้เอาออก").
 const hasEvents=played&&(m.goals.length>0||m.score![0]+m.score![1]===0),hasXi=played&&!!m.lineup;
 const [tab,setTab]=useState<'events'|'lineups'>(hasEvents?'events':'lineups');
 const status=played?t('Result'):m.status==='postponed'?t('Postponed'):t('Upcoming');
 const order=(x:string|null)=>{const [a,b]=String(x??'').replace(/'/g,'').split('+');return Number(a)+Number(b??0)/100};
 const goals=[...m.goals].sort((a,b)=>order(a.minute)-order(b.minute));
 // The side panel is narrow: very long names keep the first and last word, as on Match results.
 const short=(s:string)=>{const w=s.split(/\s+/);return s.length>22&&w.length>2?`${w[0]} ${w[w.length-1]}`:s};
 const person=(english:string|null,thai:boolean)=>{const w=thai?who(english):{label:english??'',href:null};const label=short(w.label);return w.href?<a href={w.href}>{label}</a>:label};
 return <aside className="md-detail" aria-label={t('Selected match')}>
  <div className="md-detail-kicker"><span>{competitionLabel(m.competition,m.competitionName,t)}{round&&<> · {round}</>}</span><span>{status.toUpperCase()}</span></div>
  <div className="md-scoreboard">
   {(['home','away'] as const).map((s,i)=><Fragment key={s}>{i===1&&<div><Score m={m}/><small>{m.date?fmtDay(m.date):t('Date to be confirmed')}{m.time&&m.status!=='postponed'&&played?<> · {m.time}</>:null}</small></div>}
    <div><span className="md-sb-team"><TeamFlag team={m[s]}/><strong>{teamLabel(m[s],t)}</strong></span><small>{t(s==='home'?'HOME':'AWAY')}</small></div></Fragment>)}
  </div>
  {(m.venue||!played)&&<p className="md-venue"><MapPin size={14} aria-hidden/>{m.venue?<>{m.venue}{m.city&&<>, {m.city}</>}</>:t('Venue to be confirmed')}</p>}
  <section className="md2-compact" aria-label={t('Match report')}>
   {played?<>
    {(hasEvents||hasXi)&&<div className="md2-ctabs" role="group">{hasEvents&&<button type="button" aria-pressed={tab==='events'} onClick={()=>setTab('events')}>{t('Events')}</button>}
     {hasXi&&<button type="button" aria-pressed={tab==='lineups'} onClick={()=>setTab('lineups')}>{t('Lineups')}</button>}</div>}
    {(hasEvents||hasXi)&&<div className="md2-cbody">{tab==='events'&&hasEvents?(goals.length?<ol className="md2-events">{goals.map((g,i)=>{const label=<>⚽ {person(g.player,(g.side===side)!==g.ownGoal)}{g.ownGoal?` (${t('OG')})`:''}</>;
      return <li key={i}><span>{g.side==='home'?label:null}</span><b>{minute(g.minute)}</b><span>{g.side==='away'?label:null}</span></li>})}</ol>
     :<p className="md-caption">{t('No goals')}</p>)
     :m.lineup?<div className="md2-xi nt-xi">{([['Thailand starting XI',m.lineup.starters],['Came on',m.lineup.cameOn]] as const).map(([h,list])=><div key={h}><h4>{t(h)}</h4>
       <ol>{list.map(p=><li key={p.id}><b>{p.number??''}</b><span>{person(p.name,true)}{p.captain&&<> ({t('C')})</>}</span></li>)}</ol></div>)}</div>:null}</div>}
    {(m.penalties||agg)&&<p className="md2-cfoot">{m.penalties&&<span>{t('pens {a}–{b}',{a:m.penalties[0],b:m.penalties[1]})}</span>}{agg&&<span>{t('Thailand {a}–{b} on aggregate',{a:agg.thailand,b:agg.opponent})}</span>}</p>}
   </>:<p className="md-caption">{m.status==='postponed'?t('The AFC postponed the tournament on 3 Nov 2026; the new dates are still to be confirmed. The group and matches below are as the AFC lists them now, without dates.')
    :t('Kick-off {time}, Thailand time.',{time:m.time??'—'})}</p>}
  </section>
 </aside>;
}

/** The groups the way League & Stats shows a table, with Thailand's matches in the round panel beside it. */
function Tables({team}:{team:NtTeamData}){
 const {t}=useI18n();
 const comps=[...new Set(team.tables.map(tb=>tb.competition??''))];
 return <>{comps.map(c=>{const tbs=team.tables.filter(tb=>(tb.competition??'')===c),ms=team.matches.filter(m=>m.competition===c).sort(byKickoff);
  const name=ms[0]?.competitionName??c,waiting=ms.length>0&&ms.every(m=>m.status==='postponed');
  return <div key={c} className="ls-table-layout nt-tl">
   <article className="md-table-panel ls-card">
    <header><h2>{competitionLabel(c,name,t)}</h2><span>{t('As the AFC publishes it')}</span></header>
    {waiting&&<p className="nt-note">{t('The AFC postponed the tournament on 3 Nov 2026; the new dates are still to be confirmed. The group and matches below are as the AFC lists them now, without dates.')}</p>}
    <div className="ls-scroll">{tbs.map(tb=><section key={tb.group}><h3>{t('Group {g}',{g:String(tb.group).replace(/^group\s+/i,'')})}</h3>
     <table className="ls-table"><thead><tr>{['#','Team','P','W','D','L','GF','GA','GD','Pts'].map(h=><th key={h}>{t(h)}</th>)}</tr></thead>
      <tbody>{tb.rows.map(r=>{const gd=r.goalsFor-r.goalsAgainst;return <tr key={`${r.team.code}${r.team.name}`} className={r.team.code==='THA'?'selected':''}>
       <td>{r.rank}</td><td><span className="md-club-button"><TeamFlag team={r.team}/><span>{teamLabel(r.team,t)}</span></span></td>
       <td>{r.played}</td><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td><td>{r.goalsFor}</td><td>{r.goalsAgainst}</td><td className={gd>0?'ls-plus':undefined}>{gd>0?'+':''}{gd}</td><td className="ls-pts">{r.points}</td></tr>})}</tbody></table></section>)}</div>
   </article>
   <article className="ls-card md-round-panel"><header><h2>{t('Thailand’s matches')}</h2></header>
    <div className="md-scroll">{ms.map(m=>{const played=isPlayed(m);return <div className="md-mini-match" key={m.id}>
     <small>{m.status==='postponed'?t('Postponed'):fmtDay(m.date)}{roundLabel(m,t)&&<> · {roundLabel(m,t)}</>}</small>
     {(['home','away'] as const).map((s,i)=><span key={s}><span className="nt-mini-team"><TeamFlag team={m[s]}/>{teamLabel(m[s],t)}</span><b>{played?m.score![i]:'–'}</b></span>)}</div>})}</div>
   </article>
  </div>})}</>;
}

type Role='started'|'sub'|'unused'|'out';
const ROLE:Record<Role,string>={started:'Started',sub:'Came on',unused:'Unused substitute',out:'Not in the matchday squad'};
type Sort='list'|'name'|'age'|'apps'|'starts'|'goals';

/** The latest squad the way Squad lists a club's players: a sortable table, the chosen player in the panel beside it. */
function SquadTable({team,people,onAbroad}:{team:NtTeamData;people:Map<number,SearchRow>;onAbroad:(slug:string)=>void}){
 const {t,locale,teamName}=useI18n();
 const sq=team.squad!;
 const [query,setQuery]=useState(''),[position,setPosition]=useState('All'),[sort,setSort]=useState<Sort>('list'),[selected,setSelected]=useState<string|null>(null);
 // The last five matches with FIFA line-ups (oldest first, latest on the right, as on Squad).
 const withLineups=results(team.matches).filter(m=>m.lineup);
 const recent=withLineups.slice(0,5).reverse();
 const first=withLineups.at(-1)?.date??null;
 const roleIn=(m:NtMatch,p:NtSquadPlayer):Role=>{const ns=new Set([p.en,...(p.fifaNames??[])].map(nameKey));const has=(l:{name:string|null}[])=>l.some(x=>ns.has(nameKey(x.name)));
  return has(m.lineup!.starters)?'started':has(m.lineup!.cameOn)?'sub':has(m.lineup!.bench)?'unused':'out'};
 // Apps, starts and goals counted here from the same line-ups as the squares (his English name and FIFA's spellings).
 const list=sq.players.map((p,i)=>{const row=p.personId!==null&&!p.abroad?people.get(p.personId)??null:null,n=squadTotals(team.matches,p);
  return {p,i,row,age:row?.age??null,roles:recent.map(m=>roleIn(m,p)),apps:n?.apps??null,starts:n?.starts??null,goals:n?.goals??null}});
 type Item=typeof list[number];
 const name=(p:NtSquadPlayer)=>locale==='th'?p.th:p.en,other=(p:NtSquadPlayer)=>locale==='th'?p.en:p.th;
 const club=(p:NtSquadPlayer)=>p.abroad?(locale==='th'?p.clubTh:p.club):teamName(p.club);
 const q=query.trim().toLowerCase();
 const desc=(f:(x:Item)=>number|null)=>(a:Item,b:Item)=>(f(b)??-1)-(f(a)??-1)||a.i-b.i;
 const by:Record<Sort,(a:Item,b:Item)=>number>={list:(a,b)=>a.i-b.i,name:(a,b)=>name(a.p).localeCompare(name(b.p),locale),age:(a,b)=>(a.age??99)-(b.age??99)||a.i-b.i,
  apps:desc(x=>x.apps),starts:desc(x=>x.starts),goals:desc(x=>x.goals)};
 const rows=list.filter(x=>(position==='All'||x.p.pos===position)&&(!q||[x.p.th,x.p.en,x.p.club,x.p.clubTh,club(x.p)].some(s=>s.toLowerCase().includes(q)))).sort(by[sort]);
 const current=rows.find(x=>x.p.en===selected)??rows[0]??null;
 const open=(x:Item)=>{if(x.p.abroad&&x.p.slug)onAbroad(x.p.slug);else if(x.row)location.assign(profileHref(x.row))};
 const sortHead=(key:Sort,label:string,cls='tp-num')=><th scope="col" className={cls} aria-sort={sort===key?(key==='list'||key==='name'||key==='age'?'ascending':'descending'):undefined}>
  <button type="button" className="tp-sort" onClick={()=>setSort(key)}>{t(label)}</button></th>;
 const nameCell=(x:Item)=>{const body=name(x.p);
  return x.p.abroad&&x.p.slug?<button type="button" className="tp-player-link" title={body} onClick={()=>onAbroad(x.p.slug!)}>{body}</button>
   :x.row?<a className="tp-player-link" href={profileHref(x.row)} title={body}>{body}</a>:<span className="tp-player-link">{body}</span>};
 return <article className="to-panel tp-panel nt-sq" aria-label={t('Latest squad')}>
  <header><h2 className="tp-title">{t('Players')} <small>{rows.length===list.length?list.length:`${rows.length} / ${list.length}`}</small></h2>
   <div className="tp-posbar" role="group" aria-label={t('Position')}>{(['All','GK','DF','MF','FW'] as const).map(code=><button key={code} type="button" aria-pressed={position===code} onClick={()=>setPosition(code)}>{code==='All'?t('All'):code}<em>{code==='All'?list.length:list.filter(x=>x.p.pos===code).length}</em></button>)}</div>
   <div className="tp-controls"><label className="tp-search"><Search size={16} aria-hidden/><input aria-label={t('Search the squad')} placeholder={t('Name or club')} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label={t('Clear')} onClick={()=>setQuery('')}><X size={14}/></button>}</label>
    <select className="tp-pos-select" aria-label={t('Position')} value={position} onChange={e=>setPosition(e.target.value)}><option value="All">{t('All positions')}</option>{['GK','DF','MF','FW'].map(p=><option key={p}>{p}</option>)}</select></div>
   <p className="nt-sq-meta"><b>{locale==='th'?sq.titleTh:sq.title}</b> · {t('announced {date}',{date:fmtDay(sq.announced)})}<a className="nt-dream" href="/dream-team?m=th"><Star size={13} aria-hidden/>{t('Build your Thailand dream team')}</a></p>
  </header>
  <div className="to-scroll tp-scroll">
   <p className="tp-swipe">{t('Swipe the table sideways for more columns')} →</p>
   <div className="tp-table-layout"><div className="tp-table-scroll"><table><thead><tr>{sortHead('list','#','tp-c-no')}{sortHead('name','Player','tp-c-name')}<th scope="col" className="tp-c-pos">{t('Pos')}</th><th scope="col" className="nt-c-club">{t('Club')}</th>
    {sortHead('age','Age','tp-num tp-c-age')}<th scope="col" className="tp-c-last" title={t('Last {n}: Thailand’s latest matches with FIFA line-ups; latest on the right',{n:recent.length})}>{t('Last {n}',{n:recent.length||5})}</th>{sortHead('apps','Apps')}{sortHead('starts','Starts')}{sortHead('goals','Goals')}</tr></thead>
    <tbody>{rows.map(x=><tr key={x.p.en} data-position={x.p.pos} aria-selected={current?.p.en===x.p.en} onClick={e=>{
      // Phones and tablets have no side panel (≤979px): a tap on the row opens the player, as on Squad.
      if(typeof matchMedia==='function'&&matchMedia('(max-width: 979px)').matches&&!(e.target as Element).closest('button,a')){open(x);return}
      setSelected(x.p.en)}}>
     <td>{x.i+1}</td>
     <td>{nameCell(x)}<small className="tp-name-th tp-name-alt" lang={locale==='th'?'en':'th'}>{other(x.p)}</small></td>
     <td><span className="tp-position" data-position={x.p.pos}>{x.p.pos}</span></td>
     <td className="nt-club" title={club(x.p)}>{x.p.abroad?<><Flag code={x.p.country}/><span>{club(x.p)}</span></>:<><ClubCrest name={x.p.club}/><span>{club(x.p)}</span></>}</td>
     <td className="tp-num">{x.age??'—'}</td>
     <td className="tp-last-cell"><span className="tp-last" role="img" aria-label={x.roles.map((r,i)=>`${teamLabel(opponent(recent[i]),t)}: ${t(ROLE[r])}`).join(', ')}>{x.roles.map((r,i)=><i key={i} data-role={r} title={`${teamLabel(opponent(recent[i]),t)} · ${t(ROLE[r])}`}/>)}</span></td>
     {(['apps','starts','goals'] as const).map(k=><td key={k} className="tp-num" data-zero={x[k]===0||undefined}>{x[k]??'—'}</td>)}
    </tr>)}</tbody></table></div>
    {current&&<SidePanel x={current} recent={recent} name={name(current.p)} other={other(current.p)} club={club(current.p)} onOpen={()=>open(current)}/>}</div>
   {rows.length===0&&<div className="tp-empty"><p>{t('No players match these filters.')}</p><button type="button" className="to-back" onClick={()=>{setQuery('');setPosition('All')}}>{t('Reset filters')}</button></div>}
   <p className="tp-legend tp-legend-foot">{(['started','sub','unused','out'] as const).map(r=><span key={r}><i data-role={r} aria-hidden/>{t(ROLE[r])}</span>)}
    <span className="tp-legend-note">{t('Apps, starts and goals: Thailand’s {n} matches with FIFA line-ups since {date}',{n:withLineups.length,date:fmtDay(first)})}</span></p>
  </div>
  <p className="nt-src">{t('Source')}: {sq.sources.map((s,i)=><a key={s} href={s} target="_blank" rel="noopener noreferrer">{i===0?'PPTV HD 36':'Siamsport'}<ExternalLink size={11} aria-hidden/></a>)} · {t('as the Football Association of Thailand announced it')}</p>
 </article>;
}

/** The player panel of Squad, with his numbers for Thailand and, for Thai League players, this season at his club. */
function SidePanel({x,recent,name,other,club,onOpen}:{x:{p:NtSquadPlayer;row:SearchRow|null;age:number|null;roles:Role[];apps:number|null};recent:NtMatch[];name:string;other:string;club:string;onOpen:()=>void}){
 const {t}=useI18n();
 const {p,row}=x;
 const photo=row?.player.photo??null;
 const [failed,setFailed]=useState<string|null>(null);
 const canOpen=!!(p.abroad&&p.slug)||!!row;
 return <aside className="tp-side nt-side" aria-label={t('Selected player')}>
  <header>{photo&&failed!==photo?<span className="tp-side-photo" data-position={p.pos}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(photo)}/><b>{p.pos}</b></span>
   :<span className="tp-side-no" data-position={p.pos}><Shirt size={22} aria-hidden/></span>}
   <div><h3>{name}</h3><small>{other} · <span className="tp-position" data-position={p.pos}>{p.pos}</span></small></div></header>
  <div className="tp-side-body">
   <dl className="tp-side-facts"><div><dt>{t('Age')}</dt><dd>{x.age??'—'}</dd></div>
    <div><dt>{t('Club')}</dt><dd className="nt-side-club" title={club}>{p.abroad?<Flag code={p.country}/>:<ClubCrest name={p.club}/>}<span>{club}</span></dd></div>
    <div><dt>{t('For Thailand')}</dt><dd>{t('{n} apps',{n:x.apps??'—'})}</dd></div></dl>
   {p.abroad&&<p className="nt-side-abroad"><Plane size={12} aria-hidden/>{t('Abroad')}</p>}
   {recent.length>0&&<section><h4>{t('Last {n} matches for Thailand',{n:recent.length})}</h4>
    <ol className="tp-side-recent">{[...recent].reverse().map((m,i)=>{const r=x.roles[recent.length-1-i],o=outcome(m)!,s=thaiSide(m)==='home'?m.score!:[m.score![1],m.score![0]];
     return <li key={m.id} title={`${teamLabel(opponent(m),t)} · ${t(ROLE[r])}`}><i data-role={r} aria-hidden/><span><strong className="nt-side-opp"><TeamFlag team={opponent(m)}/>{teamLabel(opponent(m),t)}</strong>
      <small>{fmtDay(m.date,{day:'numeric',month:'short'})} · {t(ROLE[r])}</small></span><b data-result={o}>{s[0]}–{s[1]}</b></li>})}</ol></section>}
   {row&&<section><h4>{t('This season with his club')}</h4><dl className="tp-side-stats"><div><dt>{t('Apps')}</dt><dd>{row.apps??'—'}</dd></div><div><dt>{t('Min')}</dt><dd>{row.minutes??'—'}</dd></div><div><dt>{t('Goals')}</dt><dd>{row.goals??'—'}</dd></div></dl></section>}
  </div>
  {canOpen&&<button type="button" className="tp-side-open" onClick={onOpen}>{t('Open full profile')}<ArrowRight size={16} aria-hidden/></button>}
 </aside>;
}

/** A player at a club abroad, laid out like the site's player profile: the hero with his numbers, then his call-up and
 *  his matches for Thailand as a match log. */
function AbroadProfile({p,team,squadTitle,announced,onBack}:{p:NtSquadPlayer;team:NtTeamData;squadTitle:string;announced:string|null;onBack:()=>void}){
 const {t,locale,teamName}=useI18n();
 const games=playerMatches(team.matches,[p.en,...(p.fifaNames??[])]),n=squadTotals(team.matches,p);
 const first=team.matches.filter(m=>m.lineup&&isPlayed(m)).map(m=>m.date).sort()[0]??null;
 const name=locale==='th'?p.th:p.en,other=locale==='th'?p.en:p.th,club=locale==='th'?p.clubTh:p.club;
 const country=p.country?t(p.country==='JP'?'Japan':p.country==='DE'?'Germany':p.country):'—';
 return <article className="to-panel tp-profile-shell nt-profile" aria-labelledby="nt-pname">
  <div className="tp-profile-bar"><button type="button" className="to-back" onClick={onBack}><ArrowLeft size={16} aria-hidden/>{t('Back to the squad')}</button>
   <span className="tp-crumb">{t('Thailand national team')} › {name}</span></div>
  <div className="player-dossier pp" data-position={p.pos}>
   <header className="dossier-hero pp-hero">
    <span className="pp-photo" data-position={p.pos}><svg viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="14" r="8"/><path d="M5 38c2-9 8-13 15-13s13 4 15 13z"/></svg><b>{p.pos}</b></span>
    <div className="pp-who"><h1 id="nt-pname">{name}</h1>
     <p>{other} · {club}</p>
     <ul className="pp-chips"><li className="pp-pos" data-position={p.pos}>{p.pos}</li><li className="pp-nation"><Flag code="TH"/>{t('Thailand')}</li>
      <li className="nt-chip-abroad"><Plane size={12} aria-hidden/>{t('Abroad')} · {p.country&&<Flag code={p.country}/>}{country}</li></ul></div>
    <div className="pp-kpis"><dl>{([['apps','Apps'],['starts','Starts'],['goals','Goals']] as const).map(([k,l])=><div key={k}><dd data-zero={n?.[k]===0||undefined}>{n?.[k]??'—'}</dd><dt>{t(l)}</dt></div>)}</dl>
     <p>{t('For Thailand, in the matches whose line-ups FIFA published since {date}.',{date:fmtDay(first)})}</p></div>
   </header>
   <div className="pp-body">
    <div className="pp-col pp-left"><section className="pc-block"><h2>{t('Latest call-up')}</h2>
     <table className="pc-table nt-facts"><tbody>
      <tr><th scope="row">{t('Latest call-up')}</th><td>{squadTitle}{announced&&<small>{t('announced {date}',{date:fmtDay(announced)})}</small>}</td></tr>
      <tr><th scope="row">{t('Club')}</th><td>{p.country&&<Flag code={p.country}/>} {club}</td></tr>
      <tr><th scope="row">{t('Club’s country')}</th><td>{country}</td></tr>
      {p.formerClub&&<tr><th scope="row">{t('In Thai League')}</th><td><a href={teamTarget(p.formerClub)}><ClubCrest name={p.formerClub}/>{teamName(p.formerClub)}</a>{p.formerSeason&&<small>{p.formerSeason}</small>}</td></tr>}
     </tbody></table></section></div>
    <div className="pp-col pp-right"><section className="pc-block pc-logblock"><h2>{t('Matches for Thailand')}<small>{t('{n} matches',{n:games.length})} · {t('From FIFA’s published line-ups.')}</small></h2>
     {games.length?<div className="pc-scroll"><table className="pc-table pc-log"><thead><tr><th scope="col">{t('Date')}</th><th scope="col">{t('Opponent')}</th><th scope="col">{t('Result')}</th><th scope="col">{t('Role')}</th><th scope="col">{t('Goals')}</th></tr></thead>
      <tbody>{games.map(g=>{const m=g.match,o=outcome(m)!,s=thaiSide(m)==='home'?m.score!:[m.score![1],m.score![0]];const r:Role=g.role==='started'?'started':'sub';
       return <tr key={m.id}><td>{fmtDay(m.date)}<small>{competitionLabel(m.competition,m.competitionName,t)}</small></td>
        <td><span className="nt-side-opp"><TeamFlag team={opponent(m)}/>{teamLabel(opponent(m),t)}</span><small>{t(thaiSide(m)==='home'?'Home':'Away')}</small></td>
        <td><span className="pc-score" data-result={o}>{s[0]}–{s[1]}</span></td><td><span className="pc-role" data-role={r}><i aria-hidden/>{t(ROLE[r])}</span></td>
        <td data-zero={g.goals===0||undefined}>{g.goals?<>⚽ {g.goals}</>:0}</td></tr>})}</tbody></table></div>
      :<p className="pc-note">{t('None of FIFA’s published line-ups since {date} has him yet.',{date:fmtDay(first)})}</p>}
    </section></div>
   </div>
  </div>
 </article>;
}
