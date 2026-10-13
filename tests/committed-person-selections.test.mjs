import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {digest} from '../scripts/rehearse-historical-people.mjs';
import {prepareCommittedPersonSelections,loadCommittedPersonSelections} from '../scripts/prepare-committed-person-selections.mjs';
import {prepareHistoricalSelectionReview} from '../scripts/prepare-historical-selection-review.mjs';
import {adaptExtractionReport} from '../scripts/preview-extraction-identities.mjs';

const root = fileURLToPath(new URL('..',import.meta.url));
const input = loadCommittedPersonSelections(root);
const result = prepareCommittedPersonSelections(input);
const clone = () => structuredClone(input);
const reports = input.selectionInputs.personInputs.identity.matches.map(m => {
  const c = input.selectionInputs.candidate.matches.find(c => c.providerMatchId === m.providerMatchId);
  const entry = input.selectionInputs.ledger.entries.find(e => e.providerMatchId === m.providerMatchId &&
    e.kind === 'starting_list' && e.language === 'en');
  return adaptExtractionReport(c,entry.attempts.at(-1).contextReview);
});

test('three matches partition all 132 selections into 61 proposed links and 71 unresolved', () => {
  assert.deepEqual(result.summary,{matches:3,selections:132,previousLocalLinks:4,newProposedLocalLinks:57,
    proposedLocalLinks:61,unresolvedSelections:71,sourceEvents:51,fullyLinkedEvents:21,draftPerformances:61,publishableReports:0});
  assert.deepEqual(result.matches.map(m => [m.providerMatchId,m.linkedSelectionCount,m.unresolvedSelectionCount]),
    [[37039,27,18],[37038,10,33],[37037,24,20]]);
  assert.equal(new Set(result.selectionDecisions.map(d => d.matchLocalReference)).size,61);
});

test('existing four mappings are preserved and new ones require actual committed exact observations', () => {
  const old = prepareHistoricalSelectionReview(input.selectionInputs);
  for (const b of old.reviewedBindings) assert.ok(result.proposedBindings.some(n =>
    digest({...n,reviewReference:b.reviewReference}) === digest(b)));
  for (const d of result.selectionDecisions.filter(d => d.committedObservationId)) {
    const o = input.commit.after.inventory.observations.find(o => o.id === d.committedObservationId);
    assert.equal(o.reference,d.matchLocalReference);
    assert.equal(o.player_id,d.canonicalPlayerId);
    assert.equal(o.observed_name,d.reportedName);
    const p = input.commit.after.inventory.people.find(p => p.id === d.canonicalPlayerId);
    assert.equal(p.date_of_birth,d.dateOfBirth);
  }
});

test('all source events, minute text, row coordinates and unresolved actors survive unchanged', () => {
  for (const m of result.matches) {
    const report = reports.find(r => r.providerMatchId === m.providerMatchId);
    assert.deepEqual(m.eventLinks.map(e => e.sourceEvent),report.events);
    for (const e of m.eventLinks) {
      assert.equal(e.actors.length,e.sourceEvent.type === 'substitution' ? 2 : 1);
      assert.equal(e.allActorsLinked,e.actors.every(a => a.canonicalPlayerId !== null));
      for (const a of e.actors) {
        const d = result.selectionDecisions.find(d => d.matchLocalReference === a.matchLocalReference);
        assert.equal(a.canonicalPlayerId,d?.canonicalPlayerId ?? null);
        assert.equal(a.side,e.sourceEvent.side);
      }
    }
  }
  assert.ok(result.matches.flatMap(m => m.eventLinks).some(e =>
    e.actors.some(a => a.canonicalPlayerId === null) && e.actors.some(a => a.canonicalPlayerId)));
});

test('substitution in and out remain distinct even when one actor is unresolved', () => {
  for (const e of result.matches.flatMap(m => m.eventLinks).filter(e => e.sourceEvent.type === 'substitution')) {
    assert.deepEqual(e.actors.map(a => [a.role,a.shirtNumber]),[['in',e.sourceEvent.player],['out',e.sourceEvent.out]]);
    assert.notEqual(e.actors[0].matchLocalReference,e.actors[1].matchLocalReference);
  }
});

test('selected unused substitutes are not counted as appearances; minutes and assists stay unknown', () => {
  const drafts = result.matches.flatMap(m => m.draftPerformances);
  assert.ok(drafts.some(p => !p.starter && !p.appeared));
  assert.ok(drafts.some(p => !p.starter && p.appeared));
  for (const p of drafts) {
    const r = reports.find(r => r.providerMatchId === result.matches.find(m => m.eventId === p.eventId).providerMatchId);
    const d = result.selectionDecisions.find(d => d.matchLocalReference === p.matchLocalReference);
    const incoming = r.events.some(e => e.side === d.side && e.type === 'substitution' && e.player === p.shirtNumber);
    assert.equal(p.appeared,p.starter || incoming);
    assert.equal(p.minutes,null); assert.equal(p.assists,null);
    assert.equal(p.privateFixtureId,null);
    assert.equal(p.localProjectionRevision,1);
  }
});

