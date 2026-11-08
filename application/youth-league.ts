/**
 * The U-21 Youngster League (owner, 7 Nov 2026: "จัดเลยครับผม U-21"), kept apart from the senior data.
 *
 * Its clubs carry the senior clubs' names ("Buriram United"), so it never joins the season data the senior pages
 * read (application/football-store.ts): a club's results, form, squad and coach stay senior. It is loaded on its own,
 * only by the views that show it (League & Stats › U-21, player profiles, Player search).
 *
 * 2026/27 format, as published: two groups of eight; each club plays its own group home and away and the other
 * group once (22 matches); a win is 3 points, a draw goes to penalties (winner 2, loser 1); then the clubs placed
 * the same in each group meet (1st v 1st for the title, and so on).
 */
import {withHonestAssists,type PublicDataset,type PublicMatch,type PublicPlayer,type StandingsRow} from './public-dataset';

export type YouthIndexEntry={id:number;seasonLabel:string|null;kind:string;file:string;lineupsFile:string|null};

const fetchJson=async<T,>(file:string):Promise<T>=>{
 for(let attempt=0;;attempt++){
  try{let res=await fetch(`/data/${encodeURIComponent(file)}`).catch(()=>null);
   if(!res?.ok||!(res.headers.get('content-type')??'').includes('json'))res=await fetch(`/api/public-data?file=${encodeURIComponent(file)}`);
   if(!res.ok)throw new Error(file);return await res.json() as T;}
  catch(error){if(attempt>=2)throw error;await new Promise(r=>setTimeout(r,700*(attempt+1)));}
 }
};

const loaded=new Map<string,Promise<PublicDataset|null>>();
/** The season's U-21 league, or null when the season has none. One download per season per tab. */
export function loadYouthLeague(seasonLabel:string):Promise<PublicDataset|null>{
 let p=loaded.get(seasonLabel);
 if(!p){
  p=fetchJson<{datasets:YouthIndexEntry[]}>('index.json').then(async index=>{
   const entry=index.datasets.find(d=>d.kind==='U21'&&d.seasonLabel===seasonLabel);
   return entry?withHonestAssists(await fetchJson<PublicDataset>(entry.file)):null;
  });
  loaded.set(seasonLabel,p);
  p.catch(()=>loaded.delete(seasonLabel));
 }
 return p;
}
/** For tests and server code that already holds the file. */
export function setYouthLeague(seasonLabel:string,d:PublicDataset|null){loaded.set(seasonLabel,Promise.resolve(d));}

export const isYouthLeague=(d:PublicDataset|null|undefined)=>d?.competition?.kind==='U21'||/\bU-?21\b|YOUNGSTER/i.test(d?.competition?.name??'');

const isCross=(g:string|null|undefined)=>/CROSS/i.test(g??'');
/** Group tables as published (GROUP A, GROUP B: the matches inside the group). The official data keeps the
 *  cross-group matches in a table of their own (youthCrossTable). */
export function youthGroups(d:PublicDataset,cross=false):{group:string;rows:StandingsRow[]}[]{
 const by=new Map<string,StandingsRow[]>();
 for(const s of d.standings){
  if(!s.team||!s.group||isCross(s.group)!==cross)continue;
  const rows=by.get(s.group)??[];
  rows.push([s.rank,s.team,s.played,s.won,s.drawn,s.lost,s.goalsFor,s.goalsAgainst,s.goalDifference,s.points,s.form.slice(0,5).reverse().join('')] as const);
  by.set(s.group,rows);
 }
 return [...by.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([group,rows])=>({group,rows:rows.sort((x,y)=>(x[0]??99)-(y[0]??99))}));
}
/** The official cross-group table (every club, the matches against the other group), or null when not published. */
export const youthCrossTable=(d:PublicDataset)=>youthGroups(d,true)[0]?.rows??null;
export const groupOfClub=(d:PublicDataset,club:string)=>youthGroups(d).find(g=>g.rows.some(r=>r[1]===club))?.group??null;

/** Matches in date order; `group` = the group both clubs play in, or null for a cross-group game. */
export function youthMatches(d:PublicDataset):(PublicMatch&{group:string|null})[]{
 const groups=youthGroups(d);
 const of=(club:string)=>groups.find(g=>g.rows.some(r=>r[1]===club))?.group??null;
 return d.matches.filter(m=>m.eventStatus!=='CANCELLED').map(m=>{const a=of(m.home),b=of(m.away);return {...m,group:a&&a===b?a:null}})
  .sort((x,y)=>(x.date??'9999').localeCompare(y.date??'9999')||x.kickoffAsDisplayed.localeCompare(y.kickoffAsDisplayed));
}

