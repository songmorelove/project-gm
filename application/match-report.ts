import pilot from '../data-staging/thai-league-2/2026-27/match-29/report.json';
import officialLineups from '../data/public/thaileague-226-lineups.json';
import officialSeason from '../data/public/thaileague-226.json';
import match36 from '../data-staging/thai-league-2/2026-27/match-36/report.json';
import match35 from '../data-staging/thai-league-2/2026-27/round4-card-1/report.json';
import match33 from '../data-staging/thai-league-2/2026-27/round4-card-2/report.json';
import match34 from '../data-staging/thai-league-2/2026-27/round4-card-3/report.json';
import match32 from '../data-staging/thai-league-2/2026-27/round4-card-4/report.json';
import match31 from '../data-staging/thai-league-2/2026-27/round4-card-5/report.json';
import match30 from '../data-staging/thai-league-2/2026-27/round4-card-6/report.json';
import match28 from '../data-staging/thai-league-2/2026-27/round4-card-7/report.json';
import match26 from '../data-staging/thai-league-2/2026-27/round3-card-10/report.json';
import match25 from '../data-staging/thai-league-2/2026-27/round3-card-11/report.json';
import match22 from '../data-staging/thai-league-2/2026-27/round3-card-13/report.json';
import match23 from '../data-staging/thai-league-2/2026-27/round3-card-14/report.json';
import match21 from '../data-staging/thai-league-2/2026-27/round3-card-15/report.json';
import match20 from '../data-staging/thai-league-2/2026-27/round3-card-16/report.json';
import match19 from '../data-staging/thai-league-2/2026-27/round3-card-17/report.json';
import match24 from '../data-staging/thai-league-2/2026-27/round3-card-12/report.json';

import match18 from '../data-staging/thai-league-2/2026-27/round2-card-18/report.json';
import match17 from '../data-staging/thai-league-2/2026-27/round2-card-19/report.json';
import match15 from '../data-staging/thai-league-2/2026-27/round2-card-20/report.json';
import match16 from '../data-staging/thai-league-2/2026-27/round2-card-21/report.json';
import match14 from '../data-staging/thai-league-2/2026-27/round2-card-22/report.json';
import match13 from '../data-staging/thai-league-2/2026-27/round2-card-23/report.json';
import match12 from '../data-staging/thai-league-2/2026-27/round2-card-24/report.json';
import match11 from '../data-staging/thai-league-2/2026-27/round2-card-25/report.json';
import match10 from '../data-staging/thai-league-2/2026-27/round2-card-26/report.json';
import match9 from '../data-staging/thai-league-2/2026-27/round1-card-27/report.json';
import match8 from '../data-staging/thai-league-2/2026-27/round1-card-28/report.json';
import match6 from '../data-staging/thai-league-2/2026-27/round1-card-29/report.json';
import match7 from '../data-staging/thai-league-2/2026-27/round1-card-30/report.json';
import match5 from '../data-staging/thai-league-2/2026-27/round1-card-31/report.json';
import match4 from '../data-staging/thai-league-2/2026-27/round1-card-32/report.json';
import match3 from '../data-staging/thai-league-2/2026-27/round1-card-33/report.json';
import match2 from '../data-staging/thai-league-2/2026-27/round1-card-34/report.json';
import match1 from '../data-staging/thai-league-2/2026-27/round1-card-35/report.json';

