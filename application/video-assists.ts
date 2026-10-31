// Assist totals from the goal videos (data/goal-videos): the last pass to each scorer as read from the official
// highlight, never the official player stats, which record assists for only a small share of goals. A competition's
// assists are counted only when most of its matches with goals have been read (VIDEO_ASSIST_COVERAGE_MIN), so a 0 means
// no assist was seen in his team's goals that were read; goals whose passer could not be told are counted per team.
import {GOAL_VIDEO_FILES} from './goal-video-files';
import {getMatchReport} from './match-report';
import {assistState,type GoalVideoMatch} from './goal-videos';
import type {PublicDataset,PublicPlayer} from './public-dataset';

/** Share of a competition's finished matches with goals whose highlight must have been read. New matches are read a
 *  few days after they are played, so the bar leaves room for one matchweek; pages say how many were read. */
export const VIDEO_ASSIST_COVERAGE_MIN=0.8;

export type VideoAssists={
 tournament:number;matchesWithGoals:number;matchesRead:number;
 /** Goals in the matches read: the passer known, no assist by the goal's nature, or a team-mate's pass that can't be told. */
 goals:number;known:number;none:number;unknown:number;
 complete:boolean;
 /** Assists per player of the competition's squads (players with at least one). */
 byPlayer:Map<PublicPlayer,number>;
 /** Goals by each team (its name in the competition) whose passer couldn't be told. */
 unknownByTeam:Map<string,number>;
 /** Assists credited to a line-up player not found in the competition's squads (shown nowhere, counted for the note). */
 unmatched:number;
};

const FILES=GOAL_VIDEO_FILES as GoalVideoMatch[];
const key=(s:string|null|undefined)=>String(s??'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const cache=new WeakMap<PublicDataset,VideoAssists>();

export function videoAssists(d:PublicDataset):VideoAssists{
 const hit=cache.get(d);if(hit)return hit;
 const finished=d.matches.filter(m=>m.eventStatus==='FINISHED'&&(m.homeScore??0)+(m.awayScore??0)>0);
 const ids=new Set(finished.map(m=>m.providerMatchId));
 const files=FILES.filter(f=>f.tournament===d.tournament&&ids.has(f.providerMatchId));
 const teamId=new Map(d.teams.map(t=>[t.name,t.id]));
 const byPlayer=new Map<PublicPlayer,number>(),unknownByTeam=new Map<string,number>();
 let goals=0,known=0,none=0,unknown=0,unmatched=0,reportsMissing=false;
 for(const f of files){
  const [hs,as]=f.score.split('-').map(Number);
  const report=getMatchReport({date:f.date,home:f.home,away:f.away,homeScore:hs,awayScore:as});
  if(!report)reportsMissing=true;
  for(const g of f.goals){
   goals++;
   const team=g.team==='home'?f.home:f.away,state=assistState(g);
   if(state==='none'){none++;continue}
   if(state==='unknown'){unknown++;unknownByTeam.set(team,(unknownByTeam.get(team)??0)+1);continue}
   known++;
   const lp=report?.lineups[g.team].find(p=>p.number===state);
   const squad=d.squads[String(teamId.get(team))]??[];
   const player=(lp?.providerPersonId!=null?squad.find(p=>p.providerPersonId===lp.providerPersonId):undefined)
    ??(lp?squad.find(p=>key(p.name)===key(lp.name)):undefined);
   if(!player){unmatched++;continue}
   byPlayer.set(player,(byPlayer.get(player)??0)+1);
  }
 }
 const out:VideoAssists={tournament:d.tournament,matchesWithGoals:finished.length,matchesRead:files.length,goals,known,none,unknown,
  complete:finished.length>0&&files.length>=finished.length*VIDEO_ASSIST_COVERAGE_MIN,byPlayer,unknownByTeam,unmatched};
 // The line-ups load with the season; keep a result only once every match's report was there to name the passers.
 if(!reportsMissing)cache.set(d,out);
 return out;
}
