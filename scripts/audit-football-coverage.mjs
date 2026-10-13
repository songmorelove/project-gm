import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {publishedPaths} from './preview-league-readiness.mjs';

// Offline inventory only. No network, credentials, database or write operations.
export function rosterPaths(registry) {
 const imports=new Map([...registry.matchAll(/import (\w+) from '\.\.\/(data-staging\/[^']+\.json)';/g)].map(m=>[m[1],m[2]]));
 const list=registry.match(/const datasets\s*=\s*\[([^\]]+)\]/)?.[1];
 if(!list)throw new Error('Roster registry changed; review loader');
 const names=list.split(',').map(s=>s.trim());
 if(new Set(names).size!==names.length)throw new Error('Duplicate roster publication');
 return names.map(name=>{if(!imports.has(name))throw new Error('Unknown roster reference: '+name);return imports.get(name);});
}
const season=s=>/^\d{4}\/\d{2}$/.test(s)?s.slice(0,5)+s.slice(0,2)+s.slice(5):s;
export function summarizeCoverage(snapshot, rosters, reports) {
 const errors=[];
 const clubs=new Set(snapshot.matches.flatMap(m=>[m.home,m.away]));
 const completed=snapshot.matches.filter(m=>m.sourceStatus==='listed_result');
 const rosterClubs=new Set();
 let observations=0;
 for(const r of rosters){
  if(rosterClubs.has(r.clubName))errors.push('duplicate_roster:'+r.clubName);
  rosterClubs.add(r.clubName);
  if(!clubs.has(r.clubName))errors.push('unknown_roster_club:'+r.clubName);
  if(season(r.season)!==season(snapshot.season))errors.push('roster_season:'+r.clubName);
  if(!r.sourceUrl||!r.observedOn)errors.push('roster_lineage:'+r.clubName);
  if(!Array.isArray(r.pageCounts)||r.pageCounts.some(n=>!Number.isInteger(n)||n<0)||r.pageCounts.reduce((a,b)=>a+b,0)!==r.rows.length)errors.push('roster_page_count:'+r.clubName);
  observations+=r.rows.length;
 }
 const key=m=>JSON.stringify([season(m.season??snapshot.season),m.date,m.home,m.away]);
 const fixtureKeys=new Set();
 for(const m of snapshot.matches){
  if(fixtureKeys.has(key(m)))errors.push('duplicate_fixture:'+key(m));
  fixtureKeys.add(key(m));
  if(!['listed_result','listed_fixture'].includes(m.sourceStatus))errors.push('unknown_fixture_status:'+key(m));
 }
 const reportKeys=new Set();
 const acceptedKeys=new Set();
 const reportCounts=new Map();
 for(const r of reports)reportCounts.set(key(r),(reportCounts.get(key(r))??0)+1);
 const validScore=m=>Number.isInteger(m.homeScore)&&Number.isInteger(m.awayScore)&&m.homeScore>=0&&m.awayScore>=0;
 let linked=0;
 for(const r of reports){
  if(reportKeys.has(key(r)))errors.push('duplicate_report:'+key(r));
  reportKeys.add(key(r));
  const matches=completed.filter(m=>key(m)===key(r));
  if(matches.length!==1)errors.push('report_fixture_link:'+key(r));
  else if(matches[0].homeScore!==r.homeScore||matches[0].awayScore!==r.awayScore)errors.push('report_score_conflict:'+key(r));
  else if(validScore(r)&&reportCounts.get(key(r))===1&&!acceptedKeys.has(key(r))){acceptedKeys.add(key(r));linked++;}
 }
 for(const m of snapshot.matches){
  if(m.sourceStatus==='listed_result'&&(!Number.isInteger(m.homeScore)||!Number.isInteger(m.awayScore)||m.homeScore<0||m.awayScore<0))errors.push('invalid_result:'+key(m));
 }
 return {
  status:'OFFLINE_PARTIAL_INVENTORY',canImport:false,season:snapshot.season,
  fixtureObservedOn:snapshot.observedOn,
  counts:{fixtureClubs:clubs.size,fixtures:snapshot.matches.length,listedResults:completed.length,
   rosterClubs:rosterClubs.size,rosterObservations:observations,publishedReports:reports.length,linkedReports:linked},
  // Unknown denominators must remain null, never 0 or an invented percentage.
  registeredPlayerTotal:null,canonicalPlayerTotal:null,allScopeComplete:false,
  clubsWithoutPublishedOpponentRoster:[...clubs].filter(c=>!rosterClubs.has(c)),
  resultsWithoutPublishedReport:completed.filter(m=>!acceptedKeys.has(key(m))).map(m=>({date:m.date,home:m.home,away:m.away})),
  rosterObservations:rosters.map(r=>({club:r.clubName,rows:r.rows.length,observedOn:r.observedOn,registrationVerified:false})),
  errors
 };
}
export function verifyDocuments(records, readBytes) {
 const issues=[];let checked=0;
 for(const {path,report} of records){
  const docs=report.lineage?.documents;
  if(!Array.isArray(docs)||!docs.length){issues.push({path,reason:'missing_document_lineage'});continue;}
  for(const entry of docs){
   const doc=typeof entry==='string'?{filename:entry}:entry;
   if(!doc||typeof doc.filename!=='string'||/[\\/]/.test(doc.filename)||!doc.filename.endsWith('.pdf')){issues.push({path,reason:'invalid_document_filename'});continue;}
   const documentPath=dirname(path).replaceAll('\\','/')+'/'+doc.filename;
   try{
    const bytes=readBytes(documentPath);
    const hash=createHash('sha256').update(bytes).digest('hex');
    if(!doc.sha256)issues.push({path:documentPath,reason:'missing_recorded_checksum',observedSha256:hash});
    else if(!/^[a-f0-9]{64}$/i.test(doc.sha256)||hash!==doc.sha256.toLowerCase())issues.push({path:documentPath,reason:'checksum_mismatch'});
    else checked++;
   }catch{issues.push({path:documentPath,reason:'unreadable_document'});}
  }
 }
 return {checked,issues,meaning:'Integrity only, not semantic verification or registration completeness'};
}
export function auditCoverage(root=new URL('../',import.meta.url)){
 const bytes=path=>readFileSync(new URL(path,root));
 const json=path=>JSON.parse(bytes(path).toString('utf8'));
 const rosters=rosterPaths(bytes('application/snapshot-roster-registry.ts').toString('utf8')).map(json);
 const records=publishedPaths(bytes('application/match-report.ts').toString('utf8')).map(path=>({path,report:json(path)}));
 // This loader is deliberately edition-specific; do not silently mix cups into T2.
 if(rosters.some(r=>String(r.sourceIdentifiers?.tournament)!=='226')||records.some(r=>r.report.tournament!==226))throw new Error('T2 tournament mismatch; review inventory adapter');
 return {...summarizeCoverage(json('data-staging/thai-league-2/2026-27/matches-normalized.json'),rosters,records.map(r=>r.report)),
  documents:verifyDocuments(records,bytes),
  otherCompetitionCoverage:['T1','T3','FA_CUP','LEAGUE_CUP'].map(competition=>({competition,status:'DISCOVERY_ONLY',complete:false,expectedFixtures:null,expectedRegisteredPlayers:null}))};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=auditCoverage();console.log(JSON.stringify(result,null,2));
 if(result.errors.length||result.documents.issues.length)process.exitCode=1;
}
