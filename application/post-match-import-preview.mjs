import {applyReportRevision,projectPostMatch,reportScope} from './post-match-revisions.mjs';
import {fingerprint} from './ingestion.mjs';

// Pure dry-run contract. It neither allocates identities nor writes to a DB.
// A reviewed fixture crosswalk is required independently of player evidence.
export function previewPerformanceImport(report,{bindings=[],fixture=null,knownPlayerIds=[],reviewReference}={}){
 const accepted=applyReportRevision({},report,{reviewReference});
 if(accepted.status!=='APPLIED')return {status:'BLOCKED',issues:accepted.issues,rows:[],unresolved:[],writesPerformed:0};
 const view=projectPostMatch(accepted.state,bindings),issues=[];
 if(!fixture||fixture.sourceReference!==reportScope(report)||!fixture.matchId||!fixture.reviewReference||
  !fixture.homeClubId||!fixture.awayClubId||fixture.homeClubId===fixture.awayClubId||
  fixture.homeName!==report.home||fixture.awayName!==report.away||
  fixture.date!==report.date||fixture.season!==report.season||fixture.tournament!==report.tournament||!fixture.editionId)issues.push('REVIEWED_FIXTURE_CROSSWALK_REQUIRED');
 const known=new Set(knownPlayerIds);
 const linked=view.appearances.filter(p=>p.canonicalPlayerId);
 if(linked.some(p=>!known.has(p.canonicalPlayerId)))issues.push('CANONICAL_PLAYER_NOT_IN_VERIFIED_INVENTORY');
 const unresolved=view.appearances.filter(p=>!p.canonicalPlayerId).map(p=>({reference:p.matchLocalReference,name:p.name,club:p.club}));
 return {status:issues.length?'BLOCKED':'READY_FOR_SCHEMA_REVIEW',issues,reportFingerprint:fingerprint(report),
  sourceReference:reportScope(report),scope:view.scope,unresolved,writesPerformed:0,
  rows:issues.length?[]:linked.map(p=>({matchId:fixture.matchId,playerId:p.canonicalPlayerId,
   clubId:p.club===report.home?fixture.homeClubId:fixture.awayClubId,
   selected:true,started:p.starter,appeared:p.appeared,goals:p.goals,ownGoals:p.ownGoals,minutes:null,assists:null,
   reportFingerprint:fingerprint(report),identityReview:p.identityReview}))};
}
