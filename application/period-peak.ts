/**
 * When a team scores or concedes "most" (12 Nov 2026, testers across three rounds: the opposition summary said "most
 * scored 3 each in 16–30′, 31–45+′" while the Goals tab, on the same goals, said "no period stands out yet"). One rule
 * for every page: a period is named only with 6+ goals in all and 3+ in it; one leader is named; two level leaders
 * are named together; three or more level leaders are a spread, not a pattern.
 */
export const PEAK_MIN_GOALS=6,PEAK_MIN_IN_PERIOD=3;
export type PeriodPeak={kind:'one'|'tie'|'spread'|'few';/** Goals in the leading period(s). */n:number;/** Index of each leading period. */at:number[];total:number};
export function periodPeak(values:readonly number[]):PeriodPeak{
 const total=values.reduce((a,b)=>a+b,0),n=values.length?Math.max(...values):0;
 const at=values.map((x,i)=>x===n?i:-1).filter(i=>i>=0);
 if(total<PEAK_MIN_GOALS||n<PEAK_MIN_IN_PERIOD)return {kind:'few',n,at,total};
 return {kind:at.length===1?'one':at.length===2?'tie':'spread',n,at,total};
}
