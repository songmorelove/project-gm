/**
 * Position depth (12 Dec 2026, owner: "อยากทำวิจัยเชิงตำแหน่งว่าทีมขาดตำแหน่งไหน"): who started where for a club this
 * season, area by area, and plain signals that an area leans on one player, has no settled starter, is filled by players
 * listed in another position, or is old. Nothing is rated or guessed: every count is an official start (the official
 * starting list) placed by the pre-match line-up graphic read from the official highlight video (data/formations).
 * Matches whose graphic was not read are left out and the page says how many were read.
 * No imports, so the tests can load it on its own.
 */

export type DepthArea='GK'|'LB'|'CB'|'RB'|'DM'|'CM'|'AM'|'LW'|'RW'|'ST';
export const DEPTH_AREAS:readonly DepthArea[]=['GK','LB','CB','RB','DM','CM','AM','LW','RW','ST'];
/** English names (translated through the site's dictionary). */
export const DEPTH_AREA_LABEL:Record<DepthArea,string>={GK:'Goalkeeper',LB:'Left back / wing-back',CB:'Centre-back',RB:'Right back / wing-back',
 DM:'Defensive midfield',CM:'Central midfield',AM:'Attacking midfield',LW:'Left wing',RW:'Right wing',ST:'Striker'};
/** Short names for narrow cards (phones). */
export const DEPTH_AREA_SHORT:Record<DepthArea,string>={GK:'Keeper',LB:'Left back',CB:'Centre-back',RB:'Right back',DM:'Holding mid',CM:'Central mid',AM:'Attacking mid',LW:'Left wing',RW:'Right wing',ST:'Striker'};

type Group='GK'|'DF'|'MF'|'FW';
type Slot={area:DepthArea;natural:readonly Group[]};

/**
 * The area of every slot on a drawn line-up. Lines run from the goalkeeper outward, inside a line from the team's own
 * left to its right (data/formations). Back line: ends of a four or five are the full-backs / wing-backs, the rest
 * centre-backs. Front line: ends of a three or more are wingers, the rest strikers. Lines in between: the ends of a five
 * (or of a four in front of a back three) are wing-backs; the ends of a four, or of a three just behind a lone striker,
 * are wide players; everyone else is central midfield — with two or more lines in midfield, the deepest line's centre
 * is defensive midfield and the most advanced line's centre attacking midfield (4-2-3-1: two holding, one behind the
 * striker). Wing-backs may be listed DF or MF on the official sheet.
 */
export function slotAreas(lines:readonly (readonly unknown[])[]):Slot[][]{
 const last=lines.length-1,back=lines[1]?.length??0,front=lines[last]?.length??0;
 return lines.map((line,li)=>line.map((_,i)=>{
  const n=line.length,end=i===0?'L':i===n-1?'R':null;
  if(li===0)return {area:'GK',natural:['GK']};
  if(li===1)return n>=4&&end?{area:end==='L'?'LB':'RB',natural:['DF']}:{area:'CB',natural:['DF']};
  if(li===last)return n>=3&&end?{area:end==='L'?'LW':'RW',natural:['MF','FW']}:{area:'ST',natural:['FW']};
  if(end&&(n>=5||(n===4&&back===3)))return {area:end==='L'?'LB':'RB',natural:['DF','MF']};
  if(end&&(n===4||(n===3&&li===last-1&&front===1)))return {area:end==='L'?'LW':'RW',natural:['MF','FW']};
  const middles=last-2;
  if(middles>=2&&li===2)return {area:'DM',natural:['MF','DF']};
  if(middles>=2&&li===last-1)return {area:'AM',natural:['MF','FW']};
  return {area:'CM',natural:['MF']};
 }));
}

export type DepthReport={home:string;away:string;date:string;tournament?:number;season?:string;
 lineups:Record<'home'|'away',ReadonlyArray<{number:number;name:string;position:string|null;starter:boolean;providerPersonId?:number;nameTh?:string|null}>>};
