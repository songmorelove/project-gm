import type {PublicPlayer,PublicStats} from './public-dataset';
import {squadOf} from './football-store';

/** Presentation row for any club's squad, built from the official public dataset. */
export type TeamPlayer={
 rowKey:string;providerPersonId:number|null;shirtNumber:number|null;name:string;nameTh:string|null;
 position:string;country:string;dateOfBirth:string|null;heightCm:number|null;stats:PublicStats;
 personKey:string|null;seasonTotals:PublicPlayer['seasonTotals']|null;seasonCompetitions:number[];
};

function toTeamPlayer(p:PublicPlayer):TeamPlayer{
 return {rowKey:p.providerPersonId!==null?`tl-person-${p.providerPersonId}`:`tl-lineup-${p.teamId}-${p.shirtNumber}-${p.name.replace(/\W+/g,'-')}`,providerPersonId:p.providerPersonId,shirtNumber:p.shirtNumber,name:p.name,nameTh:p.nameTh,
  position:p.position??'—',country:p.nationality??'—',dateOfBirth:p.dateOfBirth,heightCm:p.heightCm,stats:p.stats,
  personKey:p.personKey??null,seasonTotals:p.seasonTotals??null,seasonCompetitions:p.seasonCompetitions??[]};
}

// Stable within the official provider: the person id, not a canonical player identity.
export function teamPlayerReference(player:Pick<TeamPlayer,'providerPersonId'|'rowKey'>){
 return player.rowKey;
}
export function getTeamPlayer(club:string,reference:string){
 return getTeamPlayers(club)?.find(player=>teamPlayerReference(player)===reference)??null;
}
// A shareable profile must carry the displayed club and player together, even
// when the current address still contains a previous team's navigation state.
export function teamPlayerUrl(currentUrl:string,club:string,player:TeamPlayer){
 const reference=teamPlayerReference(player);
 if(!getTeamPlayer(club,reference))throw new Error('PLAYER_NOT_IN_DISPLAYED_TEAM');
 const url=new URL(currentUrl);
 if(url.hash==='#opposition'){
  url.searchParams.set('opponent',club);
  url.searchParams.set('reportTab','players');
  url.searchParams.delete('team');
  url.searchParams.delete('reportMatch');
 }else url.searchParams.set('team',club);
 url.searchParams.set('opponentPlayer',reference);
 return url;
}
/** Read-only presentation records from the official public dataset; null when the club is not in it. */
export function getTeamPlayers(club:string):TeamPlayer[]|null{
 return squadOf(club)?.map(toTeamPlayer)??null;
}
/** Stats in the chosen scope: this competition (official), or this club's season in every competition. */
export type StatScope='competition'|'all';
export function withScope(players:TeamPlayer[],scope:StatScope):TeamPlayer[]{
 return scope==='all'?players.map(p=>p.seasonTotals?{...p,stats:{...p.stats,...p.seasonTotals}}:p):players;
}
export type TeamPlayerSort='number'|'name'|'appearances'|'minutes'|'goals'|'assists';
const statSort:Partial<Record<TeamPlayerSort,keyof PublicStats>>={appearances:'appearances',minutes:'minutes',goals:'goals',assists:'assists'};
export function filterTeamPlayers(players:TeamPlayer[],query:string,position:string,sort:string){
 const q=query.trim().normalize('NFC').toLocaleLowerCase();
 const byNumber=(a:TeamPlayer,b:TeamPlayer)=>(a.shirtNumber??999)-(b.shirtNumber??999)||a.name.localeCompare(b.name);
 const stat=statSort[sort as TeamPlayerSort];
 return players.filter(p=>(position==='All'||p.position===position)&&(!q||p.name.normalize('NFC').toLocaleLowerCase().includes(q)||
  (p.nameTh??'').normalize('NFC').toLocaleLowerCase().includes(q)||String(p.shirtNumber)===q))
 .sort((a,b)=>stat?((b.stats[stat]??-1)-(a.stats[stat]??-1)||byNumber(a,b)):sort==='name'?a.name.localeCompare(b.name,'en')||byNumber(a,b):byNumber(a,b));
}
