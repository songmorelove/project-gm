/**
 * สร้างทีมในฝัน (owner, 16 Nov 2026: "ปุ่มเพิ่ม … กดไปเป็นสร้างทีมในฝัน … อันนี้คอนเทนต์เสิร์ฟแฟนบอล"; then "เพิ่มแผนให้มาก
 * กว่านี้แล้วก็ลากตำแหน่งได้ด้วย"): a fan picks a formation and eleven players of this season's Thai League 1–3 squads,
 * may drag any player to another spot on the pitch, names the team and shares it as a link or a picture. Pure
 * functions only: the formations (where each place sits), the link that carries a team, moving and swapping, and
 * plain sums over the eleven chosen players from the official season data.
 * 22 Nov 2026 (owner: "ทำทีมในฝันให้ดีกว่านี้ … ในทุกด้าน เพราะเป็นฟีเจอร์ที่ให้คนมากด และมีปุ่มแชร์สร้างรูปให้เค้าไปแชร์ต่อแล้ว
 * เรียกคนมาใช้เว็บ"): the link also carries a captain, the fan's own name ("by") and a shirt colour for the picture, and
 * a team can be filled in one tap (the most-used players of each position, or a random team of regulars).
 * 28 Nov 2026 (owner: "ขออีกฟีเจอร์นึงไว้อยู่ในทีมในฝันคือจัดทีมชาติไทย … นักเตะไทยทุกคน"): a Thailand mode (m=th in the link):
 * Thai players only, from Thai League 1–3 and the players abroad in the latest national squad, in Thailand's blue.
 * The same evening (owner: "หน้าทีมในฝันทีมชาติผมอยากให้ผู้ใช้เค้าจัดเต็มทีม 23 คนเลย"): a whole squad of 23 in Thailand
 * mode — the eleven on the pitch and twelve substitutes (b= in the link).
 */
export type DreamMode='club'|'th';
export type Role='GK'|'DF'|'MF'|'FW';
export type Slot={role:Role;x:number;y:number};
export type Spot={x:number;y:number};

// x: 0 left – 100 right; y: 0 the opponents' goal – 100 our goal. Slots run goalkeeper, defenders, midfield, forwards.
const GK:Slot={role:'GK',x:50,y:90};
const s=(role:Role,x:number,y:number):Slot=>({role,x,y});
const back4=[s('DF',14,69),s('DF',37,73),s('DF',63,73),s('DF',86,69)];
const back3=[s('DF',25,72),s('DF',50,74),s('DF',75,72)];
const back5=[s('DF',8,62),s('DF',29,71),s('DF',50,74),s('DF',71,71),s('DF',92,62)];
const front3=[s('FW',18,24),s('FW',50,18),s('FW',82,24)];
const front2=[s('FW',36,20),s('FW',64,20)];
const front1=[s('FW',50,16)];
/** Grouped by the back line, the way fans name them. */
export const FORMATION_GROUPS:{label:string;names:string[]}[]=[
 {label:'Back four',names:['4-3-3','4-4-2','4-2-3-1','4-1-4-1','4-4-1-1','4-5-1','4-1-2-1-2','4-3-1-2','4-2-2-2','4-3-2-1','4-2-4']},
 {label:'Back three',names:['3-5-2','3-4-3','3-4-1-2','3-4-2-1','3-1-4-2']},
 {label:'Back five',names:['5-3-2','5-4-1']},
];
export const FORMATIONS:Record<string,Slot[]>={
 '4-3-3':[GK,...back4,s('MF',27,48),s('MF',50,53),s('MF',73,48),...front3],
 '4-4-2':[GK,...back4,s('MF',14,45),s('MF',37,50),s('MF',63,50),s('MF',86,45),...front2],
 '4-2-3-1':[GK,...back4,s('MF',36,56),s('MF',64,56),s('MF',16,35),s('MF',50,38),s('MF',84,35),...front1],
 '4-1-4-1':[GK,...back4,s('MF',50,58),s('MF',14,40),s('MF',37,44),s('MF',63,44),s('MF',86,40),...front1],
 '4-4-1-1':[GK,...back4,s('MF',14,48),s('MF',37,52),s('MF',63,52),s('MF',86,48),s('MF',50,33),s('FW',50,15)],
 '4-5-1':[GK,...back4,s('MF',12,42),s('MF',31,50),s('MF',50,46),s('MF',69,50),s('MF',88,42),...front1],
 '4-1-2-1-2':[GK,...back4,s('MF',50,58),s('MF',27,46),s('MF',73,46),s('MF',50,36),...front2],
 '4-3-1-2':[GK,...back4,s('MF',27,52),s('MF',50,55),s('MF',73,52),s('MF',50,37),...front2],
 '4-2-2-2':[GK,...back4,s('MF',36,55),s('MF',64,55),s('MF',18,36),s('MF',82,36),...front2],
 '4-3-2-1':[GK,...back4,s('MF',27,53),s('MF',50,56),s('MF',73,53),s('MF',33,33),s('MF',67,33),...front1],
 '4-2-4':[GK,...back4,s('MF',36,52),s('MF',64,52),s('FW',12,26),s('FW',37,20),s('FW',63,20),s('FW',88,26)],
 '3-5-2':[GK,...back3,s('MF',10,45),s('MF',31,52),s('MF',50,43),s('MF',69,52),s('MF',90,45),...front2],
 '3-4-3':[GK,...back3,s('MF',14,48),s('MF',38,52),s('MF',62,52),s('MF',86,48),...front3],
 '3-4-1-2':[GK,...back3,s('MF',12,48),s('MF',37,53),s('MF',63,53),s('MF',88,48),s('MF',50,35),...front2],
 '3-4-2-1':[GK,...back3,s('MF',12,48),s('MF',37,53),s('MF',63,53),s('MF',88,48),s('MF',33,32),s('MF',67,32),...front1],
 '3-1-4-2':[GK,...back3,s('MF',50,58),s('MF',12,44),s('MF',37,46),s('MF',63,46),s('MF',88,44),...front2],
 '5-3-2':[GK,...back5,s('MF',27,46),s('MF',50,50),s('MF',73,46),...front2],
 '5-4-1':[GK,...back5,s('MF',14,44),s('MF',37,48),s('MF',63,48),s('MF',86,44),...front1],
};
export const FORMATION_NAMES=FORMATION_GROUPS.flatMap(g=>g.names);
export const DEFAULT_FORMATION='4-3-3';
export const TEAM_NAME_MAX=30;
/** The fan's own name on the picture ("โดย …"). */
export const CREATOR_MAX=24;
const SPOT_MIN=3,SPOT_MAX=97;

