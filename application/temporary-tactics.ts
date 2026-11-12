import {referenceOf} from './match-report-read.mjs';
import type {SquadPlayer,Tactic,TacticPlacements} from './contracts';
import type {MatchReport} from './match-report';
import {validReportShape} from './match-report-read.mjs';
import {defaultPhaseFormations,formationNames,formations,tacticalPhases} from './tactic-shapes';
import {placeStarters} from './formation-slots';
import type {FormationName} from './contracts';

/** The line-up graphic of the match's official highlight (data/formations): shape and lines, keeper outward, left to right. */
export type DrawnFormation={formation:string;drawn?:string;lines:readonly (readonly (number|null)[])[]};
/** A formation's slots in rows from the keeper outward, each row left to right (the template's heights separate rows). */
function slotRows(name:FormationName){
  const sizes=[1,...name.split('-').map(Number)],slots=[...formations[name]].sort((a,b)=>b.y-a.y),rows=[];let i=0;
  for(const n of sizes){rows.push(slots.slice(i,i+n).sort((a,b)=>a.x-b.x));i+=n;}
  return rows;
}

export type TemporaryTacticsUnavailableReason =
  | 'wrong-club' | 'wrong-season' | 'invalid-report' | 'invalid-lineup'
  | 'duplicate-player' | 'incomplete-starting-xi';

export type TemporaryTacticsSeed = {
  status:'available';
  club:string;
  season:string;
  side:'home'|'away';
  squad:SquadPlayer[];
  tactic:Tactic;
  matchLabel:string;
  matchReference:string;
  benchLimit:number;
  formationBasis:'experimental';
  /** Where the starting shape came from: the match's line-up graphic (as match day mode shows it) or the default. */
  formationSource:'graphic'|'default';
  source:{
    dataCategory:'PublicFact';
    kind:'match-lineup';
    reference:string;
    side:'home'|'away';
    date:string;
    home:string;
    away:string;
  };
};
export type TemporaryTacticsResult = TemporaryTacticsSeed | {
  status:'unavailable';reason:TemporaryTacticsUnavailableReason;
};

type Participant=MatchReport['lineups']['home'][number];
const text=(value:unknown):value is string=>typeof value==='string'&&value.trim().length>0;
const unavailable=(reason:TemporaryTacticsUnavailableReason):TemporaryTacticsResult=>({status:'unavailable',reason});
const nameKey=(name:string)=>name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();

function validParticipant(value:unknown):value is Participant {
  if(!value||typeof value!=='object')return false;
  const player=value as Participant;
  return Number.isSafeInteger(player.number)&&player.number>0&&text(player.name)&&
    (player.position===null||text(player.position))&&typeof player.starter==='boolean'&&typeof player.captain==='boolean';
}

function observedPlayer(player:Participant,id:string):SquadPlayer {
  return {
    id,name:player.name,fullName:player.name,aliases:[],shirtNumber:player.number,
    positionCode:player.position,sourcePosition:player.position??'Unknown',positionStatus:player.position===null?'Unknown':'Public',
    nationality:'Unknown',secondNationality:null,dateOfBirth:null,photoUrl:null,heightCm:null,preferredFoot:'Unknown',
    squadStatus:'Match selection',squadDataStatus:'Public',squadSourceName:'Thai League match report',squadSourceUrl:null,
    shirtNumberStatus:'Public',loanStatus:'Unknown',parentClub:null,registrationStatus:'Unknown',joinDate:null,contractEnd:null,
    contractStatus:'Unknown',contractDataStatus:'Unknown',contractSourceName:null,contractSourceUrl:null,lastUpdatedAt:'',
    salary:null,appearances:null,substituteAppearances:null,goals:null,assists:null,averageRating:null,recentForm:[],
  };
}

/**
 * Build an unsaved experiment from one evidenced match selection, never a club
 * roster or canonical identity merge. The caller chooses a completed catalogue
 * match and supplies its validated report; this function does not establish that
 * it is the latest match or fetch a newer report.
 */
