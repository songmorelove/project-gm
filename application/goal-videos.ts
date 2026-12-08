// Goal videos: each goal of a match linked to its moment in the official highlight video, with what can be read
// from the video (assist, situation, pattern, body part). Scorers and minutes come from the official match report.
// Kept apart from the official data (data/goal-videos/) and always shown with the video as the source.
import {GOAL_VIDEO_FILES} from './goal-video-files';
import {getMatchReport} from './match-report';

export type GoalSituation='open-play'|'corner'|'free-kick'|'penalty'|'throw-in'|'own-goal';
/** How the move began: won the ball in the opponent's half, won it deeper and broke fast, kept it from the back,
 *  a long ball, a set piece, the kick-off. */
export type GoalOrigin='high-regain'|'counter'|'build-up'|'long-ball'|'set-piece'|'kick-off';
/** The last action before the finish. */
export type GoalFinalAction='cross'|'cut-back'|'through-ball'|'short-pass'|'solo'|'long-shot'|'rebound'|'scramble'|'set-piece-delivery'|'direct-free-kick'|'penalty'|'own-goal';
export const ORIGINS:readonly GoalOrigin[]=['high-regain','counter','build-up','long-ball','set-piece','kick-off'];
export const FINAL_ACTIONS:readonly GoalFinalAction[]=['cross','cut-back','through-ball','short-pass','solo','long-shot','rebound','scramble','set-piece-delivery','direct-free-kick','penalty','own-goal'];
export type GoalVideoNote={id:string;minute:string;team:'home'|'away';scorer:number;score:string;
 /** Own goals: the side of the player who put it in (team is the side the goal counts for). */
 playerSide?:'home'|'away';
 assist:number|null;assistNote:string|null;assistNoteTh:string|null;
 /** Only when assist is null: 'none' — no team-mate gave the scorer the ball (penalty, own goal, direct free kick, a solo
  *  run, a rebound off a save or block, a scramble, a clearance); 'unknown' — a team-mate did, but who can't be told. */
 assistStatus?:'none'|'unknown';
 /** null: the clip starts after the restart, so how the move began is not seen. */
 situation:GoalSituation|null;
 /** null: the clip starts after the move began. Flank is the side the attack came down (where the final ball came from), as the attacking team's own left / centre / right — for goals against a club that is the defending side's opposite side. */
 origin:GoalOrigin|null;flank:'left'|'centre'|'right'|null;finalAction:GoalFinalAction|null;shotZone:'six-yard'|'box'|'outside'|null;
 pattern:string;patternTh:string;bodyPart:'foot'|'head'|'other'|null;
 /** Seconds into the video: the live move starts, the ball goes in (clearest view), the broadcast replay starts. */
 clip:{from:number;goal?:number|null;replay?:number|null};how:string;howTh:string};
export type GoalVideoMatch={schemaVersion:1;kind:'goal-video-notes';tournament:number;providerMatchId:number;date:string;home:string;away:string;score:string;
 video:{title:string;publisher:string;url:string;youtubeId:string;viewedAt:string};method:string;goals:GoalVideoNote[]};

/** Assist as read from the clip: a shirt number; 'none' when the goal had no assist by its nature (penalty, own goal,
 *  direct free kick, a solo run); 'unknown' when the pass before the goal can't be seen — shown as "—", never as "no assist". */
export function assistState(g:Pick<GoalVideoNote,'assist'|'situation'|'finalAction'|'assistStatus'>):number|'none'|'unknown'{
 if(g.assist!==null)return g.assist;
 if(g.assistStatus)return g.assistStatus;
 if(g.situation==='penalty'||g.situation==='own-goal')return 'none';
 if(g.finalAction==='solo'||g.finalAction==='penalty'||g.finalAction==='direct-free-kick'||g.finalAction==='own-goal')return 'none';
 return 'unknown';
}

/** Every goal-video file in data/goal-videos (listed by scripts/goal-videos-index.mjs). */
const MATCHES:GoalVideoMatch[]=GOAL_VIDEO_FILES as GoalVideoMatch[];

