// Shared by calendar, fixture list, selected detail and team fixtures.
export const isFixtureResult=m=>(!m.eventStatus||m.eventStatus==='FINISHED')&&m.homeScore!==null&&m.awayScore!==null;
export const isFixtureUpcoming=m=>m.eventStatus?m.eventStatus==='SCHEDULED':!isFixtureResult(m);
export const fixtureStatusLabel=m=>({FINISHED:'Result',SCHEDULED:'Upcoming',POSTPONED:'Postponed',CANCELLED:'Cancelled',ABANDONED:'Abandoned'}[m.eventStatus]??(isFixtureResult(m)?'Result':'Upcoming'));
export const fixtureScoreLabel=m=>isFixtureResult(m)?`${m.homeScore} – ${m.awayScore}`:isFixtureUpcoming(m)?m.kickoffAsDisplayed:fixtureStatusLabel(m);
export const compareFixtureDates=(a,b)=>(a.date??'9999-12-31').localeCompare(b.date??'9999-12-31')||a.kickoffAsDisplayed.localeCompare(b.kickoffAsDisplayed);
/** @param {string|null} date @param {Intl.DateTimeFormatOptions} [options] */
export function fixtureDateLabel(date,options={day:'numeric',month:'short'}){
 return date?new Intl.DateTimeFormat('en-GB',{...options,timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')):'Date to be confirmed';
}
