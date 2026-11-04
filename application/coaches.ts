/**
 * Head coaches (owner, 3 Nov 2026: a Coaches tab, a page per coach, and the coach shown where clubs and matches are).
 * Read from data/public/coaches.json (scripts/tl-sync/coaches.mjs): the head coach of each team in each match, as
 * printed on the official starting list. Rules agreed with the owner:
 *  - names in the official (English) spelling;
 *  - a match whose list names no head coach is not counted for anyone;
 *  - a name that appears for one match between two matches of the same coach is a note, not a change of coach.
 * "Since" is the first match with the name on the sheet, not the club's announcement. Pure functions + one loader.
 */
export type SubSummary=[count:number,firstMinute:number|null,halfTime:number];
type Row=[id:number,tournament:number,date:string,home:string,away:string,homeScore:number,awayScore:number,
 homeCoach:number|null,awayCoach:number|null,homeFormation:string|null,awayFormation:string|null,homeSubs:SubSummary|null,awaySubs:SubSummary|null];
export type Follower={key:string;personId:number|null;name:string|null;nameTh:string|null;position:string|null;now:{team:string;season:string}|null;spells:{team:string;season:string;apps:number}[]};
export type CoachIndexFile={schemaVersion:1;names:string[];competitions:{tournament:number;season:string;kind:string}[];matches:Row[];followers:Record<string,Follower[]>;generatedAt?:string|null;
 /** Coaches printed in more than one way on the official lists (shown name first; owner agreed to join them). */
 spellings?:Record<string,string[]>};
export type CoachGame={id:number;tournament:number;season:string;kind:string;date:string;club:string;opponent:string;home:boolean;
 gf:number;ga:number;result:'W'|'D'|'L';coach:string|null;opponentCoach:string|null;formation:string|null;subs:SubSummary|null};
export type Spell={coach:string;club:string;from:string;to:string;games:CoachGame[]};
export type OneOff={coach:string;club:string;game:CoachGame;between:string};
export type Record_={n:number;w:number;d:number;l:number;gf:number;ga:number;ppg:number|null};

const up=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
export const sameClub=(a:string,b:string)=>up(a)===up(b);

/** Two rows per match, one per team, oldest first. */
export function coachGames(file:CoachIndexFile):CoachGame[]{
 const comp=new Map(file.competitions.map(c=>[c.tournament,c]));
 const out:CoachGame[]=[];
 for(const m of file.matches){
  const c=comp.get(m[1]);if(!c)continue;
  for(const home of [true,false]){
   const gf=home?m[5]:m[6],ga=home?m[6]:m[5],me=home?m[7]:m[8],them=home?m[8]:m[7];
   out.push({id:m[0],tournament:m[1],season:c.season,kind:c.kind,date:m[2],club:home?m[3]:m[4],opponent:home?m[4]:m[3],home,gf,ga,
    result:gf>ga?'W':gf<ga?'L':'D',coach:me===null?null:file.names[me]??null,opponentCoach:them===null?null:file.names[them]??null,
    formation:home?m[9]:m[10],subs:home?m[11]:m[12]});
  }
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);
}

export function record(games:readonly CoachGame[]):Record_{
 const w=games.filter(g=>g.result==='W').length,d=games.filter(g=>g.result==='D').length,l=games.length-w-d;
 return {n:games.length,w,d,l,gf:games.reduce((s,g)=>s+g.gf,0),ga:games.reduce((s,g)=>s+g.ga,0),ppg:games.length?(3*w+d)/games.length:null};
}

/**
 * The coaches of one club in order (every competition): a run of matches with the same name is a spell; matches
 * with no name are skipped; a single match under another name between two matches of the same coach is a note.
 */
