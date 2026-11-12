"use client";
/**
 * Line Up extras (presentation only): this season's official numbers and last-5 involvement for the players
 * on the practice sheet, and the rest of the registered squad as "Not selected" options. The practice seed
 * itself stays the recorded match sheet; squad players are added as separate entries, never merged into it.
 */
import type {SquadPlayer} from '@/application/contracts';
import {getTeamPlayers,type TeamPlayer} from '@/application/team-players';
import {recentInvolvement,sheetRow,type Involvement} from '@/application/squad-involvement';
import {seasonData,leagueOf,competitionKind,competitions} from '@/application/football-store';
import {clubDiscipline,nextMatchDiscipline} from '@/application/discipline';
import {archivedMatchReports} from '@/application/match-report';
import {personTr} from './i18n';

/** Card watch for the club's next league match (application/discipline.ts). */
export type CardStatus={state:'suspended'|'risk';yellows:number;matchesLeft:number;reason:'yellow'|'red'|null;cardDate:string|null};
export type LineupInfo={appearances:number|null;minutes:number|null;goals:number|null;yellowCards:number|null;roles:Involvement[];card?:CardStatus|null};
const PREFIX='temporary-match-player:';

/** Shirt number and name recorded on the match sheet, read back from the practice player id. */
function sheetEntry(id:string):{number:number;name:string}|null{
 if(!id.startsWith(PREFIX))return null;
 try{const parts=JSON.parse(decodeURIComponent(id.slice(PREFIX.length)));const number=parts[5],name=parts[6];
  return typeof number==='number'&&typeof name==='string'?{number,name}:null;}catch{return null;}
}

function squadOption(player:TeamPlayer):SquadPlayer{
 return {id:'squad-player:'+player.rowKey,name:personTr(player.name,player.nameTh),fullName:personTr(player.name,player.nameTh),aliases:[],shirtNumber:player.shirtNumber,
  positionCode:['GK','DF','MF','FW'].includes(player.position)?player.position:null,sourcePosition:player.position,positionStatus:'Public',
  nationality:player.country,secondNationality:null,dateOfBirth:player.dateOfBirth,photoUrl:player.photo??null,heightCm:player.heightCm,preferredFoot:'Unknown',
  squadStatus:'Registered squad',squadDataStatus:'Public',squadSourceName:'Thai League squad list',squadSourceUrl:null,
  shirtNumberStatus:'Public',loanStatus:'Unknown',parentClub:null,registrationStatus:'Unknown',joinDate:null,contractEnd:null,
  contractStatus:'Unknown',contractDataStatus:'Unknown',contractSourceName:null,contractSourceUrl:null,lastUpdatedAt:'',
  salary:null,appearances:null,substituteAppearances:null,goals:null,assists:null,averageRating:null,recentForm:[]} as SquadPlayer;
}

/** `scope` (12 Nov 2026, testers: "11 apps here, 9 on the Team page, and nothing says which"): league matches (the league's
 *  official stats) by default, every competition when the shared switch says so — the same numbers as Squad. */
export function lineupExtras(club:string,sheet:readonly SquadPlayer[],scope:'league'|'all'='league'):{extra:SquadPlayer[];info:Record<string,LineupInfo>}{
 const team=getTeamPlayers(club)??[];
 if(!team.length)return {extra:[],info:{}};
 const recent=recentInvolvement(club,team,seasonData().lineups??[]);
 const entries=sheet.map(p=>({id:p.id,entry:sheetEntry(p.id)}));
 const rows=entries.filter(e=>e.entry).map(e=>({number:e.entry!.number,name:e.entry!.name,starter:false}));
 const linked=new Map<string,TeamPlayer>(),used=new Set<string>();
 for(const player of team){
  const row=sheetRow(rows,player);if(!row)continue;
  const id=entries.find(e=>e.entry?.number===row.number&&e.entry?.name===row.name)?.id;
  if(id&&!linked.has(id)){linked.set(id,player);used.add(player.rowKey);}
 }
 const info:Record<string,LineupInfo>={};
 const league=leagueOf(club);
 // Card watch for the club's next fixture, in that fixture's competition (league or cup).
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
 const watch=nextMatchDiscipline(club,competitions(),competitionKind,archivedMatchReports,seasonData().seasonLabel??'',today)??(league?clubDiscipline(club,league,competitionKind(league),archivedMatchReports,seasonData().seasonLabel??''):null);
 const card=(n:number|null):CardStatus|null=>{if(n===null||!watch)return null;
  const s=watch.suspended.find(p=>p.number===n);if(s)return {state:'suspended',yellows:s.yellows,matchesLeft:s.matchesLeft,reason:s.reason,cardDate:s.cardDate};
  const r=watch.atRisk.find(p=>p.number===n);return r?{state:'risk',yellows:r.yellows,matchesLeft:0,reason:null,cardDate:null}:null;};
 const describe=(player:TeamPlayer):LineupInfo=>{const s=scope==='all'?player.seasonTotals??player.stats:player.stats;
  return {appearances:s.appearances??null,minutes:s.minutes??null,goals:s.goals??null,yellowCards:s.yellowCards??null,roles:recent.roles[player.rowKey]??[],card:card(player.shirtNumber)};};
 for(const [id,player] of linked)info[id]=describe(player);
 const extra=team.filter(p=>!used.has(p.rowKey)).map(p=>{const option=squadOption(p);info[option.id]=describe(p);return option;});
 return {extra,info};
}
