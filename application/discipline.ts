/**
 * Card watch (presentation only): who misses a club's next league match and who is one yellow card away,
 * counted from the official match reports of that league and the competition's card rules
 * (data/competition-rules.json, with its sources and confirmation status).
 *
 * Counting rules, all stated on the page:
 * - league matches only (cup cards are counted in their own competition);
 * - yellow-card thresholds and match bans come from the rules file;
 * - a sending-off (straight red or second yellow) bans at least the next match; the disciplinary
 *   committee can add more, which the data does not show;
 * - the first yellow of a match that ends in a second yellow is not added to the running total;
 * - a ban is served by the club's next league matches, in date order.
 */
import rulesFile from '../data/competition-rules.json';
import type {MatchReport} from './match-report';
import type {PublicDataset} from './public-dataset';

export type CardRules={yellowBans:{at:number;matches:number}[];redCardMinimumBan:number;status:string;sources:{title:string;url:string;retrievedAt:string}[]};
/** Table zone. Negative positions count from the bottom of the table or region (-1 = last), so one rule fits regions of
 *  different sizes (Thai League 3). */
export type ZoneKind='champion'|'asia'|'asia2'|'promotion'|'playoff'|'qualify'|'relegation';
/** `confirmed: false` = carried over from last season and not in this season's announcement (shown with a caveat). */
export type ZoneRule={from:number;to:number;kind:ZoneKind;label:string;confirmed?:boolean};
export type RuleSource={title:string;url:string;retrievedAt:string};
/** A league's season format as announced (Thai League 3: zones, national stage, promotion, relegation), step by step. */
export type SeasonFormat={status:string;steps:{kind:string;text:string}[];sources:RuleSource[]};
type RulesFile={leagues:Record<string,{zones?:ZoneRule[];cards?:CardRules;status:string;statusNote?:string;format?:Record<string,SeasonFormat>;sources:RuleSource[]}>};
const rules=rulesFile as unknown as RulesFile;
/** The format of a league for one season, when it is recorded. */
export function seasonFormat(kind:string|null|undefined,season:string|null|undefined):SeasonFormat|null{return kind&&season?rules.leagues[kind]?.format?.[season]??null:null;}

export type DisciplineEntry={number:number;name:string;nameTh:string|null;yellows:number;
 /** League matches still to serve before playing again (0 = available). */ matchesLeft:number;
 reason:'yellow'|'red'|null;cardDate:string|null;
 /** Dates of league matches where he was sent off for a second yellow. Those two yellows are not added to the
  *  running count (they bring a red-card ban instead); the league's season stats count both (12 Nov 2026: #23 at
  *  Police Tero, official 6, counted 4). Lets the card table say why the two numbers differ. */
 secondYellowDates?:string[];
 /** Every league sending-off this season, oldest first (12 Nov 2026, testers: our top scorer's straight red was on the
  *  match report but nowhere in the card table or availability). The ban's real length is not in the official data. */
 sentOff?:SendingOff[]};
export type SendingOff={date:string;minute:string;/** true = second yellow; false = straight red. */ second:boolean};
export type ClubDiscipline={club:string;nextMatch:{date:string|null;opponent:string;home:boolean}|null;
 suspended:DisciplineEntry[];atRisk:DisciplineEntry[];
 /** Sendings-off in the club's last {@link RECENT} finished league matches, newest first: shown next to availability even
  *  when the minimum ban is already counted as served, because a longer ban would not be in the data. */
 recentSendingsOff:(DisciplineEntry&SendingOff)[];
 /** Every player with a card this season, closest to a ban first (11 Nov 2026, tester: "a team table of yellow cards,
  *  and how many more until a ban"). `toBan` = yellows still to come before the next ban; null without a yellow rule. */
 cards:(DisciplineEntry&{toBan:number|null})[];
 rules:CardRules;reportsRead:number;
 /** The club's finished matches in this competition: when it is more than reportsRead, a card may be missing. */
 finishedMatches:number;
 tournament:number;/** false = this competition's yellow-card rule is not recorded: only sending-offs are counted. */ yellowRule:boolean};

