import {fingerprint} from './ingestion.mjs';
import {linkReviewedAppearances} from './reviewed-match-identities.mjs';

// Offline domain rehearsal. No canonical identity allocation, persistence or UI writes.
// Match-local references are deliberately not Player IDs.
export function validatePostMatch(report) {
 const issues=[];
 if(!report||!Number.isInteger(report.tournament)||!Number.isInteger(report.sourceMatchNumber)||!/^\d{4}\/\d{2}$/.test(report.season??''))return ['invalid_scope'];
 if(!report.home||!report.away||report.home===report.away)issues.push('invalid_teams');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(report.date??'')||!Number.isFinite(Date.parse(report.date+'T00:00:00Z'))||new Date(report.date+'T00:00:00Z').toISOString().slice(0,10)!==report.date)issues.push('invalid_date');
 for(const side of ['home','away']){
  if(!Number.isInteger(report[side+'Score'])||report[side+'Score']<0)issues.push('invalid_score');
  const players=report.lineups?.[side];
  if(!Array.isArray(players)||players.filter(p=>p.starter===true).length!==11){issues.push('incomplete_lineup');continue;}
  if(players.some(p=>!Number.isInteger(p.number)||p.number<=0||!p.name||typeof p.starter!=='boolean')||new Set(players.map(p=>p.number)).size!==players.length)issues.push('invalid_selection');
 }
 if(!Array.isArray(report.events))return [...issues,'missing_events'];
 const goals={home:0,away:0};
 for(const e of report.events){
  if(!['home','away'].includes(e.side)||!['goal','penalty_goal','own_goal','yellow','second_yellow','red_card','substitution'].includes(e.type)){issues.push('unsupported_event');continue;}
  const players=report.lineups?.[e.side]??[];
  if(!players.some(p=>p.number===e.player)||(e.type==='substitution'&&!players.some(p=>p.number===e.out)))issues.push('unresolved_event_player');
  if(['goal','penalty_goal','own_goal'].includes(e.type))goals[e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side]++;
 }
 if(goals.home!==report.homeScore||goals.away!==report.awayScore)issues.push('score_event_conflict');
 return [...new Set(issues)];
}
export const reportScope=r=>JSON.stringify(['thaileague',r.season,r.tournament,r.sourceMatchNumber]);

// Revision token is local optimistic concurrency, not source publication chronology.
export function applyReportRevision(state, report, {expectedRevision=0,reviewReference}={}) {
 const issues=validatePostMatch(report);
 if(!reviewReference||typeof reviewReference!=='string')issues.push('review_required');
 if(issues.length)return {status:'REVIEW_REQUIRED',issues,state};
 const key=reportScope(report),current=state[key];
 const hash=fingerprint(report);
 if(current?.hash===hash)return {status:'NO_CHANGE',issues:[],state};
 if((current?.revision??0)!==expectedRevision)return {status:'CONFLICT',issues:['stale_revision'],state};
 if(current&&(current.report.home!==report.home||current.report.away!==report.away))return {status:'CONFLICT',issues:['fixture_identity_changed'],state};
 const entry={revision:expectedRevision+1,hash,report:structuredClone(report),reviewReference,
  history:[...(current?.history??[]),...(current?[{revision:current.revision,hash:current.hash,report:structuredClone(current.report),reviewReference:current.reviewReference}]:[])]};
 return {status:'APPLIED',issues:[],state:{...state,[key]:entry}};
}

// Rebuild from active revisions instead of adding deltas; retries cannot double totals.
export function projectPostMatch(state,reviewedBindings=[]) {
 const teams=new Map(),appearances=[];
 for(const [fixtureReference,{report:r,revision}] of Object.entries(state)){
  for(const side of ['home','away']){
   const club=r[side],other=side==='home'?'away':'home';
   const teamKey=JSON.stringify([r.season,r.tournament,club]);
   const t=teams.get(teamKey)??{season:r.season,tournament:r.tournament,club,played:0,goalsFor:0,goalsAgainst:0};
   t.played++;t.goalsFor+=r[side+'Score'];t.goalsAgainst+=r[other+'Score'];teams.set(teamKey,t);
   for(const p of r.lineups[side]){
    const events=r.events.filter(e=>e.side===side&&e.player===p.number);
    appearances.push({fixtureReference,revision,matchLocalReference:JSON.stringify([fixtureReference,side,p.number]),canonicalPlayerId:null,
     club,name:p.name,shirtNumber:p.number,starter:p.starter,appeared:p.starter||events.some(e=>e.type==='substitution'),
     goals:events.filter(e=>['goal','penalty_goal'].includes(e.type)).length,ownGoals:events.filter(e=>e.type==='own_goal').length,
     minutes:null,assists:null});
   }
  }
 }
 return {teams:[...teams.values()],appearances:linkReviewedAppearances(appearances,reviewedBindings),canonicalPlayerUpdates:[],scope:'ACCEPTED_MATCHES_ONLY_NOT_FULL_SEASON'};
}
