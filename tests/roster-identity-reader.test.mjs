import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRosterIdentityReader} from '../application/roster-identity-reader.mjs';
import {previewReviewedRosterRegistry} from '../scripts/preview-reviewed-roster-registry.mjs';
const read=file=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+file,import.meta.url),'utf8'));
function fixture(){
 const preview=previewReviewedRosterRegistry(),dataset=read('pattaya-players.json'),records=preview.registry.filter(r=>r.scope.club===dataset.clubName);
 return {dataset,expectedDataset:structuredClone(dataset),scope:records[0].scope,records,preview};
}
test('reader preserves all 84 profile identities and exposes only the read contract',()=>{
 const preview=previewReviewedRosterRegistry();let linked=0,unresolved=0;
 for(const file of ['pattaya-players.json','phrae-players.json']){
  const dataset=read(file),records=preview.registry.filter(r=>r.scope.club===dataset.clubName);
  const reader=createRosterIdentityReader({dataset,expectedDataset:structuredClone(dataset),scope:records[0].scope,records});
  for(const row of preview.observations.filter(r=>r.scope.club===dataset.clubName)){
   const identity=reader.resolve(dataset.clubName,row.player);
   assert.equal(identity?.canonicalPlayerId,row.legacyIdentity?.canonicalPlayerId);assert.equal(identity?.dateOfBirth,row.legacyIdentity?.dateOfBirth);
   if(identity){linked++;assert.deepEqual(Object.keys(identity).sort(),['canonicalPlayerId','dateOfBirth','reviewReference']);}else unresolved++;
  }
 }
 assert.deepEqual([linked,unresolved],[45,39]);
});
test('changed dataset, season or row order cannot reuse a prior reviewed identity',()=>{
 for(const mutate of [d=>d.season='2027/2028',d=>d.rows.reverse(),d=>d.rows[0][1]+=' changed',d=>d.observedOn='2026-10-01']){
  const f=fixture(),reader=createRosterIdentityReader(f);mutate(f.dataset);assert.equal(reader.resolve(f.scope.club,f.records[0].observation),null);
 }
});
test('wrong club, incomplete observation and mismatched artifact fail closed',()=>{
 const f=fixture(),reader=createRosterIdentityReader(f),player=f.records[0].observation;
 assert.equal(reader.resolve('Other club',player),null);assert.equal(reader.resolve(f.scope.club,{name:player.name,shirtNumber:player.shirtNumber}),null);
 assert.throws(()=>createRosterIdentityReader({...f,scope:{...f.scope,providerClubId:999}}),/SCOPE/);
 const records=structuredClone(f.records);records[0].observation.name='Different person';
 assert.throws(()=>createRosterIdentityReader({...f,records}),/OBSERVATION/);
});