export function clubSpells(games:readonly CoachGame[],club:string):{spells:Spell[];oneOffs:OneOff[]}{
 const mine=games.filter(g=>sameClub(g.club,club)&&g.coach);
 const runs:Spell[]=[];
 for(const g of mine){const last=runs[runs.length-1];if(last&&last.coach===g.coach){last.to=g.date;last.games.push(g);}else runs.push({coach:g.coach!,club:g.club,from:g.date,to:g.date,games:[g]});}
 const spells:Spell[]=[],oneOffs:OneOff[]=[];
 for(let i=0;i<runs.length;i++){
  const r=runs[i],prev=spells[spells.length-1],next=runs[i+1];
  if(r.games.length===1&&prev&&next&&prev.coach===next.coach&&r.coach!==prev.coach){oneOffs.push({coach:r.coach,club:r.club,game:r.games[0],between:prev.coach});continue;}
  if(prev&&prev.coach===r.coach){prev.to=r.to;prev.games.push(...r.games);continue;}
  spells.push({...r,games:[...r.games]});
 }
 return {spells,oneOffs};
}

const clubsOf=(games:readonly CoachGame[])=>[...new Map(games.map(g=>[up(g.club),g.club])).values()];
/** Every spell of every club (one-off names left out), keyed for reuse. */
export function allSpells(games:readonly CoachGame[]){
 const spells:Spell[]=[],oneOffs:OneOff[]=[];
 for(const club of clubsOf(games)){const s=clubSpells(games,club);spells.push(...s.spells);oneOffs.push(...s.oneOffs);}
 return {spells,oneOffs};
}
/** A coach's spells (newest first), plus the one-off matches on his name. */
export function coachSpells(spells:readonly Spell[],coach:string){
 return spells.filter(s=>s.coach===coach).sort((a,b)=>b.to.localeCompare(a.to));
}
/** The club's coach now: the last spell (its latest match). */
export function currentSpell(spells:readonly Spell[],club:string):Spell|null{
 return spells.filter(s=>sameClub(s.club,club)).sort((a,b)=>b.to.localeCompare(a.to))[0]??null;
}
/** Career rows: one per season × club × league/cups, newest first. */
export function careerRows(spells:readonly Spell[],coach:string){
 const rows=new Map<string,{season:string;club:string;league:boolean;kind:string;games:CoachGame[]}>();
 for(const s of coachSpells(spells,coach))for(const g of s.games){
  const league=g.kind!=='cup',k=`${g.season}|${up(g.club)}|${league?g.kind:'cup'}`;
  const r=rows.get(k)??{season:g.season,club:g.club,league,kind:league?g.kind:'cup',games:[]};r.games.push(g);rows.set(k,r);
 }
 return [...rows.values()].map(r=>({...r,from:r.games[0].date,to:r.games[r.games.length-1].date,record:record(r.games)}))
  .sort((a,b)=>b.season.localeCompare(a.season)||b.to.localeCompare(a.to)||Number(b.league)-Number(a.league));
}

export type FormLetter='W'|'D'|'L';
export type CoachTableRow={coach:string;club:string;since:string;record:Record_;rank:number|null;
 /** League matches under him without conceding / without scoring. */ cleanSheets:number;failedToScore:number;
 /** His last five league matches with the club, oldest first. */ form:CoachGame[];
 /** Matches in the spell, every competition. */ spellGames:number;
 /** The club's table position now (set by the page from the official standings; null = unknown). */ position?:number|null};
const inScope=(clubs:ReadonlySet<string>|null|undefined,club:string)=>!clubs||clubs.has(up(club));
/** A set of club names for a scope (a league zone), compared the way the coach data compares clubs. */
export const clubScope=(names:readonly string[]|null|undefined)=>names?new Set(names.map(up)):null;
/**
 * The coaches of a league now, by points per league match in their current spell with the club (ties share a rank).
 * Coaches with fewer than `min` league matches are listed after, unranked. `clubs` limits it to one zone's clubs.
 */
