"use client";
// Transfers (26 Oct, WingZab): the official registration moves of Thai League 1–3 this season, by club or league-wide.
// The official list shows "No Club" for most arrivals; the data step fills that from last season's official records
// (scripts/tl-sync/transfers.mjs): same club = stayed (hidden unless asked), another club = shown and marked as ours,
// nothing found = "not in Thai League records" (or "from abroad" for an Import).
// Departures (28 Nov): the official list records few, so the data step adds, marked as ours, the players of a club's
// league squad last season who are now at another Thai League club (*) or not registered in Thai League 1–3 at all.
import {TeamLink,SheetPlayerLink} from './app-links';
import {CoachMoves} from './coaches-page';
import {useEffect,useMemo,useState} from 'react';
import {ArrowDownLeft,ArrowUpRight,Search,X} from 'lucide-react';
import {clubNames,competitionById,competitionShort,seasonLoadState} from '@/application/football-store';
import {crestSrc} from '@/application/club-crests';
import {usePublicFootballContext} from './public-football-context';
import {tr,teamTr,personTr,useI18n} from './i18n';
import {fixtureDateLabel as dateLabel} from '../application/matchday-fixture-state.mjs';

type Club={name:string;nameTh:string|null;alias:string|null;logo:string|null};
type Move={dir:'in'|'out';type:string;playerId:number|null;name:string;nameTh:string|null;pos:string|null;age:number|null;nat:string|null;shirt:number|null;contractStart:string|null;contractEnd:string|null;from:Club|null;to:Club|null;origin:{kind:'stayed'|'inferred'|'abroad'|'unknown'|'arrival'|'left';team?:string}|null};
type Team={teamId:number;name:string;nameTh:string|null;logo:string|null;in:Move[];out:Move[]};
type League={tournament:number;kind:string;name:string;nameTh:string|null;seasonLabel:string;teams:Team[]};
type TransfersFile={generatedAt:string;season:number;previousSeason:string|null;leagues:League[]};

