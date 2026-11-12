/**
 * Players who played for a club this season but are no longer in its official squad list (12 Nov 2026, tester at
 * Buriram: Zulj, Navarro and Tudorie started for us in September, then left; the squad table had no row for them, so
 * the club's minutes added up to 6,576′ instead of 6,930′, and Zulj's profile at his new club showed our minutes too).
 *
 * Their numbers for this club come from the official match reports: appearances and starts from the team sheets;
 * minutes, goals and cards from the reports whose events were read (null when some were not). Nothing is guessed:
 * where the player is now is named only when exactly one other club's current squad has the same full name. Being off
 * the list alone does not prove a move (Buriram's #31 and #40 played cup matches in late October and are on no list),
 * so the page says "moved, now at <club>" only for those found elsewhere and "not in the squad list" for the rest.
 */
import {archivedMatchReports,type MatchReport} from './match-report';
import {competitions,leagueOf,seasonData} from './football-store';
import type {PublicPlayer,PublicStats} from './public-dataset';
import type {TeamPlayer} from './team-players';

export type Departed={/** Club whose current squad has this player (same full name), when exactly one does. */to:string|null;toRowKey:string|null};
export type DepartedPlayer=TeamPlayer&{departed:Departed};

const key=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
const words=(n:string)=>new Set(n.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
const fullName=(n:string)=>[...words(n)].sort().join(' ');
const minuteOf=(m:number|string)=>typeof m==='number'?m:Number(String(m).split('+')[0])+Number(String(m).split('+')[1]??0)/100;
const shareWord=(a:string,b:string)=>{const x=words(a);return [...words(b)].some(w=>x.has(w));};

type Row={id:string;providerPersonId:number|null;number:number;name:string;nameTh:string|null;position:string|null;last:string;
 apps:number;starts:number;subIn:number;minutes:number;goals:number;yellows:number;reds:number;unread:number};

/**
 * @param tournaments the competitions to count (the league only, or every competition); null = every competition.
 * @param whereNow finds the player in another club's current squad by full name (or null).
 */
export function departedPlayers(club:string,squad:readonly TeamPlayer[],reports:readonly MatchReport[],season:string,tournaments:readonly number[]|null,
 whereNow:(name:string)=>{team:string;player:PublicPlayer}|null=()=>null):DepartedPlayer[]{
 const inSquad=(p:MatchReport['lineups']['home'][number])=>squad.some(s=>
  (p.providerPersonId!=null&&s.providerPersonId===p.providerPersonId)||
  (s.shirtNumber===p.number&&shareWord(s.name,p.name))||
  (!!fullName(p.name)&&fullName(s.name)===fullName(p.name)));
 const rows=new Map<string,Row>();
 for(const r of reports){
  if(r.season!==season||(tournaments&&!tournaments.includes(r.tournament)))continue;
  const side=key(r.home)===key(club)?'home':key(r.away)===key(club)?'away':null;if(!side)continue;
  const ev=r.eventsAvailable!==false?r.events.filter(e=>e.side===side):null;
  for(const p of r.lineups[side]??[]){
   if(inSquad(p))continue;
   const on=ev?.find(e=>e.type==='substitution'&&e.player===p.number)??null;
   // A named substitute counts only when the events show him coming on.
   if(!p.starter&&!on)continue;
   const id=p.providerPersonId!=null?`p${p.providerPersonId}`:fullName(p.name)||`${p.number}|${key(p.name)}`;
   const row=rows.get(id)??{id,providerPersonId:p.providerPersonId??null,number:p.number,name:p.name,nameTh:p.nameTh??null,position:p.position??null,last:'',
    apps:0,starts:0,subIn:0,minutes:0,goals:0,yellows:0,reds:0,unread:0};
   if(r.date>=row.last){row.last=r.date;row.number=p.number;row.position=p.position??row.position;}
   row.apps++;if(p.starter)row.starts++;else row.subIn++;
   if(!ev){row.unread++;rows.set(id,row);continue;}
   const off=ev.find(e=>e.type==='substitution'&&e.out===p.number)??null;
   const sent=ev.find(e=>(e.type==='second_yellow'||e.type==='red_card')&&e.player===p.number)??null;
   const end=Math.min(90,off?minuteOf(off.minute):90,sent?minuteOf(sent.minute):90);
   row.minutes+=p.starter?Math.round(end):on?Math.max(0,Math.round(end-minuteOf(on.minute))):0;
   row.goals+=ev.filter(e=>(e.type==='goal'||e.type==='penalty_goal')&&e.player===p.number).length;
   // Counted as the league's player stats do: a second yellow is a yellow and a sending-off.
   row.yellows+=ev.filter(e=>(e.type==='yellow'||e.type==='second_yellow')&&e.player===p.number).length;
   row.reds+=sent?1:0;
   rows.set(id,row);
  }
 }
 return [...rows.values()].map(row=>{
  const now=whereNow(row.name);
  const read=row.unread===0;
  const stats:PublicStats={appearances:row.apps,starts:row.starts,subIn:row.subIn,subOut:null,unusedSub:null,minutes:read?row.minutes:null,
   goals:read?row.goals:null,assists:null,penaltyGoals:null,ownGoals:null,yellowCards:read?row.yellows:null,redCards:read?row.reds:null,cleanSheets:null,goalsAgainst:null};
  const toRowKey=now?.player.providerPersonId!=null?`tl-person-${now.player.providerPersonId}`:null;
  return {rowKey:`departed-${row.id.replace(/\W+/g,'-')}`,providerPersonId:row.providerPersonId,shirtNumber:row.number,name:now?.player.name??row.name,
   nameTh:now?.player.nameTh??row.nameTh,position:row.position&&/^(GK|DF|MF|FW)$/.test(row.position)?row.position:'—',
   country:now?.player.nationality??'—',dateOfBirth:now?.player.dateOfBirth??null,heightCm:null,stats,personKey:null,seasonTotals:null,seasonCompetitions:[],
   weightKg:null,quotaZone:null,ageGroup:null,loanFromClubId:null,manOfTheMatch:null,photo:null,countryCode:now?.player.nationalityCode??null,
   departed:{to:now?.team??null,toRowKey}};
 }).sort((a,b)=>(b.stats.minutes??0)-(a.stats.minutes??0));
}

/** Index of the current squads by full name. The departed club's own lists are ignored (a cup squad registered earlier
 *  can still list the player); a name found at two other clubs finds nobody. */
export function squadIndex(squads:readonly {team:string;players:readonly PublicPlayer[]}[]){
 const map=new Map<string,{team:string;player:PublicPlayer}[]>();
 for(const s of squads)for(const p of s.players){const k=fullName(p.name);if(k)map.set(k,[...(map.get(k)??[]),{team:s.team,player:p}]);}
 return (club:string)=>(name:string)=>{
  const hits=(map.get(fullName(name))??[]).filter(h=>key(h.team)!==key(club));
  return new Set(hits.map(h=>key(h.team))).size===1?hits[0]:null;
 };
}

/** Departed players of a club in the current season: its league only, or every competition. */
export function departedFor(club:string,squad:readonly TeamPlayer[],leagueOnly:boolean):DepartedPlayer[]{
 const league=leagueOf(club)?.tournament??null;
 const index=squadIndex(competitions().flatMap(d=>d.teams.map(t=>({team:t.name,players:d.squads[String(t.id)]??[]}))));
 return departedPlayers(club,squad,archivedMatchReports,seasonData().seasonLabel,leagueOnly&&league!==null?[league]:null,index(club));
}
export const isDeparted=(p:TeamPlayer):p is DepartedPlayer=>'departed' in p;
