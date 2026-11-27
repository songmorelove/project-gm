"use client";
/**
 * ทีมชาติไทย (owner, 28 Nov 2026: "ขอหน้าทีมชาติไทยทีครับ เป็นปุ่มเพิ่มมาอีกปุ่ม … ที่แน่ๆเลยคือตารางแข่ง ผลการแข่งขันล่าสุด
 * อันดับต่างๆถ้าแข่งอยู่ รูปแบบให้เหมือนๆกับเว็บเรา … และก็รายชื่อชุดทีมชาติล่าสุด ลิงค์ไปโปรไฟล์ได้ ถ้าเป็นเล่นต่างชาติก็
 * ออกแบบมา"; U23 too, as far as the data goes). Everything comes from the published file (scripts/thailand-sync): FIFA's
 * results, scorers, line-ups and world ranking, the AFC's Asian Cup feeds, and the squad the FA of Thailand announced.
 * Thai League players link to their profile; players at clubs abroad get a profile here (?player=<slug>).
 */
import {useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {ArrowLeft,CalendarClock,CalendarDays,ExternalLink,Flag as FlagIcon,ListOrdered,Plane,Shirt,Star,Trophy,UsersRound} from 'lucide-react';
import {useI18n} from './i18n';
import {ClubCrest} from './club-crest';
import {Flag} from './flag';
import {displayLocale} from '@/application/display-locale.mjs';
import {dataVersion,onSeasonData,seasonData,seasonLoadState} from '@/application/football-store';
import {searchRows,type SearchRow} from '@/application/player-search';
import {bangkokToday} from '@/application/matchday-fixture-state.mjs';
import {teamTarget} from '@/application/app-links';
import {type NtData,type NtMatch,type NtSquadPlayer,type NtTable,type NtTeam,type NtTeamData,aggregates,baseName,byCompetition,flagCode,isPlayed,opponent,outcome,
 playerMatches,postponed,record,results,thaiSide,upcoming} from '@/application/thailand';
import {loadThailand} from './thailand-data';

let loaded:NtData|null=null;
type View={team:'senior'|'u23';player:string|null};
function readView():View{const q=new URLSearchParams(typeof location==='undefined'?'':location.search);return {team:q.get('team')==='u23'?'u23':'senior',player:q.get('player')}}
function hrefOf(v:View){const q=new URLSearchParams();if(v.team!=='senior')q.set('team',v.team);if(v.player)q.set('player',v.player);const s=q.toString();return '/thailand'+(s?'?'+s:'')}
const profileHref=(r:SearchRow)=>`/?dbPlayer=${encodeURIComponent(r.key)}#players`;
const nameKey=(s:string|null|undefined)=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z]+/g,' ').trim();
const fmtDay=(d:string|null,o:Intl.DateTimeFormatOptions={day:'numeric',month:'short',year:'numeric'})=>d?new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):'—';
const POS_ORDER=['GK','DF','MF','FW'] as const;
const POS_LABEL:Record<string,string>={GK:'Goalkeepers',DF:'Defenders',MF:'Midfielders',FW:'Forwards'};