export type MatchReport = {
 season:string; tournament:number; sourceMatchNumber:number; providerMatchId?:number;
 date:string; kickoff:string|null; venue:string|null; home:string; away:string;
 homeScore:number; awayScore:number; attendance:number|null; referee:string|null;
 formation:null; statistics:null;
 lineups:Record<'home'|'away',Array<{number:number; name:string; position:string|null; starter:boolean; captain:boolean; nameTh?:string|null; providerPersonId?:number}>>;
 events:Array<{minute:number|string; side:string; type:string; player:number; out?:number}>;
 /** false = line-up from the official starting list; goals/cards/substitutions not processed yet. */
 eventsAvailable?:boolean;
};
// Only reports approved for publication belong here; staging alone is not approval.
const publishedReports:MatchReport[]=[match18,match17,match15,match16,match14,match13,match12,match11,match10,match9,match8,match6,match7,match5,match4,match3,match2,match1,match19,match20,match21,match22,match23,match24,match25,match26,match28,pilot,match30,match31,match32,match33,match34,match35,match36];
// Newer matches and other competitions: line-ups (and events, when they reconcile) read from official
// PDFs by scripts/tl-sync, added only where no reviewed report exists for the same match.
const sameMatch=(a:MatchReport,b:MatchReport)=>a.date===b.date&&a.home===b.home&&a.away===b.away&&a.homeScore===b.homeScore&&a.awayScore===b.awayScore;
// Starting lists print names in capitals. Link each player to the official squad entry with the
// same club and shirt number *and* a shared name word, then show the squad's display and Thai names.
// No link → the printed name stays as it is.
export type SquadEntry={providerPersonId:number|null;team:string|null;shirtNumber:number|null;name:string;nameTh:string|null;shirtName?:string|null};
const words=(n:string)=>new Set(n.toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
/** A printed name with no Latin word (11 Nov 2026: 22 players, e.g. Yala City's goalkeeper printed as "◌ิ" — the same
 *  stray mark starts his registered name — or a name printed in Thai): same club and shirt number, and either a Thai
 *  word in common with the registration, or — when nothing readable was printed — the one registered player with that
 *  number. */
function unreadable(p:{number:number;name:string},squad:readonly SquadEntry[]):SquadEntry|undefined{
 const same=squad.filter(s=>s.shirtNumber===p.number);
 const raw=p.name.replace(/[\u0000-\u001F\u007F-\u009F\u25CC]/g,'').trim();
 if(/[\u0E01-\u0E2E]/.test(raw)){const mine=raw.split(/\s+/);return same.find(s=>{const known=new Set([...(s.nameTh??'').split(/\s+/),...s.name.split(/\s+/)]);return mine.some(w=>known.has(w));});}
 if(/[A-Za-z]/.test(raw))return undefined;
 return new Set(same.map(s=>s.providerPersonId??s.name)).size===1?same[0]:undefined;
}
function linker(squads:readonly SquadEntry[]){
 const byTeam=new Map<string,SquadEntry[]>();
 for(const p of squads){if(!p.team)continue;const key=p.team.toUpperCase();byTeam.set(key,[...(byTeam.get(key)??[]),p]);}
 return (report:MatchReport):MatchReport=>{
  const side=(team:string,list:MatchReport['lineups']['home'])=>list.map(p=>{
   const printed=words(p.name),squad=byTeam.get(team.toUpperCase())??[];
   const hit=squad.find(s=>s.shirtNumber===p.number&&[...words(s.name),...words(s.shirtName??'')].some(w=>printed.has(w)))
    ??(printed.size?undefined:unreadable(p,squad));
   return hit?{...p,name:hit.name,nameTh:hit.nameTh,...(hit.providerPersonId!==null?{providerPersonId:hit.providerPersonId}:{})}:p;
  });
  return {...report,lineups:{home:side(report.home,report.lineups.home),away:side(report.away,report.lineups.away)}};
 };
}
/** Reviewed reports plus the official line-up files of a season (one record per match). The reviewed reports' names are
 *  linked the same way (11 Nov 2026, testers: one player showed as "Suwit" in early-season matches and "สุวิทย์" in
 *  later ones — the reviewed September reports kept the printed capitals and no Thai name). */
export function buildArchive(lineupFiles:readonly Record<string,unknown>[],squads:readonly SquadEntry[]):MatchReport[]{
 const link=linker(squads),out=publishedReports.map(link);
 // Regional leagues (Thai League 3) reuse match numbers across groups: those matches keep their
 // official match id (the file key) so each one stays a separate, correctly linked report.
 const numberKey=(r:MatchReport)=>`${r.season}|${r.tournament}|${r.sourceMatchNumber}`;
 const uses=new Map<string,number>();
 for(const file of lineupFiles)for(const lineup of Object.values(file as Record<string,MatchReport>))uses.set(numberKey(lineup),(uses.get(numberKey(lineup))??0)+1);
 for(const file of lineupFiles)for(const [id,value] of Object.entries(file as Record<string,MatchReport>)){
  const shared=(uses.get(numberKey(value))??0)>1&&/^\d+$/.test(id);
  const lineup:MatchReport=shared?{...value,providerMatchId:Number(id)}:value;
  const clash=out.some(r=>sameMatch(r,lineup)||(!shared&&r.season===lineup.season&&r.tournament===lineup.tournament&&r.sourceMatchNumber===lineup.sourceMatchNumber));
  if(!clash){out.push(link(lineup));continue;}
  // A reviewed report of the same match keeps its own data but takes the head coaches the official sheet names
  // (13 Nov 2026: Pattaya's "first change under the current coach" counted four reviewed reports that named nobody).
  const coaches=(lineup as MatchReport&{headCoaches?:unknown}).headCoaches;
  const i=out.findIndex(r=>sameMatch(r,lineup));
  if(coaches&&i>=0&&!(out[i] as MatchReport&{headCoaches?:unknown}).headCoaches)out[i]={...out[i],headCoaches:coaches} as MatchReport;
 }
 return out;
}
const bundledSquads=Object.values((officialSeason as unknown as {squads:Record<string,SquadEntry[]>}).squads).flat();
let archive:MatchReport[]=buildArchive([officialLineups as unknown as Record<string,unknown>],bundledSquads);
export const reviewedReportCount=publishedReports.length;
/** Live binding: replaced when the season's data loads (see app/football-data.tsx). */
export let archivedMatchReports:readonly MatchReport[]=archive;
export function setArchive(reports:MatchReport[]){archive=reports;archivedMatchReports=reports;}
// Same as referenceOf in match-report-read.mjs (kept local so this module only imports JSON).
const referenceOf=(r:MatchReport)=>JSON.stringify(r.providerMatchId?['thaileague',r.season,r.tournament,r.sourceMatchNumber,r.providerMatchId]:['thaileague',r.season,r.tournament,r.sourceMatchNumber]);
export function getArchivedReportByReference(reference:string):MatchReport|null {
 return archive.find(r=>referenceOf(r)===reference)??null;
}
export function getMatchReport(game:{date:string;home:string;away:string;homeScore:number|null;awayScore:number|null}, season='2026/27'):MatchReport|null {
 return archive.find(r=>season===r.season && game.date===r.date && game.home===r.home && game.away===r.away && game.homeScore===r.homeScore && game.awayScore===r.awayScore)??null;
}

type ReportEvent = MatchReport['events'][number];
export function isScoringEvent(event:ReportEvent):boolean {
 return ['goal','penalty_goal','own_goal'].includes(event.type);
}
// Keep the player's original team in the event; only score credit changes for an own goal.
export function scoringSide(event:ReportEvent):'home'|'away'|null {
 if (!isScoringEvent(event) || !['home','away'].includes(event.side)) return null;
 return event.type==='own_goal' ? (event.side==='home'?'away':'home') : event.side as 'home'|'away';
}
export function matchEventLabel(type:string):string {
 return ({goal:'Goal',penalty_goal:'Penalty goal',own_goal:'Own goal',yellow:'Yellow card',
  second_yellow:'Second yellow · Sent off',red_card:'Red card',substitution:'Substitution'} as Record<string,string>)[type]??'Event';
}
