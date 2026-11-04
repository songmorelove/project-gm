/**
 * Player comparison ("เทียบนักเตะ", 5 Nov 2026): two or three league players side by side. The address keeps the
 * choice (?compare=id1,id2) so a comparison can be shared. Pure helpers: ids, the best value of a row, where a player
 * has played (official team sheets and the formation read from the match video). Figures come from the player
 * search rows (official league stats); nothing here estimates.
 */
import type {MatchReport} from './match-report';

export const MAX_COMPARE=3;
type Keyed={player:{providerPersonId:number|null;rowKey:string}};
/** A player's id in the address: the official person id, else the squad row key (players read from team sheets). */
export const compareId=(row:Keyed)=>row.player.providerPersonId!==null?String(row.player.providerPersonId):row.player.rowKey;
const SAFE=/^[A-Za-z0-9-]{1,80}$/;

/** The ids in ?compare= (unique, at most three, nothing that is not an id). */
export function readCompare(search:string):string[]{
 const raw=new URLSearchParams(search).get('compare')??'';
 return [...new Set(raw.split(',').map(s=>s.trim()).filter(s=>SAFE.test(s)))].slice(0,MAX_COMPARE);
}
/** The same address with ?compare= set to these ids (removed when empty); other parameters are kept. */
export function withCompare(href:string,ids:readonly string[]):string{
 const u=new URL(href,'http://compare.local');
 if(ids.length)u.searchParams.set('compare',ids.slice(0,MAX_COMPARE).join(','));else u.searchParams.delete('compare');
 // Commas stay readable in a shared link.
 return (u.pathname+u.search).replace(/%2C/gi,',')+u.hash;
}
/** Add or remove one player; a fourth is not added. */
export function togglePick(ids:readonly string[],id:string):string[]{
 if(ids.includes(id))return ids.filter(x=>x!==id);
 return ids.length>=MAX_COMPARE?[...ids]:[...ids,id];
}
/** The row for each id (null when not in this season's squads); a player listed twice takes the row with more minutes. */
export function resolveRows<R extends Keyed&{minutes:number|null}>(rows:readonly R[],ids:readonly string[]):(R|null)[]{
 return ids.map(id=>rows.filter(r=>compareId(r)===id).sort((a,b)=>(b.minutes??-1)-(a.minutes??-1))[0]??null);
}

/** Which values are the best of a row: highest (or lowest) of the known values. None is marked when fewer than two
 *  values are known or all known values are equal. */
export function bestOf(values:readonly (number|null)[],better:'high'|'low'):boolean[]{
 const known=values.filter((v):v is number=>v!==null);
 if(known.length<2||known.every(v=>v===known[0]))return values.map(()=>false);
 const top=better==='high'?Math.max(...known):Math.min(...known);
 return values.map(v=>v!==null&&v===top);
}

/** Assists the honest way: the official count when the league records assists, else the league's assists read from
 *  the highlight videos when that reading is complete, else unknown. */
export function assistValue(official:number|null,video:{counts:ReadonlyMap<string,number>}|null,rowKey:string):{value:number|null;source:'official'|'video'|null}{
 if(official!==null)return {value:official,source:'official'};
 if(video)return {value:video.counts.get(rowKey)??0,source:'video'};
 return {value:null,source:null};
}

export type RoleHistory={
 /** Official starts found in this season's match reports for the club. */ starts:number;
 /** Of those, starts whose formation was read from the video. */ drawn:number;
 /** Roles from the video's line-up graphic, most often first. */ roles:Array<[string,number]>;
 /** Positions printed on the official team sheet for his starts. */ listed:Array<[string,number]>;
};
const words=(n:string)=>new Set(n.toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
/** Where a player started this season for this club: the team sheet's position and, where the match video's line-up
 *  graphic was read, the role of his slot (`roleOf` reads it, so this module needs no formation files). */
export function roleHistory(player:{providerPersonId:number|null;name:string;shirtNumber:number|null},club:string,reports:readonly MatchReport[],season:string,
 roleOf:(report:MatchReport,side:'home'|'away',number:number)=>string|null):RoleHistory{
 const c=club.toUpperCase(),mine=words(player.name);
 const roles=new Map<string,number>(),listed=new Map<string,number>();let starts=0,drawn=0;
 for(const r of reports){
  if(r.season!==season)continue;
  const side=r.home.toUpperCase()===c?'home':r.away.toUpperCase()===c?'away':null;if(!side)continue;
  const p=r.lineups[side].find(x=>x.starter&&(player.providerPersonId!=null&&x.providerPersonId!=null?x.providerPersonId===player.providerPersonId
   :x.number===player.shirtNumber&&[...words(x.name)].some(w=>mine.has(w))));
  if(!p)continue;
  starts++;
  if(p.position)listed.set(p.position,(listed.get(p.position)??0)+1);
  const role=roleOf(r,side,p.number);
  if(role){drawn++;roles.set(role,(roles.get(role)??0)+1);}
 }
 const sorted=(m:Map<string,number>)=>[...m.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 return {starts,drawn,roles:sorted(roles),listed:sorted(listed)};
}
