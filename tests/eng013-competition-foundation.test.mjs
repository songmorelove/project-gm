import assert from 'node:assert/strict';
import test, {after} from 'node:test';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import {readEng013Publication,renderEng013Seed,renderEng013SeedRollback,buildEng013Publication} from '../scripts/eng013-publication.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const vite=await createServer({root,configFile:false,appType:'custom',server:{middlewareMode:true,hmr:false}});
after(()=>vite.close());
const domain=await vite.ssrLoadModule('/application/competition-foundation.ts');
const candidate=JSON.parse(await readFile(new URL('../supabase/seeds/eng013-participants.review.json',import.meta.url),'utf8'));
const identityReview=JSON.parse(await readFile(new URL('../supabase/seeds/eng013-mahasarakham-identity.review.json',import.meta.url),'utf8'));
test('ENG013 partial seed is deterministic and accounts for all observations without an unresolved mapping',async()=>{
 const publication=await readEng013Publication();
 const actual=await readFile(new URL('../supabase/migrations/20260907174233_eng013_partial_verified_seed.sql',import.meta.url),'utf8');
 assert.equal(actual.replaceAll('\r\n','\n'),renderEng013Seed(publication));
 const rollback=await readFile(new URL('../supabase/migrations/20260907174233_eng013_partial_verified_seed.rollback.sql',import.meta.url),'utf8');
 assert.equal(rollback.replaceAll('\r\n','\n'),renderEng013SeedRollback(publication));
 assert.deepEqual(publication.coverage.map(c=>[c.officialParticipantCount,c.canonicalResolvedCount,c.unresolvedCount]),[[16,16,0],[18,17,1],[69,69,0]]);
 assert.equal(publication.coverage.reduce((n,c)=>n+c.canonicalResolvedCount+c.unresolvedCount,0),103);
 const structure=JSON.parse(await readFile(new URL('../supabase/seeds/eng013-structure.review.json',import.meta.url),'utf8'));
 const duplicate=structuredClone(candidate);duplicate.participants[1].clubId=duplicate.participants[0].clubId;
 assert.throws(()=>buildEng013Publication(duplicate,structure),/Duplicate/);
 const forced=structuredClone(candidate);forced.participants.find(p=>p.clubId===null).clubId='CLB_ENG008_014';
 assert.throws(()=>buildEng013Publication(forced,structure));
});
test('ENG013 Mahasarakham display/resource evidence cannot silently canonicalize the unresolved observation',()=>{
 assert.equal(identityReview.status,'UNRESOLVED');assert.equal(identityReview.canonicalMappingApplied,false);
 assert.equal(identityReview.explicitRenameOrRegistrationContinuityFound,false);
 assert.equal(identityReview.canonicalCandidateId,'CLB_ENG008_014');
 assert.equal(new Set(identityReview.sources.map(s=>s.resourceUrl)).size,3);
 for(const s of identityReview.sources){assert.equal(new URL(s.url).hostname,'fathailand.org');assert.equal(s.clubEntityId,null);assert.equal(s.clubProfileUrl,null);}
 const unresolved=candidate.participants.find(p=>p.identityDecision==='unresolved');
 assert.equal(unresolved.clubId,null);assert.equal(unresolved.sourceEntityId,null);
});
const fixture=()=>({
 countries:[{id:'COUNTRY',name:'LOCAL TEST',evidenceId:'E'}],
 seasons:[{id:'S1',label:'LOCAL 1',startYear:2026,endYear:2027,evidenceId:'E'},{id:'S2',label:'LOCAL 2',startYear:2027,endYear:2028,evidenceId:'E'}],
 competitions:[{id:'C',name:'LOCAL',countryId:'COUNTRY',tier:3,evidenceId:'E'}],
 editions:[{id:'D1',competitionId:'C',footballSeasonId:'S1',sponsoredName:null,expectedParticipants:1,unresolvedCount:0,evidenceId:'E'},{id:'D2',competitionId:'C',footballSeasonId:'S2',sponsoredName:null,expectedParticipants:0,unresolvedCount:0,evidenceId:'E'}],
 stages:[{id:'R',editionId:'D1',parentId:null,kind:'Regional',sequence:0,expectedParticipants:1,evidenceId:'E'},{id:'Q',editionId:'D1',parentId:'R',kind:'Championship',sequence:1,expectedParticipants:12,evidenceId:'E'}],
 groups:[{id:'G',editionId:'D1',stageId:'R',name:'LOCAL',ordinal:1,expectedParticipants:1,evidenceId:'E'}],
 clubs:[{id:'CLUB',countryId:'COUNTRY',officialName:'LOCAL CLUB',shortName:null,evidenceId:'E'}],
 aliases:[{id:'A',clubId:'CLUB',name:'Local Club',locale:'en',providerNamespace:null,sourceEntityId:null,evidenceId:'E'}],
 participants:[{editionId:'D1',clubId:'CLUB',evidenceId:'E'}],
 memberships:[{editionId:'D1',stageId:'R',groupId:'G',clubId:'CLUB',evidenceId:'E'}],
 evidence:[{id:'E',sourceRecordId:'LOCAL',sourceEntityId:null,reference:'urn:local-test',retrievedAt:'2026-09-07T00:00:00Z',verifiedAt:null,category:'PublicFact',verification:'Unverified'}]
});
test('ENG013 provider-neutral model supports seasons and future stages without inventing qualifiers',()=>{
 domain.validateCompetitionFoundation(fixture());
 assert.equal(domain.resolveClubAlias(fixture().aliases,'  LOCAL   Club ','en'),'CLUB');
 assert.equal(domain.resolveClubAlias(fixture().aliases,'Unknown','en'),null);
 assert.throws(()=>domain.resolveClubAlias([...fixture().aliases,{...fixture().aliases[0],clubId:'OTHER'}],'local club','en'),/Ambiguous/);
});
test('ENG013 explicit partial coverage accounts for unresolved observations without asserting identity',()=>{
 const d=fixture();d.editions[0].expectedParticipants=2;d.editions[0].unresolvedCount=1;
 domain.validateCompetitionFoundation(d);
 assert.deepEqual(domain.competitionCoverage(d,'D1'),{officialParticipantCount:2,canonicalResolvedCount:1,unresolvedCount:1,status:'Partial'});
 d.editions[0].unresolvedCount=0;assert.throws(()=>domain.validateCompetitionFoundation(d),/accounting mismatch/);
});
test('ENG013 rejects duplicate identity/participant, orphan alias/evidence, impossible tier and cross-edition groups',()=>{
 for(const mutate of [d=>d.clubs.push(d.clubs[0]),d=>d.participants.push(d.participants[0]),d=>d.aliases[0].clubId='MISSING',d=>d.clubs[0].evidenceId='MISSING',d=>d.competitions[0].tier=0,d=>d.groups[0].editionId='D2',d=>d.stages[0].parentId='Q',d=>d.memberships.push(d.memberships[0]),d=>d.evidence[0].category='VerifiedFact']){
  const d=fixture();mutate(d);assert.throws(()=>domain.validateCompetitionFoundation(d));
 }
});
test('ENG013 official observation counts are distinct from unresolved canonical identity',()=>{
 assert.equal(candidate.status,'LOCAL_CANDIDATE_NOT_PROVIDER_APPROVED');
 assert.deepEqual([1,2,3].map(t=>candidate.participants.filter(p=>p.tier===t).length),[16,18,69]);
 const counts={};for(const p of candidate.participants.filter(p=>p.tier===3))counts[p.group]=(counts[p.group]??0)+1;
 assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[10,11,12,12,12,12]);
 const resolved=candidate.participants.filter(p=>p.clubId!==null);
 assert.equal(resolved.length,102);assert.equal(new Set(resolved.map(p=>p.clubId)).size,102);
 assert.equal(resolved.filter(p=>p.identityDecision==='new-reviewed').length,85);
 assert.equal(resolved.filter(p=>p.identityDecision==='existing-reviewed').length,17);
 const unresolved=candidate.participants.filter(p=>p.clubId===null);
 assert.equal(unresolved.length,1);assert.equal(unresolved[0].identityDecision,'unresolved');
 assert.match(unresolved[0].sourceName,/มหาสารคาม/);
 // Never infer continuity or introduce a second Mahasarakham identity to reach 103.
 assert.equal(resolved.filter(p=>p.clubId==='CLB_POLICE_TERO').length,1);
 assert.equal(resolved.filter(p=>p.clubId==='CLB_ENG008_014').length,0);
 const sources=new Set(candidate.sources.map(s=>s.id));
 for(const p of candidate.participants){assert.ok(sources.has(p.sourceId));assert.ok(p.reference);assert.ok(p.identityEvidence);assert.ok(Number.isFinite(Date.parse(p.verifiedAt)));}
});