/** Shirt colours for the picture and the pitch markers; the goalkeeper wears a colour that stands apart. */
export type Kit={id:string;label:string;shirt:string;trim:string;text:string};
export const KITS:Kit[]=[
 {id:'red',label:'Red',shirt:'#C8102E',trim:'#7F0A1D',text:'#FFFFFF'},
 {id:'blue',label:'Royal blue',shirt:'#1D4ED8',trim:'#172F7A',text:'#FFFFFF'},
 {id:'sky',label:'Sky blue',shirt:'#38BDF8',trim:'#0B5C86',text:'#0B1B33'},
 {id:'white',label:'White',shirt:'#F8FAFC',trim:'#8A99AD',text:'#0F172A'},
 {id:'black',label:'Black',shirt:'#161B26',trim:'#525C6E',text:'#FFFFFF'},
 {id:'yellow',label:'Yellow',shirt:'#FACC15',trim:'#946200',text:'#0F172A'},
 {id:'orange',label:'Orange',shirt:'#F97316',trim:'#A33A08',text:'#FFFFFF'},
 {id:'green',label:'Green',shirt:'#16A34A',trim:'#0E4D27',text:'#FFFFFF'},
 {id:'purple',label:'Purple',shirt:'#7C3AED',trim:'#45188F',text:'#FFFFFF'},
];
export const DEFAULT_KIT='red';
export const kitOf=(id:string|null|undefined):Kit=>KITS.find(k=>k.id===id)??KITS[0];
/** Yellow, or black when the team itself wears yellow or orange. */
export const keeperKit=(kit:Kit):Kit=>kit.id==='yellow'||kit.id==='orange'?{...KITS[4],id:'gk'}:{...KITS[5],id:'gk'};

/**
 * A team as the link carries it: formation, eleven player ids (null = empty place), where the fan dragged each place
 * (null = where the formation puts it), the team name, the captain (a player id in the team), the fan's own name and
 * the shirt colour.
 */
export type DreamTeam={formation:string;picks:(string|null)[];spots:(Spot|null)[];name:string;captain:string|null;by:string;kit:string;
 /** 'th': the Thailand national team mode (28 Nov 2026). */ mode:DreamMode;
 /** Thailand mode: the twelve substitutes (null = empty place); empty in the other mode. */ bench:(string|null)[]};
