/**
 * FM-style links across the site (owner, 3 Nov 2026): every player name opens the player's profile, every club the
 * club's team page, every score the match report, every competition its table, every head coach the coach page.
 * Plain addresses only (they work in a new tab and when shared); the viewer's main club and season are carried, and a
 * link into another season (a career row from 2025/26) carries that season instead.
 * Pure functions — the components live in app/app-links.tsx.
 */
import {DEFAULT_PUBLIC_SEASON} from './public-football-context';

const enc=encodeURIComponent;

/** Same address with the season set; the default season is left out so addresses stay short. */
export function withSeason(href:string,season?:string|null):string{
 if(season===undefined||season===null)return href;
 const u=new URL(href,'http://link.local');
 if(season===DEFAULT_PUBLIC_SEASON)u.searchParams.delete('season');else u.searchParams.set('season',season);
 return u.pathname+u.search+u.hash;
}
/** `from=link`: the page was opened from a link, so its own Back button goes back in history. */
export const teamTarget=(club:string)=>`/?team=${enc(club)}&from=link#competitions`;
export const playerTarget=(club:string,rowKey:string)=>`/?team=${enc(club)}&opponentPlayer=${enc(rowKey)}&from=link#competitions`;
export const matchTarget=(fixtureKey:string)=>`/match-report?match=${enc(fixtureKey)}`;
/** League & Stats on a competition; `zone` picks one zone of a league played in zones (Thai League 3). */
export const competitionTarget=(tournament:number,zone?:string|null)=>`/?competition=${tournament}${zone?`&zone=${enc(zone)}`:''}#competitions`;
export const coachTarget=(coach:string)=>`/coaches?coach=${enc(coachSlug(coach))}`;
export const coachesTarget='/coaches';

/** One spelling per coach for addresses: the official sheet's name in capitals, spaces as '-'. */
export function coachSlug(name:string):string{
 return name.normalize('NFC').toUpperCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'');
}

// ---- Which squad row is this team-sheet line? ----
type SheetLine={name:string;number:number|null};
type SquadRow={rowKey:string;name:string;shirtNumber:number|null};
const words=(n:string)=>new Set(n.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
const fullName=(n:string)=>[...words(n)].sort().join(' ');
/**
 * The squad row for a name on an official team sheet: the same shirt number and a shared name, else the same full
 * name (numbers change during a season). A shirt number alone never decides it (same shirt ≠ same person); no
 * match, or two candidates, gives null and the name stays plain text.
 */
export function squadRowFor<T extends SquadRow>(squad:readonly T[]|null|undefined,line:SheetLine):T|null{
 if(!squad?.length)return null;
 const names=words(line.name);
 if(!names.size)return null;
 const byNumber=squad.filter(p=>line.number!==null&&p.shirtNumber===line.number&&[...words(p.name)].some(w=>names.has(w)));
 if(byNumber.length===1)return byNumber[0];
 if(byNumber.length>1)return null;
 const full=fullName(line.name),same=squad.filter(p=>fullName(p.name)===full);
 return same.length===1?same[0]:null;
}

// ---- Back button: the pages visited in this tab ----
export type VisitTrail={stack:string[];index:number};
export type VisitKind='push'|'replace'|'pop';
const LIMIT=60;
/**
 * Keeps the list of addresses visited in this tab in step with the browser's history: a push adds one (dropping any
 * "forward" ones), a replace swaps the current one, and a pop (Back/Forward) moves to the neighbour it matches — or,
 * when it matches neither (a plain #section link), counts as a new page.
 */
export function visit(trail:VisitTrail,address:string,kind:VisitKind):VisitTrail{
 const {stack,index}=trail;
 if(stack[index]===address)return trail;
 if(kind==='replace'&&stack.length)return {stack:[...stack.slice(0,index),address,...stack.slice(index+1)],index};
 if(kind==='pop'){
  if(index>0&&stack[index-1]===address)return {stack,index:index-1};
  if(stack[index+1]===address)return {stack,index:index+1};
 }
 const next=[...stack.slice(0,index+1),address];
 const cut=Math.max(0,next.length-LIMIT);
 return {stack:next.slice(cut),index:next.length-1-cut};
}
export const canGoBack=(trail:VisitTrail)=>trail.index>0;
