import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../application/ingestion.mjs';
import {reportScope} from '../application/post-match-revisions.mjs';
import {loadLeagueRosterLinks,previewLeagueRosterLinks,previewPlayerLinks} from '../scripts/preview-match-player-links.mjs';

const root=new URL('../',import.meta.url);
const read=file=>JSON.parse(readFileSync(new URL(file,root),'utf8'));
const staging='data-staging/thai-league-2/2026-27/';
const rosterFiles=['khon-kaen','kasetsart','chainat','phrae','nongbua','chiangmai','nakhonpathom','chanthaburi','pattaya','songkhla','satun','kanchanaburi','muangthong','nakhonratchasima','mahasarakham','muang-loei','uttaradit'].map(name=>`${name}-players.json`).concat('next-tero-roster-observation.json');

function fixture({reviewed=false}={}){
 const rosters=['pattaya-players.json','phrae-players.json'].map(file=>read(staging+file));
 return {season:'2026/27',tournament:226,clubs:rosters.map(r=>({name:r.clubName,providerClubId:Number(r.sourceIdentifiers.club)})),rosters,
  reports:[read(staging+'round4-card-1/report.json')],
  reviewedSnapshots:reviewed?read('application/published-roster-artifact.json').snapshots.filter(snapshot=>rosters.some(roster=>roster.clubName===snapshot.scope.club)):[]};
}
function freeze(value){
 if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}
 return value;
}
const sum=(rows,key)=>rows.reduce((total,row)=>total+row[key],0);

test('real roster/report reconciliation is read-only evidence, not registration or canonical selection approval',()=>{
 const input=fixture(),result=previewLeagueRosterLinks(input),legacy=previewPlayerLinks(input.reports[0],input.rosters);
 assert.equal(result.status,'OFFLINE_ROSTER_RECONCILIATION');
 assert.equal(result.canImport,false);assert.equal(result.databaseWrites,0);assert.equal(result.allScopeComplete,false);assert.equal(result.registeredPlayerTotal,null);
 assert.deepEqual(result.counts,{clubs:2,reports:1,rosterObservations:84,matchdaySelections:45,exactObservationCandidates:8,needsEvidence:37,ambiguousSelections:0,missingCandidates:0,missingOrAmbiguousRosterSelections:0,reviewedRosterBindings:0,canonicalSelectionLinks:0});
 assert.equal(result.observations.length,45);
 for(const observation of result.observations){
  const previous=legacy.observations.find(o=>o.matchReference===observation.matchReference&&o.side===observation.side&&o.shirtNumber===observation.shirtNumber);
  for(const [key,value] of Object.entries(previous))assert.deepEqual(observation[key],value);
  assert.equal(observation.reportDate,input.reports[0].date);assert.equal(observation.reportFingerprint,fingerprint(input.reports[0]));
  assert.equal(observation.canonicalPlayerId,null);assert.equal(observation.state,'UNRESOLVED');
 }
 assert.ok(result.clubs.every(club=>club.registrationVerified===false));
 assert.equal(sum(result.clubs,'matchdaySelections'),45);assert.equal(sum(result.clubs,'reportCount'),2);
 assert.equal(sum(result.clubs,'observationsWithoutExactSelection'),76);
});

