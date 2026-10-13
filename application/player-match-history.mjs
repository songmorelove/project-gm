import {getCommittedRosterIdentity} from './committed-match35-identities.mjs';

// Browser-safe read contract. Explicit reviewed roster bridge, not a global
// name/number match. No registration or full-season completeness assertion.
export function playerMatchHistory(player,club,report){
 if(!player||report?.season!=='2026/27'||report.tournament!==226||report.sourceMatchNumber!==35)return [];
 const b=getCommittedRosterIdentity(club,player);
 if(!b)return [];
 const other=b.side==='home'?'away':'home';
 if(report[b.side]!==club||report[other]!== (other==='home'?'PATTAYA UNITED':'Phrae United'))return [];
 const selections=report.lineups[b.side].filter(p=>p.number===b.shirtNumber&&p.name===b.reportedName);
 if(selections.length!==1)return [];
 const selected=selections[0],events=report.events.filter(e=>e.side===b.side&&e.player===b.shirtNumber);
 return [{canonicalPlayerId:b.canonicalPlayerId,date:report.date,opponent:report[other],
  home:report.home,away:report.away,homeScore:report.homeScore,awayScore:report.awayScore,
  selection:selected.starter?'Started':events.some(e=>e.type==='substitution')?'Substitute used':'Unused substitute',
  goals:events.filter(e=>e.type==='goal'||e.type==='penalty_goal').length,
  ownGoals:events.filter(e=>e.type==='own_goal').length,minutes:null,assists:null,
  reviewReference:b.reviewReference,scope:'REVIEWED_MATCH_ONLY'}];
}
