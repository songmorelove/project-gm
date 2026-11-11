/**
 * Match brief (owner, 4–5 Nov 2026: "ทั้ง 3 ข้อ น่าทำหมดเลย"): one page on an opponent to send to the coaches as an image
 * (LINE) or a one-page PDF. Pure functions over what the app already has: official fixtures, results and match reports,
 * official squad stats, and the readings of the official highlight videos (formations, how each goal came).
 * Nothing is estimated: what the data does not say stays null and is shown as "—".
 */
import type {PublicMatch} from './public-dataset';
import {placeStarters} from './formation-slots';

const up=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
const same=(a:string,b:string)=>up(a)===up(b);
const played=(m:PublicMatch)=>m.homeScore!==null&&m.awayScore!==null&&!!m.date&&m.eventStatus!=='CANCELLED'&&(m.eventStatus===undefined||m.eventStatus==='FINISHED');

/** Address of the brief, keeping the public viewing context (main club, season) of the page it is opened from. */
export function briefUrl(currentUrl:string|null|undefined,opponent:string):string{
 const out=new URLSearchParams();
 if(currentUrl){const from=new URL(currentUrl,'http://brief.local').searchParams;for(const k of ['mainClub','season']){const v=from.get(k);if(v)out.set(k,v);}}
 out.set('opponent',opponent);
 return '/brief?'+out.toString();
}

export type BriefFixture={date:string;kickoff:string|null;tournament:number;round:number|string|null;home:string;away:string;venue:string|null;venueTh:string|null;weAreHome:boolean};
/** The next match between the two clubs from `today` on (any competition), or null when none is scheduled. */
export function nextMeeting(matches:readonly PublicMatch[],mainClub:string,opponent:string,today:string):BriefFixture|null{
 const m=matches.filter(x=>x.homeScore===null&&x.eventStatus!=='CANCELLED'&&!!x.date&&x.date>=today
  &&((same(x.home,mainClub)&&same(x.away,opponent))||(same(x.home,opponent)&&same(x.away,mainClub))))
  .sort((a,b)=>a.date!.localeCompare(b.date!))[0];
 if(!m)return null;
 return {date:m.date!,kickoff:/^\d{1,2}:\d{2}$/.test(m.kickoffAsDisplayed??'')?m.kickoffAsDisplayed:null,tournament:m.tournament,round:m.round??null,
  home:m.home,away:m.away,venue:m.venue,venueTh:m.venueTh,weAreHome:same(m.home,mainClub)};
}
/** The club's next opponents (first upcoming fixtures, any competition), soonest first. */
export function upcomingOpponents(matches:readonly PublicMatch[],club:string,today:string,limit=6):{opponent:string;date:string}[]{
 const seen=new Set<string>(),out:{opponent:string;date:string}[]=[];
 for(const m of [...matches].filter(x=>x.homeScore===null&&x.eventStatus!=='CANCELLED'&&!!x.date&&x.date>=today&&(same(x.home,club)||same(x.away,club))).sort((a,b)=>a.date!.localeCompare(b.date!))){
  const o=same(m.home,club)?m.away:m.home;if(seen.has(up(o)))continue;seen.add(up(o));out.push({opponent:o,date:m.date!});if(out.length>=limit)break;
 }
 return out;
}

export type FormGame={date:string;opponent:string;home:boolean;scored:number;conceded:number;result:'W'|'D'|'L';tournament:number};
/** The club's last `n` finished matches in any competition, oldest → newest. */
export function recentForm(matches:readonly PublicMatch[],club:string,n=5):FormGame[]{
 const seen=new Set<string>();
 return matches.filter(m=>played(m)&&(same(m.home,club)||same(m.away,club))).filter(m=>{const k=`${m.date}|${up(m.home)}|${up(m.away)}`;if(seen.has(k))return false;seen.add(k);return true})
  .sort((a,b)=>a.date!.localeCompare(b.date!)).slice(-n).map(m=>{const home=same(m.home,club),f=home?m.homeScore!:m.awayScore!,a=home?m.awayScore!:m.homeScore!;
   return {date:m.date!,opponent:home?m.away:m.home,home,scored:f,conceded:a,result:f>a?'W':f<a?'L':'D',tournament:m.tournament};});
}

export type FormationUse={formation:string;n:number;last:string};
export type FormationSummary={uses:FormationUse[];/** Matches whose highlight showed the line-up graphic. */read:number;matches:number;latest:{date:string;formation:string}|null};
/** Formations named on the line-up graphics of the official highlights: how often each, most used first. */
export function formationSummary(games:readonly {date:string;formation:string|null}[]):FormationSummary{
 const by=new Map<string,FormationUse>();let latest:FormationSummary['latest']=null;
 for(const g of games){if(!g.formation)continue;const row=by.get(g.formation)??{formation:g.formation,n:0,last:g.date};row.n++;if(g.date>row.last)row.last=g.date;by.set(g.formation,row);
  if(!latest||g.date>latest.date)latest={date:g.date,formation:g.formation};}
 return {uses:[...by.values()].sort((a,b)=>b.n-a.n||b.last.localeCompare(a.last)),read:games.filter(g=>g.formation).length,matches:games.length,latest};
}

