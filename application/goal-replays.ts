// Goal replays: approximate reconstructions of goal moves, drawn by eye from official highlight videos.
// They are kept apart from the official data (data/video-reconstructions/) and always shown with their source.
import kasetsart20261017 from '../data/video-reconstructions/thaileague-226-37711.json';

export type ReplayPlayer={id:string;no:number|null;x:number;y:number;gk?:boolean};
export type ReplayFrame={t:number;video?:number;/** game time (s): the video time with a replay's freezes taken out */time?:number;label?:string;ball:[number,number];/** measured ball height (m) when it is in the air */ballZ?:number;shot?:boolean;attack:ReplayPlayer[];defend:ReplayPlayer[]};
export type ReplayGoal={id:string;minute:string;team:'home'|'away';scorer:number;score:string;videoFrom:number;videoTo:number;
 summary:string;summaryTh:string;tags:string[];frames:ReplayFrame[];
 /** 'measured': positions from pitch lines fitted in every frame; absent: placed by eye. */
 method?:'measured';confidence?:'high'|'low';
 /** 'draft': failed the quality gates (scripts/video-replay/gates.mjs); hidden on coach screens, shown for review with ?drafts=1. */
 status?:'draft';draftReason?:string;draftReasonTh?:string;keys?:{pass?:{from:number;to:number};shotAt?:number;stillUntil?:number};measurements?:{passDistanceM?:number;shotDistanceM?:number;defendersBetweenBallAndGoalAtShot?:number;accuracy?:string;quality?:{frames:number;grades:string;rmsMedianPx:number|null;confidence:string}}};
export type ReplayMatch={schemaVersion:1;kind:string;tournament:number;providerMatchId:number;date:string;home:string;away:string;score:string;
 source:{title:string;publisher:string;url:string;viewedAt:string;method:string};note:string;kits?:{home:string;away:string};numbers?:string;goals:ReplayGoal[]};

/** Every reconstruction file in data/video-reconstructions (add new files here). */
const MATCHES:ReplayMatch[]=[kasetsart20261017 as unknown as ReplayMatch];

export type ClubReplay=ReplayGoal&{match:ReplayMatch;forClub:boolean;scoringTeam:string;concedingTeam:string;attackColor:string;defendColor:string};
/** Goals in matches this club played, marked as scored by or against it, newest match first. */
export function replaysFor(club:string,{drafts=false}:{drafts?:boolean}={}):ClubReplay[]{
 return MATCHES.filter(m=>m.home===club||m.away===club).sort((a,b)=>b.date.localeCompare(a.date))
  .flatMap(m=>m.goals.filter(g=>drafts||g.status!=='draft').map(g=>{const scoringTeam=g.team==='home'?m.home:m.away;
   // Shirt colours as worn in that match (fallback: scoring side red, defending side blue).
   const home=m.kits?.home??'#dc2626',away=m.kits?.away??'#2563eb',hs=g.team==='home';
   return {...g,match:m,forClub:scoringTeam===club,scoringTeam,concedingTeam:scoringTeam===m.home?m.away:m.home,attackColor:hs?home:away,defendColor:hs?away:home};}));
}
/** Video time as m:ss for the source link. */
export const videoTime=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
/** Position of one player or the ball at playback time u (0 … frames-1), straight lines between key frames. */
export function at(frames:ReplayFrame[],u:number,pick:(f:ReplayFrame)=>[number,number]|null):[number,number]|null{
 const i=Math.max(0,Math.min(frames.length-2,Math.floor(u))),f=Math.max(0,Math.min(1,u-i));
 const a=pick(frames[i]),b=pick(frames[i+1])??a;
 if(!a)return b&&f>0.5?b:null;
 return [a[0]+(b![0]-a[0])*f,a[1]+(b![1]-a[1])*f];
}
