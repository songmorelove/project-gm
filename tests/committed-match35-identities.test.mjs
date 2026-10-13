import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {committedMatch35Identities,getCommittedRosterIdentity} from '../application/committed-match35-identities.mjs';
import {loadIdentityPublicationEvidence} from '../validation/pipe03-identity-publication-evidence.mjs';
import {prepareBilingualIdentityPublication} from '../application/bilingual-identity-publication.mjs';
const root=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url),load=p=>JSON.parse(readFileSync(new URL(p,root)));
test('committed bridge is pinned to the exact independently verified publication',()=>{
 const record=load('round4-card-1/identity-publication-record.json'),plan=prepareBilingualIdentityPublication(loadIdentityPublicationEvidence());
 assert.equal(plan.manifestHash,record.manifestHash);assert.equal(plan.receipt.digest,record.receiptDigest);
 assert.equal(committedMatch35Identities.length,45);assert.equal(new Set(committedMatch35Identities.map(b=>b.canonicalPlayerId)).size,45);
 assert.equal(record.independentReadback,'COMMITTED');
});
test('all 45 reviewed selections resolve from real Thai/English roster rows',()=>{
 let linked=0;
 for(const file of ['pattaya-players.json','phrae-players.json']){
  const roster=load(file);
  for(const [i,r] of roster.rows.entries()){
   const player={name:r[1],shirtNumber:Number(r[0]),rowKey:`tl226-club${roster.sourceIdentifiers.club}-row-${i}`};
   const identity=getCommittedRosterIdentity(roster.clubName,player);
   if(identity){linked++;assert.equal(identity.shirtNumber,player.shirtNumber);assert.ok(identity.dateOfBirth);}
   assert.equal(getCommittedRosterIdentity('Other club',player),null);
   assert.equal(getCommittedRosterIdentity(roster.clubName,{...player,name:player.name+' changed'}),null);
   assert.equal(getCommittedRosterIdentity(roster.clubName,{...player,rowKey:player.rowKey.replace('tl226','tl999')}),null);
  }
 }
 assert.equal(linked,45);
});
test('invalid roster input cannot create a name-only crosswalk',()=>{
 for(const player of [null,{}, {name:'VARUTH WONGSOMSAK',shirtNumber:1,rowKey:'tl226-club77-row-0'}])assert.equal(getCommittedRosterIdentity('PATTAYA UNITED',player),null);
});