export type Flank='left'|'centre'|'right';
export type GoalReading={forClub:boolean;situation:string|null;flank:Flank|null;finalAction:string|null};
export type GoalSide={total:number;situations:{key:string;n:number}[];situationUnseen:number;openPlay:number;setPieces:number;
 /** Flank as the attacking team's own left / centre / right (for goals conceded: the scoring opponent's side). */
 flanks:Record<Flank,number>;flankUnseen:number;topFlank:Flank|null;finals:{key:string;n:number}[]};
export const SET_PIECES:readonly string[]=['corner','free-kick','throw-in','penalty'];
const counts=(list:(string|null)[])=>{const m=new Map<string,number>();let unseen=0;for(const v of list){if(v)m.set(v,(m.get(v)??0)+1);else unseen++;}
 return {items:[...m.entries()].map(([key,n])=>({key,n})).sort((a,b)=>b.n-a.n||a.key.localeCompare(b.key)),unseen};};
/** How the goals scored (forClub) or conceded came about, as read from the clips. Unread readings count as unseen. */
export function goalSide(goals:readonly GoalReading[],forClub:boolean):GoalSide{
 const list=goals.filter(g=>g.forClub===forClub);
 const sit=counts(list.map(g=>g.situation)),fin=counts(list.map(g=>g.finalAction)),fl=counts(list.map(g=>g.flank));
 const flanks:Record<Flank,number>={left:0,centre:0,right:0};for(const x of fl.items)flanks[x.key as Flank]=x.n;
 // A side is named only when it leads outright and at least half the goals were seen.
 const seen=list.length-fl.unseen;
 const top=fl.items[0]&&fl.items[0].n>(fl.items[1]?.n??0)&&seen*2>=list.length?fl.items[0].key as Flank:null;
 return {total:list.length,situations:sit.items,situationUnseen:sit.unseen,openPlay:list.filter(g=>g.situation==='open-play').length,
  setPieces:list.filter(g=>g.situation!==null&&SET_PIECES.includes(g.situation)).length,flanks,flankUnseen:fl.unseen,topFlank:top,finals:fin.items};
}
/** For goals conceded the flank the scorers came down is the defending club's opposite side (their left = its right). */
export const defendingSide=(f:Flank):Flank=>f==='left'?'right':f==='right'?'left':'centre';

/** The 15-minute period(s) with the most goals (ties kept together), or null without goals. */
export function peakPeriods(periods:readonly {label:string;scored:number;conceded:number}[],side:'scored'|'conceded'):{labels:string[];n:number;total:number}|null{
 const v=periods.map(p=>p[side]),total=v.reduce((a,b)=>a+b,0);if(!total)return null;
 const n=Math.max(...v);return {labels:periods.filter(p=>p[side]===n).map(p=>p.label),n,total};
}

type LineupRow={number:number;name:string;nameTh?:string|null;position:string|null;starter:boolean;captain?:boolean};
export type ReportLike={date:string;home:string;away:string;homeScore:number;awayScore:number;tournament?:number;season?:string;lineups:Record<'home'|'away',readonly LineupRow[]>};
export type XIPlayer={number:number;name:string;nameTh:string|null;position:string|null;captain:boolean;/** Placed from the official sheet in a slot the graphic filled wrongly. */fromSheet?:true};
export type XILine={label:string|null;players:XIPlayer[]};
export type BriefXI={date:string;opponent:string;home:boolean;scored:number;conceded:number;tournament:number|null;starters:XIPlayer[];report:ReportLike};
const POS=['GK','DF','MF','FW'];
/** The club's starting XI in its latest official team sheet (optionally one season), or null. */
export function lastStartingXI(reports:readonly ReportLike[],club:string,season?:string):BriefXI|null{
 const r=reports.filter(x=>(!season||x.season===season)&&(same(x.home,club)||same(x.away,club))).sort((a,b)=>b.date.localeCompare(a.date))
  .find(x=>x.lineups[same(x.home,club)?'home':'away'].some(p=>p.starter));
 if(!r)return null;
 const home=same(r.home,club),side=home?'home':'away';
 const starters=r.lineups[side].filter(p=>p.starter).map(p=>({number:p.number,name:p.name,nameTh:p.nameTh??null,position:p.position,captain:!!p.captain}));
 return {date:r.date,opponent:home?r.away:r.home,home,scored:home?r.homeScore:r.awayScore,conceded:home?r.awayScore:r.homeScore,tournament:r.tournament??null,starters,report:r};
}
/**
 * The XI in rows. With the match's line-up graphic (`plan`: lines from the goalkeeper outward, left → right as drawn)
 * the rows follow it, each slot in its place: a slot the graphic fills wrongly takes an official starter it leaves out
 * (marked fromSheet, application/formations.ts placeStarters); anyone still left over comes last, unlabelled. Otherwise
 * the rows are the official sheet's positions (GK, DF, MF, FW), ordered by shirt number — not where they stood.
 */