export type Person={number:number;name:string;nameTh:string|null;providerPersonId?:number|null}|null;
export type ClubGoalVideo=GoalVideoNote&{match:GoalVideoMatch;forClub:boolean;scoringTeam:string;concedingTeam:string;scorerPerson:Person;assistPerson:Person};
type Lineups=Record<'home'|'away',ReadonlyArray<{number:number;name:string;nameTh?:string|null;providerPersonId?:number}>>;

const matchOf=(m:{date:string;home:string;away:string})=>MATCHES.find(x=>x.date===m.date&&x.home===m.home&&x.away===m.away)??null;
/** How many goals of a match have an official highlight clip (0 when the match was not read). Matches page, 8 Dec 2026. */
export const goalClipCount=(m:{date:string|null;home:string;away:string})=>m.date?matchOf({date:m.date,home:m.home,away:m.away})?.goals.length??0:0;
// Names from the official line-up of that match, by side and shirt number.
function withPeople(m:GoalVideoMatch,lineups:Lineups|null,club:string|null):ClubGoalVideo[]{
 const person=(side:'home'|'away',no:number|null):Person=>{if(no===null)return null;const p=lineups?.[side].find(x=>x.number===no);return p?{number:no,name:p.name,nameTh:p.nameTh??null,providerPersonId:p.providerPersonId??null}:{number:no,name:'',nameTh:null}};
 return m.goals.map(g=>{const scoringTeam=g.team==='home'?m.home:m.away;
  return {...g,match:m,forClub:scoringTeam===club,scoringTeam,concedingTeam:scoringTeam===m.home?m.away:m.home,scorerPerson:person(g.playerSide??g.team,g.scorer),assistPerson:person(g.team,g.assist)}});
}

/** Goals in matches this club played (newest match first, goals in match order), scored by or against it. */
export function goalVideosFor(club:string):ClubGoalVideo[]{
 return MATCHES.filter(m=>m.home===club||m.away===club).sort((a,b)=>b.date.localeCompare(a.date)).flatMap(m=>{
  const [hs,as]=m.score.split('-').map(Number);
  return withPeople(m,getMatchReport({date:m.date,home:m.home,away:m.away,homeScore:hs,awayScore:as})?.lineups??null,club);
 });
}

/** The goals of one match report that are linked to a video (empty when the match has none). */
export function goalVideosForMatch(report:{date:string;home:string;away:string;lineups:Lineups}):ClubGoalVideo[]{
 const m=matchOf(report);return m?withPeople(m,report.lineups,null):[];
}

/** The video goal for each official goal event of the match, matched by side, scorer and minute (in order). */
export function videoGoalForEvents<E extends {side:string;player:number;minute:number|string}>(events:readonly E[],goals:readonly ClubGoalVideo[]):Map<E,ClubGoalVideo>{
 const used=new Set<ClubGoalVideo>(),out=new Map<E,ClubGoalVideo>();
 for(const e of events){const g=goals.find(x=>!used.has(x)&&(x.playerSide??x.team)===e.side&&x.scorer===e.player&&String(x.minute)===String(e.minute));if(g){used.add(g);out.set(e,g)}}
 return out;
}

/** A player's goals and assists for his club in matches with video, newest first. Same person: the official id when
 *  both sides have it, else the same display name in that match's line-up. */
export function playerGoalVideos(club:string,player:{providerPersonId:number|null;name:string}):Array<{goal:ClubGoalVideo;role:'goal'|'assist'}>{
 const same=(p:Person)=>!!p&&(p.providerPersonId!=null&&player.providerPersonId!=null?p.providerPersonId===player.providerPersonId:p.name.toLowerCase()===player.name.toLowerCase());
 return goalVideosFor(club).filter(g=>g.forClub).flatMap((g):Array<{goal:ClubGoalVideo;role:'goal'|'assist'}>=>same(g.scorerPerson)?[{goal:g,role:'goal' as const}]:same(g.assistPerson)?[{goal:g,role:'assist' as const}]:[]);
}

/** m:ss of a video time. */
export const clipTime=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

/** How many goals of each situation in a list (for the "how they score / concede" summary). */
export function situationCounts(goals:readonly GoalVideoNote[]):Array<[GoalSituation,number]>{
 const c=new Map<GoalSituation,number>();for(const g of goals)if(g.situation)c.set(g.situation,(c.get(g.situation)??0)+1);
 return [...c].sort((a,b)=>b[1]-a[1]);
}
