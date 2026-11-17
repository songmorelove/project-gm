/**
 * What a signed-in person keeps (owner, 17–18 Nov 2026: "เปิดให้ใช้ฟรีเลย … login google อย่างเดียว", "ไม่ login ก็
 * สามารถใช้งานได้"; launch 1 Dec 2026). Signing in is optional and opens nothing extra; it only keeps these on the
 * account so they follow the person to any device:
 *
 * - dream teams: up to TEAMS_MAX, each the team's own link query (application/dream-team.ts encodeTeam), a name and
 *   when it was saved;
 * - a favourite club (the public club id): the site opens on it;
 * - followed schools (บอล 7 สี names as the site writes them).
 *
 * Pure helpers only (no storage): parsing what was stored, and each change with its limits.
 */
import {decodeTeam,encodeTeam,TEAM_NAME_MAX} from './dream-team';

export const TEAMS_MAX=20;
export const SCHOOLS_MAX=30;
const QUERY_MAX=1500;
const SCHOOL_MAX_LENGTH=120;

export type SavedTeam={id:string;name:string;q:string;savedAt:number};
export type MemberData={teams:SavedTeam[];club:string|null;schools:string[]};
export const emptyData=():MemberData=>({teams:[],club:null,schools:[]});

const TEAM_ID=/^[A-Za-z0-9_-]{6,32}$/;
// Public club ids look like thaileague:club:1234 (application/public-football-context.ts).
const CLUB_ID=/^[A-Za-z0-9_.:-]{1,80}$/;
const clean=(v:unknown,max:number)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,max):'';

/** A team's link query, re-encoded through the dream-team decoder: anything malformed is dropped, never stored. */
export function cleanTeamQuery(q:unknown):string|null{
 if(typeof q!=='string'||q.length>QUERY_MAX)return null;
 const team=decodeTeam(q.replace(/^\?/,''));
 if(!team.picks.some(Boolean))return null;
 return encodeTeam(team);
}

/** Stored JSON back into data; damaged parts are left out. */
export function parseData(json:unknown):MemberData{
 if(typeof json!=='string')return emptyData();
 let o:Record<string,unknown>;
 try{o=JSON.parse(json)}catch{return emptyData()}
 if(!o||typeof o!=='object')return emptyData();
 const teams:SavedTeam[]=[];
 for(const t of Array.isArray(o.teams)?o.teams:[]){
  if(!t||typeof t!=='object')continue;const x=t as Record<string,unknown>;
  const q=cleanTeamQuery(x.q);
  if(typeof x.id==='string'&&TEAM_ID.test(x.id)&&q&&!teams.some(y=>y.id===x.id))teams.push({id:x.id,name:clean(x.name,TEAM_NAME_MAX),q,savedAt:Number(x.savedAt)||0});
  if(teams.length>=TEAMS_MAX)break;
 }
 const club=typeof o.club==='string'&&CLUB_ID.test(o.club)?o.club:null;
 const schools=[...new Set((Array.isArray(o.schools)?o.schools:[]).map(s=>clean(s,SCHOOL_MAX_LENGTH)).filter(Boolean))].slice(0,SCHOOLS_MAX);
 return {teams,club,schools};
}

export type DataChange=
 {action:'save-team';id:string;name?:string;q:string}|
 {action:'delete-team';id:string}|
 {action:'club';club:string|null}|
 {action:'school';school:string;follow:boolean};

/** A change sent by a page, checked; null when it is not one. */
export function parseChange(body:unknown):DataChange|null{
 if(!body||typeof body!=='object')return null;
 const b=body as Record<string,unknown>;
 switch(b.action){
  case 'save-team':return typeof b.id==='string'&&TEAM_ID.test(b.id)&&typeof b.q==='string'?{action:'save-team',id:b.id,name:typeof b.name==='string'?b.name:'',q:b.q}:null;
  case 'delete-team':return typeof b.id==='string'&&TEAM_ID.test(b.id)?{action:'delete-team',id:b.id}:null;
  case 'club':return b.club===null||(typeof b.club==='string'&&CLUB_ID.test(b.club))?{action:'club',club:b.club as string|null}:null;
  case 'school':{const s=clean(b.school,SCHOOL_MAX_LENGTH);return s&&typeof b.follow==='boolean'?{action:'school',school:s,follow:b.follow}:null}
  default:return null;
 }
}

export type ApplyResult={ok:true;data:MemberData}|{ok:false;error:'team'|'full'};
/**
 * One change applied. Saving a team with an id already kept replaces it (same place in the list); a new one goes first.
 * A full list refuses a new team rather than dropping an old one.
 */
export function applyChange(data:MemberData,change:DataChange,now:number):ApplyResult{
 switch(change.action){
  case 'save-team':{
   const q=cleanTeamQuery(change.q);if(!q)return {ok:false,error:'team'};
   const name=clean(change.name,TEAM_NAME_MAX)||clean(decodeTeam(q).name,TEAM_NAME_MAX);
   const team:SavedTeam={id:change.id,name,q,savedAt:now};
   const i=data.teams.findIndex(t=>t.id===change.id);
   if(i>=0){const teams=[...data.teams];teams[i]=team;return {ok:true,data:{...data,teams}}}
   if(data.teams.length>=TEAMS_MAX)return {ok:false,error:'full'};
   return {ok:true,data:{...data,teams:[team,...data.teams]}};
  }
  case 'delete-team':return {ok:true,data:{...data,teams:data.teams.filter(t=>t.id!==change.id)}};
  case 'club':return {ok:true,data:{...data,club:change.club}};
  case 'school':{
   const rest=data.schools.filter(s=>s!==change.school);
   if(!change.follow)return {ok:true,data:{...data,schools:rest}};
   if(rest.length>=SCHOOLS_MAX)return {ok:false,error:'full'};
   return {ok:true,data:{...data,schools:[change.school,...rest]}};
  }
 }
}
