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

export type CoachTableRow={coach:string;club:string;since:string;record:Record_;rank:number|null};
/**
 * The coaches of a league now, by points per league match in their current spell with the club (ties share a rank).
 * Coaches with fewer than `min` league matches are listed after, unranked.
 */
export function leagueCoachTable(games:readonly CoachGame[],spells:readonly Spell[],tournament:number,min=3):CoachTableRow[]{
 const clubs=clubsOf(games.filter(g=>g.tournament===tournament));
 const rows:CoachTableRow[]=[];
 for(const club of clubs){
  const s=currentSpell(spells,club);if(!s)continue;
  const league=s.games.filter(g=>g.tournament===tournament);
  if(!league.length)continue;
  rows.push({coach:s.coach,club,since:s.from,record:record(league),rank:null});
 }
 const ranked=rows.filter(r=>r.record.n>=min).sort((a,b)=>(b.record.ppg??0)-(a.record.ppg??0)||b.record.n-a.record.n||a.coach.localeCompare(b.coach));
 const rest=rows.filter(r=>r.record.n<min).sort((a,b)=>b.record.n-a.record.n||a.coach.localeCompare(b.coach));
 ranked.forEach((r,i)=>{const prev=ranked[i-1];r.rank=prev&&Math.abs((prev.record.ppg??0)-(r.record.ppg??0))<1e-9?prev.rank:i+1;});
 return [...ranked,...rest];
}
/** Ranks shared by two or more coaches ("4=") are marked. */
export const sharedRank=(rows:readonly CoachTableRow[],rank:number|null)=>rank!==null&&rows.filter(r=>r.rank===rank).length>1;

export type CoachChange={club:string;from:string|null;to:string;date:string;games:number;preseason:boolean};
/**
 * Changes of coach at the clubs of a competition during one season: a new spell starting that season, against the
 * club's previous spell (a change over the close season is marked). Newest first.
 */
export function seasonChanges(games:readonly CoachGame[],spells:readonly Spell[],tournament:number):CoachChange[]{
 const season=games.find(g=>g.tournament===tournament)?.season;if(!season)return [];
 const out:CoachChange[]=[];
 for(const club of clubsOf(games.filter(g=>g.tournament===tournament))){
  const mine=spells.filter(s=>sameClub(s.club,club)).sort((a,b)=>a.from.localeCompare(b.from));
  mine.forEach((s,i)=>{
   if(!s.games.some(g=>g.season===season))return;
   const prev=mine[i-1]??null;
   if(!prev)return;
   const startsHere=s.games[0].season===season;if(!startsHere)return;
   out.push({club,from:prev.coach,to:s.coach,date:s.from,games:s.games.length,preseason:prev.games[prev.games.length-1].season!==season});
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