export type SeniorLink={team:string;competition:string;apps:number|null;minutes:number|null;goals:number|null};
export type YoungsterRow={player:PublicPlayer;team:string;senior:SeniorLink[]};
/**
 * U-21 players, each with their senior registrations this season (same official person id), so a coach can see who
 * is already in a senior squad and how much they play there.
 */
export function youngsters(d:PublicDataset,senior:readonly PublicDataset[],label:(s:PublicDataset)=>string):YoungsterRow[]{
 const bySenior=new Map<number,SeniorLink[]>();
 for(const s of senior)for(const t of s.teams)for(const p of s.squads[String(t.id)]??[]){
  if(p.providerPersonId===null||p.providerPersonId===undefined)continue;
  const list=bySenior.get(p.providerPersonId)??[];
  list.push({team:t.name,competition:label(s),apps:p.stats.appearances??null,minutes:p.stats.minutes??null,goals:p.stats.goals??null});
  bySenior.set(p.providerPersonId,list);
 }
 const out:YoungsterRow[]=[];
 for(const t of d.teams)for(const p of d.squads[String(t.id)]??[])
  out.push({player:p,team:t.name,senior:p.providerPersonId!==null&&p.providerPersonId!==undefined?bySenior.get(p.providerPersonId)??[]:[]});
 return out;
}

/** Points of one finished match for each side under this league's rule (a draw goes to penalties: 2 and 1). Null when
 *  a draw has no shoot-out recorded. */
export function youthPoints(m:Pick<PublicMatch,'homeScore'|'awayScore'|'homePenalties'|'awayPenalties'>):[number,number]|null{
 if(m.homeScore===null||m.awayScore===null)return null;
 if(m.homeScore!==m.awayScore)return m.homeScore>m.awayScore?[3,0]:[0,3];
 if(m.homePenalties===null||m.awayPenalties===null||m.homePenalties===undefined||m.awayPenalties===undefined||m.homePenalties===m.awayPenalties)return null;
 return m.homePenalties>m.awayPenalties?[2,1]:[1,2];
}

const lineupsLoaded=new Map<string,Promise<Record<string,unknown>|null>>();
/** The season's U-21 match reports (official team sheets and events), keyed by match id; null when not published. */
export function loadYouthLineups(seasonLabel:string):Promise<Record<string,unknown>|null>{
 let p=lineupsLoaded.get(seasonLabel);
 if(!p){
  p=fetchJson<{datasets:YouthIndexEntry[]}>('index.json').then(async index=>{
   const entry=index.datasets.find(d=>d.kind==='U21'&&d.seasonLabel===seasonLabel);
   return entry?.lineupsFile?fetchJson<Record<string,unknown>>(entry.lineupsFile):null;
  });
  lineupsLoaded.set(seasonLabel,p);
  p.catch(()=>lineupsLoaded.delete(seasonLabel));
 }
 return p;
}

type ReportPlayer={number:number;name:string};
type ReportEvent={type:string;side:'home'|'away';player:number;minute:number|string};
type Report={home:string;away:string;lineups?:{home:ReportPlayer[];away:ReportPlayer[]};events?:ReportEvent[];eventsAvailable?:boolean};
export type YouthGoal={side:'home'|'away';minute:string;type:'goal'|'penalty_goal'|'own_goal';name:string;player:PublicPlayer|null};
const minuteOrder=(m:number|string)=>{const [a,b]=String(m).split('+');return Number(a)+Number(b??0)/100;};
/**
 * The goals of one U-21 match from its official report, in order, with the scorer as the squad player when the shirt
 * number matches the club's U-21 squad (so the name can open the profile). An own goal is shown on the side it
 * counted for. Null when the report has no events.
 */
