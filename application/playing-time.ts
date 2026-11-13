/**
 * Playing time, in the words Football Manager uses for a squad (13 Nov 2026, owner: "มี เพลไทม์ … ด้วยครับผม", with an
 * FM screenshot: First-Choice Goalkeeper, Important Player, Regular Starter, Impact Sub, Squad Player, Backup,
 * Emergency Backup). Here it describes how the club has actually used the player this season, from the official match
 * reports — not a promise or a contract term. No imports, so the tests can load it on its own.
 *
 * n = the club's finished matches in the competitions counted (the squad table's league / all-competitions choice).
 * Below 3 matches, or with appearances or starts unknown, there is no label.
 * Goalkeepers (official position GK):
 *   First-Choice Goalkeeper — the most starts among the club's goalkeepers and at least half of n;
 *   Backup — any other goalkeeper who has played, or was named on at least half of the team sheets;
 *   Emergency Backup — the rest.
 * Outfield players (a = appearances, s = starts, sub = a − s):
 *   Important Player — s ≥ 75% of n and minutes ≥ 65% of n × 90;
 *   Regular Starter — s ≥ 50% of n;
 *   Impact Sub — sub ≥ 3, sub ≥ s and a ≥ 30% of n;
 *   Squad Player — a ≥ 30% of n;
 *   Fringe Player — a ≥ 1, or has not played but was named on at least 30% of the team sheets;
 *   Emergency Backup — the rest.
 */
export type PlayingTime='first-choice-goalkeeper'|'backup'|'emergency-backup'|'important-player'|'regular-starter'|'impact-sub'|'squad-player'|'fringe-player';
export const PLAYING_TIME_LABEL:Record<PlayingTime,string>={
 'first-choice-goalkeeper':'First-Choice Goalkeeper','backup':'Backup','emergency-backup':'Emergency Backup',
 'important-player':'Important Player','regular-starter':'Regular Starter','impact-sub':'Impact Sub','squad-player':'Squad Player','fringe-player':'Fringe Player'};
/** Most used first: the order the column sorts in. */
export const PLAYING_TIME_ORDER:readonly PlayingTime[]=['first-choice-goalkeeper','important-player','regular-starter','impact-sub','squad-player','backup','fringe-player','emergency-backup'];
export const MIN_CLUB_MATCHES=3;

type Stats={appearances:number|null;starts:number|null;minutes:number|null};
export type PlayingTimeRow={rowKey:string;position:string;stats:Stats};
export type PlayingTimeReading={label:PlayingTime;matches:number;appearances:number;starts:number;minutes:number|null;named:number|null};

/**
 * `matchesOf(row)`: n for that row (the club's finished matches in the competitions counted for him), null when unknown.
 * `namedOf(row)`: team sheets he was named on in those competitions, null when the sheets are not known.
 */
export function playingTimes(rows:PlayingTimeRow[],matchesOf:(row:PlayingTimeRow)=>number|null,namedOf:(row:PlayingTimeRow)=>number|null=()=>null){
 const out=new Map<string,PlayingTimeReading>();
 const keepers=rows.filter(r=>r.position==='GK'&&r.stats.starts!==null);
 const topKeeper=Math.max(0,...keepers.map(r=>r.stats.starts!));
 for(const row of rows){
  const n=matchesOf(row),{appearances:a,starts:s,minutes:m}=row.stats;
  if(n===null||n<MIN_CLUB_MATCHES||a===null||s===null)continue;
  const named=namedOf(row);
  let label:PlayingTime;
  if(row.position==='GK'){
   if(s>=n/2&&s===topKeeper)label='first-choice-goalkeeper';
   else if(a>=1||(named??0)>=n/2)label='backup';
   else label='emergency-backup';
  }else{
   const sub=a-s;
   if(s>=0.75*n&&m!==null&&m>=0.65*n*90)label='important-player';
   else if(s>=0.5*n)label='regular-starter';
   else if(sub>=3&&sub>=s&&a>=0.3*n)label='impact-sub';
   else if(a>=0.3*n)label='squad-player';
   else if(a>=1||(named??0)>=0.3*n)label='fringe-player';
   else label='emergency-backup';
  }
  out.set(row.rowKey,{label,matches:n,appearances:a,starts:s,minutes:m,named});
 }
 return out;
}