/** Thailand's shirt in Thailand mode. */
export const THAILAND_KIT='blue';
/** Thailand mode picks a whole squad: the eleven and twelve substitutes (23, as tournaments register). */
export const BENCH_SIZE=12;
export const SQUAD_SIZE=11+BENCH_SIZE;
/** How many places a team has: eleven, or a squad of 23 in Thailand mode. */
export const sizeOf=(team:Pick<DreamTeam,'mode'>)=>team.mode==='th'?SQUAD_SIZE:11;
/** The substitutes' places (none outside Thailand mode). */
export const benchOf=(team:Pick<DreamTeam,'mode'|'bench'>)=>team.mode==='th'?Array.from({length:BENCH_SIZE},(_,i)=>team.bench?.[i]??null):[];
/** Every place in order: the eleven, then the substitutes. */
const allOf=(team:DreamTeam)=>[...team.picks,...benchOf(team)];
const fromAll=(team:DreamTeam,all:(string|null)[]):DreamTeam=>({...team,picks:all.slice(0,11),bench:team.mode==='th'?all.slice(11,SQUAD_SIZE):[]});
export const emptyTeam=(formation=DEFAULT_FORMATION,keep?:Partial<Pick<DreamTeam,'by'|'kit'|'mode'>>):DreamTeam=>{const mode:DreamMode=keep?.mode==='th'?'th':'club';
 return {formation,picks:Array(11).fill(null),spots:Array(11).fill(null),name:'',captain:null,by:keep?.by??'',
  kit:KITS.some(k=>k.id===keep?.kit)?keep!.kit!:mode==='th'?THAILAND_KIT:DEFAULT_KIT,mode,bench:mode==='th'?Array(BENCH_SIZE).fill(null):[]}};

const ID=/^[A-Za-z0-9_-]{1,60}$/;
const clean=(v:unknown,max:number)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,max).trim():'';
const cleanName=(v:unknown)=>clean(v,TEAM_NAME_MAX);
/** A captain only while he is in the team. */
const withCaptain=(team:DreamTeam):DreamTeam=>team.captain&&!team.picks.includes(team.captain)?{...team,captain:null}:team;
const clamp=(n:number)=>Math.min(SPOT_MAX,Math.max(SPOT_MIN,Math.round(n)));

/** Query string of a team (?m=th&f=4-3-3&p=id~id~…&b=id~…&xy=x.y~…&n=name&c=id&by=name&k=kit); empty or unmoved places
 *  are blank between the ~; a captain who is not in the team, an empty name and the mode's own colour are left out.
 *  b: Thailand mode's substitutes. */
export function encodeTeam(team:DreamTeam):string{
 const q=new URLSearchParams();
 if(team.mode==='th')q.set('m','th');
 q.set('f',team.formation);
 if(team.picks.some(Boolean))q.set('p',team.picks.map(p=>p&&ID.test(p)?p:'').join('~'));
 const bench=benchOf(team);if(bench.some(Boolean))q.set('b',bench.map(p=>p&&ID.test(p)?p:'').join('~'));
 if((team.spots??[]).some(Boolean))q.set('xy',Array.from({length:11},(_,i)=>{const sp=team.spots?.[i];return sp?`${clamp(sp.x)}.${clamp(sp.y)}`:''}).join('~'));
 const name=cleanName(team.name);if(name)q.set('n',name);
 if(team.captain&&ID.test(team.captain)&&team.picks.includes(team.captain))q.set('c',team.captain);
 const by=clean(team.by,CREATOR_MAX);if(by)q.set('by',by);
 if(team.kit&&team.kit!==(team.mode==='th'?THAILAND_KIT:DEFAULT_KIT)&&KITS.some(k=>k.id===team.kit))q.set('k',team.kit);
 return q.toString();
}
/** The team in a link; anything unknown or malformed is left out (an unknown formation becomes the default). */
export function decodeTeam(search:string):DreamTeam{
 const q=new URLSearchParams(search);
 const formation=FORMATIONS[q.get('f')??'']?q.get('f')!:DEFAULT_FORMATION;
 const raw=(q.get('p')??'').split('~').slice(0,11);
 const seen=new Set<string>();
 const picks=Array.from({length:11},(_,i)=>{const id=raw[i]??'';if(!ID.test(id)||seen.has(id))return null;seen.add(id);return id;});
 const xy=(q.get('xy')??'').split('~').slice(0,11);
 const spots=Array.from({length:11},(_,i)=>{const m=(xy[i]??'').match(/^(\d{1,3})\.(\d{1,3})$/);if(!m)return null;
  const x=Number(m[1]),y=Number(m[2]);return x<=100&&y<=100?{x:clamp(x),y:clamp(y)}:null;});
 const c=q.get('c');const k=q.get('k');const mode:DreamMode=q.get('m')==='th'?'th':'club';
 // Substitutes (Thailand mode only): never someone already in the eleven, never twice.
 const rawBench=(q.get('b')??'').split('~').slice(0,BENCH_SIZE);
 const bench=mode==='th'?Array.from({length:BENCH_SIZE},(_,i)=>{const id=rawBench[i]??'';if(!ID.test(id)||seen.has(id))return null;seen.add(id);return id;}):[];
 return {formation,picks,spots,name:cleanName(q.get('n')),captain:c&&ID.test(c)&&picks.includes(c)?c:null,by:clean(q.get('by'),CREATOR_MAX),
  kit:k&&KITS.some(x=>x.id===k)?k:mode==='th'?THAILAND_KIT:DEFAULT_KIT,mode,bench};
}

