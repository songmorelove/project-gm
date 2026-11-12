/**
 * League & Stats (presentation only): competition totals, player leaders and team statistics, counted from
 * the competition's official data — match results, official squad season stats for that competition and the
 * official match reports whose events were read. Nothing is estimated; a figure without a source is null ("—").
 */
import type {PublicDataset,PublicPlayer} from './public-dataset';
import type {MatchReport} from './match-report';
import {periodIndex} from './opponent-patterns';
import {videoAssists,type VideoAssists} from './video-assists';

export type CompetitionTotals={
 played:number;scheduled:number;goals:number;goalsPerMatch:number|null;
 homeWins:number;draws:number;awayWins:number;attendance:number|null;
 /** Read from match reports with events. */ yellow:number|null;red:number|null;eventMatches:number;
};
export type PlayerLeader={player:PublicPlayer;/** The club's name as in the competition's team list. */team:string;value:number;detail:{goals?:number;minutes?:number|null;yellow?:number;red?:number;apps?:number|null}};
export type PlayerLeaders={goals:PlayerLeader[];cleanSheets:PlayerLeader[];minutesPerGoal:PlayerLeader[];cards:PlayerLeader[];
 /** Assists ranked when the official data records them for most goals, else from the goal videos when the
  *  competition's highlights were all read (assistSource says which); null when neither. */
 assists:PlayerLeader[]|null;assistSource:'official'|'video'|null;videoAssists:VideoAssists|null;assistsRecorded:number;goalsRecorded:number};
export type TeamStats={
 team:string;played:number;goalsFor:number;goalsAgainst:number;goalsForPerMatch:number|null;goalsAgainstPerMatch:number|null;
 cleanSheets:number;failedToScore:number;homePoints:number;awayPoints:number;homeAttendance:number|null;
 /** From reports with events (null when none were read for this team). */
 eventMatches:number;scoredFirst:number|null;scoredFirstWon:number|null;lateGoals:number|null;yellow:number|null;red:number|null;
};
export type VenueRow={team:string;played:number;won:number;drawn:number;lost:number;goalsFor:number;goalsAgainst:number;points:number};

const finishedOf=(d:PublicDataset)=>d.matches.filter(m=>m.eventStatus!=='CANCELLED'&&m.homeScore!==null&&m.awayScore!==null&&(m.eventStatus===undefined||m.eventStatus==='FINISHED'));
const key=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
/** Reports for this competition and season, with events read. */
export function competitionReports(d:PublicDataset,reports:readonly MatchReport[],season:string){
 // One zone of a zoned league (application/league-zones.ts) keeps only its own clubs' matches.
 // (QC 4 Nov: by the zone's own matches, so a zone club's national-stage games are not counted in the zone.)
 const key=(date:string|null,home:string,away:string)=>`${date}|${home.toUpperCase()}|${away.toUpperCase()}`;
 const own=d.zone?new Set(d.matches.map(m=>key(m.date,m.home,m.away))):null;
 return reports.filter(r=>r.tournament===d.tournament&&r.season===season&&r.eventsAvailable!==false&&(!own||own.has(key(r.date,r.home,r.away))));
}
const average=(list:number[])=>list.length?Math.round(list.reduce((a,b)=>a+b,0)/list.length):null;

export function competitionTotals(d:PublicDataset,reports:readonly MatchReport[],season:string):CompetitionTotals{
 const done=finishedOf(d);
 const goals=done.reduce((t,m)=>t+m.homeScore!+m.awayScore!,0);
 const read=competitionReports(d,reports,season);
 const events=read.flatMap(r=>r.events);
 const attendance=average(done.map(m=>m.attendance).filter((a):a is number=>typeof a==='number'&&a>0));
 return {played:done.length,scheduled:d.matches.length,goals,goalsPerMatch:done.length?goals/done.length:null,
  homeWins:done.filter(m=>m.homeScore!>m.awayScore!).length,draws:done.filter(m=>m.homeScore===m.awayScore).length,awayWins:done.filter(m=>m.homeScore!<m.awayScore!).length,
  attendance,eventMatches:read.length,
  // A second yellow counts as a yellow too, as in the league's player stats (12 Nov 2026: the team showed 24 while its
  // players' yellows added up to 25 — #23's second yellow on 1 Nov).
  yellow:read.length?events.filter(e=>e.type==='yellow'||e.type==='second_yellow').length:null,
  red:read.length?events.filter(e=>e.type==='red_card'||e.type==='second_yellow').length:null};
}

