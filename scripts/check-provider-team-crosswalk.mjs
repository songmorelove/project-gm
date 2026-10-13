import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';

export function checkProviderTeamCrosswalk(observation, events) {
  const expectedUrl='https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=226';
  if(observation?.sourceUrl!==expectedUrl||observation.tournamentId!==226||observation.canImport!==false||observation.status!=='PROVIDER_RELATION_OBSERVED_CANONICAL_MAPPING_PENDING')throw Error('INVALID_CROSSWALK_SCOPE');
  if(!Array.isArray(observation.teams)||observation.teams.length!==18)throw Error('INCOMPLETE_TEAM_CAPTURE');
  const byId=new Map(),clubIds=new Set();
  for(const team of observation.teams){
    if(!Number.isSafeInteger(team.id)||team.id<=0||!Number.isSafeInteger(team.club_id)||team.club_id<=0||typeof team.name_en!=='string'||!team.name_en.trim()||byId.has(team.id)||clubIds.has(team.club_id))throw Error('INVALID_OR_DUPLICATE_TEAM');
    byId.set(team.id,team);clubIds.add(team.club_id);
  }
  if(events?.canImport!==false||!Array.isArray(events.feed?.results)||!events.feed.results.length)throw Error('INVALID_EVENT_OBSERVATION');
  const entries=events.feed.results.map(event=>{
    if(event.tournament_id!==observation.tournamentId)throw Error('EDITION_MISMATCH');
    const home=byId.get(event.home_team),away=byId.get(event.away_team);
    if(!home||!away||home.id===away.id||home.name_en!==event.home_team_name_en||away.name_en!==event.away_team_name_en)throw Error('PARTICIPANT_MISMATCH');
    return {providerEventId:event.id,homeProviderClubId:home.club_id,awayProviderClubId:away.club_id,canonicalEventId:null};
  });
  entries.sort((a,b)=>a.providerEventId-b.providerEventId);
  return {status:observation.status,canImport:false,writesPerformed:0,teamCount:byId.size,observationHash:fingerprint(observation),eventObservationHash:fingerprint(events),entries};
}
export function loadProviderTeamCrosswalk(){
  const read=name=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+name,import.meta.url),'utf8'));
  return checkProviderTeamCrosswalk(read('tournament-team-crosswalk-observation.json'),read('next-provider-event-observations.json'));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(loadProviderTeamCrosswalk(),null,2));
