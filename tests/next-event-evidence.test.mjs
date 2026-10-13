import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {checkNextEventEvidence,loadNextEventEvidence} from '../scripts/check-next-event-evidence.mjs';

function fixture(){
  const bytes=Buffer.from('test-only PDF stand-in; not football evidence');
  const sha=createHash('sha256').update(bytes).digest('hex');
  const facts={season:'2026/27',tournament:226,sourceMatchNumber:6,date:'2026-09-06',kickoff:'18:00',venue:'Test',home:'Home',away:'Away',homeScore:1,awayScore:0};
  const review={status:'HEADER_EVIDENCE_ONLY_NOT_IDENTITY_APPROVAL',canImport:false,entries:[{folder:'test-6',candidatePrivateMatchId:'MCH_TEST_6',reportSha256:sha,facts}]};
  const evidence={report:{...facts,lineage:{documents:[{filename:'match-report-en.pdf',sha256:sha,url:'https://competition.tl.prod.c0d1um.io/media/test.pdf'}]}},bytes,published:true};
  return {review,evidence};
}

test('four visually reviewed report headers retain exact archived bytes but never authorize an import',()=>{
  const result=loadNextEventEvidence();
  assert.equal(result.count,4);assert.equal(result.canImport,false);assert.equal(result.writesPerformed,0);
  assert.deepEqual(result.entries.map(e=>e.sourceMatchNumber),[6,10,20,29]);
  assert.equal(result.entries.filter(e=>!e.directDocumentUrlRecorded).length,1);
  assert.ok(result.entries.every(e=>e.canonicalEventId===null&&e.providerFixtureKey===null));
});

test('changed header, checksum, archive bytes or publication membership invalidates evidence',()=>{
  for(const mutate of [e=>{e.report.homeScore=2;},e=>{e.report.lineage.documents[0].sha256='0'.repeat(64);},e=>{e.bytes=Buffer.from('changed');},e=>{e.published=false;}]){
    const {review,evidence}=fixture();mutate(evidence);assert.throws(()=>checkNextEventEvidence(review,()=>evidence));
  }
});

test('review cannot promote approval, traverse files, omit facts or duplicate candidates/references',()=>{
  for(const mutate of [r=>{r.canImport=true;},r=>{r.entries[0].folder='../escape';},r=>{delete r.entries[0].facts.home;},r=>{r.entries.push(structuredClone(r.entries[0]));},r=>{const e=structuredClone(r.entries[0]);e.folder='second';e.candidatePrivateMatchId='MCH_TEST_7';r.entries.push(e);}]){
    const {review,evidence}=fixture();mutate(review);assert.throws(()=>checkNextEventEvidence(review,()=>evidence));
  }
});

test('legacy missing direct URL stays explicit, never guessed from report number',()=>{
  const {review,evidence}=fixture();const doc=evidence.report.lineage.documents[0];doc.url=null;
  assert.throws(()=>checkNextEventEvidence(review,()=>evidence),/UNEXPLAINED/);
  doc.urlStatus='LEGACY_DIRECT_URL_NOT_RECORDED';
  assert.equal(checkNextEventEvidence(review,()=>evidence).entries[0].directDocumentUrlRecorded,false);
  doc.url='https://unreviewed.example/report.pdf';assert.throws(()=>checkNextEventEvidence(review,()=>evidence),/UNREVIEWED/);
});
