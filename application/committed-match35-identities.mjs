import manifest from '../data-staging/thai-league-2/2026-27/round4-card-1/reviewed-identity-delta.json' with {type:'json'};
import publication from '../data-staging/thai-league-2/2026-27/round4-card-1/identity-publication-record.json' with {type:'json'};
import local from '../data-staging/thai-league-2/2026-27/round4-card-1/identity-observations-th.json' with {type:'json'};
import {match35Identities} from './reviewed-match-identities.mjs';

// Publication readback completed before enabling this bridge. Baseline eight
// remain immutable for the frozen import manifest and historical tests.
const published=publication.status==='COMMITTED_VALIDATION'&&publication.batchId===manifest.batchId;
export const committedMatch35Identities=Object.freeze((published?[
 ...match35Identities,
 ...manifest.proposed.map(r=>({fixtureReference:manifest.sourceReference,side:r.side,shirtNumber:r.shirtNumber,canonicalPlayerId:r.proposedPlayerId,reportedName:r.reportedName,club:r.side==='home'?'PATTAYA UNITED':'Phrae United',reviewReference:manifest.batchId+'; '+manifest.reviewReference,evidenceSha256:manifest.documentHashes[0]}))
]:[]).map(b=>{
 const evidence=local.rows.filter(r=>r[0]===b.side&&r[1]===b.shirtNumber);
 return Object.freeze({...b,rosterName:evidence.length===1?evidence[0][2]:null,dateOfBirth:evidence.length===1?evidence[0][3]:null,rosterPrefix:b.side==='home'?'tl226-club77':'tl226-club42'});
}));
export function getCommittedRosterIdentity(club,player){
 if(!player||typeof player.name!=='string'||typeof player.rowKey!=='string')return null;
 const norm=s=>s.normalize('NFKC');
 const matches=committedMatch35Identities.filter(b=>b.club===club&&b.shirtNumber===player.shirtNumber&&b.rosterName&&norm(b.rosterName)===norm(player.name)&&new RegExp('^'+b.rosterPrefix+'-row-\\d+$').test(player.rowKey));
 return matches.length===1?matches[0]:null;
}
