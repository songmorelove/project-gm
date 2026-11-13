/**
 * Playing time: how much the club has used the player this season, from the official match reports (13 Nov 2026, owner:
 * "มี เพลไทม์ … ด้วยครับผม"). Plain descriptions, not Football Manager's words (owner, 22:21: "ไม่ต้องยึดคำของ FM"; no
 * "สำรอง" — "บางคนก็ไม่ได้ลงเลย ใช้คำว่าสำรองโค้ชจะงงได้"). It describes what happened, not a role or a promise.
 * No imports, so the tests can load it on its own.
 *
 * Owner, 23:34: "ยังไม่สอดคล้องครับผม" — labels built from starts, appearances and minutes together disagreed with the
 * table (4 starts + 4 sub appearances, 344′ read "mostly comes on as a sub" while 4 starts + 1, 369′ read "some
 * matches"; 33′ read "sub" next to 35′ "few"; 172 such pairs across the 103 clubs). He then chose the labels มือหนึ่ง ·
 * ตัวจริงเกือบทุกนัด · ตัวจริงเป็นส่วนใหญ่ · ได้ลงบางนัด · ได้ลงน้อย (the sub label is gone). So every label follows one
 * number: the player's share of the club's minutes — the minutes bar in the squad table — and sorting by minutes never
 * puts a lower label above a higher one.
 *
 * n = the club's finished matches in the competitions counted (the squad table's league / all-competitions choice).
 * Below 3 matches, or with appearances or minutes unknown, there is no label.
 * share = minutes ÷ (n × 90).
 *   First-choice keeper — a goalkeeper (official position GK) with the most minutes among the club's goalkeepers and a
 *     share of at least 50%;
 *   Almost always starts — share ≥ 75%;
 *   Starts most matches — share ≥ 50%;
 *   Some matches — share ≥ 25%;
 *   Few minutes — has played;
 *   Not played yet — no appearance.
 */
export type PlayingTime='first-choice-keeper'|'almost-every-match'|'most-matches'|'some-matches'|'few-minutes'|'not-played';
export const PLAYING_TIME_LABEL:Record<PlayingTime,string>={
 'first-choice-keeper':'First-choice keeper','almost-every-match':'Almost always starts','most-matches':'Starts most matches',
 'some-matches':'Some matches','few-minutes':'Few minutes','not-played':'Not played yet'};
/** Most used first: the order the column sorts in (the order the rules are applied). */
export const PLAYING_TIME_ORDER:readonly PlayingTime[]=['first-choice-keeper','almost-every-match','most-matches','some-matches','few-minutes','not-played'];
export const MIN_CLUB_MATCHES=3;
/** Share of the club's minutes each label needs (first-choice keeper uses `most-matches`). */
export const PLAYING_TIME_SHARE={'almost-every-match':0.75,'most-matches':0.5,'some-matches':0.25} as const;

type Stats={appearances:number|null;starts:number|null;minutes:number|null};
export type PlayingTimeRow={rowKey:string;position:string;stats:Stats};
export type PlayingTimeReading={label:PlayingTime;matches:number;appearances:number;starts:number|null;minutes:number|null};

/** `matchesOf(row)`: n for that row (the club's finished matches in the competitions counted for him), null when unknown. */
export function playingTimes(rows:PlayingTimeRow[],matchesOf:(row:PlayingTimeRow)=>number|null){
 const out=new Map<string,PlayingTimeReading>();
 const topKeeper=Math.max(0,...rows.filter(r=>r.position==='GK'&&r.stats.minutes!==null).map(r=>r.stats.minutes!));
 for(const row of rows){
  const n=matchesOf(row),{appearances:a,starts:s,minutes:m}=row.stats;
  if(n===null||n<MIN_CLUB_MATCHES||a===null)continue;
  let label:PlayingTime;
  if(a===0)label='not-played';
  else if(m===null)continue;
  else{
   const share=m/(n*90);
   if(row.position==='GK'&&share>=PLAYING_TIME_SHARE['most-matches']&&m===topKeeper)label='first-choice-keeper';
   else if(share>=PLAYING_TIME_SHARE['almost-every-match'])label='almost-every-match';
   else if(share>=PLAYING_TIME_SHARE['most-matches'])label='most-matches';
   else if(share>=PLAYING_TIME_SHARE['some-matches'])label='some-matches';
   else label='few-minutes';
  }
  out.set(row.rowKey,{label,matches:n,appearances:a,starts:s,minutes:m});
 }
 return out;
}
