import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadPilotLinks,previewPlayerLinks} from '../scripts/preview-match-player-links.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+p,import.meta.url),'utf8'));
test('real report selections remain unresolved even when observations match',()=>{
 const r=loadPilotLinks();assert.ok(r.counts.selectedPlayers>=22);assert.ok(r.counts.withCandidates>0);
 assert.equal(r.counts.canonicalLinked,0);assert.ok(r.observations.every(o=>o.canonicalPlayerId===null));
});
test('different tournament and season cannot supply candidates',()=>{
 const r=read('round4-card-1/report.json'),roster=read('pattaya-players.json');
 for(const changed of [{...roster,season:'2025/2026'},{...roster,sourceIdentifiers:{...roster.sourceIdentifiers,tournament:'999'}}]){
  assert.ok(previewPlayerLinks(r,[changed]).observations.every(o=>o.candidates.length===0));
 }
});
test('duplicate club snapshots are ambiguous, not first-match wins',()=>{
 const r=read('round4-card-1/report.json'),p=read('pattaya-players.json');
 assert.ok(previewPlayerLinks(r,[p,p]).observations.filter(o=>o.side==='home').every(o=>o.reviewReason==='ROSTER_SCOPE_MISSING_OR_AMBIGUOUS'));
});
test('same shirt does not mean same person; later observation is flagged',()=>{
 const r=read('round4-card-1/report.json'),p=read('pattaya-players.json');
 const candidate=previewPlayerLinks(r,[p]).observations.find(o=>o.candidates.some(c=>c.sameNumber&&!c.sameName));
 assert.ok(candidate);assert.equal(candidate.state,'UNRESOLVED');assert.ok(candidate.candidates.every(c=>c.warning==='ROSTER_OBSERVED_AFTER_MATCH'));
});