export function leagueCoachTable(games:readonly CoachGame[],spells:readonly Spell[],tournament:number,min=3,clubs?:ReadonlySet<string>|null):CoachTableRow[]{
 const list=clubsOf(games.filter(g=>g.tournament===tournament)).filter(c=>inScope(clubs,c));
 const rows:CoachTableRow[]=[];
 for(const club of list){
  const s=currentSpell(spells,club);if(!s)continue;
  const league=s.games.filter(g=>g.tournament===tournament);
  if(!league.length)continue;
  rows.push({coach:s.coach,club,since:s.from,record:record(league),rank:null,cleanSheets:league.filter(g=>g.ga===0).length,
   failedToScore:league.filter(g=>g.gf===0).length,form:league.slice(-5),spellGames:s.games.length});
 }
 const ranked=rows.filter(r=>r.record.n>=min).sort((a,b)=>(b.record.ppg??0)-(a.record.ppg??0)||b.record.n-a.record.n||a.coach.localeCompare(b.coach));
 const rest=rows.filter(r=>r.record.n<min).sort((a,b)=>b.record.n-a.record.n||a.coach.localeCompare(b.coach));
 ranked.forEach((r,i)=>{const prev=ranked[i-1];r.rank=prev&&Math.abs((prev.record.ppg??0)-(r.record.ppg??0))<1e-9?prev.rank:i+1;});
 return [...ranked,...rest];
}
/**
 * League matches a coach needs before he is ranked: half the median number of league matches the scope's clubs have
 * played (rounded up), never fewer than 3 — a coach with a short run is listed, not put at the top.
 */
export function rankMinimum(games:readonly CoachGame[],tournament:number,clubs?:ReadonlySet<string>|null):number{
 const per=new Map<string,number>();
 for(const g of games)if(g.tournament===tournament&&inScope(clubs,g.club))per.set(up(g.club),(per.get(up(g.club))??0)+1);
 const counts=[...per.values()].sort((a,b)=>a-b);
 if(!counts.length)return 3;
 const mid=counts.length%2?counts[(counts.length-1)/2]:(counts[counts.length/2-1]+counts[counts.length/2])/2;
 return Math.max(3,Math.ceil(mid/2));
}
export type CoachSort='ppg'|'n'|'wdl'|'winPct'|'gfPm'|'gaPm'|'cleanSheets'|'position'|'since';
/** Sorts where a lower value is better (conceded, table position, the earliest first match = longest in charge). */
export const ASCENDING_SORTS:ReadonlySet<CoachSort>=new Set<CoachSort>(['gaPm','position','since']);
export function coachSortValue(r:CoachTableRow,key:CoachSort):number|null{
 const n=r.record.n;
 switch(key){
  case 'ppg':return r.record.ppg;
  case 'n':return n;
  case 'wdl':return n?r.record.w*1000+r.record.d:null;
  case 'winPct':return n?r.record.w/n:null;
  case 'gfPm':return n?r.record.gf/n:null;
  case 'gaPm':return n?r.record.ga/n:null;
  case 'cleanSheets':return r.cleanSheets;
  case 'position':return r.position??null;
  case 'since':return Date.parse(r.since+'T00:00:00Z');
 }
}
/**
 * The table in any column's order: coaches with at least `min` league matches are ranked (equal values share a rank;
 * an unknown value goes after them, unranked); the others follow, unranked, by matches.
 */
export function sortCoachTable(rows:readonly CoachTableRow[],key:CoachSort,min:number):CoachTableRow[]{
 const asc=ASCENDING_SORTS.has(key);
 const eligible=rows.filter(r=>r.record.n>=min);
 const known=eligible.filter(r=>coachSortValue(r,key)!==null),unknown=eligible.filter(r=>coachSortValue(r,key)===null);
 const v=(r:CoachTableRow)=>coachSortValue(r,key)!;
 known.sort((a,b)=>(asc?v(a)-v(b):v(b)-v(a))||(b.record.ppg??0)-(a.record.ppg??0)||b.record.n-a.record.n||a.coach.localeCompare(b.coach));
 const ranked=known.map(r=>({...r,rank:null as number|null}));
 ranked.forEach((r,i)=>{const prev=ranked[i-1];r.rank=prev&&Math.abs(v(prev)-v(r))<1e-9?prev.rank:i+1;});
 const rest=[...unknown,...rows.filter(r=>r.record.n<min).sort((a,b)=>b.record.n-a.record.n||a.coach.localeCompare(b.coach))].map(r=>({...r,rank:null}));
 return [...ranked,...rest];
}
export type CoachLeader={row:CoachTableRow;value:number};
/** The scope's leaders: best points per match, most scored and fewest conceded per match (ranked coaches only), and
 *  the longest in charge (earliest first match, any number of matches). Null when nobody qualifies. */