/** A competition's name in the reader's language (the file keeps FIFA's and the AFC's English names). */
function competitionLabel(id:string,fallback:string,t:(s:string,v?:Record<string,string|number>)=>string){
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

export function ThailandPage(){
 const {t,locale,personName}=useI18n();
 const [data,setData]=useState<NtData|null>(loaded);
 const [failed,setFailed]=useState(false);
 const [view,setView]=useState<View>({team:'senior',player:null});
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

 if(failed)return <section className="nt"><div className="nt-empty" role="alert">{t('Couldn’t load the national team data. Try again in a moment.')}</div></section>;
 if(!data)return <section className="nt"><div className="nt-loading" role="status" aria-busy="true">{t('Loading…')}</div></section>;
 const team=data.teams.find(x=>x.id===view.team)??data.teams[0];
 const senior=data.teams.find(x=>x.id==='senior')??null;
 const squad=senior?.squad??null;
 /** How a player is named and linked: the squad list, else this season's Thai League data, else FIFA's spelling. */
 const who=(english:string|null):{label:string;href:string|null}=>{
  const k=nameKey(english);
  const sp=squad?.players.find(p=>nameKey(p.en)===k||(p.fifaNames??[]).some(n=>nameKey(n)===k));
  if(sp)return {label:locale==='th'?sp.th:sp.en,href:sp.abroad&&sp.slug?hrefOf({team:'senior',player:sp.slug}):sp.personId!==null&&people.byId.get(sp.personId)?profileHref(people.byId.get(sp.personId)!):null};
  const r=people.byName.get(k);
  if(r)return {label:personName(r.player.name,r.player.nameTh),href:profileHref(r)};
  return {label:english??'',href:null};
 };
 const abroad=view.player&&squad?squad.players.find(p=>p.slug===view.player&&p.abroad)??null:null;
 const updated=new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(new Date(data.generatedAt));
 const coach=team.id==='senior'?(squad?(locale==='th'?squad.coachTh:squad.coach):team.coach):null;

 return <section className="nt" aria-labelledby="nt-title">
  <header className="nt-head">
   <div className="nt-head-text">
    <p className="nt-kicker"><Flag code="TH"/>{t('Thailand national team')}</p>
    <h1 id="nt-title">{team.id==='u23'?t('Thailand U-23'):t('Thailand (senior team)')}</h1>
    <p className="nt-sub">{coach&&<>{t('Head coach {name}',{name:coach})} · </>}{t('Data from FIFA and the AFC · updated {t}',{t:updated})}{team.stale&&<> · <b className="nt-stale">{t('Latest update failed: showing the last good copy')}</b></>}</p>
   </div>
   <nav className="nt-teams" aria-label={t('Teams')}>{data.teams.map(x=><button key={x.id} type="button" aria-pressed={x.id===team.id&&!abroad} onClick={()=>go({team:x.id==='u23'?'u23':'senior',player:null},!!abroad)}>{x.id==='u23'?t('U-23'):t('Senior team')}</button>)}</nav>
  </header>

  {abroad?<AbroadProfile p={abroad} team={senior!} squadTitle={squad?(locale==='th'?squad.titleTh:squad.title):''} announced={squad?.announced??null} onBack={()=>history.length>1?history.back():go({player:null})}/>
   :team.id==='senior'?<Senior team={team} who={who} people={people.byId} onAbroad={slug=>go({player:slug},true)}/>
   :<U23 team={team} who={who}/>}

  <p className="nt-foot">{t('Results, scorers and line-ups as FIFA publishes them; the Asian Cup feeds of the AFC; the squad as the Football Association of Thailand announced it. Kick-off times are Thailand time.')}</p>
 </section>;
}

type Who=(english:string|null)=>{label:string;href:string|null};

function TeamLabel({team,mark}:{team:NtTeam;mark?:'win'|'lose'}){
 const {t}=useI18n();const iso=flagCode(team.code);
 return <span className="nt-team" data-thai={team.code==='THA'||undefined} data-mark={mark}>{iso?<Flag code={iso}/>:<span className="nt-cc" aria-hidden>{team.code}</span>}<span>{t(baseName(team.name))}</span></span>;
}

function roundLabel(m:NtMatch,t:(s:string,v?:Record<string,string|number>)=>string){
 return [m.stage,m.group].filter((x):x is string=>!!x).filter(x=>!/^(tournament|friendlies\b.*|group stage|fifa asean cup)$/i.test(x)).map(x=>
  /^group\s+(\S+)$/i.test(x)?t('Group {g}',{g:x.replace(/^group\s+/i,'')}):/semi/i.test(x)?t('Semi-final'):/^finals?$/i.test(x)?t('Final'):/third|3rd/i.test(x)?t('Third place')
  :/round three/i.test(x)?t('Round 3'):x).filter((x,i,a)=>a.indexOf(x)===i).join(' · ');
}

function MatchRow({m,who,agg,showComp=false}:{m:NtMatch;who:Who;agg?:{thailand:number;opponent:number};showComp?:boolean}){
 const {t}=useI18n();
 const played=isPlayed(m),o=outcome(m),side=thaiSide(m);
 const mark=(s:'home'|'away')=>!played||o==='D'?undefined:(s===side)===(o==='W')?'win':'lose';
 const goals=(s:'home'|'away')=>m.goals.filter(g=>g.side===s);
 const round=roundLabel(m,t);
 return <li className="nt-m" data-o={o??undefined}>
  <span className="nt-m-meta">{m.status==='postponed'?<b className="nt-postponed">{t('Postponed')}</b>:<>{fmtDay(m.date,{day:'numeric',month:'short'})}{m.time&&<> · {m.time}</>}</>}
   {showComp&&<> · {competitionLabel(m.competition,m.competitionName,t)}</>}{round&&<> · {round}</>}</span>
  <span className="nt-m-home"><TeamLabel team={m.home} mark={mark('home')}/></span>
  <span className="nt-m-score" aria-label={played?`${m.score![0]}–${m.score![1]}`:t('To be played')}>{played?<span className="nt-sc">{m.score![0]}<i>–</i>{m.score![1]}</span>:<em>{t('vs')}</em>}
   {m.penalties&&<small>{t('pens {a}–{b}',{a:m.penalties[0],b:m.penalties[1]})}</small>}
   {agg&&<small>{t('Thailand {a}–{b} on aggregate',{a:agg.thailand,b:agg.opponent})}</small>}</span>
  <span className="nt-m-away"><TeamLabel team={m.away} mark={mark('away')}/></span>
  {played&&m.goals.length>0&&<span className="nt-m-goals">
   <span>{goals('home').map((g,i)=><Goal key={i} g={g} who={who} thai={side==='home'}/>)}</span><span>{goals('away').map((g,i)=><Goal key={i} g={g} who={who} thai={side==='away'}/>)}</span></span>}
  {m.venue&&<span className="nt-m-venue">{m.venue}{m.city&&<>, {m.city}</>}</span>}
 </li>;
}
function Goal({g,who,thai}:{g:NtMatch['goals'][number];who:Who;thai:boolean}){
 // Thai names for Thailand's players, also for an own goal one of them scored for the other side.
 const {t}=useI18n();const w=thai||g.ownGoal?who(g.player):{label:g.player??'',href:null};
 return <span className="nt-goal">{w.href?<a href={w.href}>{w.label}</a>:w.label} {g.minute}{g.ownGoal&&<> ({t('o.g.')})</>}</span>;
}

function GroupTable({tb}:{tb:NtTable}){
 const {t}=useI18n();
 return <div className="nt-scroll"><table className="nt-table">
  <thead><tr><th scope="col">#</th><th scope="col">{t('Team')}</th><th scope="col" title={t('Played')}>{t('P')}</th><th scope="col">{t('W')}</th><th scope="col">{t('D')}</th><th scope="col">{t('L')}</th>
   <th scope="col" className="nt-wide">{t('GF')}</th><th scope="col" className="nt-wide">{t('GA')}</th><th scope="col">{t('GD')}</th><th scope="col">{t('Pts')}</th></tr></thead>
  <tbody>{tb.rows.map(r=><tr key={`${r.team.code}${r.team.name}`} data-thai={r.team.code==='THA'||undefined}>
   <td>{r.rank}</td><td><TeamLabel team={r.team}/></td><td>{r.played}</td><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td>
   <td className="nt-wide">{r.goalsFor}</td><td className="nt-wide">{r.goalsAgainst}</td><td>{r.goalsFor-r.goalsAgainst>0?'+':''}{r.goalsFor-r.goalsAgainst}</td><td><b>{r.points}</b></td></tr>)}</tbody>
 </table></div>;
}

function Form({ms}:{ms:NtMatch[]}){
 const {t}=useI18n();
 return <div className="nt-form" aria-label={t('Last {n} results',{n:ms.length})}>{ms.map(m=>{const o=outcome(m);const op=opponent(m);
  return <span key={m.id} data-o={o} title={`${fmtDay(m.date)} · ${t(baseName(op.name))} ${thaiSide(m)==='home'?m.score!.join('–'):[m.score![1],m.score![0]].join('–')}`}>{o?t(o):'·'}</span>})}</div>;
}

function Senior({team,who,people,onAbroad}:{team:NtTeamData;who:Who;people:Map<number,SearchRow>;onAbroad:(slug:string)=>void}){
 const {t}=useI18n();
 const today=bangkokToday();
 const done=results(team.matches),next=upcoming(team.matches,today),later=postponed(team.matches);
 const year=today.slice(0,4),thisYear=record(done.filter(m=>(m.date??'').startsWith(year)));
 const yearLabel=new Intl.DateTimeFormat(displayLocale(),{year:'numeric',timeZone:'UTC'}).format(new Date(`${year}-07-01T12:00:00Z`));
 const agg=aggregates(team.matches);
 const current=later[0]??next[0]??null;
 const currentTables=current?team.tables.filter(tb=>tb.competition===current.competition):[];
 const r=team.ranking;
 return <>
  <div className="nt-cards">
   {r&&<article className="nt-card nt-rank">
    <p className="nt-card-label"><Trophy size={14} aria-hidden/>{t('FIFA world ranking')}</p>
    <p className="nt-big">{r.rank}<small>/{r.teams}</small></p>
    <p className="nt-card-line">{t('{pts} points',{pts:r.points.toLocaleString(displayLocale(),{minimumFractionDigits:2,maximumFractionDigits:2})})}{r.asiaRank&&<> · {t('{n} in Asia',{n:r.asiaRank})}</>}</p>
    {r.official.rank!==null&&r.official.date&&<p className="nt-card-note">{t('Last official ranking ({date}): {rank}',{date:fmtDay(r.official.date),rank:r.official.rank})}</p>}
   </article>}
   <article className="nt-card">
    <p className="nt-card-label"><ListOrdered size={14} aria-hidden/>{t('Last {n} results',{n:Math.min(5,done.length)})}</p>
    <Form ms={done.slice(0,5).reverse()}/>
    <p className="nt-card-line">{t('{year}: played {p} · won {w} · drawn {d} · lost {l}',{year:yearLabel,p:thisYear.played,w:thisYear.won,d:thisYear.drawn,l:thisYear.lost})}</p>
    <p className="nt-card-note">{t('Goals {f}–{a}',{f:thisYear.goalsFor,a:thisYear.goalsAgainst})}</p>
   </article>
   <article className="nt-card">
    <p className="nt-card-label"><CalendarClock size={14} aria-hidden/>{t('Next')}</p>
    {next[0]?<><p className="nt-card-strong">{competitionLabel(next[0].competition,next[0].competitionName,t)}</p>
      <p className="nt-card-line">{fmtDay(next[0].date,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}{next[0].time&&<> · {next[0].time}</>} · {t('vs {team}',{team:t(baseName(opponent(next[0]).name))})}</p></>
     :later[0]?<><p className="nt-card-strong">{competitionLabel(later[0].competition,later[0].competitionName,t)}</p>
      <p className="nt-card-line"><b className="nt-postponed">{t('Postponed')}</b> · {t('new dates to be confirmed')}</p></>
     :<p className="nt-card-line">{t('No fixture announced yet.')}</p>}
   </article>
  </div>

  {current&&<section className="nt-sec" aria-labelledby="nt-now">
   <h2 id="nt-now" className="nt-h2"><CalendarDays size={16} aria-hidden/>{competitionLabel(current.competition,current.competitionName,t)}</h2>
   {current.status==='postponed'&&<p className="nt-note">{t('The AFC postponed the tournament on 3 Nov 2026; the new dates are still to be confirmed. The group and matches below are as the AFC lists them now, without dates.')}</p>}
   <div className="nt-now">
    {currentTables.map(tb=><div key={tb.group} className="nt-now-table"><h3 className="nt-h3">{t('Group {g}',{g:String(tb.group).replace(/^group\s+/i,'')})}</h3><GroupTable tb={tb}/></div>)}
    <div className="nt-now-list"><h3 className="nt-h3">{t('Thailand’s matches')}</h3>
     <ol className="nt-ms">{team.matches.filter(m=>m.competition===current.competition).map(m=><MatchRow key={m.id} m={m} who={who}/>)}</ol></div>
   </div>
  </section>}

  {team.squad&&<Squad team={team} people={people} onAbroad={onAbroad}/>}

  <section className="nt-sec" aria-labelledby="nt-results">
   <h2 id="nt-results" className="nt-h2"><ListOrdered size={16} aria-hidden/>{t('Results')}</h2>
   {byCompetition(team.matches).map(c=><div key={c.id} className="nt-comp">
    <h3 className="nt-h3">{competitionLabel(c.id,c.name,t)}</h3>
    <ol className="nt-ms">{c.matches.map(m=><MatchRow key={m.id} m={m} who={who} agg={agg.get(m.id)}/>)}</ol>
   </div>)}
  </section>
 </>;
}

function Squad({team,people,onAbroad}:{team:NtTeamData;people:Map<number,SearchRow>;onAbroad:(slug:string)=>void}){
 const {t,locale,teamName}=useI18n();
 const sq=team.squad!;
 const first=team.matches.filter(m=>m.lineup&&isPlayed(m)).map(m=>m.date).sort()[0]??null;
 return <section className="nt-sec" aria-labelledby="nt-squad">
  <div className="nt-sec-head">
   <h2 id="nt-squad" className="nt-h2"><UsersRound size={16} aria-hidden/>{t('Latest squad')}</h2>
   <p className="nt-sub">{locale==='th'?sq.titleTh:sq.title} · {t('{n} players',{n:sq.players.length})} · {t('announced {date}',{date:fmtDay(sq.announced)})}</p>
   <a className="nt-dream" href="/dream-team?m=th"><Star size={14} aria-hidden/>{t('Build your Thailand dream team')}</a>
  </div>
  <div className="nt-squad">{POS_ORDER.map(pos=>{const list=sq.players.filter(p=>p.pos===pos);if(!list.length)return null;
   return <div key={pos} className="nt-pos"><h3 className="nt-h3">{t(POS_LABEL[pos])} <span className="nt-count">{list.length}</span></h3>
    <ul className="nt-players">{list.map(p=>{const row=p.personId!==null&&!p.abroad?people.get(p.personId)??null:null;
     const name=locale==='th'?p.th:p.en,other=locale==='th'?p.en:p.th;
     const body=<><span className="nt-p-main"><b>{name}</b><small>{other}</small></span>
      <span className="nt-p-club">{p.abroad?<><span className="nt-abroad"><Plane size={11} aria-hidden/>{t('Abroad')}</span>{p.country&&<Flag code={p.country}/>}<span>{locale==='th'?p.clubTh:p.club}</span></>
       :<><ClubCrest name={p.club}/><span>{teamName(p.club)}</span></>}</span>
      <span className="nt-p-stats" title={t('Matches for Thailand with FIFA line-ups since {date}',{date:fmtDay(first)})}>{p.apps===null?'—':<>{t('{n} apps',{n:p.apps})}{p.goals?<> · {t('{n} goals',{n:p.goals})}</>:null}</>}</span></>;
     return <li key={p.th}>{p.abroad&&p.slug?<button type="button" className="nt-player" onClick={()=>onAbroad(p.slug!)}>{body}</button>
      :row?<a className="nt-player" href={profileHref(row)}>{body}</a>:<span className="nt-player">{body}</span>}</li>})}</ul></div>})}</div>
  <p className="nt-note">{t('Apps and goals count Thailand’s matches whose line-ups FIFA published ({n} matches since {date}); — means none of those line-ups has the player. Tap a player for his profile.',{n:sq.lineupMatches,date:fmtDay(first)})}</p>
  <p className="nt-src">{t('Source')}: {sq.sources.map((s,i)=><a key={s} href={s} target="_blank" rel="noopener noreferrer">{i===0?'PPTV HD 36':'Siamsport'}<ExternalLink size={11} aria-hidden/></a>)} · {t('as the Football Association of Thailand announced it')}</p>
 </section>;
}

function AbroadProfile({p,team,squadTitle,announced,onBack}:{p:NtSquadPlayer;team:NtTeamData;squadTitle:string;announced:string|null;onBack:()=>void}){
 const {t,locale,teamName}=useI18n();
 const games=playerMatches(team.matches,[p.en,...(p.fifaNames??[])]);
 const first=team.matches.filter(m=>m.lineup&&isPlayed(m)).map(m=>m.date).sort()[0]??null;
 return <article className="nt-profile" aria-labelledby="nt-pname">
  <button type="button" className="nt-back" onClick={onBack}><ArrowLeft size={15} aria-hidden/>{t('Back to the squad')}</button>
  <header className="nt-p-head">
   <span className="nt-p-mark" aria-hidden><Shirt size={26}/></span>
   <div><p className="nt-kicker"><Flag code="TH"/>{t('Thailand national team')} · {t(POS_LABEL[p.pos].replace(/s$/,''))}</p>
    <h2 id="nt-pname">{locale==='th'?p.th:p.en}</h2><p className="nt-sub">{locale==='th'?p.en:p.th}</p></div>
  </header>
  <dl className="nt-facts">
   <div><dt>{t('Club')}</dt><dd>{p.country&&<Flag code={p.country}/>}{locale==='th'?p.clubTh:p.club}</dd></div>
   <div><dt>{t('Club’s country')}</dt><dd>{p.country?t(p.country==='JP'?'Japan':p.country==='DE'?'Germany':p.country):'—'}</dd></div>
   <div><dt>{t('Latest call-up')}</dt><dd>{squadTitle}{announced&&<> · {fmtDay(announced)}</>}</dd></div>
   {p.formerClub&&<div><dt>{t('In Thai League')}</dt><dd><a href={teamTarget(p.formerClub)}><ClubCrest name={p.formerClub}/>{teamName(p.formerClub)}</a>{p.formerSeason&&<> ({p.formerSeason})</>}</dd></div>}
  </dl>
  <div className="nt-p-stats-row">
   <div><b>{p.apps??'—'}</b><span>{t('Apps')}</span></div><div><b>{p.starts??'—'}</b><span>{t('Starts')}</span></div><div><b>{p.goals??'—'}</b><span>{t('Goals')}</span></div>
  </div>
  <p className="nt-note">{t('For Thailand, in the matches whose line-ups FIFA published since {date}.',{date:fmtDay(first)})}</p>
  <h3 className="nt-h3">{t('Matches for Thailand')}</h3>
  {games.length?<ol className="nt-ms">{games.map(g=><li key={g.match.id} className="nt-pm">
   <span className="nt-m-meta">{fmtDay(g.match.date,{day:'numeric',month:'short',year:'numeric'})} · {competitionLabel(g.match.competition,g.match.competitionName,t)}</span>
   <span className="nt-pm-line"><TeamLabel team={g.match.home}/><b>{g.match.score!.join('–')}</b><TeamLabel team={g.match.away}/></span>
   <span className="nt-pm-role" data-role={g.role}>{g.role==='started'?t('In the starting XI'):t('Came on')}{g.goals>0&&<> · {t('{n} goals',{n:g.goals})}</>}</span>
  </li>)}</ol>:<p className="nt-empty">{t('None of FIFA’s published line-ups since {date} has him yet.',{date:fmtDay(first)})}</p>}
 </article>;
}

function U23({team,who}:{team:NtTeamData;who:Who}){
 const {t}=useI18n();
 const today=bangkokToday();
 const next=upcoming(team.matches,today);
 return <>
  {!next.length&&<p className="nt-note">{t('No U-23 fixture in the AFC’s feeds yet. Below: the latest AFC tournament.')}</p>}
  {byCompetition(team.matches).map(c=><section key={c.id} className="nt-sec">
   <h2 className="nt-h2"><FlagIcon size={16} aria-hidden/>{competitionLabel(c.id,c.name,t)}</h2>
   <div className="nt-now">
    {team.tables.filter(tb=>tb.competition===c.id).map(tb=><div key={tb.group} className="nt-now-table"><h3 className="nt-h3">{t('Group {g}',{g:String(tb.group).replace(/^group\s+/i,'')})}</h3><GroupTable tb={tb}/></div>)}
    <div className="nt-now-list"><h3 className="nt-h3">{t('Results')}</h3><ol className="nt-ms">{c.matches.map(m=><MatchRow key={m.id} m={m} who={who}/>)}</ol></div>
   </div>
  </section>)}
  <p className="nt-note">{t('The U-23 squad list is not on the site yet.')}</p>
 </>;
}
