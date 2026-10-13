import pilot from '../data-staging/thai-league-2/2026-27/khon-kaen-players.json';
import kasetsart from '../data-staging/thai-league-2/2026-27/kasetsart-players.json';
import chainat from '../data-staging/thai-league-2/2026-27/chainat-players.json';
import phrae from '../data-staging/thai-league-2/2026-27/phrae-players.json';
import nongbua from '../data-staging/thai-league-2/2026-27/nongbua-players.json';
import chiangmai from '../data-staging/thai-league-2/2026-27/chiangmai-players.json';
import nakhonpathom from '../data-staging/thai-league-2/2026-27/nakhonpathom-players.json';
import chanthaburi from '../data-staging/thai-league-2/2026-27/chanthaburi-players.json';
import pattaya from '../data-staging/thai-league-2/2026-27/pattaya-players.json';
import songkhla from '../data-staging/thai-league-2/2026-27/songkhla-players.json';
import satun from '../data-staging/thai-league-2/2026-27/satun-players.json';
import kanchanaburi from '../data-staging/thai-league-2/2026-27/kanchanaburi-players.json';
import muangthong from '../data-staging/thai-league-2/2026-27/muangthong-players.json';
import nakhonratchasima from '../data-staging/thai-league-2/2026-27/nakhonratchasima-players.json';
import mahasarakham from '../data-staging/thai-league-2/2026-27/mahasarakham-players.json';
import muangLoei from '../data-staging/thai-league-2/2026-27/muang-loei-players.json';
import uttaradit from '../data-staging/thai-league-2/2026-27/uttaradit-players.json';
import tero from '../data-staging/thai-league-2/2026-27/next-tero-roster-observation.json';
import {rosterRowToTeamPlayer,teamPlayerObservationReference} from './team-player-observation.mjs';

export type TeamPlayer={rowKey:string;shirtNumber:number;name:string;position:string;country:string};
// Snapshot-scoped display reference, never a canonical player identity.
export function teamPlayerReference(player:TeamPlayer){
 return teamPlayerObservationReference(player);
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
const datasets=[pilot,kasetsart,chainat,phrae,nongbua,chiangmai,nakhonpathom,chanthaburi,pattaya,songkhla,satun,kanchanaburi,muangthong,nakhonratchasima,mahasarakham,muangLoei,uttaradit,tero];
// Read-only presentation records, not canonical players or registration assertions.
export function getTeamPlayers(club:string):TeamPlayer[]|null{
 const dataset=datasets.find(d=>d.clubName===club);
 if(!dataset)return null;
 return dataset.rows.map((r,i)=>rosterRowToTeamPlayer(dataset,r,i));
}
export function filterTeamPlayers(players:TeamPlayer[],query:string,position:string,sort:string){
 const q=query.trim().normalize('NFC').toLocaleLowerCase();
 return players.filter(p=>(position==='All'||p.position===position)&&(!q||p.name.normalize('NFC').toLocaleLowerCase().includes(q)||String(p.shirtNumber)===q))
 .sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'th')||a.shirtNumber-b.shirtNumber:a.shirtNumber-b.shirtNumber);
}
