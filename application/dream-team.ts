/**
 * สร้างทีมในฝัน (owner, 16 Nov 2026: "ปุ่มเพิ่ม … กดไปเป็นสร้างทีมในฝัน … อันนี้คอนเทนต์เสิร์ฟแฟนบอล"): a fan picks a
 * formation and eleven players of this season's Thai League 1–3 squads, names the team and shares it as a link or a
 * picture. Pure functions only: the formations (where each place sits on the pitch), the link that carries a team, and
 * plain sums over the eleven chosen players from the official season data.
 */
export type Role='GK'|'DF'|'MF'|'FW';
export type Slot={role:Role;x:number;y:number};
/** x: 0 left – 100 right; y: 0 the opponents' goal – 100 our goal. Slots run goalkeeper, defenders, midfield, forwards. */
export const FORMATIONS:Record<string,Slot[]>={
 '4-3-3':[{role:'GK',x:50,y:90},{role:'DF',x:14,y:69},{role:'DF',x:37,y:73},{role:'DF',x:63,y:73},{role:'DF',x:86,y:69},
  {role:'MF',x:27,y:48},{role:'MF',x:50,y:53},{role:'MF',x:73,y:48},{role:'FW',x:18,y:24},{role:'FW',x:50,y:18},{role:'FW',x:82,y:24}],
 '4-4-2':[{role:'GK',x:50,y:90},{role:'DF',x:14,y:69},{role:'DF',x:37,y:73},{role:'DF',x:63,y:73},{role:'DF',x:86,y:69},
  {role:'MF',x:14,y:45},{role:'MF',x:37,y:50},{role:'MF',x:63,y:50},{role:'MF',x:86,y:45},{role:'FW',x:36,y:21},{role:'FW',x:64,y:21}],
 '4-2-3-1':[{role:'GK',x:50,y:90},{role:'DF',x:14,y:69},{role:'DF',x:37,y:73},{role:'DF',x:63,y:73},{role:'DF',x:86,y:69},
  {role:'MF',x:36,y:56},{role:'MF',x:64,y:56},{role:'MF',x:16,y:35},{role:'MF',x:50,y:38},{role:'MF',x:84,y:35},{role:'FW',x:50,y:16}],
 '3-5-2':[{role:'GK',x:50,y:90},{role:'DF',x:25,y:72},{role:'DF',x:50,y:74},{role:'DF',x:75,y:72},
  {role:'MF',x:10,y:45},{role:'MF',x:31,y:52},{role:'MF',x:50,y:43},{role:'MF',x:69,y:52},{role:'MF',x:90,y:45},{role:'FW',x:36,y:20},{role:'FW',x:64,y:20}],
 '3-4-3':[{role:'GK',x:50,y:90},{role:'DF',x:25,y:72},{role:'DF',x:50,y:74},{role:'DF',x:75,y:72},
  {role:'MF',x:14,y:48},{role:'MF',x:38,y:52},{role:'MF',x:62,y:52},{role:'MF',x:86,y:48},{role:'FW',x:18,y:24},{role:'FW',x:50,y:18},{role:'FW',x:82,y:24}],
 '5-3-2':[{role:'GK',x:50,y:90},{role:'DF',x:8,y:62},{role:'DF',x:29,y:71},{role:'DF',x:50,y:74},{role:'DF',x:71,y:71},{role:'DF',x:92,y:62},
  {role:'MF',x:27,y:46},{role:'MF',x:50,y:50},{role:'MF',x:73,y:46},{role:'FW',x:36,y:20},{role:'FW',x:64,y:20}],
};
export const FORMATION_NAMES=Object.keys(FORMATIONS);
export const DEFAULT_FORMATION='4-3-3';
export const TEAM_NAME_MAX=30;

/** A team as the link carries it: formation, eleven player ids (null = empty place) and the fan's team name. */
export type DreamTeam={formation:string;picks:(string|null)[];name:string};
export const emptyTeam=(formation=DEFAULT_FORMATION):DreamTeam=>({formation,picks:Array(11).fill(null),name:''});

const ID=/^[A-Za-z0-9_-]{1,60}$/;
const cleanName=(s:unknown)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,TEAM_NAME_MAX):'';

/** Query string of a team (?f=4-3-3&p=id~id~…&n=name); empty places are blank between the ~. */
export function encodeTeam(team:DreamTeam):string{
 const q=new URLSearchParams();
 q.set('f',team.formation);
 if(team.picks.some(Boolean))q.set('p',team.picks.map(p=>p&&ID.test(p)?p:'').join('~'));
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
 return {formation,picks,name:cleanName(q.get('n'))};
}

/** Put a player in a place. A player already elsewhere in the team moves (the two places swap). */
export function place(team:DreamTeam,index:number,id:string|null):DreamTeam{
 if(index<0||index>10)return team;
 const picks=[...team.picks];
 const from=id?picks.indexOf(id):-1;
 if(from>=0&&from!==index)picks[from]=picks[index];
 picks[index]=id;
 return {...team,picks};
}

export type PickedPlayer={id:string;club:string;league:string;nationalityThai:boolean;age:number|null;goals:number|null;minutes:number|null};
export type TeamFacts={players:number;averageAge:number|null;thai:number;foreign:number;clubs:number;goals:number;leagues:Record<string,number>};
/** Plain sums over the chosen players (official season data; unknown values are left out, never guessed). */
export function teamFacts(players:readonly PickedPlayer[]):TeamFacts{
 const ages=players.map(p=>p.age).filter((a):a is number=>typeof a==='number');
 const leagues:Record<string,number>={};for(const p of players)leagues[p.league]=(leagues[p.league]??0)+1;
 return {players:players.length,averageAge:ages.length?Math.round(ages.reduce((s,a)=>s+a,0)/ages.length*10)/10:null,
  thai:players.filter(p=>p.nationalityThai).length,foreign:players.filter(p=>!p.nationalityThai).length,
  clubs:new Set(players.map(p=>p.club)).size,goals:players.reduce((s,p)=>s+(p.goals??0),0),leagues};
}