/** Used when a competition's card rules are not recorded: a sending-off still bans at least the next match. */
const SENDING_OFF_ONLY:CardRules={yellowBans:[],redCardMinimumBan:1,status:'general',sources:[]};

export function leagueRules(kind:string|null|undefined){return kind?rules.leagues[kind]??null:null;}
/** The league's zones as positions 1..teams for a table (or region) of this size. */
export function tableZones(kind:string|null|undefined,teams:number):ZoneRule[]{
 const at=(n:number)=>n<0?teams+1+n:n;
 return (leagueRules(kind)?.zones??[]).map(z=>({...z,from:at(z.from),to:at(z.to)})).filter(z=>z.from>=1&&z.to<=teams&&z.from<=z.to);
}

/** How many of the club's latest league matches count as "recent" for sendings-off. */
export const RECENT=3;
const key=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
const order=(m:number|string)=>{const [a,b]=String(m).split('+');return Number(a)+Number(b??0)/100;};

export function clubDiscipline(club:string,league:PublicDataset,kind:string,reports:readonly MatchReport[],season:string):ClubDiscipline|null{
 const cardRules=rules.leagues[kind]?.cards??SENDING_OFF_ONLY;
 const mine=reports.filter(r=>r.tournament===league.tournament&&r.season===season&&r.eventsAvailable!==false&&(key(r.home)===key(club)||key(r.away)===key(club)))
  .sort((a,b)=>a.date.localeCompare(b.date));
 // The club's finished league matches, in date order: each one after a card serves one match of a ban. Team names
 // compare the same way as the reports (12 Nov 2026, developer review: "POLICE TERO FC" found its reports but no
 // finished matches, so every ban looked unserved).
 const ours=(m:{home:string;away:string})=>key(m.home)===key(club)||key(m.away)===key(club);
 const finished=league.matches.filter(m=>ours(m)&&m.homeScore!==null&&m.awayScore!==null&&m.date).map(m=>m.date!).sort();
 // A fixture dated before the club's latest result was postponed or never played; it is not the next match.
 const latest=finished.at(-1)??'';
 const next=league.matches.filter(m=>ours(m)&&m.homeScore===null&&m.date&&m.date>=latest&&m.eventStatus!=='CANCELLED').sort((a,b)=>a.date!.localeCompare(b.date!))[0]??null;
 // One row per person: shirt number and the name on the sheet (12 Nov 2026, developer review: a new signing handed an
 // old number would inherit the previous player's yellows).
 const players=new Map<string,DisciplineEntry&{bans:{date:string;matches:number;reason:'yellow'|'red'}[];second:string[];sent:SendingOff[]}>();
 for(const r of mine){
  const side=key(r.home)===key(club)?'home':'away';
  const events=r.events.filter(e=>e.side===side).sort((a,b)=>order(a.minute)-order(b.minute));
  const sentOff=new Set(events.filter(e=>e.type==='second_yellow').map(e=>e.player));
  for(const e of events){
   if(e.type!=='yellow'&&e.type!=='red_card'&&e.type!=='second_yellow')continue;
   const who=r.lineups[side].find(p=>p.number===e.player);
   const id=`${e.player}|${who?key(who.name):''}`;
   const row=players.get(id)??{number:e.player,name:who?.name??`#${e.player}`,nameTh:who?.nameTh??null,yellows:0,matchesLeft:0,reason:null,cardDate:null,bans:[],second:[],sent:[]};
   if(e.type==='second_yellow')row.second.push(r.date);
   if(e.type!=='yellow')row.sent.push({date:r.date,minute:String(e.minute),second:e.type==='second_yellow'});
   if(e.type==='yellow'&&!sentOff.has(e.player)){
    row.yellows++;
    const ban=cardRules.yellowBans.find(b=>b.at===row.yellows);
    if(ban)row.bans.push({date:r.date,matches:ban.matches,reason:'yellow'});
   }else if(e.type!=='yellow'){
    row.bans.push({date:r.date,matches:cardRules.redCardMinimumBan,reason:'red'});
   }
   players.set(id,row);
  }
 }
 const out:DisciplineEntry[]=[];
 for(const row of players.values()){
  // Bans run one after another: each finished league match after the card serves one match of one ban.
  let pointer=0,left=0,last:typeof row.bans[number]|null=null;
  for(const ban of row.bans){
   const first=finished.findIndex(d=>d>ban.date);
   const start=Math.max(pointer,first<0?finished.length:first);
   const served=Math.min(ban.matches,finished.length-start);
   pointer=start+served;
   if(ban.matches>served){left+=ban.matches-served;last=ban;}
  }
  out.push({number:row.number,name:row.name,nameTh:row.nameTh,yellows:row.yellows,matchesLeft:left,reason:last?.reason??null,cardDate:last?.date??null,
   ...(row.second.length?{secondYellowDates:row.second}:{}),...(row.sent.length?{sentOff:row.sent}:{})});
 }
 const atThreshold=(y:number)=>cardRules.yellowBans.some(b=>b.at===y+1);
 const nextAt=(y:number)=>cardRules.yellowBans.map(b=>b.at).filter(at=>at>y).sort((a,b)=>a-b)[0]??null;
 const cards=out.filter(p=>p.yellows>0||p.matchesLeft>0||!!p.sentOff?.length).map(p=>{const at=nextAt(p.yellows);return {...p,toBan:at===null?null:at-p.yellows}})
  .sort((a,b)=>(b.matchesLeft>0?1:0)-(a.matchesLeft>0?1:0)||(a.toBan??99)-(b.toBan??99)||b.yellows-a.yellows||a.number-b.number);
 return {club,
  nextMatch:next?{date:next.date,opponent:key(next.home)===key(club)?next.away:next.home,home:key(next.home)===key(club)}:null,
  suspended:out.filter(p=>p.matchesLeft>0).sort((a,b)=>a.number-b.number),
  recentSendingsOff:recentOf(out,finished.slice(-RECENT),mine,club),
  atRisk:out.filter(p=>p.matchesLeft===0&&atThreshold(p.yellows)).sort((a,b)=>b.yellows-a.yellows||a.number-b.number),
  cards,
  rules:cardRules,reportsRead:mine.length,finishedMatches:finished.length,tournament:league.tournament,yellowRule:cardRules.yellowBans.length>0};
}

