import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

// Offline readiness only: no database client, credentials, network or write path.
export function buildReadiness(mapping, snapshot, reports) {
 const errors=[];
 const isCompleted=m=>m.sourceStatus==='listed_result'&&[m.homeScore,m.awayScore].every(n=>Number.isInteger(n)&&n>=0);
 const byName=new Map();
 const ids=new Set();
 for(const entry of mapping.entries){
  if(byName.has(entry.displayName))errors.push('Duplicate club label: '+entry.displayName);
  byName.set(entry.displayName,entry);
  if(entry.candidateClubId){
   if(ids.has(entry.candidateClubId))errors.push('Duplicate candidate ID: '+entry.candidateClubId);
   ids.add(entry.candidateClubId);
  }
 }
 const season=value=>/^\d{4}\/\d{2}$/.test(value)?value.slice(0,5)+value.slice(0,2)+value.slice(5):value;
 if(season(mapping.season)!==season(snapshot.season))errors.push('Season mismatch');
 const seen=new Set();
 const fixtures=snapshot.matches.map((m,index)=>{
  // Review key only. Not a provider ID or a database match ID; date can change.
  const reviewKey=JSON.stringify([snapshot.season,m.home,m.away]);
  const reasons=[];
  if(!['listed_result','listed_fixture'].includes(m.sourceStatus)){reasons.push('unknown_source_status');errors.push('Unknown fixture status: '+reviewKey);}
  if(seen.has(reviewKey)){reasons.push('duplicate_home_away_pair');errors.push('Duplicate fixture pair: '+reviewKey);}
  seen.add(reviewKey);
  if(m.home===m.away){reasons.push('same_club');errors.push('Fixture has same home/away club');}
  for(const side of ['home','away']){
   const club=byName.get(m[side]);
   if(!club)reasons.push(side+'_unknown_club');
   else if(club.status!=='existing_mapping_candidate'||!club.candidateClubId)reasons.push(side+'_'+club.status);
  }
  if((m.homeScore===null)!==(m.awayScore===null))reasons.push('partial_score');
  if(m.sourceStatus==='listed_result'&&!isCompleted(m))reasons.push('invalid_result_score');
  for(const score of [m.homeScore,m.awayScore])if(score!==null&&(!Number.isInteger(score)||score<0))reasons.push('invalid_score');
  const linked=isCompleted(m)?reports.filter(r=>season(r.season)===season(snapshot.season)&&r.date===m.date&&r.home===m.home&&r.away===m.away&&r.homeScore===m.homeScore&&r.awayScore===m.awayScore):[];
  if(linked.length>1){reasons.push('duplicate_report');errors.push('Duplicate report: '+reviewKey);}
  return {sourceIndex:index,reviewKey,home:m.home,away:m.away,date:m.date,
   candidateHomeId:byName.get(m.home)?.candidateClubId??null,
   candidateAwayId:byName.get(m.away)?.candidateClubId??null,
   identityState:reasons.length?'REVIEW_REQUIRED':'CANDIDATES_ONLY',
   reasons,publishedReport:linked.length===1?linked[0].sourceMatchNumber:null};
 });
 for(const r of reports)if(!fixtures.some(m=>m.publishedReport===r.sourceMatchNumber))errors.push('Unmatched published report: '+r.sourceMatchNumber);
 return {
  status:'OFFLINE_READINESS_NOT_IMPORT_AUTHORIZATION',liveDatabaseChecked:false,canImport:false,
  season:snapshot.season,competitionSeasonCandidate:mapping.competitionSeasonId,
  counts:{clubs:byName.size,fixtures:fixtures.length,
   candidateOnlyFixtures:fixtures.filter(f=>f.identityState==='CANDIDATES_ONLY').length,
   identityReviewFixtures:fixtures.filter(f=>f.identityState==='REVIEW_REQUIRED').length,
   publishedReports:reports.length,completedWithoutReport:snapshot.matches.filter((m,i)=>isCompleted(m)&&fixtures[i].publishedReport===null).length},
  requiredBeforeWrite:['explicit_target_and_write_approval','read_only_target_snapshot','club_and_season_identity_approval','stable_fixture_identity_and_reschedule_review','verified_kickoff_timezone','insert_update_conflict_diff','rollback_plan'],
  databaseDiff:{insert:null,update:null,unchanged:null,conflicts:null},
  clubs:mapping.entries.map(e=>({...e,affectedFixtures:fixtures.filter(f=>f.home===e.displayName||f.away===e.displayName).length})),
  errors,fixtures
 };
}
export function publishedPaths(registry){
 const imports=new Map([...registry.matchAll(/import (\w+) from '\.\.\/([^']+\/report\.json)';/g)].map(m=>[m[1],m[2]]));
 const list=registry.match(/const publishedReports\s*:\s*MatchReport\[\]\s*=\s*\[([^\]]+)\]/)?.[1];
 if(!list)throw new Error('Publication registry shape changed; review loader');
 return list.split(',').map(name=>{
  const path=imports.get(name.trim());
  if(!path)throw new Error('Unrecognized published report reference: '+name);
  return path;
 });
}
export function loadReadiness(root=new URL('../',import.meta.url)){
 const read=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
 const base='data-staging/thai-league-2/2026-27/';
 const registry=readFileSync(new URL('application/match-report.ts',root),'utf8');
 const paths=publishedPaths(registry);
 if(!paths.length)throw new Error('No published report imports found');
 return buildReadiness(read(base+'club-mapping-preview.json'),read(base+'matches-normalized.json'),paths.map(read));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 console.log(JSON.stringify(loadReadiness(),null,2));
}

