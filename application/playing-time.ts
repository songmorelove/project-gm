/**
 * Playing time: how the club has used the player this season, from the official match reports (13 Nov 2026, owner:
 * "มี เพลไทม์ … ด้วยครับผม"). Plain descriptions, not Football Manager's words (owner, 22:21: "ไม่ต้องยึดคำของ FM"; no
 * "สำรอง" — "บางคนก็ไม่ได้ลงเลย ใช้คำว่าสำรองโค้ชจะงงได้"). It describes what happened, not a role or a promise.
 * No imports, so the tests can load it on its own.
 *
 * n = the club's finished matches in the competitions counted (the squad table's league / all-competitions choice).
 * Below 3 matches, or with appearances or starts unknown, there is no label.
 * a = appearances, s = starts, sub = a − s.
 *   First-choice keeper — a goalkeeper (official position GK) with the most starts among the club's goalkeepers and at
 *     least half of n;
 *   Almost always starts — s ≥ 75% of n and minutes ≥ 65% of n × 90;
 *   Starts most matches — s ≥ 50% of n;
 *   Mostly comes on as a sub — sub ≥ 3, sub ≥ s and a ≥ 30% of n;
 *   Some matches — a ≥ 30% of n;
 *   Few minutes — a ≥ 1;
 *   Not played yet — a = 0.
 */
export type PlayingTime='first-choice-keeper'|'almost-every-match'|'most-matches'|'mostly-sub'|'some-matches'|'few-minutes'|'not-played';
export const PLAYING_TIME_LABEL:Record<PlayingTime,string>={
 'first-choice-keeper':'First-choice keeper','almost-every-match':'Almost always starts','most-matches':'Starts most matches',
 'mostly-sub':'Mostly comes on as a sub','some-matches':'Some matches','few-minutes':'Few minutes','not-played':'Not played yet'};
/** Most used first: the order the column sorts in. */
export const PLAYING_TIME_ORDER:readonly PlayingTime[]=['first-choice-keeper','almost-every-match','most-matches','mostly-sub','some-matches','few-minutes','not-played'];
export const MIN_CLUB_MATCHES=3;

type Stats={appearances:number|null;starts:number|null;minutes:number|null};
export type PlayingTimeRow={rowKey:string;position:string;stats:Stats};
export type PlayingTimeReading={label:PlayingTime;matches:number;appearances:number;starts:number;minutes:number|null};

/** `matchesOf(row)`: n for that row (the club's finished matches in the competitions counted for him), null when unknown. */
export function playingTimes(rows:PlayingTimeRow[],matchesOf:(row:PlayingTimeRow)=>number|null){
 const out=new Map<string,PlayingTimeReading>();
 const keepers=rows.filter(r=>r.position==='GK'&&r.stats.starts!==null);
 const topKeeper=Math.max(0,...keepers.map(r=>r.stats.starts!));
 for(const row of rows){
  const n=matchesOf(row),{appearances:a,starts:s,minutes:m}=row.stats;
  if(n===null||n<MIN_CLUB_MATCHES||a===null||s===null)continue;
  const sub=a-s;
  let label:PlayingTime;
  if(row.position==='GK'&&s>=n/2&&s===topKeeper)label='first-choice-keeper';
  else if(s>=0.75*n&&m!==null&&m>=0.65*n*90)label='almost-every-match';
  else if(s>=0.5*n)label='most-matches';
  else if(sub>=3&&sub>=s&&a>=0.3*n)label='mostly-sub';
  else if(a>=0.3*n)label='some-matches';
  else if(a>=1)label='few-minutes';
  else label='not-played';
  out.set(row.rowKey,{label,matches:n,appearances:a,starts:s,minutes:m});
 }
 return out;
}
