import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprint} from '../application/ingestion.mjs';
import {buildTeroRosterReviewPacket,loadTeroRosterReviewEvidence,previewReviewedRosterRegistry} from '../scripts/preview-reviewed-roster-registry.mjs';
import {createReviewedRosterRegistry} from '../application/reviewed-roster-registry.mjs';

const evidence=loadTeroRosterReviewEvidence();
test('Tero review exposes 15 proposals and every remaining observation without authorizing a binding',()=>{
 const before=fingerprint(evidence),packet=buildTeroRosterReviewPacket(evidence);
 assert.equal(fingerprint(evidence),before);
 assert.deepEqual(packet.summary,{rosterObservations:33,reviewCandidates:15,withoutReviewedCanonicalLink:18,rosterOnlyObservations:4,
  documentObservationsWithoutReviewedCanonicalLink:14,matchedSelections:90,reviewedMatchSelections:48,unresolvedRosterBindings:33,approvedBindings:0,differingKnownShirts:3});
 assert.equal(packet.status,'REVIEW_REQUIRED');assert.equal(packet.canPublish,false);assert.equal(packet.canImport,false);
 assert.equal(packet.databaseWrites,0);assert.equal(packet.liveDatabaseChecked,false);assert.deepEqual(packet.canonicalBindings,[]);
 assert.equal(packet.publicationProvenance.receiptVerified,false);assert.equal(packet.publicationProvenance.currentReadbackPerformed,false);
 assert.equal(packet.sourceContext.baselineCutoff,'26 Aug 2026');assert.equal(packet.sourceContext.rosterObservedOn,'2026-09-30');
 assert.ok(packet.rows.every(r=>r.status==='REVIEW_REQUIRED'&&r.canonicalPlayerId===null&&r.canPublish===false));
 assert.throws(()=>createReviewedRosterRegistry(packet.rows),/UNVERIFIED/);
 assert.equal(packet.evidenceHash,buildTeroRosterReviewPacket(evidence).evidenceHash);
});
test('reviewed match identities carry exact bilingual document, baseline and decision evidence',()=>{
 const packet=buildTeroRosterReviewPacket(evidence),anipong=packet.rows.find(r=>r.observation.shirtNumber===18);
 assert.equal(anipong.candidate.candidateCanonicalPlayerId,'PLY_000001');
 assert.deepEqual(anipong.selections.map(s=>s.reportNumber),[6,10,20,29]);
 for(const row of packet.rows.filter(r=>r.candidate)){
  assert.match(row.candidate.baselineReferenceHash,/^[a-f0-9]{64}$/);assert.match(row.candidate.decisionHash,/^[a-f0-9]{64}$/);
  for(const selection of row.selections){
   assert.match(selection.reportHash,/^[a-f0-9]{64}$/);assert.equal(selection.reviewedMatchDecisionHash,row.candidate.decisionHash);
   assert.match(selection.english.path,/starting-list-en\.pdf$/);assert.match(selection.thai.path,/starting-list-th\.pdf$/);
   assert.match(selection.english.sha256,/^[a-f0-9]{64}$/);assert.match(selection.thai.sha256,/^[a-f0-9]{64}$/);
   assert.equal(selection.documentDateOfBirth,row.candidate.baselineDateOfBirth);assert.equal(selection.localTextReviewRequired,false);
  }
 }
 const eakaphat=packet.rows.find(r=>r.observation.shirtNumber===21);
 assert.equal(eakaphat.observation.name,'Eakaphat Jaenooduang');
 assert.equal(eakaphat.candidate.candidateCanonicalPlayerId,'PLY_000012');
 assert.ok(eakaphat.selections.every(s=>s.reportedName==='EAKAPHAT JAENOODUANG'));
});
test('six aliases, unknown canonical DOB and damaged Thai text remain unlinked',()=>{
 const packet=buildTeroRosterReviewPacket(evidence);
 for(const shirt of [3,4,7,9,24,66,13])assert.equal(packet.rows.find(r=>r.observation.shirtNumber===shirt).candidate,null);
 const wongsakorn=packet.rows.find(r=>r.observation.shirtNumber===70);
 assert.equal(wongsakorn.candidate,null);assert.equal(wongsakorn.selections[0].localTextReviewRequired,true);
 assert.match(wongsakorn.selections[0].thai.reportedName,/[\uE000-\uF8FF]/u);
 assert.deepEqual(packet.rows.filter(r=>!r.selections.length).map(r=>r.observation.shirtNumber),[1,15,31,55]);
});
test('local-name comparison retains the canonical evidence and distinguishes Suriya spelling from missing Thai aliases',()=>{
 const before=fingerprint(evidence),packet=buildTeroRosterReviewPacket(evidence);
 for(const row of packet.rows.filter(r=>r.candidate)){
  const baseline=evidence.baseline.squad.find(p=>p.id===row.candidate.candidateCanonicalPlayerId);
  assert.equal(row.candidate.baselineName,baseline.name);
  assert.equal(row.candidate.baselineFullName,baseline.fullName);
  assert.deepEqual(row.candidate.baselineAliases,baseline.aliases);
  assert.equal(row.candidate.localNameComparison.observedLocalName,row.localName);
  assert.equal(row.candidate.baselineReferenceHash,fingerprint(baseline));
 }
 const byShirt=shirt=>packet.rows.find(r=>r.observation.shirtNumber===shirt);
 const suriya=byShirt(99);
 assert.deepEqual(suriya.candidate.localNameComparison,{
  normalization:'NFKC_TRIM_UPPERCASE',observedLocalName:'สุริยา มหาสาร',baselineThaiNames:['สุริยา มหาศาล'],
  matchedBaselineNames:[],normalizedMatch:false,status:'DIFFERENT_BASELINE_THAI_NAME',
 });
 assert.ok(suriya.selections.every(s=>s.thai.reportedName==='สุริยา มหาสาร'));
 assert.deepEqual(suriya.candidate.baselineAliases,['สุริยา มหาศาล']);
 assert.equal(suriya.candidate.candidateCanonicalPlayerId,'PLY_000003');
 assert.equal(suriya.status,'REVIEW_REQUIRED');assert.equal(suriya.canonicalPlayerId,null);
 assert.deepEqual(byShirt(18).candidate.localNameComparison,{
  normalization:'NFKC_TRIM_UPPERCASE',observedLocalName:'อณิพงษ์ กิจคาม',baselineThaiNames:[],
  matchedBaselineNames:[],normalizedMatch:false,status:'NO_BASELINE_THAI_NAME',
 });
 assert.equal(byShirt(2).candidate.localNameComparison.normalizedMatch,true);
 assert.equal(byShirt(2).candidate.localNameComparison.status,'MATCHES_BASELINE_NAME_OR_ALIAS');
 assert.deepEqual(byShirt(2).candidate.localNameComparison.matchedBaselineNames,['สพล น้อยวงษ์']);
 assert.equal(byShirt(11).candidate.localNameComparison.normalizedMatch,true);
 assert.deepEqual(byShirt(11).candidate.localNameComparison.matchedBaselineNames,['Kei Sano']);
 assert.deepEqual([packet.summary.reviewCandidates,packet.summary.withoutReviewedCanonicalLink,packet.summary.approvedBindings],[15,18,0]);
 assert.deepEqual(packet.canonicalBindings,[]);assert.equal(packet.canPublish,false);assert.equal(packet.canImport,false);
 assert.equal(fingerprint(evidence),before);
});
test('different shirts remain dated observations, including already reviewed Thanakrit identity',()=>{
 const rows=buildTeroRosterReviewPacket(evidence).rows.filter(r=>r.candidate?.shirtComparison==='DIFFERENT_DATED_OBSERVATIONS');
 assert.deepEqual(rows.map(r=>[r.candidate.candidateCanonicalPlayerId,r.candidate.baselineShirt,r.candidate.observedShirt]),
  [['PLY_000011',58,2],['PLY_000030',40,14],['PLY_000025',69,19]]);
 assert.equal(evidence.baseline.squad.find(p=>p.id==='PLY_000030').shirtNumber,40);
});
test('changed or ambiguous snapshots, decisions, references and documents fail closed',()=>{
 for(const mutate of [e=>e.dataset.rows[0][1]='CHAWIN CHUMTHONG',e=>e.dataset.rows.push(e.dataset.rows[0]),
  e=>e.dataset.observedOn='2026-10-07',e=>e.dataset.sourceIdentifiers.club='77',e=>e.dataset.localNames[0][1]='Changed',
  e=>e.decisions.entries.push(e.decisions.entries[0]),e=>e.decisions.entries[0].canonicalPlayerId='PLY_000002',
  e=>e.baseline.squad[0].dateOfBirth='2000-01-01',e=>e.documents[0].rows[0][3]='2000-01-01',
  e=>e.baseline.squad.find(p=>p.id==='PLY_000003').aliases=['สุริยา มหาสาร'],
  e=>e.baseline.squad.find(p=>p.id==='PLY_000003').fullName='Changed',
  e=>e.localDocuments[0].sha256='0'.repeat(64),e=>e.reports[0].home='Another club']){
  const changed=structuredClone(evidence);mutate(changed);
  assert.throws(()=>buildTeroRosterReviewPacket(changed),/TERO_REVIEW_EVIDENCE_DRIFT/);
 }
});
test('default Pattaya and Phrae preview retains its existing 45 bindings',()=>{
 const result=previewReviewedRosterRegistry();
 assert.deepEqual([result.summary.observations,result.summary.linked,result.summary.unresolved],[84,45,39]);
 assert.ok(result.registry.every(r=>r.scope.providerClubId!==94));
});
