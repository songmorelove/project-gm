import {displayLocale} from './display-locale.mjs';
// Shared by calendar, fixture list, selected detail and team fixtures.
export const isFixtureResult=m=>(!m.eventStatus||m.eventStatus==='FINISHED')&&m.homeScore!==null&&m.awayScore!==null;
/** Today's calendar date in Thailand (fixtures are dated in local time). */
export const bangkokToday=(now=Date.now())=>new Date(now+7*3600_000).toISOString().slice(0,10);
/** Played date has passed but no official score yet: never shown as upcoming. */
const day=today=>typeof today==='string'?today:bangkokToday(); // tolerate Array#filter's index argument
export const isResultPending=(m,today)=>!isFixtureResult(m)&&(!m.eventStatus||m.eventStatus==='SCHEDULED')&&typeof m.date==='string'&&m.date<day(today);
export const isFixtureUpcoming=(m,today)=>!isResultPending(m,today)&&(m.eventStatus?m.eventStatus==='SCHEDULED':!isFixtureResult(m));
export const fixtureStatusLabel=(m,today)=>isResultPending(m,today)?'Result pending':({FINISHED:'Result',SCHEDULED:'Upcoming',POSTPONED:'Postponed',CANCELLED:'Cancelled',ABANDONED:'Abandoned'}[m.eventStatus]??(isFixtureResult(m)?'Result':'Upcoming'));
export const fixtureScoreLabel=m=>isFixtureResult(m)?`${m.homeScore} – ${m.awayScore}`:isFixtureUpcoming(m)?m.kickoffAsDisplayed:fixtureStatusLabel(m);
export const compareFixtureDates=(a,b)=>(a.date??'9999-12-31').localeCompare(b.date??'9999-12-31')||a.kickoffAsDisplayed.localeCompare(b.kickoffAsDisplayed);
/** @param {string|null} date @param {Intl.DateTimeFormatOptions} [options] */
export function fixtureDateLabel(date,options={day:'numeric',month:'short'}){
 return date?new Intl.DateTimeFormat(displayLocale(),{...options,timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')):'Date to be confirmed';
}
