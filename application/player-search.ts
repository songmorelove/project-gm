// Player search: every league player of the season (T1–T3), from the official public datasets only.
// Nothing is estimated: unknown age, height or minutes stay null and are shown as "—".
import {competitions,competitionKind,standingsGroups} from './football-store';
import {ageOn,toTeamPlayer,type TeamPlayer} from './team-players';
import type {PublicDataset} from './public-dataset';
import {isNationalStage} from './league-zones';

export type LeagueKind='T1'|'T2'|'T3';
export type SearchRow={
 key:string;club:string;league:LeagueKind;tournament:number;group:string|null;player:TeamPlayer;
 age:number|null;height:number|null;apps:number|null;starts:number|null;minutes:number|null;goals:number|null;
 yellows:number|null;reds:number|null;cleanSheets:number|null;
 weight:number|null;motm:number|null;ageGroup:'U21'|'U23'|null;quota:'TH'|'S'|'A'|'F'|null;
 /** Club the player is on loan from (official registration), by its name in this season's data. */
 loanFrom:string|null;
 /** Goals per 90 minutes; only from 90 league minutes up, so one lucky cameo does not top the list. */
 goalsPer90:number|null;
 /** Share of the club's finished league minutes this player was on the pitch (0–1). */
 share:number|null;
 /** This season in the U-21 Youngster League (same official person id), when that league is loaded (7 Nov 2026). */
 u21:{team:string;apps:number|null;minutes:number|null;goals:number|null}|null;
};
export const isThai=(p:Pick<TeamPlayer,'country'|'countryCode'>)=>p.countryCode==='TH'||p.countryCode==='THA'||p.country==='Thailand';

/** Finished league matches per club in one dataset (for each player's share of minutes). */
function finishedByClub(d:PublicDataset){
 const n=new Map<string,number>();
 for(const m of d.matches)if(m.eventStatus==='FINISHED'){n.set(m.home,(n.get(m.home)??0)+1);n.set(m.away,(n.get(m.away)??0)+1)}
 return n;
}
export function searchRows(today:string,youth:PublicDataset|null=null):SearchRow[]{
 const rows:SearchRow[]=[];
 const u21=new Map<number,NonNullable<SearchRow['u21']>>();
 if(youth)for(const t of youth.teams)for(const p of youth.squads[String(t.id)]??[])
  if(p.providerPersonId!==null&&p.providerPersonId!==undefined)u21.set(p.providerPersonId,{team:t.name,apps:p.stats.appearances??null,minutes:p.stats.minutes??null,goals:p.stats.goals??null});
 const clubName=new Map<number,string>();
 for(const d of competitions())for(const t of d.teams)if(t.clubId!==null&&!clubName.has(t.clubId))clubName.set(t.clubId,t.name);
 for(const d of competitions()){
  const kind=competitionKind(d);if(kind==='cup')continue;
  const groupOf=new Map<string,string|null>();
  // A club's region, not the national stage it went on to (2025/26: "CHAMPIONS LEAGUE GROUP A" overwrote the zone; QC 14 Nov).
  for(const g of standingsGroups(d))if(!isNationalStage(g.group))for(const r of g.rows)groupOf.set(r[1],g.group);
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
     weight:player.weightKg,motm:player.manOfTheMatch,ageGroup:player.ageGroup,quota:isThai(player)?'TH':player.quotaZone,
     loanFrom:player.loanFromClubId===null?null:clubName.get(player.loanFromClubId)??null,
     goalsPer90:minutes!==null&&minutes>=90&&goals!==null?goals/minutes*90:null,
     share:minutes!==null&&games>0?Math.min(1,minutes/(games*90)):null,
     u21:player.providerPersonId!==null?u21.get(player.providerPersonId)??null:null});
   }
  }
 }
 return rows;
}

/** Slider ends: the lowest and highest end mean "no limit" on that side. */
export const AGE_RANGE=[15,40] as const,HEIGHT_RANGE=[150,200] as const;
export type Quota='S'|'A'|'F';
export type SearchFilters={
 query:string;leagues:LeagueKind[];group:string;team:string;position:string;
 ageMin:number;ageMax:number;ageGroups:('U21'|'U23')[];
 nationality:'all'|'thai'|'foreign';quota:Quota[];
 heightMin:number;heightMax:number;scored:boolean;noYellow:boolean;loan:boolean;
 /** Also played in the U-21 Youngster League this season. */ u21?:boolean;
};
export const defaultFilters:SearchFilters={query:'',leagues:['T1','T2','T3'],group:'all',team:'all',position:'All',ageMin:AGE_RANGE[0],ageMax:AGE_RANGE[1],ageGroups:[],
 nationality:'all',quota:[],heightMin:HEIGHT_RANGE[0],heightMax:HEIGHT_RANGE[1],scored:false,noYellow:false,loan:false};