export type DepthPlayer={providerPersonId:number|null;shirtNumber:number|null;name:string;nameTh:string|null;position:string;dateOfBirth:string|null;countryCode?:string|null;rowKey:string};

export type AreaPlayer={key:string;number:number;name:string;nameTh:string|null;rowKey:string|null;listed:string|null;
 /** Starts in this area. */ starts:number;
 /** Share of the club's read matches he started in this area. */ matchShare:number;
 age:number|null;foreign:boolean|null;
 /** Listed on the official sheet in a position that does not belong to this area. */ otherPosition:boolean};
export type DepthSignal=
 |{kind:'one-player';player:AreaPlayer;starts:number;of:number;others:number}
 |{kind:'same-players';players:number;share:number;others:number}
 |{kind:'unsettled';players:number;of:number;top:number}
 |{kind:'other-position';share:number;starts:number;of:number}
 |{kind:'older';age:number};
export type AreaDepth={area:DepthArea;starts:number;
 /** Average number of starters in this area per read match (e.g. 2 centre-backs). */ perMatch:number;
 players:AreaPlayer[];averageAge:number|null;foreignShare:number|null;signals:DepthSignal[]};
export type ClubPositionDepth={club:string;
 /** Club's matches in scope with an official starting list. */ matches:number;
 /** Of those, matches whose line-up graphic was read. */ read:number;
 formations:Array<[string,number]>;
 /** The most often drawn shape: players per line from the goalkeeper out (e.g. [1,4,2,3,1]), with its count. */
 shape:{lines:number[];count:number}|null;areas:AreaDepth[]};

/** Below this many read matches no signal is given (too few to say anything). */
export const MIN_READ_MATCHES=4;
/** Signal thresholds, in one place so the page can state them. */
export const DEPTH_RULES={onePlayer:0.8,samePlayers:0.85,unsettledTop:0.5,unsettledPlayers:3,otherPosition:0.3,olderAge:33,backupStarts:1} as const;

