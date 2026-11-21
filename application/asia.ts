/**
 * Thai clubs in Asia (owner, 22 Nov 2026: "เพิ่ม รายการ asia ที่ทีมไทยไปแข่ง … พวก acl"): the shapes of the published file
 * (scripts/asia-sync: ACL Elite and ACL Two from the AFC, the Shopee Cup from the AFF) and pure helpers for the page.
 * Nothing is computed that the sources do not give: tables are the sources' own, results are the sources' scores.
 */
export type AsiaTeam={id:string|null;name:string;country:string|null;/** Our Thai League club name, for Thai clubs. */club:string|null};
export type AsiaGoal={minute:string|null;player:string|null;side:'home'|'away';ownGoal:boolean;penalty:boolean};
export type AsiaMatch={id:string;competition:string;stage:string|null;group:string|null;leg?:string|null;date:string|null;time:string|null;venue:string|null;
 home:AsiaTeam;away:AsiaTeam;status:string;score:[number,number]|null;extraTime:[number,number]|null;penalties:[number,number]|null;aggregate?:[number,number]|null;
 goals:AsiaGoal[];redCards:{minute:string|null;player:string|null;side:'home'|'away'}[]};
export type AsiaRow={rank:number;team:AsiaTeam;played:number;won:number;drawn:number;lost:number;goalsFor:number;goalsAgainst:number;points:number};
export type AsiaTable={stage:string|null;group:string|null;rows:AsiaRow[]};
export type AsiaCompetition={id:string;name:string;short:string;organiser:'AFC'|'AFF'|string;page:string;thaiClubs:string[];tables:AsiaTable[];matches:AsiaMatch[];stale?:boolean};
export type AsiaData={generatedAt:string;season:string;competitions:AsiaCompetition[]};

export const isPlayed=(m:AsiaMatch)=>m.status==='played'&&!!m.score;
export const isThaiMatch=(m:AsiaMatch)=>!!(m.home.club||m.away.club);
export const sideOfClub=(m:AsiaMatch,club:string):'home'|'away'|null=>m.home.club===club?'home':m.away.club===club?'away':null;

/** The final score: after extra time when there was some (the 90-minute score is kept for the line under it). */
export function finalScore(m:AsiaMatch):[number,number]|null{return isPlayed(m)?m.extraTime??m.score:null}

/** W, D or L for a club: the score, then a shoot-out. */
export function outcome(m:AsiaMatch,club:string):'W'|'D'|'L'|null{
 const side=sideOfClub(m,club),s=finalScore(m);if(!side||!s)return null;
 const [a,b]=side==='home'?s:[s[1],s[0]];if(a!==b)return a>b?'W':'L';
 if(m.penalties){const [p,q]=side==='home'?m.penalties:[m.penalties[1],m.penalties[0]];if(p!==q)return p>q?'W':'L'}
 return 'D';
}

const key=(m:AsiaMatch)=>`${m.date??'9999-99-99'} ${m.time??'99:99'}`;
export const byKickoff=(a:AsiaMatch,b:AsiaMatch)=>key(a).localeCompare(key(b))||a.id.localeCompare(b.id);

/** Every Thai club in the file, in a fixed order (by name), with its competitions. */
export function thaiClubs(d:AsiaData):{club:string;competitions:AsiaCompetition[]}[]{
 const names=[...new Set(d.competitions.flatMap(c=>c.thaiClubs))].sort();
 return names.map(club=>({club,competitions:d.competitions.filter(c=>c.thaiClubs.includes(club))}));
}

/** A club's matches across the competitions, oldest first. */
export function clubMatches(d:AsiaData,club:string):AsiaMatch[]{
 return d.competitions.flatMap(c=>c.matches.filter(m=>sideOfClub(m,club))).sort(byKickoff);
}

/** Matches not played yet whose day is today or later (Bangkok), soonest first. */
export function upcoming(matches:AsiaMatch[],today:string):AsiaMatch[]{
 return matches.filter(m=>!isPlayed(m)&&(m.date??'')>=today).sort(byKickoff);
}
/** Played matches, latest first. */
export function results(matches:AsiaMatch[]):AsiaMatch[]{return matches.filter(isPlayed).sort(byKickoff).reverse()}

/** A club's row and its table in a competition (the source's own table). */
export function clubRow(c:AsiaCompetition,club:string):{table:AsiaTable;row:AsiaRow}|null{
 for(const table of c.tables){const row=table.rows.find(r=>r.team.club===club);if(row)return {table,row}}
 return null;
}

/** The newest date with a played match (for "last matchday"), and the competition's span of dates. */
export function dateSpan(matches:AsiaMatch[]):{first:string|null;last:string|null}{
 const ds=matches.map(m=>m.date).filter((x):x is string=>!!x).sort();return {first:ds[0]??null,last:ds.at(-1)??null};
}