test('missing roster scope stays unknown while a roster with no report retains its observations',()=>{
 const input=fixture(),removed=input.rosters.pop(),unseen=read(staging+'next-tero-roster-observation.json');
 input.clubs.push({name:unseen.clubName,providerClubId:Number(unseen.sourceIdentifiers.club)});input.rosters.push(unseen);
 const result=previewLeagueRosterLinks(input),missing=result.clubs.find(c=>c.club===removed.clubName),noReport=result.clubs.find(c=>c.club===unseen.clubName);
 assert.equal(missing.rosterStatus,'MISSING');assert.equal(missing.rosterObservations,null);assert.equal(missing.observationsWithoutExactSelection,null);
 assert.equal(missing.missingOrAmbiguousRosterSelections,input.reports[0].lineups.away.length);
 assert.ok(result.observations.filter(o=>o.club===removed.clubName).every(o=>o.reviewReason==='ROSTER_SCOPE_MISSING_OR_AMBIGUOUS'&&o.candidates.length===0));
 assert.equal(noReport.rosterStatus,'AVAILABLE');assert.equal(noReport.rosterObservations,33);assert.equal(noReport.reportCount,0);assert.equal(noReport.matchdaySelections,0);assert.equal(noReport.observationsWithoutExactSelection,33);
 for(const club of [missing,noReport]){
  assert.equal(club.registrationVerified,false);
  for(const unsupported of ['notPlayed','didNotPlay','neverPlayed','registeredPlayerTotal'])assert.equal(Object.hasOwn(club,unsupported),false);
 }
 assert.equal(result.registeredPlayerTotal,null);assert.equal(result.allScopeComplete,false);
});

test('multiple snapshots for one club remain ambiguous without selecting a preferred snapshot',()=>{
 const input=fixture({reviewed:true}),second=structuredClone(input.rosters[0]);second.observedOn='2026-09-30';input.rosters.push(second);
 const result=previewLeagueRosterLinks(input),club=result.clubs.find(c=>c.club===second.clubName),selections=result.observations.filter(o=>o.club===second.clubName);
 assert.equal(club.rosterStatus,'AMBIGUOUS');assert.equal(club.rosterObservations,null);assert.equal(club.observationsWithoutExactSelection,null);assert.equal(club.reviewedRosterBindings,0);
 assert.equal(club.missingOrAmbiguousRosterSelections,input.reports[0].lineups.home.length);
 assert.ok(selections.every(o=>o.candidates.length===0&&o.reviewReason==='ROSTER_SCOPE_MISSING_OR_AMBIGUOUS'));
 assert.equal(club.exactObservationCandidates,0);assert.equal(club.needsEvidence,0);assert.equal(club.missingCandidates,0);
});

test('duplicate candidate rows and absent candidates are distinct from missing roster scope',()=>{
 const ambiguous=fixture(),exact=previewPlayerLinks(ambiguous.reports[0],ambiguous.rosters).observations.find(o=>o.side==='home'&&o.reviewReason==='EXACT_OBSERVATION_NOT_IDENTITY');
 ambiguous.rosters[0].rows.push(structuredClone(ambiguous.rosters[0].rows[exact.candidates[0].rowIndex]));ambiguous.rosters[0].pageCounts=[ambiguous.rosters[0].rows.length];
 const result=previewLeagueRosterLinks(ambiguous),selection=result.observations.find(o=>o.side==='home'&&o.shirtNumber===exact.shirtNumber);
 assert.equal(selection.reviewReason,'MULTIPLE_CANDIDATES');assert.equal(selection.candidates.length,2);assert.equal(selection.canonicalPlayerId,null);
 assert.equal(result.counts.ambiguousSelections,1);assert.equal(result.counts.missingOrAmbiguousRosterSelections,0);
 const missing=fixture();missing.rosters[0].rows=missing.rosters[0].rows.filter(row=>row[0]!==exact.shirtNumber&&row[1]!==exact.reportedName);missing.rosters[0].pageCounts=[missing.rosters[0].rows.length];
 const absent=previewLeagueRosterLinks(missing),unmatched=absent.observations.find(o=>o.side==='home'&&o.shirtNumber===exact.shirtNumber);
 assert.equal(unmatched.reviewReason,'NO_CANDIDATE');assert.equal(unmatched.candidates.length,0);assert.equal(absent.counts.missingCandidates,1);assert.equal(absent.counts.missingOrAmbiguousRosterSelections,0);
});