const words=(n:string)=>new Set(n.toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
function ageOn(dob:string|null,day:string):number|null{
 if(!dob)return null;const [y,m,d]=dob.split('-').map(Number),[Y,M,D]=day.split('-').map(Number);
 const a=Y-y-((M<m||(M===m&&D<d))?1:0);return a<13?null:a;
}

export function clubPositionDepth<R extends DepthReport>(club:string,reports:readonly R[],squad:readonly DepthPlayer[],
 linesOf:(report:R,side:'home'|'away')=>{formation:string;lines:(number|null)[][]}|null,today:string):ClubPositionDepth{
 const c=club.toUpperCase();
 const find=(e:{number:number;name:string;providerPersonId?:number})=>squad.find(p=>e.providerPersonId!=null&&p.providerPersonId!=null?p.providerPersonId===e.providerPersonId:false)
  ??squad.find(p=>p.shirtNumber===e.number&&[...words(e.name)].some(w=>words(p.name).has(w)))??null;
 let matches=0,read=0;
 const formations=new Map<string,number>(),shapes=new Map<string,number>();
 const tally=new Map<DepthArea,{starts:number;players:Map<string,AreaPlayer>}>();
 for(const a of DEPTH_AREAS)tally.set(a,{starts:0,players:new Map()});
 for(const r of reports){
  const side=r.home.toUpperCase()===c?'home':r.away.toUpperCase()===c?'away':null;if(!side)continue;
  const starters=r.lineups[side].filter(p=>p.starter);if(!starters.length)continue;
  matches++;
  const f=linesOf(r,side);if(!f)continue;
  read++;formations.set(f.formation,(formations.get(f.formation)??0)+1);
  const sh=f.lines.map(l=>l.length).join('-');shapes.set(sh,(shapes.get(sh)??0)+1);
  const areas=slotAreas(f.lines);
  f.lines.forEach((line,li)=>line.forEach((n,i)=>{
   if(n===null)return;const e=starters.find(s=>s.number===n);if(!e)return;
   const slot=areas[li][i],t=tally.get(slot.area)!;t.starts++;
   const p=find(e),key=p?.rowKey??`${n}|${e.name}`;
   const listed=p?.position&&p.position!=='—'?p.position:e.position;
   const row=t.players.get(key)??{key,number:n,name:p?.name??e.name,nameTh:p?.nameTh??e.nameTh??null,rowKey:p?.rowKey??null,listed:listed??null,
    starts:0,matchShare:0,age:ageOn(p?.dateOfBirth??null,today),foreign:p?.countryCode?p.countryCode.toUpperCase()!=='TH':null,otherPosition:false};
   row.starts++;
   if(listed&&!(slot.natural as readonly string[]).includes(listed))row.otherPosition=true;
   t.players.set(key,row);
  }));
 }
 const areas:AreaDepth[]=DEPTH_AREAS.map(area=>{
  const t=tally.get(area)!;
  const players=[...t.players.values()].map(p=>({...p,matchShare:read?p.starts/read:0})).sort((a,b)=>b.starts-a.starts||a.number-b.number);
  const perMatch=read?t.starts/read:0;
  const aged=players.filter(p=>p.age!==null),ageWeight=aged.reduce((s,p)=>s+p.starts,0);
  const averageAge=ageWeight?Math.round(aged.reduce((s,p)=>s+p.age!*p.starts,0)/ageWeight*10)/10:null;
  const known=players.filter(p=>p.foreign!==null),knownStarts=known.reduce((s,p)=>s+p.starts,0);
  const foreignShare=knownStarts?known.filter(p=>p.foreign).reduce((s,p)=>s+p.starts,0)/knownStarts:null;
  const signals:DepthSignal[]=[];
  // An area the club hardly uses (e.g. wingers in a 3-5-2) gets no signal.
  if(read>=MIN_READ_MATCHES&&perMatch>=0.5&&t.starts){
   const slots=Math.max(1,Math.round(perMatch));
   const topK=players.slice(0,slots).reduce((s,p)=>s+p.starts,0);
   const top=players[0];
   // Every club has a first-choice keeper: that is no signal. Elsewhere one player in (nearly) every match, with the
   // others in that area together starting at most once, means nobody else has been tried there.
   if(area!=='GK'&&slots===1&&top.starts/t.starts>=DEPTH_RULES.onePlayer&&t.starts-top.starts<=DEPTH_RULES.backupStarts)signals.push({kind:'one-player',player:top,starts:top.starts,of:read,others:t.starts-top.starts});
   else if(slots>1&&topK/t.starts>=DEPTH_RULES.samePlayers&&t.starts-topK<=DEPTH_RULES.backupStarts*slots)signals.push({kind:'same-players',players:slots,share:topK/t.starts,others:t.starts-topK});
   if(slots===1&&top.starts/t.starts<DEPTH_RULES.unsettledTop&&players.length>=DEPTH_RULES.unsettledPlayers)signals.push({kind:'unsettled',players:players.length,of:read,top:top.starts});
   else if(slots>1&&topK/t.starts<0.6&&players.length>=slots+DEPTH_RULES.unsettledPlayers)signals.push({kind:'unsettled',players:players.length,of:read,top:topK});
   const other=players.filter(p=>p.otherPosition).reduce((s,p)=>s+p.starts,0);
   if(other/t.starts>=DEPTH_RULES.otherPosition)signals.push({kind:'other-position',share:other/t.starts,starts:other,of:t.starts});
   if(averageAge!==null&&averageAge>=DEPTH_RULES.olderAge)signals.push({kind:'older',age:averageAge});
  }
  return {area,starts:t.starts,perMatch,players,averageAge,foreignShare,signals};
 });
 const top=[...shapes.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 return {club,matches,read,shape:top?{lines:top[0].split('-').map(Number),count:top[1]}:null,formations:[...formations.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])),areas};
}