export function playerLeaders(d:PublicDataset,limit=5):PlayerLeaders{
 const names=new Map(d.teams.map(t=>[t.id,t.name]));
 const all=Object.values(d.squads).flat();
 const n=(v:number|null|undefined)=>v??0;
 const rank=(list:PlayerLeader[],asc=false)=>list.sort((a,b)=>(asc?a.value-b.value:b.value-a.value)||n(a.player.stats.minutes)-n(b.player.stats.minutes)).slice(0,limit);
 const goalsRecorded=d.assistCoverage?.goals??all.reduce((t,p)=>t+n(p.stats.goals),0),assistsRecorded=d.assistCoverage?.recorded??all.reduce((t,p)=>t+n(p.stats.assists),0);
 const official=goalsRecorded>0&&assistsRecorded>=goalsRecorded*0.5,video=official?null:videoAssists(d);
 return {
  goals:rank(all.filter(p=>n(p.stats.goals)>0).map(p=>({player:p,team:names.get(p.teamId)??p.team??'',value:p.stats.goals!,detail:{goals:p.stats.goals!,minutes:p.stats.minutes,apps:p.stats.appearances}}))),
  cleanSheets:rank(all.filter(p=>p.position==='GK'&&n(p.stats.cleanSheets)>0).map(p=>({player:p,team:names.get(p.teamId)??p.team??'',value:p.stats.cleanSheets!,detail:{apps:p.stats.appearances,minutes:p.stats.minutes}}))),
  // At least two goals, so one early goal does not top the list.
  minutesPerGoal:rank(all.filter(p=>n(p.stats.goals)>=2&&n(p.stats.minutes)>0).map(p=>({player:p,team:names.get(p.teamId)??p.team??'',value:Math.round(p.stats.minutes!/p.stats.goals!),detail:{goals:p.stats.goals!,minutes:p.stats.minutes}})),true),
  // Red counts double for the order; both numbers are shown.
  cards:rank(all.filter(p=>n(p.stats.yellowCards)+n(p.stats.redCards)>0).map(p=>({player:p,team:names.get(p.teamId)??p.team??'',value:n(p.stats.yellowCards)+2*n(p.stats.redCards),detail:{yellow:n(p.stats.yellowCards),red:n(p.stats.redCards),apps:p.stats.appearances}}))),
  assists:official?rank(all.filter(p=>n(p.stats.assists)>0).map(p=>({player:p,team:names.get(p.teamId)??p.team??'',value:p.stats.assists!,detail:{minutes:p.stats.minutes,apps:p.stats.appearances}})))
   :video?.complete?rank([...video.byPlayer].map(([p,v])=>({player:p,team:names.get(p.teamId)??p.team??'',value:v,detail:{minutes:p.stats.minutes,apps:p.stats.appearances}}))):null,
  assistSource:official?'official':video?.complete?'video':null,videoAssists:video,
  assistsRecorded,goalsRecorded};
}

export function teamStats(d:PublicDataset,reports:readonly MatchReport[],season:string):TeamStats[]{
 const done=finishedOf(d);
 const read=competitionReports(d,reports,season);
 return d.teams.map(t=>{
  const mine=done.filter(m=>m.home===t.name||m.away===t.name);
  let gf=0,ga=0,cs=0,fts=0,hp=0,ap=0;const att:number[]=[];
  for(const m of mine){const home=m.home===t.name,f=home?m.homeScore!:m.awayScore!,a=home?m.awayScore!:m.homeScore!;gf+=f;ga+=a;if(a===0)cs++;if(f===0)fts++;
   const pts=f>a?3:f===a?1:0;if(home){hp+=pts;if(typeof m.attendance==='number'&&m.attendance>0)att.push(m.attendance);}else ap+=pts;}
  const rs=read.filter(r=>key(r.home)===key(t.name)||key(r.away)===key(t.name));
  let first=0,firstWon=0,late=0,y=0,r=0;
  for(const rep of rs){const side=key(rep.home)===key(t.name)?'home':'away';
   const scoring=rep.events.filter(e=>e.type==='goal'||e.type==='penalty_goal'||e.type==='own_goal');
   const credit=(e:typeof scoring[number])=>e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side;
   const mins=(m:number|string)=>typeof m==='number'?m:Number(String(m).split('+')[0])+Number(String(m).split('+')[1]??0)/100;
   const firstGoal=[...scoring].sort((a,b)=>mins(a.minute)-mins(b.minute))[0];
   if(firstGoal&&credit(firstGoal)===side){first++;const f=side==='home'?rep.homeScore:rep.awayScore,a=side==='home'?rep.awayScore:rep.homeScore;if(f>a)firstWon++;}
   for(const e of scoring)if(credit(e)===side&&periodIndex(e.minute)===5)late++;
   for(const e of rep.events)if(e.side===side){if(e.type==='yellow'||e.type==='second_yellow')y++;if(e.type==='red_card'||e.type==='second_yellow')r++;}
  }
  const p=mine.length,ev=rs.length;
  return {team:t.name,played:p,goalsFor:gf,goalsAgainst:ga,goalsForPerMatch:p?gf/p:null,goalsAgainstPerMatch:p?ga/p:null,cleanSheets:cs,failedToScore:fts,homePoints:hp,awayPoints:ap,
   homeAttendance:average(att),eventMatches:ev,scoredFirst:ev?first:null,scoredFirstWon:ev?firstWon:null,lateGoals:ev?late:null,yellow:ev?y:null,red:ev?r:null};
 }).filter(t=>t.played>0);
}

/** Home-only or away-only table, computed from official results (ordered by points, goal difference, goals for). */
export function venueTable(d:PublicDataset,venue:'home'|'away',group?:readonly string[]):VenueRow[]{
 const rows=new Map<string,VenueRow>();
 for(const m of finishedOf(d)){const team=venue==='home'?m.home:m.away;if(group&&!group.includes(team))continue;
  const f=venue==='home'?m.homeScore!:m.awayScore!,a=venue==='home'?m.awayScore!:m.homeScore!;
  const row=rows.get(team)??{team,played:0,won:0,drawn:0,lost:0,goalsFor:0,goalsAgainst:0,points:0};
  row.played++;row.goalsFor+=f;row.goalsAgainst+=a;if(f>a){row.won++;row.points+=3}else if(f===a){row.drawn++;row.points++}else row.lost++;rows.set(team,row);}
 return [...rows.values()].sort((a,b)=>b.points-a.points||(b.goalsFor-b.goalsAgainst)-(a.goalsFor-a.goalsAgainst)||b.goalsFor-a.goalsFor||a.team.localeCompare(b.team,'en'));
}
