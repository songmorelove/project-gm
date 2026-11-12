import type {PublicPlayer,PublicStats} from './public-dataset';
import {squadOf,allMatches,leagueOf} from './football-store';
import {videoAssists,type VideoAssists} from './video-assists';

/** Presentation row for any club's squad, built from the official public dataset. */
export type TeamPlayer={
 rowKey:string;providerPersonId:number|null;shirtNumber:number|null;name:string;nameTh:string|null;
 position:string;country:string;dateOfBirth:string|null;heightCm:number|null;stats:PublicStats;
 personKey:string|null;seasonTotals:PublicPlayer['seasonTotals']|null;seasonCompetitions:number[];
 weightKg:number|null;quotaZone:'S'|'A'|'F'|null;ageGroup:'U21'|'U23'|null;loanFromClubId:number|null;manOfTheMatch:number|null;
 /** Official squad photo URL, when the official site publishes one. */
 photo?:string|null;
 /** Official nationality code (ISO 3166 alpha-2), when published. */
 countryCode?:string|null;
};

export function toTeamPlayer(p:PublicPlayer):TeamPlayer{
 return {rowKey:p.providerPersonId!==null?`tl-person-${p.providerPersonId}`:`tl-lineup-${p.teamId}-${p.shirtNumber}-${p.name.replace(/\W+/g,'-')}`,providerPersonId:p.providerPersonId,shirtNumber:p.shirtNumber,name:p.name,nameTh:p.nameTh,
  position:p.position??'—',country:p.nationality??'—',dateOfBirth:p.dateOfBirth,heightCm:p.heightCm,stats:p.stats,
  personKey:p.personKey??null,seasonTotals:p.seasonTotals??null,seasonCompetitions:p.seasonCompetitions??[],photo:p.photo??null,countryCode:p.nationalityCode??null,
  weightKg:p.weightKg??null,quotaZone:p.quotaZone??null,ageGroup:p.ageGroup??null,loanFromClubId:p.loanFromClubId??null,manOfTheMatch:p.manOfTheMatch??null};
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
/** The club's league assists as read from the goal videos, by squad row — only when the league's highlights were all
 *  read (videoAssists). Shown where the official data hides assists (withHonestAssists); cups are not counted. */
export type VideoAssistRows={counts:Map<string,number>;info:VideoAssists;league:string|null;unknown:number};
export function videoAssistRows(club:string):VideoAssistRows|null{
 const d=leagueOf(club);if(!d)return null;
 const info=videoAssists(d);if(!info.complete)return null;
 const counts=new Map<string,number>();for(const [p,n] of info.byPlayer)counts.set(toTeamPlayer(p).rowKey,n);
 return {counts,info,league:d.competition?.name??null,unknown:info.unknownByTeam.get(club)??0};
}
/** One player's league assists read from the goal videos, when that is what the squad table shows (official assists
 *  hidden, every league highlight read); null otherwise. Lets the profile show the same number as the table (12 Nov
 *  2026, testers: "— on his profile, 1 in the squad table"). */
export function clipAssistsOf(club:string,player:TeamPlayer):number|null{
 if(player.stats.assists!==null||(player.seasonTotals?.assists??null)!==null)return null;
 const v=videoAssistRows(club);return v?v.counts.get(player.rowKey)??0:null;
}
/** Fills hidden (null) assist counts from the goal videos; a player with none read gets 0. */
export function withVideoAssists(players:TeamPlayer[],v:VideoAssistRows|null):TeamPlayer[]{
 return v?players.map(p=>p.stats.assists===null?{...p,stats:{...p.stats,assists:v.counts.get(p.rowKey)??0}}:p):players;
}
export type TeamPlayerSort='number'|'name'|'appearances'|'starts'|'minutes'|'goals'|'assists'|'yellowCards';
const statSort:Partial<Record<TeamPlayerSort,keyof PublicStats>>={appearances:'appearances',starts:'starts',minutes:'minutes',goals:'goals',assists:'assists',yellowCards:'yellowCards'};
export function filterTeamPlayers(players:TeamPlayer[],query:string,position:string,sort:string){
 const q=query.trim().normalize('NFC').toLocaleLowerCase();
 const byNumber=(a:TeamPlayer,b:TeamPlayer)=>(a.shirtNumber??999)-(b.shirtNumber??999)||a.name.localeCompare(b.name);
 const stat=statSort[sort as TeamPlayerSort];
 return players.filter(p=>(position==='All'||p.position===position)&&(!q||p.name.normalize('NFC').toLocaleLowerCase().includes(q)||
  (p.nameTh??'').normalize('NFC').toLocaleLowerCase().includes(q)||String(p.shirtNumber)===q))
 .sort((a,b)=>stat?((b.stats[stat]??-1)-(a.stats[stat]??-1)||byNumber(a,b)):sort==='name'?a.name.localeCompare(b.name,'en')||byNumber(a,b):byNumber(a,b));
}

/** Minutes a player could have played for the club: its finished matches in the given competitions × 90. */
export function availableMinutes(club:string,tournaments:number[]):number|null{
 if(!tournaments.length)return null;
 const n=allMatches().filter(m=>m.eventStatus==='FINISHED'&&tournaments.includes(m.tournament)&&(m.home===club||m.away===club)).length;
 return n?n*90:null;
}
/** Age in whole years on a given day (YYYY-MM-DD); null when the birth date is unknown. */
/** Youngest age a registered league player can have; below this the official birth date is an entry error. */
export const MIN_PLAYER_AGE=13;
/** Age on a day. An impossible official birth date (e.g. 2026 for a senior player) gives null, not a fake age. */
export function ageOn(dateOfBirth:string|null,day:string):number|null{
 if(!dateOfBirth)return null;
 const [y,m,d]=dateOfBirth.split('-').map(Number),[Y,M,D]=day.split('-').map(Number);
 const age=Y-y-((M<m||(M===m&&D<d))?1:0);
 return age<MIN_PLAYER_AGE?null:age;
}
export type SquadGlance={registered:number;used:number;foreign:number;minutesAge:number|null;topScorer:TeamPlayer|null;topGoals:number;topCount:number};
/** Squad facts from official squads and season totals (unknown figures are left out, never counted as 0). */
/** `scope`: 'competition' reads the league's official stats, 'all' the season in every competition (12 Nov 2026: Squad
 *  follows the league / all-competitions switch, league by default). */
export function squadGlance(players:TeamPlayer[],day:string,scope:StatScope='all'):SquadGlance{
 const statsOf=(p:TeamPlayer)=>scope==='all'?(p.seasonTotals??p.stats):p.stats;
 const minutesOf=(p:TeamPlayer)=>statsOf(p).minutes;
 const used=players.filter(p=>(minutesOf(p)??0)>0);
 let weight=0,sum=0;
 for(const p of used){const age=ageOn(p.dateOfBirth,day),m=minutesOf(p)!;if(age===null)continue;sum+=age*m;weight+=m;}
 const goals=(p:TeamPlayer)=>statsOf(p).goals??0;
 const top=[...players].sort((a,b)=>goals(b)-goals(a)||(minutesOf(b)??0)-(minutesOf(a)??0))[0]??null;
 return {registered:players.length,used:used.length,foreign:players.filter(p=>p.country!=='—'&&p.country!=='Thailand').length,
  minutesAge:weight?Math.round(sum/weight*10)/10:null,topScorer:top&&goals(top)>0?top:null,
  topGoals:top?goals(top):0,topCount:top&&goals(top)>0?players.filter(p=>goals(p)===goals(top)).length:0};
}

// ISO 3166-1 alpha-3 for the nationality codes in the official data; a code not listed shows as published.
const ISO3:Record<string,string>={TH:'THA',BR:'BRA',KR:'KOR',JP:'JPN',NG:'NGA',FR:'FRA',GH:'GHA',PH:'PHL',CM:'CMR',DE:'DEU',GB:'GBR',ES:'ESP',IR:'IRN',AU:'AUS',CI:'CIV',AR:'ARG',PT:'PRT',ID:'IDN',AT:'AUT',CA:'CAN',NL:'NLD',RS:'SRB',MG:'MDG',US:'USA',SG:'SGP',SY:'SYR',CO:'COL',GN:'GIN',MY:'MYS',LU:'LUX',DK:'DNK',OM:'OMN',KH:'KHM',RO:'ROU',CG:'COG',TW:'TWN',MM:'MMR',ZA:'ZAF',AS:'ASM',TT:'TTO',CD:'COD',PL:'POL',BA:'BIH',HR:'HRV',BG:'BGR',IN:'IND',TL:'TLS',TR:'TUR',UA:'UKR',SL:'SLE',EG:'EGY',RU:'RUS',MA:'MAR',ML:'MLI',BO:'BOL',IT:'ITA',IQ:'IRQ',UY:'URY',LA:'LAO',VN:'VNM',CN:'CHN',KP:'PRK',BE:'BEL',SE:'SWE',NO:'NOR',CH:'CHE',IE:'IRL',SN:'SEN',CR:'CRI',MX:'MEX',CL:'CHL',PE:'PER',PY:'PRY',VE:'VEN',EC:'ECU',NZ:'NZL',UZ:'UZB',KZ:'KAZ',LB:'LBN',JO:'JOR',SA:'SAU',AE:'ARE',QA:'QAT',KW:'KWT',BH:'BHR'};
/** Short nationality label for tables: ISO alpha-3 (THA, BRA); null when the official data has no code. */
export function countryShort(code:string|null|undefined):string|null{
 if(!code)return null;const c=code.toUpperCase();return ISO3[c]??c;
}