export function coachLeaders(rows:readonly CoachTableRow[],min:number){
 const ranked=rows.filter(r=>r.record.n>=min&&r.record.n>0);
 const best=(f:(r:CoachTableRow)=>number,asc=false):CoachLeader|null=>{let top:CoachLeader|null=null;for(const r of ranked){const v=f(r);if(!top||(asc?v<top.value:v>top.value)||(Math.abs(v-top.value)<1e-9&&r.record.n>top.row.record.n))top={row:r,value:v};}return top;};
 let longest:CoachLeader|null=null;
 for(const r of rows){const v=Date.parse(r.since+'T00:00:00Z');if(!longest||v<longest.value||(v===longest.value&&r.spellGames>longest.row.spellGames))longest={row:r,value:v};}
 return {ppg:best(r=>r.record.ppg??0),scored:best(r=>r.record.gf/r.record.n),conceded:best(r=>r.record.ga/r.record.n,true),longest};
}
/** Ranks shared by two or more coaches ("4=") are marked. */
export const sharedRank=(rows:readonly CoachTableRow[],rank:number|null)=>rank!==null&&rows.filter(r=>r.rank===rank).length>1;

export type CoachChange={club:string;from:string|null;to:string;date:string;games:number;preseason:boolean;
 /** The club's league record this season under the previous coach / under the new one (null = no league match). */
 before:Record_|null;after:Record_|null};
/**
 * Changes of coach at the clubs of a competition during one season: a new spell starting that season, against the
 * club's previous spell (a change over the close season is marked). Newest first. `clubs` limits it to one zone.
 */
export function seasonChanges(games:readonly CoachGame[],spells:readonly Spell[],tournament:number,clubs?:ReadonlySet<string>|null):CoachChange[]{
 const season=games.find(g=>g.tournament===tournament)?.season;if(!season)return [];
 const out:CoachChange[]=[];
 const league=(s:Spell)=>{const list=s.games.filter(g=>g.tournament===tournament);return list.length?record(list):null;};
 for(const club of clubsOf(games.filter(g=>g.tournament===tournament)).filter(c=>inScope(clubs,c))){
  const mine=spells.filter(s=>sameClub(s.club,club)).sort((a,b)=>a.from.localeCompare(b.from));
  mine.forEach((s,i)=>{
   if(!s.games.some(g=>g.season===season))return;
   const prev=mine[i-1]??null;
   if(!prev)return;
   const startsHere=s.games[0].season===season;if(!startsHere)return;
   out.push({club,from:prev.coach,to:s.coach,date:s.from,games:s.games.length,preseason:prev.games[prev.games.length-1].season!==season,before:league(prev),after:league(s)});
  });
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date));
}

