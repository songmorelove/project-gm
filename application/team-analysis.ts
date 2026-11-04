/**
 * Our team (presentation only): the club's own season read from official data — when goals come and go,
 * how late goals changed results, what happens after the first substitution, home and away, squad depth by
 * position, and availability signals. Pure counting from official match reports, results and squad stats.
 */
import type {MatchReport} from './match-report';
import type {PublicDataset} from './public-dataset';
import type {TeamPlayer} from './team-players';
import {opponentPatterns,periodIndex,averageMinute,type OpponentPatterns} from './opponent-patterns';

const key=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
const minuteValue=(m:number|string)=>{const [a,b]=String(m).split('+');return Number(a)+Number(b??0)/100;};
const pts=(f:number,a:number)=>f>a?3:f===a?1:0;

export type LateSwing={date:string;opponent:string;home:boolean;at75:[number,number];final:[number,number];pointsChange:number;tournament:number};
export type SubSplit={matches:number;before:{scored:number;conceded:number;minutes:number};after:{scored:number;conceded:number;minutes:number}};
export type VenueRecord={played:number;won:number;drawn:number;lost:number;goalsFor:number;goalsAgainst:number;points:number};
export type DepthGroup={position:'GK'|'DF'|'MF'|'FW';total:number;players:{player:TeamPlayer;minutes:number;share:number}[];
 /** Players with league minutes in this group. */ used:number;registered:number;topShare:number};
export type Availability={player:TeamPlayer;startsEarlier:number;outLast:number};
export type TeamAnalysis={patterns:OpponentPatterns;lateSwings:LateSwing[];lateConceded:number;totalConceded:number;lateScored:number;totalScored:number;
 subs:SubSplit;home:VenueRecord;away:VenueRecord;depth:DepthGroup[];firstSub:number|null};

/** Score at the end of minute 75 and at full time, from the goal events of every read match of this season. */
export function lateSwings(club:string,reports:readonly MatchReport[],season:string):LateSwing[]{
 const out:LateSwing[]=[];
 for(const r of reports){
  if(r.season!==season||r.eventsAvailable===false)continue;
  const side=key(r.home)===key(club)?'home':key(r.away)===key(club)?'away':null;if(!side)continue;
  let f=0,a=0;
  for(const e of r.events){
   if(e.type!=='goal'&&e.type!=='penalty_goal'&&e.type!=='own_goal')continue;
   if(periodIndex(e.minute)!==5)continue;
   const credit=e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side;
   if(credit===side)f++;else a++;
  }
  const ff=side==='home'?r.homeScore:r.awayScore,fa=side==='home'?r.awayScore:r.homeScore;
  const change=pts(ff,fa)-pts(ff-f,fa-a);
  if(f||a)out.push({date:r.date,opponent:side==='home'?r.away:r.home,home:side==='home',at75:[ff-f,fa-a],final:[ff,fa],pointsChange:change,tournament:r.tournament});
 }
 return out.sort((x,y)=>y.date.localeCompare(x.date));
}

/** Goals for and against before and after the club's first substitution in each read match. */
export function substitutionSplit(club:string,reports:readonly MatchReport[],season:string):SubSplit{
 const s:SubSplit={matches:0,before:{scored:0,conceded:0,minutes:0},after:{scored:0,conceded:0,minutes:0}};
 for(const r of reports){
  if(r.season!==season||r.eventsAvailable===false)continue;
  const side=key(r.home)===key(club)?'home':key(r.away)===key(club)?'away':null;if(!side)continue;
  const subs=r.events.filter(e=>e.side===side&&e.type==='substitution').map(e=>minuteValue(e.minute));
  if(!subs.length)continue;
  const first=Math.min(...subs);s.matches++;s.before.minutes+=first;s.after.minutes+=Math.max(0,90-first);
  for(const e of r.events){
   if(e.type!=='goal'&&e.type!=='penalty_goal'&&e.type!=='own_goal')continue;
   const credit=e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side;
   const bucket=minuteValue(e.minute)>=first?s.after:s.before;
   if(credit===side)bucket.scored++;else bucket.conceded++;
  }
 }
 return s;
}

export function venueRecord(club:string,league:PublicDataset,venue:'home'|'away'):VenueRecord{
 const r:VenueRecord={played:0,won:0,drawn:0,lost:0,goalsFor:0,goalsAgainst:0,points:0};
 for(const m of league.matches){
  if((venue==='home'?m.home:m.away)!==club||m.homeScore===null||m.awayScore===null)continue;
  const f=venue==='home'?m.homeScore:m.awayScore,a=venue==='home'?m.awayScore:m.homeScore;
  r.played++;r.goalsFor+=f;r.goalsAgainst+=a;r.points+=pts(f,a);if(f>a)r.won++;else if(f===a)r.drawn++;else r.lost++;
 }
 return r;
}

/** League minutes by registered position; a group is "single-player" when one player has nearly all of them. */
export function squadDepth(players:readonly TeamPlayer[]):DepthGroup[]{
 return (['GK','DF','MF','FW'] as const).map(position=>{
  const group=players.filter(p=>p.position===position);
  const total=group.reduce((t,p)=>t+(p.stats.minutes??0),0);
  const list=group.map(p=>({player:p,minutes:p.stats.minutes??0,share:total?(p.stats.minutes??0)/total:0})).sort((a,b)=>b.minutes-a.minutes);
  return {position,total,players:list,used:list.filter(x=>x.minutes>0).length,registered:group.length,topShare:list[0]?.share??0};
 });
}

/**
 * Players who started earlier but were not on the matchday sheet in the club's latest matches. The reason
 * (injury, suspension, choice, international duty) is not in the official data and is not guessed.
 */
export function absentRegulars(roles:Record<string,string[]>,players:readonly TeamPlayer[]):Availability[]{
 const out:Availability[]=[];
 for(const p of players){
  const r=roles[p.rowKey];if(!r||r.length<3)continue;
  let outLast=0;for(let i=r.length-1;i>=0&&r[i]==='out';i--)outLast++;
  const startsEarlier=r.slice(0,r.length-outLast).filter(x=>x==='started').length;
  if(outLast>=1&&startsEarlier>=2)out.push({player:p,startsEarlier,outLast});
 }
 return out.sort((a,b)=>b.outLast-a.outLast||b.startsEarlier-a.startsEarlier);
}

export function teamAnalysis(club:string,league:PublicDataset,reports:readonly MatchReport[],season:string,players:readonly TeamPlayer[]):TeamAnalysis{
 const patterns=opponentPatterns(club,reports,season);
 const totalConceded=patterns.periods.reduce((t,p)=>t+p.conceded,0),totalScored=patterns.periods.reduce((t,p)=>t+p.scored,0);
 return {patterns,lateSwings:lateSwings(club,reports,season),lateConceded:patterns.periods[5].conceded,totalConceded,lateScored:patterns.periods[5].scored,totalScored,
  subs:substitutionSplit(club,reports,season),home:venueRecord(club,league,'home'),away:venueRecord(club,league,'away'),depth:squadDepth(players),firstSub:averageMinute(patterns.firstSubMinutes)};
}
