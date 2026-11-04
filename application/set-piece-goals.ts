/**
 * Set pieces ("ลูกตั้งเตะ", 5 Nov 2026): how a club's goals, scored and conceded, came from corners, free kicks,
 * penalties and throw-ins against open play. Read only from the goal readings of the official highlight clips
 * (data/goal-videos) and, for penalty goals, from the official match events. Nothing is guessed:
 * - a match whose clip is not read is unknown, counted as "not read", never as "no set-piece goals";
 * - a goalless match needs no clip (nothing to read), so its goals are known: none;
 * - a goal whose restart the clip does not show is "not seen".
 * Pure functions: the caller passes the club's finished matches, its goal readings and the match reports.
 */
import type {ClubGoalVideo} from './goal-videos';
import type {MatchReport} from './match-report';

/** Free kick "direct" = scored straight from the kick; "played in" = the goal came after the kick was delivered
 *  (headed in, knocked down, a rebound); plain "free-kick" = a free kick whose last action the clip does not show.
 *  "set-piece" = the clip shows a set-piece delivery but not which restart it was. */
export type SetPieceKind='corner'|'free-kick-direct'|'free-kick-played'|'free-kick'|'penalty'|'throw-in'|'set-piece';
export type GoalKind=SetPieceKind|'open-play'|'own-goal'|'unseen';
export const SET_PIECE_KINDS:readonly SetPieceKind[]=['corner','free-kick-direct','free-kick-played','free-kick','penalty','throw-in','set-piece'];
export const SET_PIECE_LABEL:Record<SetPieceKind,string>={corner:'Corner','free-kick-direct':'Free kick · direct','free-kick-played':'Free kick · played in','free-kick':'Free kick',penalty:'Penalty','throw-in':'Throw-in','set-piece':'Set piece · restart not seen'};

/** The kind of a goal from its reading. The situation decides first; the last action fills in only what it states
 *  on its own (a penalty, a free kick scored directly, a set-piece delivery). */
export function goalKind(g:Pick<ClubGoalVideo,'situation'|'finalAction'>):GoalKind{
 switch(g.situation){
  case 'own-goal':return 'own-goal';
  case 'penalty':return 'penalty';
  case 'corner':return 'corner';
  case 'free-kick':return g.finalAction==='direct-free-kick'?'free-kick-direct':g.finalAction?'free-kick-played':'free-kick';
  case 'throw-in':return 'throw-in';
  case 'open-play':return 'open-play';
 }
 if(g.finalAction==='penalty')return 'penalty';
 if(g.finalAction==='direct-free-kick')return 'free-kick-direct';
 if(g.finalAction==='set-piece-delivery')return 'set-piece';
 return 'unseen';
}
export const isSetPiece=(k:GoalKind):k is SetPieceKind=>(SET_PIECE_KINDS as readonly string[]).includes(k);

/** 15-minute parts of the match; added time stays in its half (45+2 → 31–45, 90+3 → 76–90). */
export const PERIODS=['1–15','16–30','31–45+','46–60','61–75','76–90+'] as const;
export function periodOf(minute:string|number):number{
 const base=Number(String(minute).split('+')[0]);
 if(!Number.isFinite(base))return -1;
 return base<=15?0:base<=30?1:base<=45?2:base<=60?3:base<=75?4:5;
}

export type SideSummary={
 /** Goals in the matches read. */ goals:number;
 setPieces:number;openPlay:number;ownGoals:number;unseen:number;
 byKind:Record<SetPieceKind,number>;
 /** Set-piece goals as a share of the goals whose restart was seen (null when none was seen). */ share:number|null;
 /** How the set-piece goals other than penalties were finished (body part from the reading). */
 finish:{head:number;foot:number;other:number;unseen:number};
 /** Last action before the goal for set pieces other than penalties, most common first. */
 lastAction:Array<[string,number]>;
 /** Set-piece goals in each 15 minutes (PERIODS). */ periods:number[];
 /** The set-piece goals, newest match first, in match order. */ list:ClubGoalVideo[];
};
export type SetPieceReport={
 club:string;
 /** The club's finished matches. */ matches:number;
 /** Matches whose goals are all known: clip read, or goalless. */ read:number;
 /** Of those, goalless matches (no clip needed). */ goalless:number;
 scored:SideSummary|null;conceded:SideSummary|null;
 /** Penalty goals: from the clip readings where read, else the official match events; `matches` = matches known.
  *  Missed or saved penalties are recorded in neither, so penalties won can only be counted as goals. */
 penalties:{scored:number|null;conceded:number|null;matches:number};
};

