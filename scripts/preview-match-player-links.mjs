import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {fingerprint} from '../application/ingestion.mjs';
import {reportScope,validatePostMatch} from '../application/post-match-revisions.mjs';
import {rosterPaths} from './audit-football-coverage.mjs';
import {publishedPaths} from './preview-league-readiness.mjs';
import {createRosterIdentityReader} from '../application/roster-identity-reader.mjs';
import {rosterRowToTeamPlayer} from '../application/team-player-observation.mjs';

// Candidate review only. Names/shirts never authorize a canonical player link.
export function previewPlayerLinks(report,rosters){
 const issues=validatePostMatch(report);if(issues.length)throw Error('Invalid report: '+issues.join(','));
 const observations=[];
 for(const side of ['home','away']){
  const datasets=rosters.filter(r=>r.clubName===report[side]&&shortSeason(r.season)===report.season&&String(r.sourceIdentifiers?.tournament)===String(report.tournament));
  const rosterFingerprint=datasets.length===1?fingerprint(datasets[0]):null;
  for(const player of report.lineups[side]){
   const candidates=[];
   if(datasets.length===1){const r=datasets[0];
    r.rows.forEach((row,index)=>{
     const sameNumber=row[0]===player.number,sameName=row[1].normalize('NFC').trim()===player.name.normalize('NFC').trim();
     if(sameNumber||sameName)candidates.push({rowIndex:index,observedName:row[1],shirtNumber:row[0],sameNumber,sameName,
      evidence:{sourceUrl:r.sourceUrl,observedOn:r.observedOn,rosterFingerprint},
      warning:r.observedOn>report.date?'ROSTER_OBSERVED_AFTER_MATCH':'REGISTRATION_NOT_VERIFIED'});
    });
   }
   observations.push({matchReference:reportScope(report),side,club:report[side],shirtNumber:player.number,reportedName:player.name,
    canonicalPlayerId:null,state:'UNRESOLVED',
    reviewReason:datasets.length!==1?'ROSTER_SCOPE_MISSING_OR_AMBIGUOUS':!candidates.length?'NO_CANDIDATE':candidates.length>1?'MULTIPLE_CANDIDATES':candidates[0].sameName&&candidates[0].sameNumber?'EXACT_OBSERVATION_NOT_IDENTITY':'NAME_OR_NUMBER_NEEDS_EVIDENCE',candidates});
  }
 }
 return {status:'REVIEW_ONLY_NO_CANONICAL_WRITES',reportFingerprint:fingerprint(report),
  counts:{selectedPlayers:observations.length,withCandidates:observations.filter(o=>o.candidates.length).length,
   exactObservationCandidates:observations.filter(o=>o.reviewReason==='EXACT_OBSERVATION_NOT_IDENTITY').length,
   ambiguous:observations.filter(o=>o.candidates.length>1).length,canonicalLinked:0},observations};
}
export function loadPilotLinks(){
 const read=p=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+p,import.meta.url),'utf8'));
 return previewPlayerLinks(read('round4-card-1/report.json'),[read('pattaya-players.json'),read('phrae-players.json')]);
}

const shortSeason=value=>typeof value==='string'&&/^\d{4}\/20\d{2}$/.test(value)?value.slice(0,5)+value.slice(-2):value;
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const positiveInteger=value=>(typeof value==='number'||typeof value==='string'&&/^\d+$/.test(value))&&Number.isSafeInteger(Number(value))&&Number(value)>0;
const nonempty=value=>typeof value==='string'&&value.trim().length>0;