export function xiLines(starters:readonly XIPlayer[],plan?:readonly (readonly (number|null)[])[]|null):XILine[]{
 if(plan&&plan.length){
  const {lines:placed,rest}=placeStarters(plan,starters);
  const lines=placed.map(line=>({label:null as string|null,players:line.flatMap(slot=>slot?[slot.fromSheet?{...slot.player,fromSheet:true as const}:slot.player]:[])}));
  // The goalkeeper's row keeps its label; the outfield rows follow the graphic and are not named.
  const named=lines.filter(l=>l.players.length).map(l=>l.players.length===1&&l.players[0].position==='GK'?{...l,label:'GK'}:l);
  return [...named,...(rest.length?[{label:null,players:rest}]:[])];
 }
 const by=(pos:string|null)=>starters.filter(p=>(POS.includes(p.position??'')?p.position:null)===pos).sort((a,b)=>a.number-b.number);
 return [...POS.map(p=>({label:p,players:by(p)})),{label:null,players:by(null)}].filter(l=>l.players.length);
}

type PlayerLike={shirtNumber:number|null;name:string;nameTh:string|null;position:string|null;stats:{minutes:number|null;goals:number|null;starts?:number|null;appearances?:number|null}};
/** Most-used players by minutes, and the top scorers (joint scorers kept in by minutes). Unknown minutes are left out. */
export function keyPlayers<P extends PlayerLike>(players:readonly P[],n=5,scorers=3):{byMinutes:P[];scorers:P[]}{
 const min=(p:P)=>p.stats.minutes??0,gl=(p:P)=>p.stats.goals??0,no=(p:P)=>p.shirtNumber??999;
 return {
  byMinutes:players.filter(p=>min(p)>0).sort((a,b)=>min(b)-min(a)||gl(b)-gl(a)||no(a)-no(b)).slice(0,n),
  scorers:players.filter(p=>gl(p)>0).sort((a,b)=>gl(b)-gl(a)||min(b)-min(a)||no(a)-no(b)).slice(0,scorers),
 };
}

/**
 * One list for the card: the most-used outfield players (by minutes) plus the club's leading scorer(s) when not among
 * them (joint leaders together, up to three), by minutes. `topScorer` marks the leading scorer(s). Goalkeepers are left
 * out (11 Nov 2026, testers: "players to watch" opened with the goalkeeper because he plays every minute).
 */
export function keyPlayerRows<P extends PlayerLike>(players:readonly P[],minutes=4):{player:P;topScorer:boolean}[]{
 const k=keyPlayers(players.filter(p=>p.position!=='GK'),minutes,players.length);
 const best=k.scorers[0]?.stats.goals??0;
 const leaders=best>0?k.scorers.filter(p=>p.stats.goals===best):[];
 const list=[...k.byMinutes,...(leaders.length<=3?leaders.filter(p=>!k.byMinutes.includes(p)):[])];
 return list.sort((a,b)=>(b.stats.minutes??-1)-(a.stats.minutes??-1)||(b.stats.goals??0)-(a.stats.goals??0))
  .map(player=>({player,topScorer:best>0&&player.stats.goals===best}));
}

/** Substitution habit in one line: first change (average minute), changes per match, the most frequent substitute. */
export function subsSummary(h:{matches:readonly unknown[];avgSubs:number;firstSub:{avg:number|null};onMost:readonly {number:number;name:string;nameTh:string|null;times:number;of:number}[]}|null){
 if(!h||!h.matches.length)return null;
 const top=h.onMost[0]??null;
 return {matches:h.matches.length,firstAvg:h.firstSub.avg===null?null:Math.round(h.firstSub.avg),perMatch:Math.round(h.avgSubs*10)/10,
  topSub:top&&top.times>=2?{number:top.number,name:top.name,nameTh:top.nameTh,times:top.times,of:top.of}:null};
}

/** A file name for the image: match-brief-<opponent>-<date>.png (ASCII only, for LINE and older phones). */
export function briefFileName(opponent:string,date:string|null,ext='png'){
 const slug=opponent.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'opponent';
 return `match-brief-${slug}${date?'-'+date:''}.${ext}`;
}
