// Offline corroboration of browser-discovered official API observations.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {loadNextEventEvidence} from './check-next-event-evidence.mjs';

export function checkNextProviderEvents(observation,review){
  if(observation?.status!=='PROVIDER_REFERENCE_OBSERVATION_NOT_IMPORT_APPROVAL'||observation.canImport!==false||review?.canImport!==false||!Array.isArray(review.entries)||!review.entries.length)throw Error('INVALID_OBSERVATION');
  const url=new URL(observation.sourceUrl);
  if(url.origin!=='https://competition.tl.prod.c0d1um.io'||url.pathname!=='/thaileague/api/match-day-match-public/'||url.searchParams.get('tournament')!=='226'||url.searchParams.get('tournament_team')!=='7141')throw Error('UNREVIEWED_SOURCE_SCOPE');
  if(observation.discovery?.selectedTournament!=='BYD SEAL 5 LEAGUE II 2026/27'||observation.discovery.selectedSeason!=='2026/2027')throw Error('SELECTED_EDITION_MISMATCH');
  const feed=observation.feed;
  if(!feed||!Array.isArray(feed.results)||feed.next!==null||feed.previous!==null||feed.count!==feed.results.length||feed.count!==review.entries.length)throw Error('INCOMPLETE_PROVIDER_PAGE');
  const ids=new Set(),numbers=new Set(),reviewNumbers=new Set();
  for(const entry of review.entries){if(!entry?.facts||reviewNumbers.has(entry.facts.sourceMatchNumber))throw Error('DUPLICATE_REVIEW_REFERENCE');reviewNumbers.add(entry.facts.sourceMatchNumber);}
  const entries=feed.results.map(v=>{
    if(!Number.isSafeInteger(v.id)||v.id<=0||!Number.isSafeInteger(v.match_no)||v.match_no<=0||ids.has(v.id)||numbers.has(v.match_no))throw Error('INVALID_OR_DUPLICATE_PROVIDER_ID');
    ids.add(v.id);numbers.add(v.match_no);
    if(v.tournament_id!==226||v.tournament_name_en!=='BYD SEAL 5 LEAGUE II 2026/27'||v.is_cancel!==false||v.is_ca_approve!==true||v.match_status!==2)throw Error('PROVIDER_STATE_REQUIRES_REVIEW');
    if(!Number.isSafeInteger(v.home_team)||!Number.isSafeInteger(v.away_team)||v.home_team<=0||v.away_team<=0||v.home_team===v.away_team||![v.home_team,v.away_team].includes(7141))throw Error('INVALID_PROVIDER_PARTICIPANTS');
    const matching=review.entries.filter(e=>e.facts.sourceMatchNumber===v.match_no);
    if(matching.length!==1)throw Error('REPORT_REFERENCE_NOT_REVIEWED');
    const f=matching[0].facts;
    const actual={season:'2026/27',tournament:v.tournament_id,sourceMatchNumber:v.match_no,date:v.start_date,kickoff:v.start_time,venue:v.stadium_name_en,
      home:v.home_team_name_en,away:v.away_team_name_en,homeScore:v.home_goal_count,awayScore:v.away_goal_count};
    if(fingerprint(actual)!==fingerprint(f))throw Error('PROVIDER_REPORT_FACTS_DISAGREE');
    return {sourceMatchNumber:v.match_no,providerFixtureKey:String(v.id),providerTournamentTeamIds:{home:v.home_team,away:v.away_team},
      providerRecordHash:fingerprint(v),candidatePrivateMatchId:matching[0].candidatePrivateMatchId,canonicalEventId:null,canImport:false};
  });
  return {status:'PROVIDER_IDS_CORROBORATED_CANONICAL_MAPPING_PENDING',observationHash:fingerprint(observation),canImport:false,writesPerformed:0,entries:entries.sort((a,b)=>a.sourceMatchNumber-b.sourceMatchNumber)};
}
export function loadNextProviderEvents(){
  loadNextEventEvidence();
  const read=name=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+name,import.meta.url),'utf8'));
  return checkNextProviderEvents(read('next-provider-event-observations.json'),read('next-event-header-review.json'));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(loadNextProviderEvents(),null,2));