export function buildTemporaryTacticsSeed({club,season,report,formation}:{club:string;season:string;report:MatchReport;formation?:DrawnFormation|null}):TemporaryTacticsResult {
  if(!report||typeof report!=='object')return unavailable('invalid-report');
  if(report.season!==season)return unavailable('wrong-season');
  if(!text(club)||(club!==report.home&&club!==report.away))return unavailable('wrong-club');
  if(report.home===report.away)return unavailable('invalid-report');
  const side=club===report.home?'home':'away';
  const participants=report.lineups?.[side];
  if(!Array.isArray(participants)||participants.length>50||!Array.from(participants).every(validParticipant))return unavailable('invalid-lineup');
  // Repeated numbers, or indistinguishable display names with different numbers,
  // cannot establish distinct participants. Reject ambiguity; never merge it.
  if(new Set(participants.map(player=>player.number)).size!==participants.length||
    new Set(participants.map(player=>nameKey(player.name))).size!==participants.length)return unavailable('duplicate-player');
  const starters=participants.filter(player=>player.starter),bench=participants.filter(player=>!player.starter);
  if(starters.length!==11)return unavailable('incomplete-starting-xi');
  const opponents=report.lineups[side==='home'?'away':'home'];
  if(!Array.isArray(opponents)||!Array.from(opponents).every(validParticipant))return unavailable('invalid-report');
  const matchReference=referenceOf(report);
  if(!validReportShape(report,matchReference))return unavailable('invalid-report');

  // The name is part of the observation, not a matching key into another report
  // or the registered roster. A correction to that name creates a new draft ID.
  const playerId=(player:Participant)=>'temporary-match-player:'+encodeURIComponent(JSON.stringify([
    'thaileague',report.season,report.tournament,report.sourceMatchNumber,side,player.number,player.name,
  ]));
  const squad=participants.map(player=>observedPlayer(player,playerId(player)));
  // Broad recorded groups only improve the trial's initial order. Slot labels
  // such as LB/CB/ST are experimental placements, not new player-position facts.
  const groupOrder=['GK','DF','MF','FW'];
  const order=(player:Participant)=>{const rank=groupOrder.indexOf(player.position??'');return rank<0?groupOrder.length:rank;};
  const orderedStarters=starters.map((player,index)=>({player,index})).sort((a,b)=>order(a.player)-order(b.player)||a.index-b.index).map(row=>row.player);
  let baseFormation:FormationName='4-3-3';
  let places:Record<string,string>=Object.fromEntries(formations[baseFormation].map((slot,index)=>[slot.id,playerId(orderedStarters[index])]));
  let formationSource:'graphic'|'default'='default';
  // The match's line-up graphic, when read, places the XI as match day mode shows it (12 Nov 2026, tester: Line Up put
  // the latest XI in a default 4-3-3 — the top scorer as a holding midfielder — while match day showed 4-3-1-2). The
  // shape as drawn wins over its label; it is used only when every drawn line fits the shape and all eleven are placed.
  const shape=[formation?.drawn,formation?.formation].find((f):f is FormationName=>!!f&&(formationNames as string[]).includes(f));
  if(formation&&shape){
    const rows=slotRows(shape);
    if(formation.lines.length===rows.length&&formation.lines.every((line,i)=>line.length===rows[i].length)){
      const {lines,rest}=placeStarters(formation.lines,starters);
      if(!rest.length&&lines.every(line=>line.every(Boolean))){
        baseFormation=shape;formationSource='graphic';
        places=Object.fromEntries(rows.flatMap((row,i)=>row.map((slot,j)=>[slot.id,playerId(lines[i][j]!.player)])));
      }
    }
  }
  const tactic:Tactic={
    // Every phase starts from the same shape, as the default does (4-3-3 in each).
    version:1,name:'Temporary practice',baseFormation,phaseFormations:Object.fromEntries(Object.keys(defaultPhaseFormations).map(phase=>[phase,baseFormation])) as Tactic['phaseFormations'],
    placements:Object.fromEntries(tacticalPhases.map(phase=>[phase.id,{...places}])) as TacticPlacements,
    xiPlayerIds:starters.map(playerId),benchPlayerIds:bench.map(playerId),lastEdited:'',
  };
  return {
    status:'available',club,season,side,squad,tactic,matchReference,
    matchLabel:`${report.date} · ${report.home} ${report.homeScore}–${report.awayScore} ${report.away}`,
    // Nine is the editor's existing default, not a football eligibility rule.
    // Reports may contain more; every recorded substitute remains selected.
    benchLimit:Math.max(9,bench.length),formationBasis:'experimental',formationSource,
    source:{dataCategory:'PublicFact',kind:'match-lineup',reference:matchReference,side,date:report.date,home:report.home,away:report.away},
  };
}