// Edition-scoped review across ALL supplied clubs, including those with no report.
// Counts are observations/selections, never registrations or unique people. An
// approved roster binding does not authorize joining a match selection to it.
export function previewLeagueRosterLinks({season,tournament,clubs,rosters,reports,reviewedSnapshots=[]}){
 if(!/^\d{4}\/\d{2}$/.test(season)||!Number.isSafeInteger(tournament)||tournament<=0||![clubs,rosters,reports,reviewedSnapshots].every(Array.isArray))throw Error('INVALID_RECONCILIATION_INPUT');
 const clubMap=new Map(),providerIds=new Set();
 for(const club of clubs){
  if(!nonempty(club?.name)||!positiveInteger(club.providerClubId)||clubMap.has(club.name)||providerIds.has(Number(club.providerClubId)))throw Error('AMBIGUOUS_CLUB_SCOPE');
  clubMap.set(club.name,club);providerIds.add(Number(club.providerClubId));
 }
 for(const roster of rosters){
  const club=clubMap.get(roster?.clubName);
  if(!club||shortSeason(roster.season)!==season||Number(roster.sourceIdentifiers?.tournament)!==tournament||Number(roster.sourceIdentifiers?.club)!==Number(club.providerClubId))throw Error('ROSTER_SCOPE_MISMATCH');
  if(!nonempty(roster.sourceUrl)||!validDate(roster.observedOn)||!Array.isArray(roster.rows)||!Array.isArray(roster.pageCounts)||roster.pageCounts.some(n=>!Number.isSafeInteger(n)||n<0)||roster.pageCounts.reduce((a,b)=>a+b,0)!==roster.rows.length)throw Error('INVALID_ROSTER_LINEAGE');
  if(roster.rows.some(row=>!Array.isArray(row)||row.length<4||!Number.isSafeInteger(row[0])||row[0]<0||!row.slice(1,4).every(nonempty)))throw Error('INVALID_ROSTER_ROW');
 }
 const references=new Set(),observations=[];
 for(const report of reports){
  if(report?.season!==season||report.tournament!==tournament||!clubMap.has(report.home)||!clubMap.has(report.away))throw Error('REPORT_SCOPE_MISMATCH');
  const reference=reportScope(report);
  if(references.has(reference))throw Error('DUPLICATE_REPORT_REFERENCE');
  references.add(reference);
  const preview=previewPlayerLinks(report,rosters);
  observations.push(...preview.observations.map(row=>({...row,reportDate:report.date,reportFingerprint:preview.reportFingerprint})));
 }
 const snapshots=new Map();
 for(const snapshot of reviewedSnapshots){
  const scope=snapshot?.scope,club=clubMap.get(scope?.club);
  if(!club||scope.season!==season||scope.tournamentId!==tournament||scope.providerClubId!==Number(club.providerClubId)||snapshots.has(club.name))throw Error('REVIEWED_SNAPSHOT_SCOPE_MISMATCH');
  if(fingerprint(snapshot.expectedDataset)!==scope.snapshotHash)throw Error('REVIEWED_SNAPSHOT_HASH_MISMATCH');
  // Validate the artifact even when its current dataset is absent or ambiguous.
  const candidates=rosters.filter(r=>r.clubName===club.name);
  const reader=createRosterIdentityReader({...snapshot,dataset:candidates.length===1?candidates[0]:null});
  snapshots.set(club.name,reader);
 }
 const countsFor=rows=>({
  matchdaySelections:rows.length,
  exactObservationCandidates:rows.filter(r=>r.reviewReason==='EXACT_OBSERVATION_NOT_IDENTITY').length,
  needsEvidence:rows.filter(r=>r.reviewReason==='NAME_OR_NUMBER_NEEDS_EVIDENCE').length,
  ambiguousSelections:rows.filter(r=>r.reviewReason==='MULTIPLE_CANDIDATES').length,
  missingCandidates:rows.filter(r=>r.reviewReason==='NO_CANDIDATE').length,
  missingOrAmbiguousRosterSelections:rows.filter(r=>r.reviewReason==='ROSTER_SCOPE_MISSING_OR_AMBIGUOUS').length,
 });
 const summaries=clubs.map(club=>{
  const datasets=rosters.filter(r=>r.clubName===club.name),dataset=datasets.length===1?datasets[0]:null;
  const selections=observations.filter(r=>r.club===club.name);
  const exactRows=new Set(selections.filter(r=>r.reviewReason==='EXACT_OBSERVATION_NOT_IDENTITY').map(r=>r.candidates[0].rowIndex));
  const reader=snapshots.get(club.name);
  const reviewedRosterBindings=dataset&&reader?dataset.rows.filter((row,i)=>reader.resolve(club.name,rosterRowToTeamPlayer(dataset,row,i))).length:0;
  const dates=selections.map(r=>r.reportDate).sort();
  return {club:club.name,providerClubId:Number(club.providerClubId),rosterStatus:datasets.length===1?'AVAILABLE':datasets.length?'AMBIGUOUS':'MISSING',
   rosterObservations:dataset?.rows.length??null,reviewedRosterBindings,registrationVerified:false,
   reportCount:new Set(selections.map(r=>r.matchReference)).size,...countsFor(selections),
   observationsWithoutExactSelection:dataset?dataset.rows.length-exactRows.size:null,
   // This is NOT a list of players who never played: reports are incomplete and
   // names can differ. Keep the date/snapshot scope next to every result.
   earliestReportDate:dates[0]??null,latestReportDate:dates.at(-1)??null,
   rosterEvidence:dataset?{sourceUrl:dataset.sourceUrl,observedOn:dataset.observedOn,snapshotHash:fingerprint(dataset)}:null};
 });
 return {status:'OFFLINE_ROSTER_RECONCILIATION',season,tournament,canImport:false,databaseWrites:0,liveDatabaseChecked:false,
  registeredPlayerTotal:null,allScopeComplete:false,
  counts:{clubs:clubs.length,reports:reports.length,rosterObservations:rosters.reduce((sum,r)=>sum+r.rows.length,0),...countsFor(observations),
   reviewedRosterBindings:summaries.reduce((sum,r)=>sum+r.reviewedRosterBindings,0),canonicalSelectionLinks:0},
  clubs:summaries,observations};
}

export function loadLeagueRosterLinks(root=new URL('../',import.meta.url)){
 const readText=path=>readFileSync(new URL(path,root),'utf8'),read=path=>JSON.parse(readText(path));
 const paths=rosterPaths(readText('application/snapshot-roster-registry.ts'));
 const rosters=paths.map(read);
 const clubs=rosters.map(r=>({name:r.clubName,providerClubId:Number(r.sourceIdentifiers.club)}));
 // Check against the edition's full observed fixture-club inventory, not just
 // the available roster files, so accidentally dropping a club cannot pass.
 const fixtureClubs=new Set(read('data-staging/thai-league-2/2026-27/matches-normalized.json').matches.flatMap(m=>[m.home,m.away]));
 if(clubs.length!==fixtureClubs.size||clubs.some(c=>!fixtureClubs.has(c.name)))throw Error('CLUB_INVENTORY_MISMATCH');
 return previewLeagueRosterLinks({season:'2026/27',tournament:226,clubs,rosters,
  reports:publishedPaths(readText('application/match-report.ts')).map(read),
  reviewedSnapshots:read('application/published-roster-artifact.json').snapshots});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.some(arg=>!['--league','--summary'].includes(arg))||args.includes('--summary')&&!args.includes('--league'))throw Error('Usage: node scripts/preview-match-player-links.mjs [--league [--summary]]');
 const result=args.includes('--league')?loadLeagueRosterLinks():loadPilotLinks();
 const summary={...result};delete summary.observations;
 console.log(JSON.stringify(args.includes('--summary')?summary:result,null,2));
}
