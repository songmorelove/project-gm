/**
 * Detailed position and playing time for a club's squad rows, as the squad table, the side panel and the player
 * profile show them (13 Nov 2026). Positions: application/player-positions.ts; playing time: application/playing-time.ts.
 * Playing time follows the squad table's choice: league only, or the season in every competition the player was
 * registered in (the same matches the minutes bar compares against).
 */
import {clubSheets,type ClubSheets} from './player-positions';
import {playingTimes,type PlayingTimeReading} from './playing-time';
import {availableMinutes,withScope,type StatScope,type TeamPlayer} from './team-players';
import {leagueOf} from './football-store';

export type SquadRoles={positions:ClubSheets['positions'];playingTime:Map<string,PlayingTimeReading>};

export function squadRoles(club:string,players:TeamPlayer[],scope:StatScope,sheets:ClubSheets=clubSheets(club,players)):SquadRoles{
 const league=leagueOf(club);
 const scoped:StatScope=players.some(p=>p.seasonCompetitions.length>1)?scope:'competition';
 const rows=withScope(players,scoped);
 const byKey=new Map(rows.map(r=>[r.rowKey,r]));
 const tournamentsOf=(rowKey:string)=>{const p=byKey.get(rowKey);return !p?[]:scoped==='all'?p.seasonCompetitions:league?[league.tournament]:[];};
 const sheetsKnown=sheets.named.size>0;
 const playingTime=playingTimes(rows,
  r=>{const m=availableMinutes(club,tournamentsOf(r.rowKey));return m===null?null:m/90;},
  r=>{if(!sheetsKnown)return null;const by=sheets.named.get(r.rowKey);return tournamentsOf(r.rowKey).reduce((s,t)=>s+(by?.get(t)??0),0);});
 return {positions:sheets.positions,playingTime};
}
