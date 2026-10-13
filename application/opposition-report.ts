import {isFixtureResult, isFixtureUpcoming} from './matchday-fixture-state.mjs';
import type {TeamMatch} from './team-overview';

export type OppositionForm = {
  played:number; won:number; drawn:number; lost:number; scored:number; conceded:number;
};

export type OppositionReportInput = {
  mainClub:string;
  selectedOpponent?:string|null;
  /** The caller supplies the active season's current catalog, across competitions. */
  matches:readonly TeamMatch[];
  asOf:string;
  clubNames?:readonly string[];
  recentLimit?:number;
};

export type OppositionReport = {
  mainClub:string;
  mode:'next'|'explore';
  /** Always the main club's actual next fixture; never a manual matchup. */
  nextFixture:TeamMatch|null;
  nextOpponent:string|null;
  opponentName:string|null;
  opponentOptions:string[];
  selectionError:'own-club'|'unknown-opponent'|null;
  recentResults:TeamMatch[];
  latestResult:TeamMatch|null;
  form:OppositionForm;
};

function validDate(value:string|null):value is string {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time=Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;
}

const validName=(name:string)=>typeof name==='string'&&name.trim().length>0;
const involves=(match:TeamMatch,name:string)=>match.home===name||match.away===name;
const validTeams=(match:TeamMatch)=>validName(match.home)&&validName(match.away)&&match.home!==match.away;
const validScore=(value:number|null):value is number=>Number.isSafeInteger(value)&&value!==null&&value>=0;

/**
 * Read-only opponent preparation from the supplied catalog. Dates are calendar
 * dates, not inferred instants: same-day ties keep catalog order, including when
 * kickoff is unknown or its timezone is unverified. This is deterministic, but
 * does not assert which of two same-day matches starts first.
 */
export function buildOppositionReport({mainClub,selectedOpponent,matches,asOf,clubNames=[],recentLimit=5}:OppositionReportInput):OppositionReport {
  if(!validDate(asOf)) throw new RangeError('Opposition report requires a valid asOf date (YYYY-MM-DD).');

  const opponentOptions=[...new Set([...clubNames,...matches.flatMap(match=>[match.home,match.away])])]
    .filter(name=>validName(name)&&name!==mainClub)
    .sort((a,b)=>a.localeCompare(b,'en'));
  const dated=matches.map((match,index)=>({match,index})).filter(({match})=>validTeams(match)&&validDate(match.date));
  const nextFixture=dated.filter(({match})=>involves(match,mainClub)&&isFixtureUpcoming(match,asOf)&&match.date!>=asOf)
    .sort((a,b)=>a.match.date!.localeCompare(b.match.date!)||a.index-b.index)[0]?.match??null;
  const nextOpponent=nextFixture?(nextFixture.home===mainClub?nextFixture.away:nextFixture.home):null;
  const mode=selectedOpponent===null||selectedOpponent===undefined?'next':'explore';
  const selectionError=mode==='next'?null:selectedOpponent===mainClub?'own-club':
    opponentOptions.includes(selectedOpponent!)?null:'unknown-opponent';
  const opponentName=mode==='next'?nextOpponent:selectionError?null:selectedOpponent!;
  const completed=opponentName?dated.filter(({match})=>involves(match,opponentName)&&match.date!<=asOf&&
    isFixtureResult(match)&&validScore(match.homeScore)&&validScore(match.awayScore))
    .sort((a,b)=>b.match.date!.localeCompare(a.match.date!)||a.index-b.index).map(({match})=>match):[];
  const limit=Number.isFinite(recentLimit)?Math.max(0,Math.floor(recentLimit)):5;
  const recentResults=completed.slice(0,limit);
  const form:OppositionForm={played:recentResults.length,won:0,drawn:0,lost:0,scored:0,conceded:0};
  for(const match of recentResults){
    const home=match.home===opponentName;
    const scored=(home?match.homeScore:match.awayScore)!;
    const conceded=(home?match.awayScore:match.homeScore)!;
    form.scored+=scored;
    form.conceded+=conceded;
    if(scored>conceded) form.won++;
    else if(scored<conceded) form.lost++;
    else form.drawn++;
  }

  return {mainClub,mode,nextFixture,nextOpponent,opponentName,opponentOptions,selectionError,
    recentResults,latestResult:completed[0]??null,form};
}
