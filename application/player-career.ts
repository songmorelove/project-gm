/**
 * A player's season and career across every official competition, and their match log, read from the
 * published person index (data/public/people-NN.json) and the season's official line-ups and events.
 * Read-only presentation; unknown figures stay null and render as "—".
 */
import {personShard} from './person-shard.mjs';
import type {PublicStats} from './public-dataset';
import {competitionById} from './football-store';

export type CareerStats=Pick<PublicStats,'appearances'|'starts'|'minutes'|'goals'|'assists'|'yellowCards'|'redCards'>;
export type CareerEntry={seasonLabel:string|null;tournament:number;kind:'T1'|'T2'|'T3'|'cup'|'U21'|null;competition:string|null;competitionTh:string|null;
 teamId:number;team:string;shirtNumber:number|null;source:'official-squad'|'match-reports';stats:CareerStats|null};
export type Person={key:string;personId:number|null;name:string|null;nameTh:string|null;dateOfBirth:string|null;nationality:string|null;
 photo:string|null;heightCm:number|null;position:string|null;entries:CareerEntry[];nationalityCode?:string|null};

const shards=new Map<string,Promise<Record<string,Person>>>();
/** Loads the person file that holds this key (one small file per profile). */
export function loadPerson(key:string):Promise<Person|null>{
 const file=personShard(key);
 if(!shards.has(file))shards.set(file,fetch(`/data/${file}`).then(r=>r.ok&&(r.headers.get('content-type')??'').includes('json')?r:fetch(`/api/public-data?file=${file}`)).then(r=>r.ok?r.json():{}).catch(()=>{shards.delete(file);return {}}));
 return shards.get(file)!.then(all=>all[key]?honestAssists(all[key]):null);
}
/** Assist counts only where the competition's official data records assists for most goals (see withHonestAssists);
 *  elsewhere, including seasons not loaded, they are unknown — a 0 there would mean "not recorded". */
function honestAssists(p:Person):Person{
 return {...p,entries:p.entries.map(e=>e.stats&&e.stats.assists!==null&&!competitionById(e.tournament)?.assistCoverage?.complete?{...e,stats:{...e.stats,assists:null}}:e)};
}

const club=(name:string|null|undefined)=>String(name??'').toUpperCase().replace(/\s+/g,' ').trim();
const STAT_KEYS=['appearances','starts','minutes','goals','assists','yellowCards','redCards'] as const;
export function sumStats(entries:CareerEntry[]):CareerStats{
 const out={} as CareerStats;
 for(const k of STAT_KEYS){const v=entries.map(e=>e.stats?.[k]);out[k]=v.length&&v.every(x=>typeof x==='number')?(v as number[]).reduce((a,b)=>a+b,0):null;}
 return out;
}
/** This season with the displayed club, one row per competition, plus earlier spells and seasons.
 *  The U-21 league (7 Nov 2026) is its own row: never added to a senior total, and this season's U-21 rows (any club)
 *  are listed apart (`youth`). */
export function careerSections(person:Person,seasonLabel:string,clubName:string){
 const now=person.entries.filter(e=>e.seasonLabel===seasonLabel&&club(e.team)===club(clubName)&&e.kind!=='U21');
 const youth=person.entries.filter(e=>e.seasonLabel===seasonLabel&&e.kind==='U21');
 const other=person.entries.filter(e=>!now.includes(e)&&!youth.includes(e));
 // Earlier seasons/clubs grouped by season + club (U-21 apart), competitions summed.
 const groups=new Map<string,CareerEntry[]>();
 for(const e of other){const k=`${e.seasonLabel}|${club(e.team)}|${e.kind==='U21'?'U21':''}`;groups.set(k,[...(groups.get(k)??[]),e]);}
 const career=[...groups.values()].map(list=>({seasonLabel:list[0].seasonLabel,team:list[0].team,youth:list[0].kind==='U21',entries:list,stats:sumStats(list)}));
 return {now,youth,total:sumStats(now),career};
}

