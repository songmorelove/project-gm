// How a club's head coach uses substitutions (26 Oct, WingZab): when the changes come, what the score was, whether a
// change was like-for-like or pushed the team forward / back (by the official positions of the two players), who
// usually comes off and who comes on, and goals by substitutes. Built only from official match reports of the season;
// matches under a previous coach are left out so a new coach's habits are not mixed with the old one's.
import type {MatchReport} from './match-report';

export type Side='home'|'away';
export type ScoreState='leading'|'level'|'trailing';
export type ChangeKind='attacking'|'like'|'defensive';
type Pos='GK'|'DF'|'MF'|'FW';
const RANK:Record<Pos,number>={GK:0,DF:1,MF:2,FW:3};
const GOALS=new Set(['goal','penalty_goal','own_goal']);
const base=(m:number|string)=>Number(String(m).split('+')[0]);
const sortKey=(m:number|string)=>{const [a,b]=String(m).split('+');return Number(a)+Number(b??0)/100};
const norm=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
const pos=(p:string|null|undefined):Pos|null=>p==='GK'||p==='DF'||p==='MF'||p==='FW'?p:null;

export type SubPlayer={number:number;name:string;nameTh:string|null;position:string|null};
export type SubEvent={minute:number|string;base:number;state:ScoreState;margin:number;kind:ChangeKind|null;on:SubPlayer;off:SubPlayer|null;halfTime:boolean};
export type SubMatch={date:string;opponent:string;home:boolean;scored:number;conceded:number;result:'W'|'D'|'L';subs:SubEvent[];coach:string|null};
export type PlayerCount={number:number;name:string;nameTh:string|null;position:string|null;times:number;of:number;avgMinute:number;goals:number;goalMinutes:string[]};
export type SubstitutionHabits={
 coach:string|null;matches:SubMatch[];skippedOtherCoach:number;
 totalSubs:number;avgSubs:number;usedAll:number;maxUsed:number;
 firstSub:{avg:number|null;median:number|null;earliest:number|null;latest:number|null;halfTimeMatches:number};
 windows:{label:'1-45'|'HT'|'47-60'|'61-75'|'76-90+';count:number}[];
 byState:Record<ScoreState,{subs:number;avgMinute:number|null;attacking:number;like:number;defensive:number;firstSubAvg:number|null;matches:number}>;
 offMost:PlayerCount[];onMost:PlayerCount[];subGoals:{name:string;nameTh:string|null;number:number;minute:number|string;cameOn:number|string;date:string;opponent:string}[];
};

const median=(xs:number[])=>{if(!xs.length)return null;const s=[...xs].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2};
const avg=(xs:number[])=>xs.length?xs.reduce((n,x)=>n+x,0)/xs.length:null;