export function youthGoals(d:PublicDataset,report:unknown):YouthGoal[]|null{
 const r=report as Report|null;
 if(!r||r.eventsAvailable===false||!Array.isArray(r.events))return null;
 const squadOf=(team:string)=>{const t=d.teams.find(x=>x.name===team);return t?d.squads[String(t.id)]??[]:[]};
 return r.events.filter(e=>e.type==='goal'||e.type==='penalty_goal'||e.type==='own_goal')
  .sort((a,b)=>minuteOrder(a.minute)-minuteOrder(b.minute))
  .map(e=>{
   const team=e.side==='home'?r.home:r.away;
   const sheet=r.lineups?.[e.side]?.find(p=>p.number===e.player);
   const player=squadOf(team).find(p=>p.shirtNumber===e.player&&(!sheet||sameName(p.name,sheet.name)))??null;
   const credited=e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side;
   return {side:credited,minute:String(e.minute),type:e.type as YouthGoal['type'],name:player?.name??titleCase(sheet?.name??`#${e.player}`),player};
  });
}
const words=(s:string)=>s.toUpperCase().replace(/[^A-Z฀-๿ ]/g,' ').split(/\s+/).filter(Boolean);
/** Squad name and team-sheet name agree when they share a word (sheets print capitals, sometimes one name only). */
const sameName=(a:string,b:string)=>{const x=new Set(words(a));return words(b).some(w=>x.has(w));};
const titleCase=(s:string)=>s.toLowerCase().replace(/\b\p{L}/gu,c=>c.toUpperCase());

/** Age in whole years on a day (YYYY-MM-DD); null without a date of birth. */
export function ageAt(dateOfBirth:string|null|undefined,day:string):number|null{
 if(!dateOfBirth)return null;
 const [y,m,d]=dateOfBirth.slice(0,10).split('-').map(Number),[ty,tm,td]=day.split('-').map(Number);
 if(!y||!ty)return null;
 return ty-y-((tm<m||(tm===m&&td<d))?1:0);
}

export type YouthShareRow={team:string;
 /** League minutes of the whole squad (official season stats); null when none are recorded. */ minutes:number|null;
 youthMinutes:number;/** youthMinutes / minutes (0–1). */ share:number|null;
 /** Players aged `maxAge` or under who played. */ players:number;
 top:{player:PublicPlayer;minutes:number}|null;
 /** Age of the players who played, weighted by their minutes. */ avgAge:number|null};
/**
 * How much of a senior league's minutes each club gives to players aged `maxAge` or under (owner, 8 Nov 2026: "ทีมไหน
 * ให้โอกาสเด็ก"), from the official season stats of that competition. Age is taken on `day`; a player without a date of
 * birth counts in the total but never as young. Ordered by share, highest first.
 */
export function youthMinutesShare(d:PublicDataset,day:string,maxAge=21):YouthShareRow[]{
 return d.teams.map(t=>{
  const squad=d.squads[String(t.id)]??[];
  let minutes:number|null=null,youthMinutes=0,players=0,ageMin=0,ageSum=0;let top:YouthShareRow['top']=null;
  for(const p of squad){
   const m=p.stats.minutes;
   if(m===null||m===undefined||m<=0)continue;
   minutes=(minutes??0)+m;
   const a=ageAt(p.dateOfBirth,day);
   if(a!==null){ageMin+=m;ageSum+=a*m;}
   if(a!==null&&a<=maxAge){youthMinutes+=m;players++;if(!top||m>top.minutes)top={player:p,minutes:m};}
  }
  return {team:t.name,minutes,youthMinutes,share:minutes?youthMinutes/minutes:null,players,top,avgAge:ageMin?ageSum/ageMin:null};
 }).sort((a,b)=>(b.share??-1)-(a.share??-1)||b.youthMinutes-a.youthMinutes||a.team.localeCompare(b.team,'en'));
}

export type YouthRecord={group:string|null;rank:number|null;played:number|null;won:number|null;drawn:number|null;lost:number|null;goalsFor:number|null;goalsAgainst:number|null;points:number|null};
/** A U-21 club's two official records: in its group, and against the other group. */
export function youthRecords(d:PublicDataset,team:string):{group:YouthRecord|null;cross:YouthRecord|null}{
 const of=(rows:StandingsRow[]|undefined,group:string|null):YouthRecord|null=>{const r=rows?.find(x=>x[1]===team);return r?{group,rank:r[0],played:r[2],won:r[3],drawn:r[4],lost:r[5],goalsFor:r[6],goalsAgainst:r[7],points:r[9]}:null};
 const g=youthGroups(d).find(x=>x.rows.some(r=>r[1]===team));
 return {group:g?of(g.rows,g.group):null,cross:of(youthCrossTable(d)??undefined,null)};
}