/** A sending-off still matters for availability only while the player has not been on a league team sheet since: a
 *  suspended player cannot be named, so a later sheet with his number means the ban is over (12 Nov 2026: #23 was sent
 *  off on 1 Nov and named on 7 Nov). */
function recentOf(rows:readonly DisciplineEntry[],dates:readonly string[],reports:readonly MatchReport[],club:string):(DisciplineEntry&SendingOff)[]{
 const recent=new Set(dates);
 const namedAfter=(n:number,date:string)=>reports.some(r=>r.date>date&&r.lineups[key(r.home)===key(club)?'home':'away'].some(p=>p.number===n));
 return rows.flatMap(p=>(p.sentOff??[]).filter(s=>recent.has(s.date)&&!namedAfter(p.number,s.date)).map(s=>({...p,...s}))).sort((a,b)=>b.date.localeCompare(a.date)||a.number-b.number);
}

/** Card watch for the club's next fixture in any competition (cards count within that competition). */
export function nextMatchDiscipline(club:string,datasets:readonly PublicDataset[],kindOf:(d:PublicDataset)=>string,reports:readonly MatchReport[],season:string,today:string){
 let best:{d:PublicDataset;date:string}|null=null;
 for(const d of datasets)for(const m of d.matches)
  if((m.home===club||m.away===club)&&m.homeScore===null&&m.date&&m.date>=today&&m.eventStatus!=='CANCELLED'&&(!best||m.date<best.date))best={d,date:m.date};
 return best?clubDiscipline(club,best.d,kindOf(best.d),reports,season):null;
}