type Finished={date:string|null;home:string;away:string;homeScore:number|null;awayScore:number|null};
const up=(s:string)=>s.toUpperCase().replace(/\s+/g,' ').trim();
const keyOf=(m:{date:string|null;home:string;away:string})=>`${m.date}|${up(m.home)}|${up(m.away)}`;

function summarise(goals:readonly ClubGoalVideo[]):SideSummary{
 const byKind=Object.fromEntries(SET_PIECE_KINDS.map(k=>[k,0])) as Record<SetPieceKind,number>;
 let openPlay=0,ownGoals=0,unseen=0;
 const finish={head:0,foot:0,other:0,unseen:0},periods=PERIODS.map(()=>0),last=new Map<string,number>(),list:ClubGoalVideo[]=[];
 for(const g of goals){
  const k=goalKind(g);
  if(k==='open-play'){openPlay++;continue}
  if(k==='own-goal'){ownGoals++;continue}
  if(k==='unseen'){unseen++;continue}
  byKind[k]++;list.push(g);
  const p=periodOf(g.minute);if(p>=0)periods[p]++;
  if(k==='penalty')continue;
  if(g.bodyPart)finish[g.bodyPart]++;else finish.unseen++;
  if(g.finalAction)last.set(g.finalAction,(last.get(g.finalAction)??0)+1);
 }
 const setPieces=list.length,seen=setPieces+openPlay+ownGoals;
 return {goals:goals.length,setPieces,openPlay,ownGoals,unseen,byKind,share:seen?setPieces/seen:null,finish,
  lastAction:[...last.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])),periods,list};
}

export function setPieceReport({club,finished,goals,reports,season}:{club:string;finished:readonly Finished[];goals:readonly ClubGoalVideo[];reports:readonly MatchReport[];season:string}):SetPieceReport{
 const c=up(club);
 const mine=finished.filter(m=>(up(m.home)===c||up(m.away)===c)&&m.homeScore!==null&&m.awayScore!==null);
 const keys=new Set(mine.map(keyOf));
 const ours=goals.filter(g=>keys.has(keyOf(g.match)));
 const clipped=new Set(ours.map(g=>keyOf(g.match)));
 const goalless=mine.filter(m=>m.homeScore===0&&m.awayScore===0&&!clipped.has(keyOf(m))).length;
 const read=clipped.size+goalless;
 // Penalty goals per match: the clip's reading when the clip was read (it also shows penalties the official events
 // list as plain goals), else the official events of that match, else unknown. A goalless match had none.
 const rs=new Map(reports.filter(r=>r.season===season&&r.eventsAvailable!==false&&keys.has(keyOf(r))).map(r=>[keyOf(r),r]));
 let pf=0,pa=0,known=0;
 for(const m of mine){const k=keyOf(m);
  if(clipped.has(k)){known++;for(const g of ours)if(keyOf(g.match)===k&&goalKind(g)==='penalty'){if(g.forClub)pf++;else pa++;}continue}
  if(m.homeScore===0&&m.awayScore===0){known++;continue}
  const r=rs.get(k);if(!r)continue;known++;
  const side=up(r.home)===c?'home':'away';
  for(const e of r.events)if(e.type==='penalty_goal'){if(e.side===side)pf++;else pa++;}
 }
 return {club,matches:mine.length,read,goalless,
  scored:read?summarise(ours.filter(g=>g.forClub)):null,
  conceded:read?summarise(ours.filter(g=>!g.forClub)):null,
  penalties:{scored:known?pf:null,conceded:known?pa:null,matches:known}};
}

/** One plain line for briefings ("6 of 19 goals from set pieces · 3 corners"), or null when nothing was read. */
export function setPieceLine(s:SideSummary|null):{n:number;of:number;top:SetPieceKind|null}|null{
 if(!s)return null;
 const of=s.setPieces+s.openPlay+s.ownGoals;
 if(!of)return null;
 const top=SET_PIECE_KINDS.filter(k=>s.byKind[k]>0).sort((a,b)=>s.byKind[b]-s.byKind[a])[0]??null;
 return {n:s.setPieces,of,top};
}
