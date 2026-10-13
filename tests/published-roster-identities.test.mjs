import {test} from 'node:test';
import assert from 'node:assert/strict';
import artifact from '../application/published-roster-artifact.json' with {type:'json'};
import {preparePublishedRosterArtifact} from '../scripts/prepare-published-roster-artifact.mjs';
import {getPublishedRosterIdentity} from '../application/published-roster-identities.mjs';
import {previewReviewedRosterRegistry,previewTeroRosterReview} from '../scripts/preview-reviewed-roster-registry.mjs';

test('pinned browser artifact matches independently verified publication evidence',()=>{
 assert.deepEqual(artifact,preparePublishedRosterArtifact());
});
test('actual Profile resolver preserves all 84 reviewed outcomes',()=>{
 let linked=0;
 for(const {scope,player,legacyIdentity} of previewReviewedRosterRegistry().observations){
  const result=getPublishedRosterIdentity(scope.club,player);
  assert.equal(result?.canonicalPlayerId??null,legacyIdentity?.canonicalPlayerId??null);
  assert.equal(result?.dateOfBirth??null,legacyIdentity?.dateOfBirth??null);
  if(result)linked++;
 }
 assert.equal(linked,45);
});
test('Profile resolver rejects incomplete, moved and changed roster observations',()=>{
 const {scope,observation:player}=artifact.snapshots[0].records[0];
 assert.ok(getPublishedRosterIdentity(scope.club,player));
 assert.equal(getPublishedRosterIdentity('Unknown club',player),null);
 for(const field of ['rowKey','shirtNumber','name','position','country']){
  assert.equal(getPublishedRosterIdentity(scope.club,{...player,[field]:undefined}),null);
  assert.equal(getPublishedRosterIdentity(scope.club,{...player,[field]:'changed'}),null);
 }
});

test('actual Profile resolver exposes exactly 15 Tero identities and leaves the other 18 unresolved',()=>{
 const packet=previewTeroRosterReview(),expected=new Map([
  [2,['PLY_000011','2005-09-07']],[6,['PLY_000017','2003-02-17']],[8,['PLY_000018','2000-12-26']],
  [10,['PLY_000023','2004-05-27']],[11,['PLY_000024','1992-04-03']],[14,['PLY_000030','2007-11-02']],
  [16,['PLY_000019','2005-04-14']],[17,['PLY_000010','2003-02-24']],[18,['PLY_000001','1999-09-06']],
  [19,['PLY_000025','2005-11-03']],[21,['PLY_000012','2006-04-09']],[23,['PLY_000004','2003-01-19']],
  [27,['PLY_000014','2004-04-03']],[47,['PLY_000022','2002-03-10']],[99,['PLY_000003','2006-10-17']],
 ]);
 let linked=0,unresolved=0;
 for(const {observation} of packet.rows){
  const identity=getPublishedRosterIdentity(packet.scope.club,observation),approved=expected.get(observation.shirtNumber);
  if(approved){
   assert.deepEqual(identity,{canonicalPlayerId:approved[0],dateOfBirth:approved[1],reviewReference:'TERO_ROSTER_EXACT_ROWS_20261009'});linked++;
  }else{assert.equal(identity,null);unresolved++;}
 }
 assert.deepEqual([linked,unresolved],[15,18]);
});

test('Tero Profile never aliases Rattanai to Chawin or accepts a moved or altered reviewed row',()=>{
 const packet=previewTeroRosterReview(),rattanai=packet.rows.find(r=>r.observation.shirtNumber===1).observation;
 assert.equal(rattanai.name,'RATTANAI SONGSANGCHAN');
 assert.equal(getPublishedRosterIdentity(packet.scope.club,rattanai),null);
 const anipong=packet.rows.find(r=>r.observation.shirtNumber===18).observation;
 assert.equal(getPublishedRosterIdentity(packet.scope.club,anipong).canonicalPlayerId,'PLY_000001');
 assert.equal(getPublishedRosterIdentity('Phrae United',anipong),null);
 for(const [field,value] of Object.entries({rowKey:rattanai.rowKey,shirtNumber:1,name:rattanai.name,position:'DF',country:'Other'}))assert.equal(getPublishedRosterIdentity(packet.scope.club,{...anipong,[field]:value}),null);
 assert.equal(getPublishedRosterIdentity(packet.scope.club,{...rattanai,name:'CHAWIN CHUMTHONG'}),null);
});
