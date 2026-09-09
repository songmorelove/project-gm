import assert from 'node:assert/strict';
import test,{after} from 'node:test';
import {createServer} from 'vite';
const vite=await createServer({configFile:false,appType:'custom',server:{middlewareMode:true,hmr:false}});
after(()=>vite.close());
const d=await vite.ssrLoadModule('/application/player-foundation.ts');
const fixture=()=>({players:[{id:'PLY_999998',name:'SYNTHETIC ONLY'}],sourceRecords:[{id:'S'}],sources:[{id:'S',namespace:'local-test',rights:'SyntheticLocal',reference:'urn:local'}],observations:[{id:'O',sourceId:'S',sourcePlayerId:'1',reference:'urn:local',observedAt:'2026-09-09T00:00:00Z',observedName:'SYNTHETIC ONLY',playerId:'PLY_999998',state:'Verified',reviewBasis:'IndependentEvidence',reviewReference:'urn:local-review'}],mappings:[{sourceId:'S',sourcePlayerId:'1',playerId:'PLY_999998',observationId:'O'}],aliases:[],facts:[],memberships:[],positions:[],participants:[{editionId:'E',clubId:'C',seasonId:'Y'}],positionCodes:['GK','CB']});
test('ENG014 unknown facts, provider-neutral roundtrip, no name-based merge',async()=>{
 const f=fixture();f.observations.push({...f.observations[0],id:'U',playerId:null,state:'Unresolved',reviewBasis:null,reviewReference:null});
 f.facts.push({id:'UNRESOLVED',playerId:null,observationId:'U',field:'dob',value:null,state:'Unknown'});
 assert.equal(d.reconcilePlayerObservation(f,'U').playerId,null);
 assert.equal(d.playerFoundationCoverage(f,null).unresolvedObservations,1);
 assert.equal(d.playerFoundationCoverage(f,null).unsourcedCoreFields,6);
 assert.equal(d.reconcilePlayerObservation(f,'O').playerId,'PLY_999998');
 assert.deepEqual(await new d.SnapshotPlayerFoundationAdapter(async()=>f).read(),f);
});
test('ENG014 rejects duplicate players/provider keys, orphans and unreviewed identity',()=>{
 for(const mutate of [f=>f.players.push(f.players[0]),f=>f.mappings.push(f.mappings[0]),f=>f.observations[0].reviewReference=null,f=>f.mappings[0].playerId='PLY_999997',f=>f.aliases.push({id:'A',playerId:'PLY_999997',observationId:'O',name:'Same Name',locale:null})]){const f=fixture();mutate(f);assert.throws(()=>d.validatePlayerFoundation(f));}
});
test('ENG014 surfaces all approved factual conflict categories without overwriting',()=>{
 const f=fixture();for(const [field,a,b] of [['dob','2000-01-01','2001-01-01'],['nationality','TH','JP'],['heightCm',180,185],['preferredFoot','Left','Right']])for(const [i,value] of [a,b].entries())f.facts.push({id:field+i,playerId:'PLY_999998',observationId:'O',field,value,state:'Verified'});
 for(const [i,code] of ['GK','CB'].entries())f.positions.push({id:'P'+i,playerId:'PLY_999998',observationId:'O',code,sourceLabel:null,primary:true,state:'Verified'});
 assert.deepEqual(d.playerConflicts(f).map(c=>c.field).sort(),['dob','heightCm','nationality','preferredFoot','primaryPosition']);
});
test('ENG014 membership interval, shirt scope, unresolved Club denial and overlapping conflict',()=>{
 const f=fixture(),m={id:'M',playerId:'PLY_999998',observationId:'O',editionId:'E',clubId:'C',seasonId:'Y',start:null,end:null,shirtNumber:1,registration:null,state:'Unknown'};
 f.memberships.push(m,{...m,id:'N',shirtNumber:2});assert.equal(d.playerConflicts(f)[0].field,'membership');
 m.clubId='UNRESOLVED';assert.throws(()=>d.validatePlayerFoundation(f));m.clubId='C';m.start='2026-09-09';m.end='2026-01-01';assert.throws(()=>d.validatePlayerFoundation(f));
});
test('ENG014 canonical names required and policies reuse generic source identities',()=>{
 for(const name of [null,'','   ']){const f=fixture();f.players[0].name=name;assert.throws(()=>d.validatePlayerFoundation(f));}
 const f=fixture();f.sourceRecords=[];assert.throws(()=>d.validatePlayerFoundation(f),/Orphan generic source/);
});
test('ENG014 invalid/null factual values fail closed',()=>{
 for(const [field,value,state] of [['dob','2000-02-30','Verified'],['heightCm',0,'Verified'],['preferredFoot','Maybe','Verified'],['dob',null,'Verified']]){const f=fixture();f.facts.push({id:'F',playerId:'PLY_999998',observationId:'O',field,value,state});assert.throws(()=>d.validatePlayerFoundation(f));}
});
