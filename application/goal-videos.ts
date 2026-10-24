// Goal videos: each goal of a match linked to its moment in the official highlight video, with what can be read
// from the video (assist, situation, pattern, body part). Scorers and minutes come from the official match report.
// Kept apart from the official data (data/goal-videos/) and always shown with the video as the source.
import kasetsart20261017 from '../data/goal-videos/thaileague-226-37711.json';
import {getMatchReport} from './match-report';

export type GoalSituation='open-play'|'corner'|'free-kick'|'penalty'|'throw-in'|'own-goal';
export type GoalVideoNote={id:string;minute:string;team:'home'|'away';scorer:number;score:string;
 assist:number|null;assistNote:string|null;assistNoteTh:string|null;
 situation:GoalSituation;pattern:string;patternTh:string;bodyPart:'foot'|'head'|'other'|null;
 /** Seconds into the video: the live move starts, the ball goes in (clearest view), the broadcast replay starts. */
 clip:{from:number;goal?:number|null;replay?:number|null};how:string;howTh:string};
export type GoalVideoMatch={schemaVersion:1;kind:'goal-video-notes';tournament:number;providerMatchId:number;date:string;home:string;away:string;score:string;
 video:{title:string;publisher:string;url:string;youtubeId:string;viewedAt:string};method:string;goals:GoalVideoNote[]};

/** Every goal-video file in data/goal-videos (add new files here). */
const MATCHES:GoalVideoMatch[]=[kasetsart20261017 as unknown as GoalVideoMatch];

export type Person={number:number;name:string;nameTh:string|null}|null;
export type ClubGoalVideo=GoalVideoNote&{match:GoalVideoMatch;forClub:boolean;scoringTeam:string;concedingTeam:string;scorerPerson:Person;assistPerson:Person};

/** Goals in matches this club played (newest match first, goals in match order), scored by or against it. */
export function goalVideosFor(club:string):ClubGoalVideo[]{
 return MATCHES.filter(m=>m.home===club||m.away===club).sort((a,b)=>b.date.localeCompare(a.date)).flatMap(m=>{
  const [hs,as]=m.score.split('-').map(Number);
  const report=getMatchReport({date:m.date,home:m.home,away:m.away,homeScore:hs,awayScore:as});
  // Names from the official line-up of that match, by side and shirt number.
  const person=(side:'home'|'away',no:number|null):Person=>{if(no===null)return null;const p=report?.lineups[side].find(x=>x.number===no);return p?{number:no,name:p.name,nameTh:p.nameTh??null}:{number:no,name:'',nameTh:null}};
  return m.goals.map(g=>{const scoringTeam=g.team==='home'?m.home:m.away;
   return {...g,match:m,forClub:scoringTeam===club,scoringTeam,concedingTeam:scoringTeam===m.home?m.away:m.home,scorerPerson:person(g.team,g.scorer),assistPerson:person(g.team,g.assist)}});
 });
}

/** m:ss of a video time. */
export const clipTime=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

/** How many goals of each situation in a list (for the "how they score / concede" summary). */
export function situationCounts(goals:readonly GoalVideoNote[]):Array<[GoalSituation,number]>{
 const c=new Map<GoalSituation,number>();for(const g of goals)c.set(g.situation,(c.get(g.situation)??0)+1);
 return [...c].sort((a,b)=>b[1]-a[1]);
}
