/**
 * สร้างทีมในฝัน (owner, 16 Nov 2026: "ปุ่มเพิ่ม … กดไปเป็นสร้างทีมในฝัน … อันนี้คอนเทนต์เสิร์ฟแฟนบอล"; then "เพิ่มแผนให้มาก
 * กว่านี้แล้วก็ลากตำแหน่งได้ด้วย"): a fan picks a formation and eleven players of this season's Thai League 1–3 squads,
 * may drag any player to another spot on the pitch, names the team and shares it as a link or a picture. Pure
 * functions only: the formations (where each place sits), the link that carries a team, moving and swapping, and
 * plain sums over the eleven chosen players from the official season data.
 */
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
const SPOT_MIN=3,SPOT_MAX=97;

/**
 * A team as the link carries it: formation, eleven player ids (null = empty place), where the fan dragged each place
 * (null = where the formation puts it) and the fan's team name.
 */
export type DreamTeam={formation:string;picks:(string|null)[];spots:(Spot|null)[];name:string};
export const emptyTeam=(formation=DEFAULT_FORMATION):DreamTeam=>({formation,picks:Array(11).fill(null),spots:Array(11).fill(null),name:''});

const ID=/^[A-Za-z0-9_-]{1,60}$/;
const cleanName=(v:unknown)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,TEAM_NAME_MAX):'';
const clamp=(n:number)=>Math.min(SPOT_MAX,Math.max(SPOT_MIN,Math.round(n)));

/** Query string of a team (?f=4-3-3&p=id~id~…&xy=x.y~…&n=name); empty or unmoved places are blank between the ~. */
export function encodeTeam(team:DreamTeam):string{
 const q=new URLSearchParams();
 q.set('f',team.formation);
 if(team.picks.some(Boolean))q.set('p',team.picks.map(p=>p&&ID.test(p)?p:'').join('~'));
 if((team.spots??[]).some(Boolean))q.set('xy',Array.from({length:11},(_,i)=>{const sp=team.spots?.[i];return sp?`${clamp(sp.x)}.${clamp(sp.y)}`:''}).join('~'));
 const name=cleanName(team.name);if(name)q.set('n',name);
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
 return {formation,picks,spots,name:cleanName(q.get('n'))};
}

/** A new formation: players keep their order (goalkeeper first), dragged spots go back to the formation's places. */
export const withFormation=(team:DreamTeam,formation:string):DreamTeam=>FORMATIONS[formation]?{...team,formation,spots:Array(11).fill(null)}:team;
/** Where each place is drawn: the fan's spot if dragged, else the formation's. */
export function placesOf(team:DreamTeam):Slot[]{
 const base=FORMATIONS[team.formation]??FORMATIONS[DEFAULT_FORMATION];
 return base.map((slot,i)=>{const sp=team.spots?.[i];return sp?{...slot,x:sp.x,y:sp.y}:slot});
}

/** Put a player in a place. A player already elsewhere in the team moves (the two places swap their players). */
export function place(team:DreamTeam,index:number,id:string|null):DreamTeam{
 if(index<0||index>10)return team;
 const picks=[...team.picks];
 const from=id?picks.indexOf(id):-1;
 if(from>=0&&from!==index)picks[from]=picks[index];
 picks[index]=id;
 return {...team,picks};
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