type LineupPlayer={number:number;name:string;starter:boolean};
type MatchEvent={minute:number|string;side:'home'|'away';type:string;player:number;out?:number};
export type LineupReport={tournament:number;date:string;home:string;away:string;homeScore:number;awayScore:number;
 lineups:{home:LineupPlayer[];away:LineupPlayer[]};events:MatchEvent[];eventsAvailable:boolean};
export type MatchLogRow={id:string;date:string;tournament:number;opponent:string;venue:'home'|'away';goalsFor:number;goalsAgainst:number;
 /** bench = named substitute in a match whose events were not read (use unknown). */
 role:'started'|'sub'|'unused'|'bench';onMinute:number|string|null;minutes:number|null;goals:number|null;yellow:number|null;red:number|null};

const words=(n:string)=>new Set(n.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
const fullName=(n:string)=>[...words(n)].sort().join(' ');
const minuteOf=(m:number|string)=>typeof m==='number'?m:Number(String(m).split('+')[0])+Number(String(m).split('+')[1]??0)/100;

/**
 * Every official match this season in which the player was on the team sheet for the given club.
 * A sheet row is the player when the shirt number registered for that competition matches and the
 * names share a word; minutes and goals come only from reports whose events were read.
 */
export function matchLog(person:Person,seasonLabel:string,clubName:string,lineupFiles:Record<string,unknown>[]):MatchLogRow[]{
 const mine=person.entries.filter(e=>e.seasonLabel===seasonLabel&&club(e.team)===club(clubName));
 if(!mine.length)return [];
 const names=words(person.name??'');
 const rows:MatchLogRow[]=[];
 for(const file of lineupFiles)for(const [id,value] of Object.entries(file)){
  const r=value as LineupReport;
  const entry=mine.find(e=>e.tournament===r.tournament);if(!entry)continue;
  const side=club(r.home)===club(clubName)?'home':club(r.away)===club(clubName)?'away':null;if(!side)continue;
  const sheet=r.lineups?.[side]??[];
  // Same registered number and a shared name; else the same full name (numbers change mid-season);
  // else the number alone when either name has no Latin letters to compare (Thai-only or damaged print).
  const p=sheet.find(x=>x.number===entry.shirtNumber&&[...words(x.name)].some(w=>names.has(w)))
   ??sheet.find(x=>fullName(x.name)===fullName(person.name??''))
   ??sheet.find(x=>x.number===entry.shirtNumber&&(!names.size||!words(x.name).size));
  if(!p)continue;
  const ev=r.eventsAvailable?r.events.filter(e=>e.side===side):null;
  const on=ev?.find(e=>e.type==='substitution'&&e.player===p.number)??null;
  const off=ev?.find(e=>e.type==='substitution'&&e.out===p.number)??null;
  const sent=ev?.find(e=>(e.type==='second_yellow'||e.type==='red_card')&&e.player===p.number)??null;
  const role:MatchLogRow['role']=p.starter?'started':!ev?'bench':on?'sub':'unused';
  let minutes:number|null=null;
  if(ev){
   const end=Math.min(90,off?minuteOf(off.minute):90,sent?minuteOf(sent.minute):90);
   minutes=p.starter?Math.round(end):on?Math.max(0,Math.round(end-minuteOf(on.minute))):0;
  }
  rows.push({id,date:r.date,tournament:r.tournament,opponent:side==='home'?r.away:r.home,venue:side,
   goalsFor:side==='home'?r.homeScore:r.awayScore,goalsAgainst:side==='home'?r.awayScore:r.homeScore,
   role,onMinute:on?.minute??null,minutes,
   goals:ev?ev.filter(e=>(e.type==='goal'||e.type==='penalty_goal')&&e.player===p.number).length:null,
   yellow:ev?ev.filter(e=>e.type==='yellow'&&e.player===p.number).length:null,
   red:ev?(sent?1:0):null});
 }
 return rows.sort((a,b)=>b.date.localeCompare(a.date));
}
