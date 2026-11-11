/**
 * Matchday mode ("โหมดวันแข่ง", 5 Nov 2026): one phone page for the viewed club's next match — kick-off countdown,
 * venue, both teams' last starting XI and formation, the opponent in a few lines, our players at risk of a ban, head
 * coaches. These are the pure parts; every figure comes from the official data the rest of the site reads.
 */
import type {MatchReport} from './match-report';
import {placeStarters} from './formation-slots';

export type FixtureLike={date:string|null;home:string;away:string;homeScore:number|null;awayScore:number|null;eventStatus?:string;kickoffAsDisplayed?:string;tournament?:number};

const up=(s:string)=>s.toUpperCase().replace(/\s+/g,' ').trim();
const time=(m:FixtureLike)=>/^\d{2}:\d{2}$/.test(m.kickoffAsDisplayed??'')?m.kickoffAsDisplayed!:'99:99';

/** The club's next match: on or after today, not played, not cancelled; earliest date, then kick-off time. */
export function nextMatchOf<M extends FixtureLike>(club:string,matches:readonly M[],today:string):M|null{
 const c=up(club);
 return matches.filter(m=>(up(m.home)===c||up(m.away)===c)&&m.date&&m.date>=today&&m.homeScore===null&&m.awayScore===null&&m.eventStatus!=='FINISHED'&&m.eventStatus!=='CANCELLED')
  .sort((a,b)=>a.date!.localeCompare(b.date!)||time(a).localeCompare(time(b)))[0]??null;
}

/** Kick-off as an instant. Official dates and times are Thailand time (UTC+7); null when the time is not confirmed. */
export function kickoffAt(date:string|null|undefined,kickoff:string|null|undefined):number|null{
 if(!date||!kickoff||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(kickoff))return null;
 const ms=Date.parse(`${date}T${kickoff}:00+07:00`);
 return Number.isFinite(ms)?ms:null;
}

/** Time left to kick-off. After kick-off: 'started' for the length of a match (about two hours), then 'over'. */
export type Countdown={state:'before'|'started'|'over';days:number;hours:number;minutes:number;seconds:number};
export function countdown(kickoff:number,now:number):Countdown{
 const diff=kickoff-now;
 if(diff<=0)return {state:now-kickoff<2*3600000?'started':'over',days:0,hours:0,minutes:0,seconds:0};
 const s=Math.floor(diff/1000);
 return {state:'before',days:Math.floor(s/86400),hours:Math.floor(s%86400/3600),minutes:Math.floor(s%3600/60),seconds:s%60};
}

export type Starter={number:number;name:string;nameTh:string|null;position:string|null;captain:boolean;providerPersonId?:number};
export type LastXI={date:string;tournament:number;home:string;away:string;homeScore:number;awayScore:number;side:'home'|'away';opponent:string;starters:Starter[]};
const ORDER:Record<string,number>={GK:0,DF:1,MF:2,FW:3};

/** The team's most recent official starting XI this season (any competition) before `before` (a date), or null. */
export function lastXI(team:string,reports:readonly MatchReport[],season:string,before:string):LastXI|null{
 const c=up(team);
 const r=reports.filter(x=>x.season===season&&x.date<before&&(up(x.home)===c||up(x.away)===c))
  .map(x=>({x,side:(up(x.home)===c?'home':'away') as 'home'|'away'}))
  .filter(({x,side})=>x.lineups[side].filter(p=>p.starter).length>=7)
  .sort((a,b)=>b.x.date.localeCompare(a.x.date))[0];
 if(!r)return null;
 const {x,side}=r;
 const starters=x.lineups[side].filter(p=>p.starter)
  .map(p=>({number:p.number,name:p.name,nameTh:p.nameTh??null,position:p.position??null,captain:!!p.captain,...(p.providerPersonId!==undefined?{providerPersonId:p.providerPersonId}:{})}))
  .sort((a,b)=>(ORDER[a.position??'']??9)-(ORDER[b.position??'']??9)||a.number-b.number);
 return {date:x.date,tournament:x.tournament,home:x.home,away:x.away,homeScore:x.homeScore,awayScore:x.awayScore,side,opponent:side==='home'?x.away:x.home,starters};
}

/**
 * The XI in rows, goalkeeper first. With the formation read from the match video the rows are its lines (shirt
 * numbers, own left to right), each slot in its place: a slot the graphic fills wrongly takes an official starter it
 * leaves out (marked fromSheet, application/formations.ts placeStarters), and anyone still left over goes in an extra
 * row so nobody is lost. Without a formation, rows follow the official sheet's positions (GK, DF, MF, FW).
 */
export function xiRows(starters:readonly Starter[],lines?:readonly (number|null)[][]|null):(Starter&{fromSheet?:true})[][]{
 if(lines&&lines.length){
  const {lines:placed,rest}=placeStarters(lines,starters);
  const rows=placed.map(line=>line.flatMap(slot=>slot?[slot.fromSheet?{...slot.player,fromSheet:true as const}:slot.player]:[]));
  return [...rows.filter(r=>r.length),...(rest.length?[rest]:[])];
 }
 const by=new Map<string,Starter[]>();
 for(const s of starters){const k=s.position&&s.position in ORDER?s.position:'?';by.set(k,[...(by.get(k)??[]),s]);}
 return ['GK','DF','MF','FW','?'].map(k=>by.get(k)??[]).filter(r=>r.length);
}