export function headToHead(spells:readonly Spell[],a:string,b:string){
 return coachSpells(spells,a).flatMap(s=>s.games).filter(g=>g.opponentCoach===b).sort((x,y)=>y.date.localeCompare(x.date));
}
export function formationCounts(games:readonly CoachGame[]){
 const m=new Map<string,number>();for(const g of games)if(g.formation)m.set(g.formation,(m.get(g.formation)??0)+1);
 return {read:[...m.values()].reduce((s,n)=>s+n,0),of:games.length,list:[...m.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
}
export function subHabits(games:readonly CoachGame[]){
 const read=games.filter(g=>g.subs);
 const subs=read.reduce((s,g)=>s+g.subs![0],0),firsts=read.map(g=>g.subs![1]).filter((x):x is number=>x!==null);
 return {matches:read.length,perMatch:read.length?subs/read.length:null,firstAvg:firsts.length?firsts.reduce((s,x)=>s+x,0)/firsts.length:null,halfTime:read.reduce((s,g)=>s+g.subs![2],0),total:subs};
}
export type Splits={home:Record_;away:Record_;league:Record_;cups:Record_;cleanSheets:number;failedToScore:number;biggestWin:CoachGame|null;heaviestDefeat:CoachGame|null};
const widerWin=(g:CoachGame,than:CoachGame|null)=>!than||g.gf-g.ga>than.gf-than.ga||(g.gf-g.ga===than.gf-than.ga&&(g.gf>than.gf||(g.gf===than.gf&&g.date>than.date)));
const widerDefeat=(g:CoachGame,than:CoachGame|null)=>!than||g.gf-g.ga<than.gf-than.ga||(g.gf-g.ga===than.gf-than.ga&&(g.ga>than.ga||(g.ga===than.ga&&g.date>than.date)));
/** A run of matches split home/away and league/cups, with clean sheets, blanks and the widest win and defeat. */
export function splits(games:readonly CoachGame[]):Splits{
 let biggestWin:CoachGame|null=null,heaviestDefeat:CoachGame|null=null;
 for(const g of games){if(g.gf>g.ga&&widerWin(g,biggestWin))biggestWin=g;if(g.gf<g.ga&&widerDefeat(g,heaviestDefeat))heaviestDefeat=g;}
 return {home:record(games.filter(g=>g.home)),away:record(games.filter(g=>!g.home)),league:record(games.filter(g=>g.kind!=='cup')),cups:record(games.filter(g=>g.kind==='cup')),
  cleanSheets:games.filter(g=>g.ga===0).length,failedToScore:games.filter(g=>g.gf===0).length,biggestWin,heaviestDefeat};
}
/**
 * League matches against the top and the bottom half of the table as it stands now (`place` gives an opponent's
 * position and the size of its table or zone; null = not in that table, counted apart).
 */
export function vsTableHalves(games:readonly CoachGame[],place:(club:string)=>{rank:number;size:number}|null){
 const top:CoachGame[]=[],bottom:CoachGame[]=[];let unknown=0;
 for(const g of games){const p=place(g.opponent);if(!p){unknown++;continue;}(p.rank<=p.size/2?top:bottom).push(g);}
 return {top:record(top),bottom:record(bottom),unknown};
}
/**
 * When a spell began this season straight after another coach's at the same club: both coaches' league records at
 * the club this season (the predecessor's is null when he had no league match this season). Null otherwise.
 */
export function spellImpact(spells:readonly Spell[],spell:Spell,season:string){
 if(spell.games[0]?.season!==season)return null;
 const mine=spells.filter(s=>sameClub(s.club,spell.club)).sort((a,b)=>a.from.localeCompare(b.from));
 const i=mine.findIndex(s=>s.coach===spell.coach&&s.from===spell.from);
 const prev=i>0?mine[i-1]:null;if(!prev)return null;
 const league=(s:Spell)=>{const list=s.games.filter(g=>g.season===season&&g.kind!=='cup');return list.length?record(list):null;};
 return {predecessor:prev.coach,before:league(prev),after:league(spell)};
}
export type CoachHit={coach:string;score:number;latest:Spell|null;current:boolean;club:string|null};
const SEP=/[\s.\-'’()]+/g;
const fold=(s:string)=>s.toLowerCase().normalize('NFC').replace(SEP,'');
function textScore(text:string,q:string):number{
 const t=fold(text);if(!t||!q)return 0;
 if(t===q)return 100;if(t.startsWith(q))return 90;
 const parts=text.toLowerCase().normalize('NFC').split(SEP).filter(Boolean);
 for(let i=1;i<parts.length;i++)if(parts.slice(i).join('').startsWith(q))return 80;
 return t.includes(q)?55:0;
}
/**
 * Finds coaches by name (any word, word start, spaces ignored) or by club (any of its names, e.g. English and Thai —
 * a club finds every coach it has had, the current one first). Best match first, then current coaches before former
 * ones, then the most recent. `currentSeason` = the newest season with data (a spell that ended before is not current).
 */
export function searchCoaches(names:readonly string[],spells:readonly Spell[],query:string,clubNames:(club:string)=>readonly (string|null|undefined)[],currentSeason:string):CoachHit[]{
 const q=fold(query);if(q.length<2)return [];
 const hits=new Map<string,CoachHit>();
 const isCurrent=(s:Spell|null)=>Boolean(s&&s.games[s.games.length-1].season===currentSeason&&currentSpell(spells,s.club)?.coach===s.coach);
 const add=(coach:string,score:number,club:string|null)=>{const prev=hits.get(coach);if(prev&&prev.score>=score)return;const latest=coachSpells(spells,coach)[0]??null;hits.set(coach,{coach,score,latest,current:isCurrent(latest),club:club??prev?.club??null});};
 for(const n of names){const sc=textScore(n,q);if(sc)add(n,sc,null);}
 for(const club of clubsOf(spells.map(s=>s.games[0]))){
  const sc=Math.max(textScore(club,q),...clubNames(club).filter((x):x is string=>Boolean(x)).map(x=>textScore(x,q)));
  if(!sc)continue;
  const now=currentSpell(spells,club);
  for(const s of spells.filter(x=>sameClub(x.club,club)))add(s.coach,sc-20+(now&&now.coach===s.coach?5:0),club);
 }
 return [...hits.values()].sort((a,b)=>b.score-a.score||Number(b.current)-Number(a.current)||(b.latest?.to??'').localeCompare(a.latest?.to??'')||a.coach.localeCompare(b.coach));
}
export type CoachSummary={coach:string;current:boolean;latest:Spell;clubs:string[];
 /** League matches per league level coached ("T1" → 24). */ levels:Record<string,number>;
 league:Record_;all:Record_;cleanSheets:number;formation:{name:string;n:number;read:number}|null;firstSub:number|null;
 /** The latest arrival straight after another coach: the club's league points per match before → after (that season). */
 impact:{club:string;season:string;predecessor:string;before:Record_;after:Record_;delta:number}|null;
 firstMatch:string;lastMatch:string};
/**
 * One line per coach for recruiting (owner, 4 Nov 2026: "ระบบค้นหาโค้ช … user คือผู้จัดการทีมไว้หาโค้ช"): whether he
 * is in charge of a club now, the league levels he has coached at, his league and overall records, clean sheets, main
 * formation, average first substitution, and how the club's results moved when he last took over from someone.
 * Everything from the official starting lists (since 2025/26); `currentSeason` = newest season with data.
 */
export function coachSummaries(spells:readonly Spell[],currentSeason:string):CoachSummary[]{
 const by=new Map<string,Spell[]>();
 for(const s of spells){const l=by.get(s.coach)??[];l.push(s);by.set(s.coach,l);}
 const out:CoachSummary[]=[];
 for(const [coach,list] of by){
  list.sort((a,b)=>b.to.localeCompare(a.to));
  const latest=list[0],games=list.flatMap(s=>s.games),league=games.filter(g=>g.kind!=='cup');
  const levels:Record<string,number>={};for(const g of league)levels[g.kind]=(levels[g.kind]??0)+1;
  const f=formationCounts(games),subs=subHabits(games);
  let impact:CoachSummary['impact']=null;
  for(const sp of list){const im=spellImpact(spells,sp,sp.games[0].season);
   if(im&&im.before&&im.after&&im.before.ppg!==null&&im.after.ppg!==null){impact={club:sp.club,season:sp.games[0].season,predecessor:im.predecessor,before:im.before,after:im.after,delta:im.after.ppg-im.before.ppg};break;}}
  out.push({coach,current:latest.games[latest.games.length-1].season===currentSeason&&currentSpell(spells,latest.club)?.coach===coach,latest,
   clubs:[...new Map(list.map(s=>[up(s.club),s.club])).values()],levels,league:record(league),all:record(games),cleanSheets:games.filter(g=>g.ga===0).length,
   formation:f.list[0]?{name:f.list[0][0],n:f.list[0][1],read:f.read}:null,firstSub:subs.firstAvg,impact,
   firstMatch:list[list.length-1].from,lastMatch:latest.to});
 }
 return out;
}
export type FinderFilters={status:'all'|'available'|'employed';levels:string[];minLeague:number;minPpg:number|null;formation:string|null;
 attack:boolean;defence:boolean;improved:boolean;text:string};
export const emptyFinder:FinderFilters={status:'all',levels:[],minLeague:0,minPpg:null,formation:null,attack:false,defence:false,improved:false,text:''};
/** Thresholds behind the style filters (league matches): "scores a lot" and "tight at the back". */
export const FINDER_ATTACK=1.5,FINDER_DEFENCE=1.0;
export type FinderSort='ppg'|'n'|'gf'|'ga'|'impact'|'recent';
/**
 * Filters and orders coach summaries. `clubNames` gives a club's other names (Thai) for the text filter. With a
 * performance order, coaches under `minForRank` league matches go after the rest (a 3-match spell does not top the list).
 */
export function findCoaches(list:readonly CoachSummary[],f:FinderFilters,sort:FinderSort,clubNames:(club:string)=>readonly (string|null|undefined)[]=()=>[],minForRank=10):CoachSummary[]{
 const q=fold(f.text);
 const perMatch=(x:number,r:Record_)=>r.n?x/r.n:null;
 const hit=(c:CoachSummary)=>{
  if(f.status==='available'&&c.current)return false;if(f.status==='employed'&&!c.current)return false;
  if(f.levels.length&&!f.levels.some(l=>(c.levels[l]??0)>0))return false;
  if(c.league.n<f.minLeague)return false;
  if(f.minPpg!==null&&(c.league.ppg===null||c.league.ppg<f.minPpg))return false;
  if(f.formation&&c.formation?.name!==f.formation)return false;
  if(f.attack&&!((perMatch(c.league.gf,c.league)??0)>=FINDER_ATTACK))return false;
  if(f.defence&&!((perMatch(c.league.ga,c.league)??99)<=FINDER_DEFENCE))return false;
  if(f.improved&&!(c.impact&&c.impact.delta>0))return false;
  if(q.length>=2&&!(textScore(c.coach,q)||c.clubs.some(cl=>textScore(cl,q)||clubNames(cl).some(n=>n&&textScore(n,q)))))return false;
  return true;
 };
 const value=(c:CoachSummary):number|null=>sort==='ppg'?c.league.ppg:sort==='n'?c.league.n:sort==='gf'?perMatch(c.league.gf,c.league):sort==='ga'?perMatch(c.league.ga,c.league):sort==='impact'?c.impact?.delta??null:Date.parse(c.lastMatch);
 const asc=sort==='ga';const fair=sort!=='n'&&sort!=='recent'&&sort!=='impact';
 return list.filter(hit).sort((a,b)=>{
  if(fair){const ra=a.league.n>=minForRank,rb=b.league.n>=minForRank;if(ra!==rb)return ra?-1:1;}
  const x=value(a),y=value(b);if(x===null&&y===null)return a.coach.localeCompare(b.coach);if(x===null)return 1;if(y===null)return -1;
  return (asc?x-y:y-x)||b.league.n-a.league.n||a.coach.localeCompare(b.coach);
 });
}
/** Display spelling: the official capitals in title case ("SANTI CHAIYAPHUAK" → "Santi Chaiyaphuak"). */
export const coachDisplay=(name:string)=>name.toLowerCase().replace(/(^|[\s'-])\p{L}/gu,c=>c.toUpperCase());
export const coachInitials=(name:string)=>{const w=name.split(/\s+/).filter(Boolean);return ((w[0]?.[0]??'')+(w.length>1?w[w.length-1][0]:'')).toUpperCase();};

// ---- Loading (browser) ----
let loading:Promise<CoachIndexFile|null>|null=null;
export function loadCoachIndex():Promise<CoachIndexFile|null>{
 if(!loading)loading=fetch('/data/coaches.json')
  .then(r=>r.ok&&(r.headers.get('content-type')??'').includes('json')?r:fetch('/api/public-data?file=coaches.json'))
  .then(r=>r.ok?r.json() as Promise<CoachIndexFile>:null)
  .then(f=>f&&Array.isArray(f.matches)&&Array.isArray(f.names)?f:null)
  .catch(()=>{loading=null;return null;});
 return loading;
}