/** A range that is not the full slider needs a known value inside it; an unknown age or height never matches. */
const inRange=(v:number|null,min:number,max:number,[lo,hi]:readonly [number,number])=>(min<=lo&&max>=hi)||(v!==null&&(min<=lo||v>=min)&&(max>=hi||v<=max));
const norm=(s:string)=>s.normalize('NFC').toLocaleLowerCase();
export function filterRows(rows:SearchRow[],f:SearchFilters,teamLabel:(club:string)=>string=c=>c){
 const q=norm(f.query.trim());
 return rows.filter(r=>{
  const p=r.player;
  if(!f.leagues.includes(r.league))return false;
  if(f.group!=='all'&&r.group!==f.group)return false;
  if(f.team!=='all'&&r.club!==f.team)return false;
  if(f.position!=='All'&&p.position!==f.position)return false;
  if(!inRange(r.age,f.ageMin,f.ageMax,AGE_RANGE))return false;
  // An under-21 player is also under 23 (11 Nov 2026, tester: "U23" left out the U-21 players of the same club).
  if(f.ageGroups.length&&!(r.ageGroup&&(f.ageGroups.includes(r.ageGroup)||(r.ageGroup==='U21'&&f.ageGroups.includes('U23')))))return false;
  if(f.nationality==='thai'&&r.quota!=='TH')return false;
  if(f.nationality==='foreign'&&(r.quota==='TH'||(p.country==='—'&&!p.countryCode)))return false;
  if(f.nationality==='foreign'&&f.quota.length&&!(r.quota&&r.quota!=='TH'&&f.quota.includes(r.quota)))return false;
  if(!inRange(r.height,f.heightMin,f.heightMax,HEIGHT_RANGE))return false;
  if(f.scored&&!((r.goals??0)>0))return false;
  if(f.noYellow&&!(r.yellows===0&&(r.minutes??0)>0))return false;
  if(f.loan&&!r.loanFrom&&p.loanFromClubId===null)return false;
  if(f.u21&&!((r.u21?.apps??0)>0))return false;
  if(q&&!(norm(p.name).includes(q)||norm(p.nameTh??'').includes(q)||norm(r.club).includes(q)||norm(teamLabel(r.club)).includes(q)||String(p.shirtNumber)===q))return false;
  return true;
 });
}
export type SearchSort='name'|'club'|'age'|'height'|'weight'|'apps'|'minutes'|'goals'|'goalsPer90'|'yellows';
/** Numbers sort high-first (age young-first); unknown values always go last. */
export function sortRows(rows:SearchRow[],sort:SearchSort){
 const tie=(a:SearchRow,b:SearchRow)=>(b.minutes??-1)-(a.minutes??-1)||a.player.name.localeCompare(b.player.name,'en');
 if(sort==='name')return [...rows].sort((a,b)=>a.player.name.localeCompare(b.player.name,'en'));
 if(sort==='club')return [...rows].sort((a,b)=>a.club.localeCompare(b.club,'en')||tie(a,b));
 const asc=sort==='age';
 return [...rows].sort((a,b)=>{const x=a[sort],y=b[sort];if(x===null||y===null)return x===y?tie(a,b):x===null?1:-1;return (asc?x-y:y-x)||tie(a,b)});
}
export type Chip={id:string;label:string;vars?:Record<string,string|number>;clear:Partial<SearchFilters>};
/** Active filters as removable chips (labels are translated by the view). */
export function activeChips(f:SearchFilters):Chip[]{
 const c:Chip[]=[],d=defaultFilters;
 if(f.leagues.length<3)c.push({id:'leagues',label:f.leagues.join(' + '),clear:{leagues:d.leagues,group:'all',team:'all'}});
 if(f.group!=='all')c.push({id:'group',label:f.group,clear:{group:'all'}});
 if(f.team!=='all')c.push({id:'team',label:f.team,clear:{team:'all'}});
 if(f.position!=='All')c.push({id:'position',label:f.position,clear:{position:'All'}});
 if(f.ageMin>AGE_RANGE[0]||f.ageMax<AGE_RANGE[1])c.push({id:'age',label:f.ageMax>=AGE_RANGE[1]?'Age {a}+':f.ageMin<=AGE_RANGE[0]?'Age ≤ {b}':'Age {a}–{b}',vars:{a:f.ageMin,b:f.ageMax},clear:{ageMin:d.ageMin,ageMax:d.ageMax}});
 if(f.ageGroups.length)c.push({id:'ageGroups',label:f.ageGroups.join(' + '),clear:{ageGroups:[]}});
 if(f.nationality!=='all')c.push({id:'nationality',label:f.nationality==='thai'?'Thai':'Foreign',clear:{nationality:'all',quota:[]}});
 if(f.quota.length)c.push({id:'quota',label:f.quota.map(q=>QUOTA_LABEL[q]).join(' + '),clear:{quota:[]}});
 if(f.heightMin>HEIGHT_RANGE[0]||f.heightMax<HEIGHT_RANGE[1])c.push({id:'height',label:f.heightMax>=HEIGHT_RANGE[1]?'≥ {a} cm':f.heightMin<=HEIGHT_RANGE[0]?'≤ {b} cm':'{a}–{b} cm',vars:{a:f.heightMin,b:f.heightMax},clear:{heightMin:d.heightMin,heightMax:d.heightMax}});
 if(f.scored)c.push({id:'scored',label:'Scored',clear:{scored:false}});
 if(f.noYellow)c.push({id:'noYellow',label:'No yellows',clear:{noYellow:false}});
 if(f.loan)c.push({id:'loan',label:'On loan',clear:{loan:false}});
 if(f.u21)c.push({id:'u21',label:'Plays U-21 league',clear:{u21:false}});
 return c;
}
export const QUOTA_LABEL:Record<Quota,string>={S:'ASEAN',A:'Asian (AFC)',F:'Other foreign'};
