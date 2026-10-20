// Player search: every league player of the season (T1–T3), from the official public datasets only.
// Nothing is estimated: unknown age, height or minutes stay null and are shown as "—".
import {competitions,competitionKind,standingsGroups} from './football-store';
import {ageOn,toTeamPlayer,type TeamPlayer} from './team-players';
import type {PublicDataset} from './public-dataset';

export type LeagueKind='T1'|'T2'|'T3';
export type SearchRow={
 key:string;club:string;league:LeagueKind;tournament:number;group:string|null;player:TeamPlayer;
 age:number|null;height:number|null;apps:number|null;starts:number|null;minutes:number|null;goals:number|null;
 yellows:number|null;reds:number|null;cleanSheets:number|null;
 /** Goals per 90 minutes; only from 90 league minutes up, so one lucky cameo does not top the list. */
 goalsPer90:number|null;
 /** Share of the club's finished league minutes this player was on the pitch (0–1). */
 share:number|null;
};
export const isThai=(p:Pick<TeamPlayer,'country'|'countryCode'>)=>p.countryCode==='TH'||p.countryCode==='THA'||p.country==='Thailand';

/** Finished league matches per club in one dataset (for each player's share of minutes). */
function finishedByClub(d:PublicDataset){
 const n=new Map<string,number>();
 for(const m of d.matches)if(m.eventStatus==='FINISHED'){n.set(m.home,(n.get(m.home)??0)+1);n.set(m.away,(n.get(m.away)??0)+1)}
 return n;
}
export function searchRows(today:string):SearchRow[]{
 const rows:SearchRow[]=[];
 for(const d of competitions()){
  const kind=competitionKind(d);if(kind==='cup')continue;
  const groupOf=new Map<string,string|null>();
  for(const g of standingsGroups(d))for(const r of g.rows)groupOf.set(r[1],g.group);
  const played=finishedByClub(d);
  for(const team of d.teams){
   const squad=d.squads[String(team.id)];if(!squad?.length)continue;
   const games=played.get(team.name)??0;
   for(const raw of squad){
    const player=toTeamPlayer(raw),s=player.stats;
    const minutes=s.minutes??null,goals=s.goals??null;
    rows.push({key:`${d.tournament}|${team.name}|${player.rowKey}`,club:team.name,league:kind,tournament:d.tournament,group:kind==='T3'?groupOf.get(team.name)??null:null,player,
     age:ageOn(player.dateOfBirth,today),height:player.heightCm,apps:s.appearances??null,starts:s.starts??null,minutes,goals,
     yellows:s.yellowCards??null,reds:s.redCards??null,cleanSheets:s.cleanSheets??null,
     goalsPer90:minutes!==null&&minutes>=90&&goals!==null?goals/minutes*90:null,
     share:minutes!==null&&games>0?Math.min(1,minutes/(games*90)):null});
   }
  }
 }
 return rows;
}

export type AgeBand='all'|'u21'|'u23'|'24-29'|'30+';
export type MinuteBand='0'|'180'|'450'|'900'|'regular';
export type SearchFilters={
 query:string;leagues:LeagueKind[];group:string;position:string;age:AgeBand;nationality:'all'|'thai'|'foreign';
 minutes:MinuteBand;height:'all'|'175'|'180'|'185';scored:boolean;noYellow:boolean;fringe:boolean;
};
export const defaultFilters:SearchFilters={query:'',leagues:['T1','T2','T3'],group:'all',position:'All',age:'all',nationality:'all',minutes:'0',height:'all',scored:false,noYellow:false,fringe:false};
const inAge=(age:number|null,band:AgeBand)=>band==='all'||(age!==null&&(band==='u21'?age<=21:band==='u23'?age<=23:band==='24-29'?age>=24&&age<=29:age>=30));
const norm=(s:string)=>s.normalize('NFC').toLocaleLowerCase();
/** Share below which a player counts as a fringe player (played, but rarely). */
export const FRINGE_SHARE=0.25,REGULAR_SHARE=0.75;
export function filterRows(rows:SearchRow[],f:SearchFilters,teamLabel:(club:string)=>string=c=>c){
 const q=norm(f.query.trim());
 return rows.filter(r=>{
  const p=r.player;
  if(!f.leagues.includes(r.league))return false;
  if(f.group!=='all'&&r.group!==f.group)return false;
  if(f.position!=='All'&&p.position!==f.position)return false;
  if(!inAge(r.age,f.age))return false;
  if(f.nationality!=='all'&&(f.nationality==='thai')!==isThai(p))return false;
  if(f.nationality==='foreign'&&p.country==='—'&&!p.countryCode)return false;
  if(f.minutes==='regular'?!(r.share!==null&&r.share>=REGULAR_SHARE):(r.minutes??0)<Number(f.minutes))return false;
  if(f.height!=='all'&&!(r.height!==null&&r.height>=Number(f.height)))return false;
  if(f.scored&&!((r.goals??0)>0))return false;
  if(f.noYellow&&!(r.yellows===0&&(r.minutes??0)>0))return false;
  if(f.fringe&&!((r.minutes??0)>0&&r.share!==null&&r.share<FRINGE_SHARE))return false;
  if(q&&!(norm(p.name).includes(q)||norm(p.nameTh??'').includes(q)||norm(r.club).includes(q)||norm(teamLabel(r.club)).includes(q)||String(p.shirtNumber)===q))return false;
  return true;
 });
}
export type SearchSort='name'|'club'|'age'|'height'|'apps'|'minutes'|'goals'|'goalsPer90'|'yellows';
/** Numbers sort high-first (age young-first); unknown values always go last. */
export function sortRows(rows:SearchRow[],sort:SearchSort){
 const tie=(a:SearchRow,b:SearchRow)=>(b.minutes??-1)-(a.minutes??-1)||a.player.name.localeCompare(b.player.name,'en');
 if(sort==='name')return [...rows].sort((a,b)=>a.player.name.localeCompare(b.player.name,'en'));
 if(sort==='club')return [...rows].sort((a,b)=>a.club.localeCompare(b.club,'en')||tie(a,b));
 const asc=sort==='age';
 return [...rows].sort((a,b)=>{const x=a[sort],y=b[sort];if(x===null||y===null)return x===y?tie(a,b):x===null?1:-1;return (asc?x-y:y-x)||tie(a,b)});
}
/** Active filters as removable chips (label keys are translated by the view). */
export function activeChips(f:SearchFilters):{id:keyof SearchFilters;label:string;value?:string}[]{
 const c:{id:keyof SearchFilters;label:string;value?:string}[]=[];
 if(f.leagues.length<3)c.push({id:'leagues',label:f.leagues.map(l=>l).join(' + ')||'—'});
 if(f.group!=='all')c.push({id:'group',label:f.group});
 if(f.position!=='All')c.push({id:'position',label:f.position});
 if(f.age!=='all')c.push({id:'age',label:f.age});
 if(f.nationality!=='all')c.push({id:'nationality',label:f.nationality==='thai'?'Thai':'Foreign'});
 if(f.minutes!=='0')c.push({id:'minutes',label:f.minutes==='regular'?'Regular':'≥ {n}′',value:f.minutes});
 if(f.height!=='all')c.push({id:'height',label:'≥ {n} cm',value:f.height});
 if(f.scored)c.push({id:'scored',label:'Has scored'});
 if(f.noYellow)c.push({id:'noYellow',label:'No yellow cards'});
 if(f.fringe)c.push({id:'fringe',label:'Rarely used'});
 return c;
}
