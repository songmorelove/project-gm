import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewPlayerObservations} from '../application/player-identity-review.mjs';
const o={rows:[['home',1,'PERSON A','1999-06-23',1],['away',5,'PERSON B','1999-06-23',1],['away',7,'PERSON C','1990-06-05',1]]};

test('screening checks both display and full names and Thai Unicode forms without merging',()=>{
 const observations={rows:[['home',23,'สมคิด ชํานาญศิลป์','1993-01-07',1]]};
 const result=reviewPlayerObservations(observations,[{id:'TEST',name:'สมคิด ชำนาญศิลป์',full_name:'LATIN OTHER SPELLING',date_of_birth:null}]);
 assert.equal(result[0].candidates.length,1);assert.equal(result[0].candidates[0].sameName,true);assert.equal(result[0].canonicalPlayerId,null);
});
test('shared birth date flags both observations without merging them',()=>{
 const r=reviewPlayerObservations(o,[]);assert.equal(r[0].state,'BATCH_COLLISION_REVIEW');assert.equal(r[1].state,'BATCH_COLLISION_REVIEW');assert.equal(r[2].state,'NO_EXACT_INVENTORY_COLLISION');assert.ok(r.every(p=>p.canonicalPlayerId===null));
});
test('name or DOB matches remain candidates, including ambiguous identities',()=>{
 const r=reviewPlayerObservations(o,[{id:'A',name:'person c',date_of_birth:'2000-01-01'},{id:'B',name:'Other',date_of_birth:'1990-06-05'}]);assert.equal(r[2].candidates.length,2);assert.equal(r[2].canonicalPlayerId,null);
});
test('review does not mutate input or allocate identity even for exact match',()=>{
 const before=JSON.stringify(o);const r=reviewPlayerObservations(o,[{id:'A',name:'PERSON C',date_of_birth:'1990-06-05'}]);assert.equal(r[2].state,'EXISTING_CANDIDATE_REVIEW');assert.equal(r[2].canonicalPlayerId,null);assert.equal(JSON.stringify(o),before);
});

test('unknown and invalid DOB equality cannot create inventory candidates or batch conflicts',()=>{
 for(const date of [null,undefined,'',' ', 'unknown','1999-6-23','23-06-1999','2023-02-29','1999-02-30','1999-13-01']){
  const observations={rows:[['home',1,'PERSON A',date,1],['away',2,'PERSON B',date,1]]};
  const inventory=[{id:'A',name:'UNRELATED PERSON',date_of_birth:date}];
  const rows=reviewPlayerObservations(observations,inventory);
  for(const row of rows){
   assert.deepEqual(row.candidates,[],String(date));assert.deepEqual(row.batchConflicts,[],String(date));
   assert.equal(row.state,'NO_EXACT_INVENTORY_COLLISION');assert.equal(row.canonicalPlayerId,null);
  }
 }
});

test('exact names remain review candidates when DOB is unknown or invalid',()=>{
 for(const date of [null,'','2023-02-29']){
  const observations={rows:[['home',1,'PERSON A',date,1],['away',2,'person a',date,1]]};
  const rows=reviewPlayerObservations(observations,[{id:'A',name:'person a',date_of_birth:date}]);
  assert.deepEqual(rows[0].candidates,[{playerId:'A',sameName:true,sameBirthDate:false}]);
  assert.deepEqual(rows[0].batchConflicts,[{side:'away',shirtNumber:2,sameName:true,sameBirthDate:false}]);
  assert.ok(rows.every(row=>row.canonicalPlayerId===null));
 }
});

test('valid DOB-only matches remain review candidates and preserve both inputs',()=>{
 const observations={rows:[['home',1,'PERSON A','2000-02-29',1],['away',2,'PERSON B','2000-02-29',2]]};
 const inventory=[{id:'A',name:'OTHER NAME',date_of_birth:'2000-02-29'},
  {id:'B',name:'ANOTHER NAME',date_of_birth:null}];
 const before=JSON.stringify({observations,inventory});
 const rows=reviewPlayerObservations(observations,inventory);
 assert.deepEqual(rows[0].candidates,[{playerId:'A',sameName:false,sameBirthDate:true}]);
 assert.deepEqual(rows[0].batchConflicts,[{side:'away',shirtNumber:2,sameName:false,sameBirthDate:true}]);
 assert.ok(rows.every(row=>row.state==='EXISTING_CANDIDATE_REVIEW'&&row.canonicalPlayerId===null));
 assert.equal(JSON.stringify({observations,inventory}),before);
});
