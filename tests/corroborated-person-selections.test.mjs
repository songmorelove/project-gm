import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {digest} from '../scripts/rehearse-historical-people.mjs';
import {prepareCommittedPersonSelections} from '../scripts/prepare-committed-person-selections.mjs';
import {prepareCorroboratedPersonSelections,loadCorroboratedPersonSelections} from '../scripts/prepare-corroborated-person-selections.mjs';

const root = fileURLToPath(new URL('..',import.meta.url));
const input = loadCorroboratedPersonSelections(root);
const previous = prepareCommittedPersonSelections(input.priorInputs);
const result = prepareCorroboratedPersonSelections(input);
const clone = () => structuredClone(input);

test('the exact 60 committed people extend 61 to 121 of 132 match-local links, with 11 unresolved', () => {
  assert.deepEqual(result.summary,{matches:3,selections:132,previousLocalLinks:61,newProposedLocalLinks:60,
    proposedLocalLinks:121,unresolvedSelections:11,sourceEvents:51,fullyLinkedEvents:46,
    draftPerformances:121,starters:65,usedSubstitutes:24,unusedSubstitutes:32,publishableReports:0});
  assert.deepEqual(result.matches.map(m => [m.providerMatchId,m.linkedSelectionCount,m.unresolvedSelectionCount,m.currentBatchSelectionLinks]),
    [[37039,40,5,13],[37038,40,3,30],[37037,41,3,17]]);
  assert.equal(new Set(result.selectionDecisions.map(d => d.matchLocalReference)).size,121);
});

test('all original 61 decisions and bindings are preserved without reallocation', () => {
  assert.deepEqual(result.selectionDecisions.slice(0,61),previous.selectionDecisions);
  for (const b of previous.proposedBindings) assert.ok(result.proposedBindings.some(n =>
    digest({...n,reviewReference:b.reviewReference}) === digest(b)));
  for (const d of result.selectionDecisions.slice(61)) {
    const o = input.commit.after.inventory.observations.find(o => o.id === d.committedObservationId);
    assert.equal(o.player_id,d.canonicalPlayerId);
    assert.equal(o.reference,d.matchLocalReference);
    assert.equal(o.observed_name,d.reportedName);
    const p = input.commit.after.inventory.people.find(p => p.id === d.canonicalPlayerId);
    assert.equal(p.date_of_birth,d.dateOfBirth);
  }
});

test('all 51 events, source coordinates and minute text survive unchanged; unknown actors stay visible', () => {
  for (const m of result.matches) {
    const old = previous.matches.find(p => p.providerMatchId === m.providerMatchId);
    assert.deepEqual(m.eventLinks.map(e => [e.sourceEvent,e.sourceDocument]),old.eventLinks.map(e => [e.sourceEvent,e.sourceDocument]));
    for (const e of m.eventLinks) {
      assert.equal(e.allActorsLinked,e.actors.every(a => a.canonicalPlayerId !== null));
      for (const a of e.actors) {
        const d = result.selectionDecisions.find(d => d.matchLocalReference === a.matchLocalReference);
        assert.equal(a.canonicalPlayerId,d?.canonicalPlayerId ?? null);
        assert.equal(a.side,e.sourceEvent.side);
      }
      if (e.sourceEvent.type === 'substitution') {
        assert.deepEqual(e.actors.map(a => [a.role,a.shirtNumber]),[['in',e.sourceEvent.player],['out',e.sourceEvent.out]]);
        assert.notEqual(e.actors[0].matchLocalReference,e.actors[1].matchLocalReference);
      }
    }
  }
  assert.equal(result.matches.flatMap(m => m.eventLinks).filter(e => !e.allActorsLinked).length,5);
});

test('65 starters plus 24 used substitutes are appearances, while 32 unused substitutes are not', () => {
  const drafts = result.matches.flatMap(m => m.draftPerformances);
  assert.equal(drafts.filter(p => p.appeared).length,89);
  for (const m of result.matches) for (const p of m.draftPerformances) {
    const incoming = m.eventLinks.some(e => e.sourceEvent.type === 'substitution' &&
      e.actors.some(a => a.role === 'in' && a.matchLocalReference === p.matchLocalReference));
    assert.equal(p.appeared,p.starter || incoming);
    assert.equal(p.minutes,null); assert.equal(p.assists,null);
    assert.equal(p.privateFixtureId,null); assert.equal(p.localProjectionRevision,1);
  }
});

