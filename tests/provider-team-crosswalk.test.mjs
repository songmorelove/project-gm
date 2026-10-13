import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkProviderTeamCrosswalk,loadProviderTeamCrosswalk} from '../scripts/check-provider-team-crosswalk.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+name,import.meta.url),'utf8'));
const fixtures=()=>[read('tournament-team-crosswalk-observation.json'),read('next-provider-event-observations.json')];
test('explicit provider club relations cover four reports without canonical approval',()=>{
 const result=loadProviderTeamCrosswalk();assert.equal(result.teamCount,18);assert.equal(result.canImport,false);
 assert.deepEqual(result.entries.map(v=>[v.providerEventId,v.homeProviderClubId,v.awayProviderClubId]),[[37655,94,102],[37669,77,94],[37677,94,182],[37686,48,94]]);
 assert.ok(result.entries.every(v=>v.canonicalEventId===null));
});
test('duplicate resource or club IDs are rejected',()=>{
 for(const field of ['id','club_id']){const [teams,events]=fixtures();teams.teams[1][field]=teams.teams[0][field];assert.throws(()=>checkProviderTeamCrosswalk(teams,events),/DUPLICATE/);}
});
test('wrong edition, reversed participants and incomplete captures fail',()=>{
 let [teams,events]=fixtures();events.feed.results[0].tournament_id=224;assert.throws(()=>checkProviderTeamCrosswalk(teams,events),/EDITION/);
 [teams,events]=fixtures();[events.feed.results[0].home_team,events.feed.results[0].away_team]=[events.feed.results[0].away_team,events.feed.results[0].home_team];assert.throws(()=>checkProviderTeamCrosswalk(teams,events),/PARTICIPANT/);
 [teams,events]=fixtures();teams.teams.pop();assert.throws(()=>checkProviderTeamCrosswalk(teams,events),/INCOMPLETE/);
});
