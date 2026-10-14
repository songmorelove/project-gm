import {isFixtureResult,isFixtureUpcoming,compareFixtureDates} from './matchday-fixture-state.mjs';
export type TeamMatch = {
  round:number|string; /** Official competition id (league or cup). */ tournament?:number; date:string|null; kickoffAsDisplayed:string; home:string; away:string;
  homeScore:number|null; awayScore:number|null; venue:string|null;
  fixtureKey?:string; sourceReference?:string|null; reportRevision?:number|null;
  eventStatus?:'SCHEDULED'|'FINISHED'|'POSTPONED'|'CANCELLED'|'ABANDONED';
};
export const isResult = (m:TeamMatch) => isFixtureResult(m);
export const matchKey = (m:TeamMatch) => m.fixtureKey??[m.date,m.round,m.home,m.away].join('|');
export function teamOverview(name:string, standings:readonly (readonly (string|number|null)[])[], matches:TeamMatch[], asOf:string) {
  const row=standings.find(r=>r[1]===name);
  if(!row) return null;
  const fixtures=matches.filter(m=>m.home===name||m.away===name)
    .sort(compareFixtureDates);
  return {name,row,fixtures,results:fixtures.filter(isResult).reverse(),
    upcoming:fixtures.filter(m=>isFixtureUpcoming(m,asOf)&&m.date!==null&&m.date>=asOf)};
}
export function teamScore(m:TeamMatch,name:string) {
  if(!isResult(m)) return null;
  const home=m.home===name;
  const scored=(home?m.homeScore:m.awayScore)!;
  const conceded=(home?m.awayScore:m.homeScore)!;
  return {scored,conceded,result:scored>conceded?'W':scored<conceded?'L':'D'};
}