test('11 unresolved retain the exact hold/no-pair reasons without accidental name matching', () => {
  const unresolved = result.matches.flatMap(m => m.unresolved);
  assert.equal(unresolved.length,11);
  for (const q of input.proposal.retainedQueue) {
    assert.equal(unresolved.find(u => u.matchLocalReference === q.matchLocalReference).reason,q.status);
    assert.ok(!result.selectionDecisions.some(d => d.matchLocalReference === q.matchLocalReference));
  }
  assert.equal(unresolved.filter(u => u.reason === 'RETAINED_IDENTITY_HOLD').length,1);
  assert.equal(unresolved.filter(u => u.reason === 'NO_EXACT_PAIR_IN_ACQUIRED_DOCUMENTS').length,10);
});

test('same-DOB manually distinguished people stay separate, while Patcharapol stays held', () => {
  for (const names of [['YANNASIT SUKCHAROEN','YANNARIT SUKCHAROEN'],['NATCHANON YONGSAKOOL','NATTAPON YONGSAKOOL']]) {
    const ds = names.map(name => result.selectionDecisions.find(d => d.reportedName === name));
    assert.ok(ds.every(Boolean)); assert.notEqual(ds[0].canonicalPlayerId,ds[1].canonicalPlayerId);
  }
  assert.ok(!result.selectionDecisions.some(d => d.reportedName === 'PATCHARAPOL INTANEE'));
});

test('offline output cannot grant import, persistence or publication authority', () => {
  for (const f of ['canImport','canPublish','databaseWritesAuthorized']) assert.equal(result[f],false);
  for (const f of ['writesPerformed','databaseReadsThisRun','canonicalDatabaseBindingsAdded','newPlayerAllocations']) assert.equal(result[f],0);
  assert.deepEqual(result.commands,[]);
  for (const m of result.matches) {
    assert.equal(m.canImport,false); assert.equal(m.canPublish,false); assert.equal(m.reportDatabaseRevision,null);
    assert.equal(m.status,'BLOCKED_UNRESOLVED_SELECTION_IDENTITIES');
  }
  assert.equal(result.personInventoryAsOf,input.commit.after.observedAt);
  assert.equal(result.eventEvidenceAsOf,previous.eventEvidenceAsOf);
  assert.notEqual(result.personInventoryAsOf,result.eventEvidenceAsOf);
});

test('altered receipt, committed person, source or observation is rejected', () => {
  for (const mutate of [i => {i.commit.receipt.committedRows = 309;},
    i => {i.commit.after.inventory.people.at(-1).date_of_birth = '1900-01-01';},
    i => {i.commit.after.inventory.observations.at(-1).reference += 'changed';},
    i => {i.commit.after.inventory.sourceRecords.at(-1).source_url += '?changed';},
    i => {i.commit.after.inventory.facts.pop();}]) {
    const i=clone(); mutate(i); assert.throws(() => prepareCorroboratedPersonSelections(i));
  }
});

test('proposal cannot redirect an ID, widen scope, drop a held selection or claim publication', () => {
  for (const mutate of [i => {i.proposal.decisions[0].proposedPlayerId = 'PLY_000001';},
    i => {i.proposal.decisions.push(i.proposal.decisions[0]);},
    i => {i.proposal.retainedQueue.pop();},i => {i.proposal.canPublish=true;}]) {
    const i=clone(); mutate(i); assert.throws(() => prepareCorroboratedPersonSelections(i),/FROZEN_PERSON_PROPOSAL_REQUIRED/);
  }
});

test('historical side, club, DOB, row coordinates, report events and prior decisions cannot drift', () => {
  for (const mutate of [i => {i.priorInputs.selectionInputs.personInputs.identity.rows[0].side='away';},
    i => {i.priorInputs.selectionInputs.personInputs.identity.rows[0].dateOfBirth='1900-01-01';},
    i => {i.priorInputs.selectionInputs.personInputs.identity.rows[0].documentEvidence.row += 1;},
    i => {i.priorInputs.selectionInputs.personInputs.crosswalk.matches[0].clubs.home.canonicalClubId='OTHER';},
    i => {i.priorInputs.selectionInputs.candidate.matches[0].inPlayCandidateEvents.pop();},
    i => {i.priorInputs.selectionInputs.decision.entries[0].canonicalPlayerId='PLY_000001';}]) {
    const i=clone(); mutate(i); assert.throws(() => prepareCorroboratedPersonSelections(i));
  }
});

test('preparation is deterministic and does not mutate retained evidence', () => {
  const before=digest(input); assert.deepEqual(prepareCorroboratedPersonSelections(input),result);
  assert.equal(digest(input),before);
});

test('saved preview reproduces from both commits and all retained source evidence', () => {
  const saved=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-selection-preview-20261012.json',import.meta.url)));
  assert.deepEqual(result,saved);
});