/** Substitution habits of `club` across `reports` (one season, any competition). */
export function substitutionHabits(club:string,reports:readonly MatchReport[],season?:string):SubstitutionHabits{
 const mine=reports.filter(r=>(!season||r.season===season)&&(norm(r.home)===norm(club)||norm(r.away)===norm(club))&&r.eventsAvailable!==false)
  .sort((a,b)=>a.date.localeCompare(b.date));
 const coachOf=(r:MatchReport,s:Side)=>(r as MatchReport&{headCoaches?:Partial<Record<Side,string|null>>}).headCoaches?.[s]??null;
 const sideOf=(r:MatchReport):Side=>norm(r.home)===norm(club)?'home':'away';
 // The current coach is the one named in the latest report; earlier matches under someone else are skipped.
 const latest=[...mine].reverse().find(r=>coachOf(r,sideOf(r)));
 const coach=latest?coachOf(latest,sideOf(latest)):null;
 const used=coach?mine.filter(r=>{const c=coachOf(r,sideOf(r));return !c||norm(c)===norm(coach)}):mine;
 const matches:SubMatch[]=[];
 const off=new Map<number,PlayerCount&{mins:number[]}>(),on=new Map<number,PlayerCount&{mins:number[]}>();
 const starts=new Map<number,number>(),benchApps=new Map<number,number>();
 const subGoals:SubstitutionHabits['subGoals']=[];
 for(const r of used){
  const s=sideOf(r),o:Side=s==='home'?'away':'home';
  const person=(n:number):SubPlayer|null=>{const p=r.lineups[s].find(x=>x.number===n);return p?{number:p.number,name:p.name,nameTh:p.nameTh??null,position:p.position}:null};
  for(const p of r.lineups[s])if(p.starter)starts.set(p.number,(starts.get(p.number)??0)+1);else benchApps.set(p.number,(benchApps.get(p.number)??0)+1);
  // Events are listed in match order; a goal and a change in the same minute keep that order.
  const events=r.events.map((e,i)=>({e,i})).sort((a,b)=>sortKey(a.e.minute)-sortKey(b.e.minute)||a.i-b.i).map(x=>x.e);
  let us=0,them=0;const subs:SubEvent[]=[];const cameOn=new Map<number,number|string>();
  for(const e of events){
   if(GOALS.has(e.type)){const forUs=e.type==='own_goal'?e.side===o:e.side===s;if(forUs)us++;else them++;
    if(e.side===s&&e.type!=='own_goal'&&cameOn.has(e.player)){const p=person(e.player);if(p)subGoals.push({name:p.name,nameTh:p.nameTh,number:p.number,minute:e.minute,cameOn:cameOn.get(e.player)!,date:r.date,opponent:s==='home'?r.away:r.home});}
    continue}
   if(e.type!=='substitution'||e.side!==s)continue;
   const inP=person(e.player);if(!inP)continue;
   const outP=e.out!==undefined?person(e.out):null;
   const a=pos(inP.position),b=pos(outP?.position);
   const kind:ChangeKind|null=a&&b?(RANK[a]>RANK[b]?'attacking':RANK[a]<RANK[b]?'defensive':'like'):null;
   const state:ScoreState=us>them?'leading':us<them?'trailing':'level';
   subs.push({minute:e.minute,base:base(e.minute),state,margin:us-them,kind,on:inP,off:outP,halfTime:base(e.minute)===46&&!String(e.minute).includes('+')});
   cameOn.set(inP.number,e.minute);
   const add=(m:typeof on,p:SubPlayer)=>{const x=m.get(p.number)??{...p,times:0,of:0,avgMinute:0,goals:0,goalMinutes:[],mins:[]};x.times++;x.mins.push(base(e.minute));m.set(p.number,x)};
   add(on,inP);if(outP)add(off,outP);
  }
  const scored=s==='home'?r.homeScore:r.awayScore,conceded=s==='home'?r.awayScore:r.homeScore;
  matches.push({date:r.date,opponent:s==='home'?r.away:r.home,home:s==='home',scored,conceded,result:scored>conceded?'W':scored<conceded?'L':'D',subs,coach:coachOf(r,s)});
 }
 for(const g of subGoals){const x=on.get(g.number);if(x){x.goals++;x.goalMinutes.push(`${g.minute}′`)}}
 const finish=(m:typeof on,of:Map<number,number>)=>[...m.values()].map(({mins,...x})=>({...x,of:of.get(x.number)??x.times,avgMinute:Math.round(avg(mins)??0)}));
 const all=matches.flatMap(m=>m.subs);
 const firsts=matches.filter(m=>m.subs.length).map(m=>m.subs[0]);
 const windows:SubstitutionHabits['windows']=[
  {label:'1-45',count:all.filter(x=>x.base<=45).length},{label:'HT',count:all.filter(x=>x.halfTime).length},
  {label:'47-60',count:all.filter(x=>!x.halfTime&&x.base>45&&x.base<=60).length},{label:'61-75',count:all.filter(x=>x.base>60&&x.base<=75).length},
  {label:'76-90+',count:all.filter(x=>x.base>75).length}];
 const state=(st:ScoreState)=>{const xs=all.filter(x=>x.state===st),fs=firsts.filter(x=>x.state===st);
  return {subs:xs.length,avgMinute:avg(xs.map(x=>x.base)),attacking:xs.filter(x=>x.kind==='attacking').length,like:xs.filter(x=>x.kind==='like').length,defensive:xs.filter(x=>x.kind==='defensive').length,firstSubAvg:avg(fs.map(x=>x.base)),matches:fs.length}};
 const maxUsed=Math.max(0,...matches.map(m=>m.subs.length));
 return {coach,matches,skippedOtherCoach:mine.length-used.length,totalSubs:all.length,avgSubs:matches.length?all.length/matches.length:0,
  usedAll:matches.filter(m=>m.subs.length>=5).length,maxUsed,
  firstSub:{avg:avg(firsts.map(x=>x.base)),median:median(firsts.map(x=>x.base)),earliest:firsts.length?Math.min(...firsts.map(x=>x.base)):null,latest:firsts.length?Math.max(...firsts.map(x=>x.base)):null,halfTimeMatches:firsts.filter(x=>x.halfTime).length},
  windows,byState:{leading:state('leading'),level:state('level'),trailing:state('trailing')},
  offMost:finish(off,starts).sort((a,b)=>b.times-a.times||a.avgMinute-b.avgMinute).slice(0,6),
  onMost:finish(on,benchApps).sort((a,b)=>b.times-a.times||a.avgMinute-b.avgMinute).slice(0,6),
  subGoals};
}
