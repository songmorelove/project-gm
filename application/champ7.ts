/**
 * บอล 7 สี (owner, 16 Nov 2026): the Channel 7HD schools 7-a-side competition (ฟุตบอลนักเรียน 7 คน แชมป์กีฬา 7HD),
 * read from the published file scripts/champ7-sync builds. Pure functions only: who won a match (the score, then the
 * shoot-out after a draw), each school's path through the rounds, the สาย (lines of the draw), the schools still in,
 * and plain counts. A school is the name as the site writes it (spaces tidied); names written differently in two
 * rounds stay two names — nothing is guessed.
 */
export type Champ7Match={no:number;round:string;line?:number;group?:string;date:string;time:string|null;session:number;venue:number|null;
 a:string;b:string;sa:number|null;sb:number|null;pa?:number;pb?:number};
export type Champ7Session={id:number;round:string;venue:number|null;date:string;start:string|null;title:string|null;watch:string|null};
export type Champ7Round={name:string;stage:string|null;first:string|null;last:string|null;matches:number;played:number};
export type Champ7Scorer={rank:number;name:string;school:string;goals:number};
export type Champ7Champion={year:number;school:string;highlights:{label:string;value:string}[];results:string|null};
export type Champ7Source={name:string;url:string;retrievedAt:string;sha256:string};
export type Champ7Data={event:{slug:string;name:string;year:number|null;dates:string|null;site:string};generatedAt:string;sources:Champ7Source[];
 rounds:Champ7Round[];venues:Record<string,{name:string|null;label:string|null}>;sessions:Champ7Session[];matches:Champ7Match[];
 scorers:Champ7Scorer[];champions:Champ7Champion[]};

export const isPlayed=(m:Champ7Match)=>m.sa!==null&&m.sb!==null;
export const hasShootout=(m:Champ7Match)=>isPlayed(m)&&m.sa===m.sb&&m.pa!==undefined&&m.pb!==undefined;
/** 'a' or 'b'; null when not played yet (or a draw with no shoot-out published). */
export function winnerOf(m:Champ7Match):'a'|'b'|null{
 if(!isPlayed(m))return null;
 if(m.sa!>m.sb!)return 'a';if(m.sb!>m.sa!)return 'b';
 if(hasShootout(m)&&m.pa!==m.pb)return m.pa!>m.pb!?'a':'b';
 return null;
}
export const sideOf=(m:Champ7Match,school:string):'a'|'b'|null=>m.a===school?'a':m.b===school?'b':null;
/** W / L for one school; null when not played (or no winner published). */
export function resultFor(m:Champ7Match,school:string):'W'|'L'|null{const s=sideOf(m,school),w=winnerOf(m);return !s||!w?null:w===s?'W':'L'}
const byTime=(x:Champ7Match,y:Champ7Match)=>x.date.localeCompare(y.date)||(x.time??'').localeCompare(y.time??'')||x.no-y.no;