test('the same roster observation selected in multiple reports is counted once among observed rows',()=>{
 const input=fixture(),first=previewLeagueRosterLinks(input),repeat=structuredClone(input.reports[0]);repeat.sourceMatchNumber=999;input.reports.push(repeat);
 const result=previewLeagueRosterLinks(input);
 assert.equal(result.counts.reports,2);assert.equal(result.counts.matchdaySelections,90);assert.equal(result.counts.exactObservationCandidates,16);
 assert.equal(result.counts.rosterObservations,84);assert.equal(sum(result.clubs,'observationsWithoutExactSelection'),sum(first.clubs,'observationsWithoutExactSelection'));
 assert.equal(new Set(result.observations.map(o=>o.matchReference)).size,2);
});

test('a duplicate report scope is rejected even if the duplicate payload has changed',()=>{
 for(const change of [()=>{},report=>report.date='2026-09-21']){
  const input=fixture(),duplicate=structuredClone(input.reports[0]);change(duplicate);input.reports.push(duplicate);
  assert.throws(()=>previewLeagueRosterLinks(input),/DUPLICATE|duplicate|AMBIGUOUS/i);
 }
});

test('requested season and tournament reject out-of-scope reports and rosters',()=>{
 for(const mutate of [input=>input.reports[0].season='2025/26',input=>input.reports[0].tournament=174,input=>input.rosters[0].season='2025/2026',input=>input.rosters[0].sourceIdentifiers.tournament='174',input=>input.season='2025/26',input=>input.tournament=174]){
  const input=fixture();mutate(input);assert.throws(()=>previewLeagueRosterLinks(input),/SCOPE|season|tournament/i);
 }
});

test('short and long roster season spellings preserve same-scope candidate counts without identity promotion',()=>{
 const input=fixture(),longSeason=previewLeagueRosterLinks(input);
 for(const roster of input.rosters)roster.season=input.season;
 const shortSeason=previewLeagueRosterLinks(input);
 assert.deepEqual(shortSeason.counts,longSeason.counts);
 for(const [index,club] of longSeason.clubs.entries())for(const [key,value] of Object.entries(club))if(key!=='rosterEvidence')assert.deepEqual(shortSeason.clubs[index][key],value);
 assert.deepEqual(shortSeason.observations.map(o=>o.reviewReason),longSeason.observations.map(o=>o.reviewReason));
 assert.equal(shortSeason.counts.canonicalSelectionLinks,0);assert.equal(shortSeason.counts.reviewedRosterBindings,0);
 assert.ok(shortSeason.observations.every(o=>o.canonicalPlayerId===null&&o.state==='UNRESOLVED'));
});

test('club names and provider IDs cannot alias, duplicate, or mismatch report and roster sides',()=>{
 for(const mutate of [
  input=>input.clubs.push({...input.clubs[0]}),
  input=>input.clubs.push({...input.clubs[0],name:'Unknown club'}),
  input=>input.clubs.push({...input.clubs[0],providerClubId:999}),
  input=>input.reports[0].home='Unknown club',
  input=>input.rosters[0].clubName='Unknown club',
  input=>input.rosters[0].sourceIdentifiers.club=input.rosters[1].sourceIdentifiers.club,
 ]){const input=fixture();mutate(input);assert.throws(()=>previewLeagueRosterLinks(input));}
});

test('invalid report lineups cannot enter the league aggregate',()=>{
 const input=fixture();input.reports[0].lineups.home[0].starter=false;
 assert.throws(()=>previewLeagueRosterLinks(input),/Invalid report|incomplete_lineup|INVALID_REPORT/i);
});

test('45 reviewed roster identities stay roster bindings and never become match selection links',()=>{
 const input=fixture({reviewed:true}),result=previewLeagueRosterLinks(input);
 assert.equal(result.counts.reviewedRosterBindings,45);assert.equal(sum(result.clubs,'reviewedRosterBindings'),45);
 assert.equal(result.counts.canonicalSelectionLinks,0);assert.ok(result.observations.every(o=>o.canonicalPlayerId===null&&o.state==='UNRESOLVED'));
 for(const snapshot of input.reviewedSnapshots)assert.equal(result.clubs.find(c=>c.club===snapshot.scope.club).reviewedRosterBindings,snapshot.records.length);
});

