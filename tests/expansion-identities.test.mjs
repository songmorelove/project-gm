import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../application/ingestion.mjs';
import {committedMatch35Identities} from '../application/committed-match35-identities.mjs';
import {buildExpansionReview,loadExpansionReview} from '../scripts/preview-expansion-identities.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const bytes=path=>readFileSync(new URL(path,base));
const read=path=>JSON.parse(bytes(path));
const input=()=>{
  const review=read('expansion-evidence-review.json');
  return {review,reports:review.entries.map(e=>read(e.folder+'/report.json')),
    documents:read('expansion-selection-dob-observations.json'),identities:structuredClone(committedMatch35Identities)};
};
const row=result=>result.rows.find(r=>r.sourceMatchNumber===3&&r.side==='away'&&r.shirtNumber===1);
const amendDocument=(i,mutate)=>{mutate(i.documents[0]);i.review.entries[0].observationsHash=fingerprint(i.documents[0]);};
const amendReference=i=>{i.review.referenceHash=fingerprint(i.identities);};

test('four additional reports preserve 176 selections, 80 corroborated candidates and zero bindings',()=>{
  const r=loadExpansionReview();
  assert.equal(r.selectionCount,176);assert.equal(r.referenceInventoryCount,45);
  assert.deepEqual(r.summaries.map(s=>[s.sourceMatchNumber,s.selections,s.corroboratedCandidates]),[[3,45,21],[7,46,19],[18,42,21],[23,43,19]]);
  assert.equal(r.rows.filter(r=>r.gate==='NO_EXACT_REFERENCE_CANDIDATE').length,96);
  assert.equal(r.rows.filter(r=>r.documentEvidence.visualReview==='CANDIDATE_ROW_VISUALLY_CHECKED').length,80);
  assert.equal(r.canImport,false);assert.equal(r.writesPerformed,0);assert.equal(r.uniquePeopleCount,null);
  assert.deepEqual(r.canonicalBindings,[]);assert.ok(r.rows.every(r=>r.canonicalPlayerId===null&&!r.canImport));
});
test('DOB and exact name agreement never auto-approve identity, including unused substitutes',()=>{
  const r=loadExpansionReview();assert.equal(row(r).gate,'CORROBORATED_CANDIDATE_NOT_APPROVED');
  assert.ok(r.rows.some(r=>r.gate==='CORROBORATED_CANDIDATE_NOT_APPROVED'&&!r.starter));
  assert.ok(r.rows.every(r=>r.canonicalPlayerId===null));
});
test('different spelling remains unresolved even with same shirt and DOB',()=>{
  const r=loadExpansionReview();const k=r.rows.find(r=>r.sourceMatchNumber===7&&r.side==='away'&&r.shirtNumber===9);
  assert.equal(k.name,'KAINA NUNES DE SILVA AMARANTE');assert.equal(k.gate,'NO_EXACT_REFERENCE_CANDIDATE');
});
test('reference mutation is detected before comparison',()=>{
  const i=input();i.identities[0].dateOfBirth='1990-01-01';assert.throws(()=>buildExpansionReview(i),/REFERENCE_DRIFT/);
});
test('DOB conflict and missing reference DOB stay blocked in a separately revised review',()=>{
  for(const [dob,gate] of [['1990-01-01','CONFLICT'],[null,'REFERENCE_DOB_MISSING']]){
    const i=input();i.identities.find(p=>p.canonicalPlayerId==='PLY_000039').dateOfBirth=dob;amendReference(i);
    assert.equal(row(buildExpansionReview(i)).gate,gate);
  }
});
test('unreviewed candidate rows cannot inherit visual approval from their document',()=>{
  const i=input();i.review.entries[0].reviewedSelectionKeys=i.review.entries[0].reviewedSelectionKeys.filter(k=>JSON.stringify(k)!=='["away",1]');
  assert.equal(row(buildExpansionReview(i)).gate,'VISUAL_REVIEW_REQUIRED');
});
test('same name in a different club does not produce a candidate link',()=>{
  const i=input();i.identities.find(p=>p.canonicalPlayerId==='PLY_000039').club='Other';amendReference(i);
  const r=row(buildExpansionReview(i));assert.equal(r.candidates.length,0);assert.equal(r.otherClubCandidates.length,1);assert.equal(r.canonicalPlayerId,null);
});
test('ambiguous same-club references never resolve by shirt or DOB',()=>{
  const i=input(),p=i.identities.find(p=>p.canonicalPlayerId==='PLY_000039');i.identities.push({...p,canonicalPlayerId:'PLY_999999'});amendReference(i);
  assert.equal(row(buildExpansionReview(i)).gate,'AMBIGUOUS_REFERENCE');
});
test('report headers, scope and observation fingerprint fail closed',()=>{
  const mutations=[i=>{i.reports[0].homeScore=9;},i=>{i.review.entries.reverse();},i=>{i.documents[0].sourceReference[3]=99;},i=>{i.documents[0].rows[0][3]='1990-01-01';}];
  for(const mutate of mutations){const i=input();mutate(i);assert.throws(()=>buildExpansionReview(i));}
});
test('another edition cannot reuse the bounded report-number scope even with amended headers',()=>{
  for(const [field,value] of [['season','2025/26'],['tournament',224]]){
    const i=input();i.reports[0][field]=value;i.review.entries[0].header[field]=value;
    assert.throws(()=>buildExpansionReview(i),/EDITION_SCOPE/);
  }
});
test('duplicate, missing, foreign-name and invalid-page rows are rejected even if the extraction hash is revised',()=>{
  const mutations=[d=>d.rows.push(d.rows[0]),d=>d.rows.pop(),d=>{d.rows[0][2]='Wrong name';},d=>{d.rows[0][4]=3;},d=>{d.rows[0][3]='2000-02-30';}];
  for(const mutate of mutations){const i=input();amendDocument(i,mutate);assert.throws(()=>buildExpansionReview(i));}
});
test('duplicate visual keys and absent selection keys cannot broaden reviewed scope',()=>{
  for(const key of [['away',1],['away',999]]){const i=input();i.review.entries[0].reviewedSelectionKeys.push(key);assert.throws(()=>buildExpansionReview(i));}
});
test('archived PDF, report and reference file drift fail in the loader',()=>{
  for(const path of ['round1-card-33/starting-list-en.pdf','round1-card-33/match-report-en.pdf','round1-card-33/report.json','round4-card-1/identity-observations-th.json']){
    assert.throws(()=>loadExpansionReview(p=>p===path?Buffer.concat([bytes(p),Buffer.from('changed')]):bytes(p)),/DRIFT/);
  }
});
test('selection data is read-only and deterministic; existing next-four queue is not changed',()=>{
  const i=input(),original=structuredClone(i);const a=buildExpansionReview(i),b=buildExpansionReview(i);
  assert.deepEqual(i,original);assert.deepEqual(a,b);assert.deepEqual(a.summaries.map(s=>s.sourceMatchNumber),[3,7,18,23]);
});