/** A new formation: players keep their order (goalkeeper first), dragged spots go back to the formation's places. */
export const withFormation=(team:DreamTeam,formation:string):DreamTeam=>FORMATIONS[formation]?{...team,formation,spots:Array(11).fill(null)}:team;
/** The armband: a player in the team, or nobody (the same player again takes it off). */
export const setCaptain=(team:DreamTeam,id:string|null):DreamTeam=>withCaptain({...team,captain:id&&team.captain!==id?id:null});
/** Where each place is drawn: the fan's spot if dragged, else the formation's. */
export function placesOf(team:DreamTeam):Slot[]{
 const base=FORMATIONS[team.formation]??FORMATIONS[DEFAULT_FORMATION];
 return base.map((slot,i)=>{const sp=team.spots?.[i];return sp?{...slot,x:sp.x,y:sp.y}:slot});
}

/** Put a player in a place (0–10 on the pitch; 11–22 the substitutes in Thailand mode). A player already elsewhere in the
 *  team moves (the two places swap their players), from the bench onto the pitch too. The armband stays on the pitch. */
export function place(team:DreamTeam,index:number,id:string|null):DreamTeam{
 if(index<0||index>=sizeOf(team))return team;
 const all=allOf(team);
 const from=id?all.indexOf(id):-1;
 if(from>=0&&from!==index)all[from]=all[index];
 all[index]=id;
 return withCaptain(fromAll(team,all));
}
/** Two places swap their players (dragging one onto the other); the places stay where they are. */
export function swapPlayers(team:DreamTeam,a:number,b:number):DreamTeam{
 if(a===b||a<0||b<0||a>10||b>10)return team;
 const picks=[...team.picks];[picks[a],picks[b]]=[picks[b],picks[a]];
 return {...team,picks};
}
/** A place dragged to a new spot (kept inside the pitch); null puts it back where the formation has it. */
export function moveSpot(team:DreamTeam,index:number,spot:Spot|null):DreamTeam{
 if(index<0||index>10)return team;
 const spots=Array.from({length:11},(_,i)=>team.spots?.[i]??null);
 spots[index]=spot?{x:clamp(spot.x),y:clamp(spot.y)}:null;
 return {...team,spots};
}
/** The place a dragged one was dropped onto, if any (centres closer than about a marker's width). */
export function dropTarget(places:readonly Spot[],from:number,at:Spot,aspect=68/88):number|null{
 let best:number|null=null,bestD=Infinity;
 places.forEach((p,i)=>{if(i===from)return;const dx=(p.x-at.x),dy=(p.y-at.y)/aspect;const d=Math.hypot(dx,dy);if(d<8&&d<bestD){best=i;bestD=d}});
 return best;
}

export type PickedPlayer={id:string;club:string;league:string;nationalityThai:boolean;age:number|null;goals:number|null;minutes:number|null};
export type TeamFacts={players:number;averageAge:number|null;thai:number;foreign:number;clubs:number;goals:number;leagues:Record<string,number>};
/** Plain sums over the chosen players (official season data; unknown values are left out, never guessed). */
export function teamFacts(players:readonly PickedPlayer[]):TeamFacts{
 const ages=players.map(p=>p.age).filter((a):a is number=>typeof a==='number');
 const leagues:Record<string,number>={};for(const p of players)leagues[p.league]=(leagues[p.league]??0)+1;
 return {players:players.length,averageAge:ages.length?Math.round(ages.reduce((sum,a)=>sum+a,0)/ages.length*10)/10:null,
  thai:players.filter(p=>p.nationalityThai).length,foreign:players.filter(p=>!p.nationalityThai).length,
  clubs:new Set(players.map(p=>p.club)).size,goals:players.reduce((sum,p)=>sum+(p.goals??0),0),leagues};
}