const titleCase=(s:string)=>s===s.toUpperCase()?s.toLowerCase().replace(/(^|[\s-])\p{L}/gu,c=>c.toUpperCase()).replace(/\bFc\b/g,'FC'):s;
const norm=(s:string)=>s.normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[\s.\-']/g,'');
let transfersCache:Promise<TransfersFile>|null=null,transfersData:TransfersFile|null=null;
function loadTransfers():Promise<TransfersFile>{
 if(!transfersCache){transfersCache=fetchTransfers().then(d=>(transfersData=d),e=>{transfersCache=null;throw e});}
 return transfersCache;
}
async function fetchTransfers():Promise<TransfersFile>{
 for(const url of ['/data/transfers.json','/api/public-data?file=transfers.json']){try{const r=await fetch(url,{cache:'no-cache'});if(r.ok)return await r.json()}catch{/* next */}}
 throw new Error('unavailable');
}
function Crest({name,logo}:{name:string;logo?:string|null}){
 const src=crestSrc(name)??logo??null;
 // eslint-disable-next-line @next/next/no-img-element
 return src?<img className="tr-crest" src={src} alt="" width={20} height={20} loading="lazy"/>:<span className="tr-crest tr-crest-none" aria-hidden>{name.replace(/\b(FC|UNITED)\b/gi,'').trim().slice(0,2)}</span>;
}

export function TransfersPage(){
 const context=usePublicFootballContext();
 const {locale}=useI18n();
 const own=context?.ready?context.selection.club?.name??null:null;
 const [data,setData]=useState<TransfersFile|null>(()=>transfersData),[failed,setFailed]=useState(false);
 useEffect(()=>{if(transfersData)return;loadTransfers().then(setData,()=>setFailed(true))},[]);
 const [league,setLeague]=useState<number|null>(null),[region,setRegion]=useState<string>('all');
 const [club,setClub]=useState<number|'all'|null>(null),[query,setQuery]=useState(''),[showStayed,setShowStayed]=useState(false);
 // Last season's club names come in the official spelling of that season (often capitals): match them to the clubs we know.
 const known=useMemo(()=>new Map(clubNames().map(n=>[norm(n),n])),[data]);
 const canon=(n:string)=>known.get(norm(n))??titleCase(n);
 const clubName=(c:Club|null)=>!c?'':locale==='th'?(c.nameTh??teamTr(c.name)):teamTr(c.name);
 const teamName=(t:Team)=>locale==='th'?(t.nameTh??teamTr(t.name)):teamTr(t.name);
 // Our league first; our club selected first.
 const leagues=data?.leagues??[];
 const ownTeam=(l:League)=>{const d=competitionById(l.tournament);const id=d?.teams.find(t=>t.name===own)?.id;return l.teams.find(t=>t.teamId===id)??null};
 const defaultLeague=leagues.find(l=>ownTeam(l))??leagues[0]??null;
 const L=leagues.find(l=>l.tournament===league)??defaultLeague;
 const groups=useMemo(()=>{const d=L?competitionById(L.tournament):null;const m=new Map<number,string>();for(const s of d?.standings??[])if(s.teamId&&s.group)m.set(s.teamId,s.group);return m},[L]);
 const regions=[...new Set(L?.teams.map(t=>groups.get(t.teamId)).filter((g):g is string=>Boolean(g))??[])].sort();
 const teams=(L?.teams??[]).filter(t=>region==='all'||groups.get(t.teamId)===region);
 const mine=L?ownTeam(L):null;
 const selected=club==='all'?null:teams.find(t=>t.teamId===club)??mine??null;
 const isMove=(m:Move)=>showStayed||m.origin?.kind!=='stayed';
 const q=norm(query);
 const hit=(m:Move)=>!q||norm(m.name).includes(q)||norm(m.nameTh??'').includes(q)||norm(clubName(m.from)).includes(q)||norm(clubName(m.to)).includes(q)||norm(teamTr(canon(m.origin?.team??''))).includes(q);
 const counts=(t:Team)=>({in:t.in.filter(m=>m.origin?.kind!=='stayed').length,out:t.out.length,stayed:t.in.filter(m=>m.origin?.kind==='stayed').length});
 const scopeIn=(selected?selected.in:teams.flatMap(t=>t.in)),scopeOut=(selected?selected.out:[]);
 const sum={in:scopeIn.filter(m=>m.origin?.kind!=='stayed').length,loans:[...scopeIn,...scopeOut].filter(m=>m.type==='Loan').length,imports:scopeIn.filter(m=>m.type==='Import').length,stayed:scopeIn.filter(m=>m.origin?.kind==='stayed').length,out:selected?scopeOut.length:null,left:selected?scopeOut.filter(m=>m.origin?.kind==='left').length:null,unknown:scopeIn.filter(m=>m.origin?.kind==='unknown').length};
 const typeChip=(m:Move)=><i className="tr-type" data-t={m.type}>{tr(m.type==='Loan'?'Loan':m.type==='Import'?'Import':m.type==='Left'?'Left the club':'Transfer')}</i>;
 const toCell=(m:Move)=>{if(m.origin?.kind==='left')return <span className="tr-muted" title={tr('The official list does not say where he went: released, abroad, a lower level or retired')}>{tr('Not registered in Thai League 1–3 this season')}</span>;
  if(!m.to)return <span className="tr-muted">—</span>;
  return <span className="tr-club" title={m.origin?.kind==='inferred'?tr('Not in the official departure list · from his club this season and last season’s official records'):undefined}><Crest name={m.to.name} logo={m.to.logo}/><TeamLink name={m.to.name}>{clubName(m.to)}</TeamLink>{m.origin?.kind==='inferred'&&<sup>*</sup>}</span>};
 const fromCell=(m:Move)=>{if(m.from)return <span className="tr-club"><Crest name={m.from.name} logo={m.from.logo}/><TeamLink name={m.from.name}>{clubName(m.from)}</TeamLink></span>;
  const o=m.origin;if(!o)return <span className="tr-muted">—</span>;
  if(o.kind==='stayed')return <span className="tr-muted">{tr('Same club last season')}</span>;
  if(o.kind==='inferred')return <span className="tr-club" title={tr('Not given in the official list · last season’s club from official line-ups and squads')}><Crest name={canon(o.team!)}/>{teamTr(canon(o.team!))}<sup>*</sup></span>;
  if(o.kind==='abroad')return <span className="tr-muted">{tr('From abroad')}</span>;
  return <span className="tr-muted" title={tr('The official list gives no club and the player is not in last season’s Thai League records (youth, amateur or another country)')}>{tr('Not in Thai League records')}</span>};
 const row=(m:Move,i:number,team?:Team)=><tr key={i} data-stayed={m.origin?.kind==='stayed'||undefined}>
  <td className="tr-no">{m.shirt??''}</td>
  <td className="tr-name"><b><SheetPlayerLink club={(m.dir==='in'?(team??selected)?.name:(m.to?.name??m.from?.name))??''} name={m.name} number={m.shirt}>{personTr(m.name,m.nameTh).replace(/\b[A-Z]{2,}\b/g,w=>w[0]+w.slice(1).toLowerCase())}</SheetPlayerLink></b>{m.nat&&m.nat!=='TH'&&<small>{m.nat}</small>}</td>
  <td><span className="tr-pos" data-pos={m.pos??undefined}>{m.pos??'—'}</span></td>
  <td className="tr-num">{m.age??'—'}</td>
  {team?<td className="tr-cell"><span className="tr-club"><Crest name={team.name} logo={team.logo}/><TeamLink name={team.name}>{teamName(team)}</TeamLink></span></td>:null}
  <td className="tr-cell">{m.dir==='in'?fromCell(m):toCell(m)}</td>
  <td>{typeChip(m)}</td>
  <td className="tr-date">{m.contractStart?dateLabel(m.contractStart,{day:'numeric',month:'short'}):'—'}</td>
 </tr>;
 if(failed)return <section className="tr-page"><div className="tr-state"><h1>{tr('Transfers')}</h1><p>{tr('The transfer list is not available yet. It is added by the next official data update.')}</p></div></section>;
 if(!data||!L||(context&&!context.ready)||seasonLoadState()==='pending')return <section className="tr-page"><div className="tr-state" aria-busy="true">{tr('Loading transfers…')}</div></section>;

 const leagueFeed=teams.flatMap(t=>t.in.filter(isMove).filter(hit).map(m=>({m,t}))).sort((a,b)=>(b.m.contractStart??'').localeCompare(a.m.contractStart??''));
 return <section className="tr-page" aria-labelledby="tr-title">
  <header className="tr-head">
   <h1 id="tr-title">{tr('Transfers')}</h1>
   <div className="tr-leagues" role="group" aria-label={tr('League')}>{leagues.map(l=>{const d=competitionById(l.tournament);return <button type="button" key={l.tournament} aria-pressed={l.tournament===L.tournament} onClick={()=>{setLeague(l.tournament);setClub(null);setRegion('all')}}>{d?tr(competitionShort(d)):l.kind}</button>})}</div>
   {regions.length>1&&<select className="tr-region" aria-label={tr('Region')} value={region} onChange={e=>{setRegion(e.target.value);setClub('all')}}><option value="all">{tr('All regions')}</option>{regions.map(r=><option key={r} value={r}>{tr(r.charAt(0)+r.slice(1).toLowerCase())}</option>)}</select>}
   <label className="tr-search"><Search size={15} aria-hidden/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Player or club')} aria-label={tr('Search transfers')}/>{query&&<button type="button" aria-label={tr('Clear')} onClick={()=>setQuery('')}><X size={13}/></button>}</label>
   <label className="tr-toggle"><input type="checkbox" checked={showStayed} onChange={e=>setShowStayed(e.target.checked)}/>{tr('Show players who stayed')}</label>
  </header>
  <div className="tr-layout">
   <aside className="tr-clubs" aria-label={tr('Clubs')}>
    <button type="button" className="tr-club-btn" aria-pressed={club==='all'} onClick={()=>setClub('all')}><span className="tr-all">{teams.length}</span><b>{tr('Whole league')}</b><em><ArrowDownLeft size={11}/>{teams.reduce((n,t)=>n+counts(t).in,0)}</em></button>
    {[...teams].sort((a,b)=>Number(b===mine)-Number(a===mine)||teamName(a).localeCompare(teamName(b),locale)).map(t=>{const c=counts(t);return <button type="button" key={t.teamId} className="tr-club-btn" aria-pressed={selected===t} data-own={t===mine||undefined} onClick={()=>setClub(t.teamId)}>
     <Crest name={t.name} logo={t.logo}/><b>{teamName(t)}</b><em title={tr('New arrivals')}><ArrowDownLeft size={11}/>{c.in}</em><em className="out" title={tr('Departures')}><ArrowUpRight size={11}/>{c.out}</em></button>})}
   </aside>
   <div className="tr-main">
    <dl className="tr-sum">
     <div><dt>{tr('New arrivals')}</dt><dd>{sum.in}</dd></div>
     {sum.out!==null&&<div><dt>{tr('Departures')}</dt><dd>{sum.out}</dd></div>}
     {sum.left!==null&&sum.left>0&&<div><dt>{tr('Not registered this season')}</dt><dd>{sum.left}</dd></div>}
     <div><dt>{tr('Loans')}</dt><dd>{sum.loans}</dd></div>
     <div><dt>{tr('Foreign imports')}</dt><dd>{sum.imports}</dd></div>
     <div><dt>{tr('Re-registered (same club)')}</dt><dd>{sum.stayed}</dd></div>
     <p>{tr('“No Club” in the official list: most are players registered again at the same club (hidden here); for the rest we show last season’s club from official records, marked *.')} {tr('The official list records few departures: we add the players of last season’s squad who are now at another Thai League club (*) or not registered in Thai League 1–3 this season.')}</p>
    </dl>
    {!selected&&L&&<CoachMoves tournament={L.tournament}/>}
    {selected?<div className="tr-pair">
     <article className="tr-card"><header><h2><ArrowDownLeft size={15}/>{tr('Arrivals')} · {teamName(selected)}</h2><small>{tr('{n} players',{n:selected.in.filter(isMove).filter(hit).length})}</small></header>
      <div className="tr-scroll"><table className="tr-table"><thead><tr><th>#</th><th>{tr('Player')}</th><th>{tr('Pos.')}</th><th>{tr('Age')}</th><th>{tr('From')}</th><th>{tr('Type')}</th><th>{tr('Registered')}</th></tr></thead>
       <tbody>{selected.in.filter(isMove).filter(hit).sort((a,b)=>Number(a.origin?.kind==='stayed')-Number(b.origin?.kind==='stayed')||(b.contractStart??'').localeCompare(a.contractStart??'')).map((m,i)=>row(m,i))}</tbody></table>
       {!selected.in.filter(isMove).filter(hit).length&&<p className="tr-empty">{tr('No new arrivals.')}</p>}</div></article>
     <article className="tr-card"><header><h2><ArrowUpRight size={15}/>{tr('Departures')} · {teamName(selected)}</h2><small>{tr('{n} players',{n:selected.out.filter(hit).length})}</small></header>
      <div className="tr-scroll"><table className="tr-table"><thead><tr><th>#</th><th>{tr('Player')}</th><th>{tr('Pos.')}</th><th>{tr('Age')}</th><th>{tr('To')}</th><th>{tr('Type')}</th><th>{tr('Registered')}</th></tr></thead>
       <tbody>{selected.out.filter(hit).sort((a,b)=>Number(a.origin?.kind==='left')-Number(b.origin?.kind==='left')||(b.contractStart??'').localeCompare(a.contractStart??'')).map((m,i)=>row(m,i))}</tbody></table>
       {!selected.out.filter(hit).length&&<p className="tr-empty">{tr('No departures recorded.')}</p>}</div></article>
    </div>:<article className="tr-card tr-feed"><header><h2>{tr('All arrivals')} · {L?(competitionById(L.tournament)?tr(competitionShort(competitionById(L.tournament))):L.kind):''}</h2><small>{tr('{n} players',{n:leagueFeed.length})} · {tr('latest first')}</small></header>
     <div className="tr-scroll"><table className="tr-table"><thead><tr><th>#</th><th>{tr('Player')}</th><th>{tr('Pos.')}</th><th>{tr('Age')}</th><th>{tr('Club')}</th><th>{tr('From')}</th><th>{tr('Type')}</th><th>{tr('Registered')}</th></tr></thead>
      <tbody>{leagueFeed.slice(0,400).map(({m,t},i)=>row(m,i,t))}</tbody></table></div></article>}
    <p className="tr-foot">{tr('Official registrations from thaileague.co.th · updated {date}',{date:dateLabel(data.generatedAt.slice(0,10),{day:'numeric',month:'short',year:'numeric'})})}</p>
   </div>
  </div>
 </section>;
}