/** Search key: no spaces, no "โรงเรียน", lower case (for typing a school name). */
export const searchKey=(s:string)=>s.replace(/^โรงเรียน/,'').replace(/[\s."'()-]/g,'').toLowerCase();

export type SchoolStatus=
 {kind:'next';match:Champ7Match}|
 {kind:'out';round:string;match:Champ7Match}|
 {kind:'through';round:string}|
 {kind:'not-in-next';round:string}|
 {kind:'won-last'}|
 {kind:'unknown'};
export type SchoolPath={school:string;matches:Champ7Match[];played:number;won:number;lost:number;goalsFor:number;goalsAgainst:number;
 shootouts:number;shootoutsWon:number;status:SchoolStatus;lines:number[]};

/** Every school with its matches in order and where it stands now. */
export function schoolPaths(data:Pick<Champ7Data,'matches'|'rounds'>):Map<string,SchoolPath>{
 const by=new Map<string,Champ7Match[]>();
 for(const m of data.matches)for(const s of [m.a,m.b]){const l=by.get(s)??[];l.push(m);by.set(s,l)}
 const order=data.rounds.map(r=>r.name);
 const roundHas=new Map<string,number>();for(const m of data.matches)roundHas.set(m.round,(roundHas.get(m.round)??0)+1);
 const out=new Map<string,SchoolPath>();
 for(const [school,list] of by){
  const matches=[...list].sort(byTime);
  let won=0,lost=0,gf=0,ga=0,so=0,sow=0;
  for(const m of matches){const s=sideOf(m,school)!,r=resultFor(m,school);if(!isPlayed(m))continue;
   gf+=s==='a'?m.sa!:m.sb!;ga+=s==='a'?m.sb!:m.sa!;if(r==='W')won++;else if(r==='L')lost++;
   if(hasShootout(m)){so++;if(r==='W')sow++}}
  const next=matches.find(m=>!isPlayed(m));
  const last=[...matches].reverse().find(isPlayed)??null;
  let status:SchoolStatus={kind:'unknown'};
  if(next)status={kind:'next',match:next};
  else if(last){const r=resultFor(last,school);
   if(r==='L')status={kind:'out',round:last.round,match:last};
   else if(r==='W'){const i=order.indexOf(last.round),after=i>=0?order[i+1]:undefined;
    status=!after?{kind:'won-last'}:(roundHas.get(after)??0)>0?{kind:'not-in-next',round:after}:{kind:'through',round:after}}}
  out.set(school,{school,matches,played:won+lost,won,lost,goalsFor:gf,goalsAgainst:ga,shootouts:so,shootoutsWon:sow,status,
   lines:[...new Set(matches.map(m=>m.line).filter((l):l is number=>typeof l==='number'))]});
 }
 return out;
}

/**
 * The round being played now: from the latest round with a result, the first one that still has a match without a
 * winner, else the latest round with matches. (Live 19 Nov 2026: the source had already published four round-of-16
 * ties from the first day's winners while eight round-of-32 ties were still to be played, and the page said "now:
 * round of 16" with 8 schools still in instead of 24.) Starting from the latest result keeps a missing score in an
 * early round from holding the page there.
 */
/** The rounds that have matches, and where the latest result is among them. */
function playedSoFar(data:Pick<Champ7Data,'matches'|'rounds'>){
 const withMatches=data.rounds.filter(r=>data.matches.some(m=>m.round===r.name));
 const decided=withMatches.map(r=>data.matches.some(m=>m.round===r.name&&winnerOf(m)!==null));
 return {withMatches,from:Math.max(0,decided.lastIndexOf(true))};
}
export function currentRound(data:Pick<Champ7Data,'matches'|'rounds'>):Champ7Round|null{
 const {withMatches,from}=playedSoFar(data);
 const open=withMatches.slice(from).find(r=>data.matches.some(m=>m.round===r.name&&winnerOf(m)===null));
 return open??withMatches.at(-1)??null;
}
/**
 * Schools still in: every unbeaten school from the round with the latest result on. Counting from there, not from the
 * current round, keeps the winners whose next tie is not drawn yet (live 20 Nov 2026: 16 schools won the round of 32
 * but only four round-of-16 ties were published, and the page said 8).
 */
export function schoolsStillIn(data:Pick<Champ7Data,'matches'|'rounds'>):string[]{
 const {withMatches,from}=playedSoFar(data);if(!withMatches.length)return [];
 const order=data.rounds.map(x=>x.name),at=order.indexOf(withMatches[from].name);
 const lost=new Set<string>();
 for(const m of data.matches){const w=winnerOf(m);if(w)lost.add(w==='a'?m.b:m.a);}
 const out:string[]=[];
 for(const m of data.matches.filter(x=>order.indexOf(x.round)>=at).sort(byTime))for(const s of [m.a,m.b])if(s&&!lost.has(s))out.push(s);
 return [...new Set(out)];
}

/** The draw's lines (สาย 1, 2 …) and, for each, its matches by round (latest round first). */
export function linesOf(data:Pick<Champ7Data,'matches'|'rounds'>):{line:number;rounds:{round:string;matches:Champ7Match[]}[]}[]{
 const lines=[...new Set(data.matches.map(m=>m.line).filter((l):l is number=>typeof l==='number'))].sort((a,b)=>a-b);
 const order=data.rounds.map(r=>r.name);
 return lines.map(line=>{const own=data.matches.filter(m=>m.line===line);
  const rounds=[...new Set(own.map(m=>m.round))].sort((a,b)=>order.indexOf(b)-order.indexOf(a));
  return {line,rounds:rounds.map(round=>({round,matches:own.filter(m=>m.round===round).sort(byTime)}))}});
}

/** Days with matches, and the day to open on: today when there are matches today, else the next one, else the last. */
export function matchDays(data:Pick<Champ7Data,'matches'>,today:string):{days:string[];open:string|null}{
 const days=[...new Set(data.matches.map(m=>m.date))].sort();
 return {days,open:days.includes(today)?today:days.find(d=>d>today)??days.at(-1)??null};
}

const ORDINAL:Record<string,number>={'แรก':1,'สอง':2,'สาม':3,'สี่':4,'ห้า':5,'หก':6};
/** A round as the site names it, in English when asked (unknown names stay as published). */
export function roundLabel(name:string,locale:'th'|'en'):string{
 if(locale==='th')return name;
 const q=name.match(/^รอบคัดเลือก\s*(\d+)$/);if(q)return `Qualifying round ${q[1]}`;
 const r=name.match(/^รอบ(แรก|สอง|สาม|สี่|ห้า|หก)\s*\((\d+)\s*ทีม\)$/);if(r)return `Round ${ORDINAL[r[1]]} (${r[2]} teams)`;
 const n=name.match(/^รอบ\s*(\d+)\s*ทีม$/);if(n)return n[1]==='16'?'Last 16':n[1]==='8'?'Quarter-finals':n[1]==='4'?'Semi-finals':`Last ${n[1]}`;
 if(name==='รอบรองชนะเลิศ')return 'Semi-finals';
 if(/^รอบชิงชนะเลิศ/.test(name))return /อันดับที่\s*3/.test(name)?'Final and third-place match':'Final';
 return name;
}

export type Champ7Totals={matches:number;played:number;goals:number;shootouts:number;biggest:Champ7Match[];mostGoals:Champ7Match[]};
/** Plain counts over the matches given (played ones only for goals). */
export function totals(matches:readonly Champ7Match[]):Champ7Totals{
 const played=matches.filter(isPlayed);
 const goals=played.reduce((n,m)=>n+m.sa!+m.sb!,0);
 const margin=(m:Champ7Match)=>Math.abs(m.sa!-m.sb!),sum=(m:Champ7Match)=>m.sa!+m.sb!;
 const maxMargin=Math.max(0,...played.map(margin)),maxSum=Math.max(0,...played.map(sum));
 return {matches:matches.length,played:played.length,goals,shootouts:played.filter(hasShootout).length,
  biggest:maxMargin>0?played.filter(m=>margin(m)===maxMargin).sort(byTime):[],mostGoals:maxSum>0?played.filter(m=>sum(m)===maxSum).sort(byTime):[]};
}

/**
 * The road to the final (owner, 17 Nov 2026): the rounds from the last 32 on, each with its published matches and how
 * many matches the round has. That number comes from the round's own name ("รอบ 16 ทีม" → 8 matches, semi-finals → 2,
 * "final and third place" → 2); places not yet drawn are shown as such, never filled in.
 */
export function expectedMatches(round:string):number|null{
 const n=round.match(/\((\d+)\s*ทีม\)|^รอบ\s*(\d+)\s*ทีม$/);if(n)return Number(n[1]??n[2])/2;
 if(round==='รอบรองชนะเลิศ')return 2;
 if(/^รอบชิงชนะเลิศ/.test(round))return /อันดับที่\s*3/.test(round)?2:1;
 return null;
}
export type KnockoutRound={round:Champ7Round;matches:Champ7Match[];expected:number|null};
export function knockoutRounds(data:Pick<Champ7Data,'matches'|'rounds'>,fromTeams=32):KnockoutRound[]{
 const start=data.rounds.findIndex(r=>{const e=expectedMatches(r.name);return e!==null&&e*2<=fromTeams});
 if(start<0)return [];
 return data.rounds.slice(start).map(round=>({round,expected:expectedMatches(round.name),
  matches:data.matches.filter(m=>m.round===round.name).sort((a,b)=>(a.line??99)-(b.line??99)||a.date.localeCompare(b.date)||(a.time??'').localeCompare(b.time??'')||a.no-b.no)}));
}