test('held spelling/collision cases stay unresolved and no report acquires publication authority', () => {
  const unresolved = result.matches.flatMap(m => m.unresolved);
  for (const h of input.proposal.heldSelections) {
    const u = unresolved.find(r => r.matchLocalReference === h.matchLocalReference);
    assert.equal(u.reason,h.status);
    assert.ok(!result.proposedBindings.some(b =>
      JSON.stringify([b.fixtureReference,b.side,b.shirtNumber]) === h.matchLocalReference));
  }
  for (const flag of ['canImport','canPublish','databaseWritesAuthorized']) assert.equal(result[flag],false);
  for (const field of ['writesPerformed','databaseReadsThisRun','canonicalDatabaseBindingsAdded','newPlayerAllocations']) assert.equal(result[field],0);
  for (const m of result.matches) {
    assert.equal(m.canPublish,false); assert.equal(m.canImport,false);
    assert.equal(m.reportDatabaseRevision,null);
    assert.ok(m.unresolvedSelectionCount > 0);
  }
  assert.deepEqual(result.commands,[]);
});

test('changed commit receipt, postflight person, source, observation or existing player aborts', () => {
  for (const mutate of [i => {i.commit.receipt.committedRows = 310;},
    i => {i.commit.after.inventory.people.at(-1).date_of_birth = '1900-01-01';},
    i => {i.commit.after.inventory.people[0].name += ' changed';},
    i => {i.commit.after.inventory.observations[0].reference += ' changed';},
    i => {i.commit.after.inventory.sourceRecords[0].source_url += '?changed';},
    i => {i.commit.after.inventory.facts.pop();}]) {
    const i = clone(); mutate(i);
    assert.throws(() => prepareCommittedPersonSelections(i),
      /COMMIT_RECEIPT_DRIFT|POST_COMMIT_EXACT_DELTA_REQUIRED|COMPLETE_POST_COMMIT_INVENTORY_REQUIRED/);
  }
});

test('proposal cannot silently widen, drop, redirect or approve a selection', () => {
  for (const mutate of [i => {i.proposal.decisions.pop();},
    i => {i.proposal.decisions[0].proposedPlayerId = 'PLY_000001';},
    i => {i.proposal.decisions[0].matchLocalReference = i.proposal.heldSelections[0].matchLocalReference;},
    i => {i.proposal.canPublish = true;}]) {
    const i = clone(); mutate(i);
    assert.throws(() => prepareCommittedPersonSelections(i),/FROZEN_PERSON_PROPOSAL_REQUIRED/);
  }
});

test('historical side, DOB, document coordinates, club and scoped decision drift aborts', () => {
  for (const mutate of [i => {i.selectionInputs.personInputs.identity.rows[0].side = 'away';},
    i => {i.selectionInputs.personInputs.identity.rows[0].dateOfBirth = '1990-01-01';},
    i => {i.selectionInputs.personInputs.identity.rows[0].documentEvidence.row += 1;},
    i => {i.selectionInputs.personInputs.crosswalk.matches[0].clubs.home.canonicalClubId = 'OTHER';},
    i => {i.selectionInputs.decision.entries[0].canonicalPlayerId = 'PLY_000002';}]) {
    const i = clone(); mutate(i);
    assert.throws(() => prepareCommittedPersonSelections(i));
  }
});

test('source event changes or omission cannot be presented as the retained reviewed report', () => {
  for (const mutate of [i => {i.selectionInputs.candidate.matches.find(m => m.providerMatchId === 37039).inPlayCandidateEvents.pop();},
    i => {i.selectionInputs.candidate.matches.find(m => m.providerMatchId === 37039).inPlayCandidateEvents[0].side = 'home';}]) {
    const i = clone(); mutate(i);
    assert.throws(() => prepareCommittedPersonSelections(i));
  }
});

test('preparation is deterministic, does not mutate frozen evidence, and labels dated readbacks', () => {
  const before = digest(input);
  assert.deepEqual(prepareCommittedPersonSelections(input),result);
  assert.equal(digest(input),before);
  assert.equal(result.personInventoryAsOf,input.commit.after.observedAt);
  assert.equal(result.eventEvidenceAsOf,input.selectionInputs.personInputs.receipt.afterAt);
  assert.notEqual(result.personInventoryAsOf,result.eventEvidenceAsOf);
});

test('saved preview exactly reproduces against all retained source and commit evidence', () => {
  const saved = JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2025-26/edition-208-committed-person-selection-preview-20261011.json',import.meta.url)));
  assert.deepEqual(result,saved);
});
