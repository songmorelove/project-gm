import {createReviewedRosterRegistry,resolveReviewedRosterIdentity} from './reviewed-roster-registry.mjs';
import {rosterRowToTeamPlayer} from './team-player-observation.mjs';

// Browser-safe consumer adapter. expectedDataset must come from the reviewed
// publication artifact, never from an untrusted request or the live dataset.
// No fallback to name, shirt, or a previous snapshot if the artifact drifts.
export function createRosterIdentityReader({dataset,expectedDataset,scope,records}){
 const registry=createReviewedRosterRegistry(records);
 const approved=JSON.stringify(expectedDataset);
 const pinnedScope=structuredClone(scope);
 if(!expectedDataset||!scope||!Array.isArray(expectedDataset.rows)||expectedDataset.clubName!==scope.club||expectedDataset.season!==scope.season.replace('/', '/20')||String(expectedDataset.sourceIdentifiers?.club)!==String(scope.providerClubId)||String(expectedDataset.sourceIdentifiers?.tournament)!==String(scope.tournamentId))throw Error('READER_SCOPE_MISMATCH');
 for(const record of registry){
  if(JSON.stringify(record.scope)!==JSON.stringify(scope))throw Error('READER_RECORD_SCOPE_MISMATCH');
  const expected=expectedDataset.rows.map((row,i)=>rosterRowToTeamPlayer(expectedDataset,row,i)).filter(p=>p.rowKey===record.observation.rowKey);
  if(expected.length!==1||Object.keys(expected[0]).some(k=>expected[0][k]!==record.observation[k]))throw Error('READER_OBSERVATION_MISMATCH');
 }
 return Object.freeze({
  resolve(club,player){
   if(club!==pinnedScope.club||JSON.stringify(dataset)!==approved)return null;
   const record=resolveReviewedRosterIdentity(registry,pinnedScope,player);
   if(!record)return null;
   // Only fields needed by Profile/API lookup cross the presentation boundary.
   return Object.freeze({canonicalPlayerId:record.canonicalPlayerId,dateOfBirth:record.dateOfBirth,reviewReference:record.reviewReference});
  },
 });
}