test('a changed roster cannot reuse reviewed bindings and an invalid reviewed artifact fails closed',()=>{
 for(const mutate of [roster=>roster.observedOn='2026-10-01',roster=>roster.rows.reverse(),roster=>roster.rows[0][1]+=' changed']){
  const input=fixture({reviewed:true});mutate(input.rosters[0]);
  const result=previewLeagueRosterLinks(input),changed=result.clubs.find(c=>c.club===input.rosters[0].clubName);
  assert.equal(changed.reviewedRosterBindings,0);assert.equal(result.counts.reviewedRosterBindings,input.reviewedSnapshots[1].records.length);assert.equal(result.counts.canonicalSelectionLinks,0);
 }
 for(const mutate of [snapshot=>snapshot.scope.providerClubId=999,snapshot=>snapshot.records[0].observation.name+=' changed']){
  const input=fixture({reviewed:true});mutate(input.reviewedSnapshots[0]);assert.throws(()=>previewLeagueRosterLinks(input));
 }
});

test('frozen inputs stay unchanged and repeated previews have deterministic output',()=>{
 const input=fixture({reviewed:true}),before=structuredClone(input);freeze(input);
 const first=previewLeagueRosterLinks(input),second=previewLeagueRosterLinks(input);
 assert.deepEqual(input,before);assert.deepEqual(first,second);assert.equal(JSON.stringify(first),JSON.stringify(second));
});

test('offline loader covers every one of the 18 clubs and all 35 archived reports',()=>{
 const result=loadLeagueRosterLinks(root),datasets=rosterFiles.map(file=>read(staging+file));
 assert.equal(result.counts.clubs,18);assert.equal(result.counts.reports,35);assert.equal(result.counts.rosterObservations,666);assert.equal(result.counts.matchdaySelections,1525);
 assert.equal(result.counts.reviewedRosterBindings,60);assert.equal(result.counts.canonicalSelectionLinks,0);assert.equal(result.registeredPlayerTotal,null);assert.equal(result.allScopeComplete,false);
 assert.equal(result.canImport,false);assert.equal(result.databaseWrites,0);
 assert.deepEqual(result.clubs.map(c=>c.club).sort(),datasets.map(d=>d.clubName).sort());
 for(const dataset of datasets){
  const club=result.clubs.find(c=>c.club===dataset.clubName);
  assert.equal(club.providerClubId,Number(dataset.sourceIdentifiers.club));assert.equal(club.rosterStatus,'AVAILABLE');assert.equal(club.rosterObservations,dataset.rows.length);assert.equal(club.registrationVerified,false);assert.ok(club.reportCount>0);
  if(club.club==='Police Tero FC')assert.equal(club.reviewedRosterBindings,15);
  else if(!['PATTAYA UNITED','Phrae United'].includes(club.club))assert.equal(club.reviewedRosterBindings,0);
 }
 assert.equal(new Set(result.observations.map(o=>o.matchReference)).size,35);
 assert.ok(result.observations.some(o=>o.matchReference===reportScope(read(staging+'round4-card-1/report.json'))));
 assert.equal(sum(result.clubs,'reportCount'),70);assert.equal(sum(result.clubs,'matchdaySelections'),1525);
 for(const key of ['exactObservationCandidates','needsEvidence','ambiguousSelections','missingCandidates','missingOrAmbiguousRosterSelections','reviewedRosterBindings'])assert.equal(sum(result.clubs,key),result.counts[key]);
 assert.equal(['exactObservationCandidates','needsEvidence','ambiguousSelections','missingCandidates','missingOrAmbiguousRosterSelections'].reduce((total,key)=>total+result.counts[key],0),1525);
 assert.ok(result.observations.every(o=>o.canonicalPlayerId===null&&o.state==='UNRESOLVED'));
 assert.deepEqual(loadLeagueRosterLinks(root),result);
});