/** A player the quick fill may choose: his position, league minutes this season, whether he is Thai and his league;
 *  `priority` goes before minutes (Thailand mode: the latest national squad first, by starts for Thailand). */
export type Candidate={id:string;role:Role;minutes:number;thai:boolean;league:string;priority?:number};
export type FillOptions={leagues?:readonly string[];thaiOnly?:boolean;random?:()=>number;
 /** Thailand mode: how many of each position a squad of 23 should have (the latest national squad's mix). */ shape?:Partial<Record<Role,number>>};
/** A squad of 23 as national teams usually pick it, when the latest squad is not at hand. */
export const SQUAD_SHAPE:Record<Role,number>={GK:3,DF:8,MF:7,FW:5};
/** How many of each position count as "regulars" for a random team: enough for variety, few enough that fans know them. */
const REGULARS:Record<Role,number>={GK:16,DF:48,MF:48,FW:32};
/**
 * Fill a team in one tap (22 Nov 2026). 'top': every empty place gets the player of that position with the most league
 * minutes not already in the team. 'random': a new team (every place) drawn from the regulars of each position, kept
 * where they were dragged. Only the chosen leagues (default all) and, if asked, Thai players. Never the same player twice.
 */
export function fillTeam(team:DreamTeam,candidates:readonly Candidate[],mode:'top'|'random',opts:FillOptions={}):DreamTeam{
 const rnd=opts.random??Math.random;
 const ok=candidates.filter(c=>(!opts.leagues||opts.leagues.includes(c.league))&&(!opts.thaiOnly||c.thai)&&ID.test(c.id));
 const byRole=(role:Role)=>{const seen=new Set<string>();return ok.filter(c=>c.role===role&&!seen.has(c.id)&&seen.add(c.id)).sort((a,b)=>(b.priority??0)-(a.priority??0)||b.minutes-a.minutes||a.id.localeCompare(b.id))};
 const picks:(string|null)[]=mode==='random'?Array(11).fill(null):[...team.picks];
 const bench:(string|null)[]=mode==='random'?Array(benchOf(team).length).fill(null):benchOf(team);
 const used=new Set([...picks,...bench].filter((p):p is string=>!!p));
 const slots=placesOf(team);
 const pools:Partial<Record<Role,Candidate[]>>={};
 const draw=(role:Role)=>{const pool=(pools[role]??=byRole(role)).filter(c=>!used.has(c.id));
  if(mode==='top')return pool[0];
  const regulars=pool.slice(0,REGULARS[role]);return regulars[Math.floor(rnd()*regulars.length)%regulars.length]};
 slots.forEach((slot,i)=>{
  if(picks[i])return;
  const pick=draw(slot.role);
  if(pick){picks[i]=pick.id;used.add(pick.id)}
 });
 // Thailand mode: the substitutes make the squad's mix (three goalkeepers, …), the positions still short first.
 if(bench.length){
  const shape={...SQUAD_SHAPE,...opts.shape};
  const roleOf=new Map(ok.map(c=>[c.id,c.role]));
  const have:Record<Role,number>={GK:0,DF:0,MF:0,FW:0};for(const id of [...picks,...bench])if(id&&roleOf.has(id))have[roleOf.get(id)!]++;
  const fresh=bench.every(id=>!id);
  bench.forEach((id,i)=>{
   if(id)return;
   const short=(['GK','DF','MF','FW'] as Role[]).filter(r=>have[r]<shape[r]).sort((a,b)=>(shape[b]-have[b])-(shape[a]-have[a]));
   // Past the mix, the outfield position whose best player left ranks first.
   const best=(r:Role)=>(pools[r]??=byRole(r)).find(c=>!used.has(c.id));
   const rank=(c:Candidate|undefined)=>c?(c.priority??0)*1e6+c.minutes:-1;
   const order:Role[]=short.length?short:(['DF','MF','FW'] as Role[]).sort((a,b)=>rank(best(b))-rank(best(a)));
   for(const role of order){const pick=draw(role);if(pick){bench[i]=pick.id;used.add(pick.id);have[role]++;return}}
  });
  // A bench filled from empty reads like a squad list: goalkeepers, defenders, midfielders, forwards.
  if(fresh){const order={GK:0,DF:1,MF:2,FW:3};const r=(id:string|null)=>id&&roleOf.has(id)?order[roleOf.get(id)!]:9;bench.sort((a,b)=>r(a)-r(b))}
 }
 return withCaptain({...team,picks,bench});
}
