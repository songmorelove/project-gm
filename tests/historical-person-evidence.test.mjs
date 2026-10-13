import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, isAbsolute, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {loadHistoricalPersonEvidence, buildHistoricalPersonEvidence}
  from '../scripts/review-historical-person-evidence.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const retained = loadHistoricalPersonEvidence(root);
const input = () => structuredClone(retained);
const build = data => buildHistoricalPersonEvidence(data);
const base = 'data-staging/thai-league-2/2025-26/';
const reviewPath = base + 'edition-208-person-visual-review-20261010.json';
const reject = (change, pattern) => {
  const data = input();
  change(data);
  assert.throws(() => build(data), pattern);
};

test('retained historical person review stays offline, deterministic and nonmutating', () => {
  const data = input(), before = structuredClone(data), result = build(data);
  assert.deepEqual(data, before);
  assert.deepEqual(result, build(data));
  assert.equal(result.canImport, false);
  assert.equal(result.writesPerformed, 0);
  assert.deepEqual(result.canonicalBindings, []);
  assert.equal(result.newPlayerAllocations, 0);
  assert.equal(result.status, 'HISTORICAL_PERSON_EVIDENCE_NOT_APPROVAL');
  assert.deepEqual(result.summary, {matches: 3, selections: 132, candidateSelections: 5,
    corroboratedCandidates: 4, heldNameVariants: 1, selectionsWithoutCandidates: 127,
    linkedSelections: 0, importRows: 0});
  for (const row of result.rows) {
    assert.equal(row.canonicalPlayerId, null);
    assert.equal(row.crossSeasonIdentityApproved, false);
    assert.equal(row.membershipVerified, false);
    assert.equal(row.transferDate, null);
    assert.equal(row.canImport, false);
  }
  assert.equal(result.databaseObservations.atomicTogether, false);
  assert.equal(result.databaseObservations.candidateOnlyRelations, true);
  assert.notEqual(result.databaseObservations.personAt, result.databaseObservations.publicationAt);
});

test('same people candidates preserve separate historical clubs, dates and jersey numbers', () => {
  const result = build(input());
  assert.deepEqual(result.rows.map(r => [r.candidatePlayerId, r.providerMatchId,
    r.historical.side, r.historical.shirtNumber, r.current.side, r.current.shirtNumber]), [
    ['PLY_000018', 37039, 'home', 8, 'home', 8],
    ['PLY_000041', 37039, 'home', 89, 'home', 7],
    ['PLY_000013', 37039, 'home', 24, 'home', 24],
    ['PLY_000046', 37038, 'home', 2, 'home', 39],
    ['PLY_000035', 37037, 'home', 10, 'away', 7],
  ]);
  for (const row of result.rows) {
    assert.equal(row.historical.date, '2026-04-25');
    assert.equal(row.historical.name, row.current.name);
    assert.equal(row.historical.dateOfBirth, row.current.dateOfBirth);
    assert.match(row.canonicalEventId, /^EVT_PIPE03_TL208_3703[789]$/);
    assert.notEqual(row.historical.sourceReference, row.current.sourceReference);
    assert.notEqual(row.historical.club, row.current.club);
    assert.match(row.current.sha256, /^[a-f0-9]{64}$/);
    assert.match(row.current.reportHash, /^[a-f0-9]{64}$/);
  }
});

test('Patcharapol spelling mismatch is not converted into a linked person or alias', () => {
  const held = build(input()).rows.find(r => r.candidatePlayerId === 'PLY_000013');
  assert.equal(held.outcome, 'HOLD_CANONICAL_NAME_VARIANT');
  assert.equal(held.historical.name, 'PATCHARAPOL INTANEE');
  assert.equal(held.canonicalReference.name, 'Patcharapol Inthanee');
  assert.equal(held.current.existingCanonicalPublication, false);
  assert.equal(held.current.local.canonicalAliasApproved, false);
  reject(data => {
    data.review.entries.find(r => r.candidatePlayerId === 'PLY_000013').outcome = 'CORROBORATED_CANDIDATE_NOT_APPROVAL';
  }, /EXISTING_PUBLICATION_LINK_REQUIRED/);
});

test('identity rows cannot silently be omitted or duplicated', () => {
  reject(data => { data.identity.rows.pop(); });
  reject(data => { data.identity.rows[1] = structuredClone(data.identity.rows[0]); });
});

test('read-only project and transaction scope are mandatory for both observations', () => {
  for (const key of ['observation', 'publication']) {
    reject(data => { data[key].projectId = 'unreviewed-project'; });
    reject(data => { data[key].transactionReadOnly = 'off'; });
    reject(data => { data[key].transactionIsolation = 'read committed'; });
    reject(data => { data[key].canImport = true; });
    reject(data => { data[key].writesPerformed = 1; });
  }
});

test('current canonical inventory drift and duplicate IDs cannot inherit old candidates', () => {
  reject(data => { data.observation.people.find(p => p.id === 'PLY_000035').date_of_birth = '1990-06-06'; });
  reject(data => { data.observation.people.find(p => p.id === 'PLY_000035').name = 'ANOTHER PLAYER'; });
  reject(data => { data.observation.people.push(structuredClone(data.observation.people[0])); });
});

test('persisted historical events must retain edition, ordered clubs, publication and evidence hash', () => {
  reject(data => { data.observation.historicalEvents.pop(); });
  reject(data => { data.observation.historicalEvents[1] = structuredClone(data.observation.historicalEvents[0]); });
  for (const [key, value] of Object.entries({edition_id: 'OTHER_EDITION', published: false,
    provider_namespace: 'other', provider_event_key: '99999', evidence_sha256: '0'.repeat(64)})) {
    reject(data => { data.observation.historicalEvents[0][key] = value; });
  }
  reject(data => {
    const event = data.observation.historicalEvents[0];
    [event.home_club_id, event.away_club_id] = [event.away_club_id, event.home_club_id];
  });
});

test('published current performance must have its actual revision and canonical person', () => {
  reject(data => { data.publication.performances[0].revision += 1; });
  reject(data => { data.publication.performances[0].performance.revision += 1; });
  reject(data => { data.publication.performances[0].player_id = 'PLY_000001'; });
  reject(data => { data.publication.performances[0].performance.canonicalPlayerId = 'PLY_000001'; });
  reject(data => { data.publication.performances[0].performance.name = 'ANOTHER PLAYER'; });
});

test('current report publication and hashes are checked before corroboration', () => {
  reject(data => { data.publication.reports[0].published = false; });
  reject(data => { data.publication.reports[0].revision += 1; });
  reject(data => { data.publication.reports[0].report_hash = '0'.repeat(64); });
  reject(data => {
    const report = data.publication.reports[0];
    report.report.lineups.away.find(p => p.name === 'KENTO NAGASAKI').name = 'ANOTHER PLAYER';
    report.report_hash = fingerprint(report.report);
  });
});

test('visual review cannot omit or repeat one selection and cannot invent an approval outcome', () => {
  reject(data => { data.review.entries.pop(); }, /COMPLETE_PERSON_INVENTORY_REQUIRED/);
  reject(data => { data.review.entries.push(structuredClone(data.review.entries[0])); }, /EXPLICIT_PERSON_REVIEW_REQUIRED/);
  reject(data => { data.review.entries[0].outcome = 'APPROVED'; }, /HELD_VARIANT_NEEDS_REVIEW/);
  reject(data => { data.review.entries[0].candidatePlayerId = 'PLY_000001'; }, /COMPLETE_PERSON_INVENTORY_REQUIRED/);
  reject(data => { data.review.entries[0].historicalRowSha256 = '0'.repeat(64); }, /HISTORICAL_SELECTION_OR_CANDIDATE_DRIFT/);
});

test('historical row coordinate, starter, DOB and source values are pinned to visual review', () => {
  for (const change of [r => { r.documentEvidence.row += 1; }, r => { r.starter = !r.starter; },
    r => { r.name = 'UNREVIEWED PERSON'; }, r => { r.dateOfBirth = '1999-01-01'; },
    r => { r.documentEvidence.sha256 = '0'.repeat(64); }]) {
    reject(data => { change(data.identity.rows.find(r => r.candidates.length)); });
  }
});

test('current document must resolve the exact source row, DOB, reviewed page and report context', () => {
  const current = data => {
    const entry = data.review.entries[0];
    const doc = data.documents.find(d => d.key === entry.currentDocumentKey);
    return {doc, row: doc.rows.find(r => r[0] === entry.currentSide && r[1] === entry.currentShirtNumber)};
  };
  reject(data => { current(data).row[2] = 'ANOTHER PLAYER'; }, /CROSS_SEASON_DOCUMENT_DRIFT/);
  reject(data => { current(data).row[3] = '1999-01-01'; }, /CROSS_SEASON_DOCUMENT_DRIFT/);
  reject(data => { current(data).row[4] = 999; }, /CROSS_SEASON_DOCUMENT_DRIFT/);
  reject(data => { current(data).doc.date = '2026-09-01'; }, /CURRENT_DOCUMENT_REPORT_LINEAGE_DRIFT/);
  reject(data => { current(data).doc.sha256 = '0'.repeat(64); }, /CURRENT_DOCUMENT_REPORT_LINEAGE_DRIFT/);
  reject(data => { current(data).doc.rows.push(structuredClone(current(data).row)); }, /CURRENT_SELECTION_REQUIRED/);
  reject(data => { data.review.entries[0].currentSide = 'away'; });
});

test('current performance composite identity cannot be duplicated or point to another match side', () => {
  reject(data => { data.publication.performances.push(structuredClone(data.publication.performances[0])); },
    /DUPLICATE_PUBLICATION_EVIDENCE/);
  reject(data => {
    const p = data.publication.performances[0].performance;
    const ref = JSON.parse(p.matchLocalReference);
    ref[1] = ref[1] === 'home' ? 'away' : 'home';
    p.matchLocalReference = JSON.stringify(ref);
  }, /EXISTING_PERFORMANCE_LINK_DRIFT/);
  reject(data => { data.publication.performances[0].performance.identityReview.evidenceSha256 = '0'.repeat(64); },
    /EXISTING_PERFORMANCE_LINK_DRIFT/);
  reject(data => { data.publication.performances[0].performance.fixtureReference = '["thaileague","2026/27",226,999]'; },
    /EXISTING_PERFORMANCE_LINK_DRIFT/);
});

test('historical event commit receipt must represent an independent completed insert with no updates', () => {
  for (const [key, value] of Object.entries({committedRows: 0, updatedRows: 1, deletedRows: 1,
    independentReadback: false, exactDelta: false, baselinePreserved: false})) {
    reject(data => { data.receipt[key] = value; }, /COMMITTED_EVENT_PROOF_REQUIRED/);
  }
  reject(data => {
    data.observation.observedAt = new Date(Date.parse(data.receipt.afterAt) - 1000).toISOString();
  }, /COMMITTED_EVENT_PROOF_REQUIRED/);
});

test('historical date and scores cannot drift behind unchanged event identity receipts', () => {
  reject(data => { data.crosswalk.matches[0].facts.localDate = '2026-04-26'; });
  reject(data => { data.crosswalk.matches[0].facts.homeScore += 1; });
  reject(data => { data.identity.matches[0].date = '2026-04-26'; });
});

test('local-script document row remains corroboration rather than a canonical alias', () => {
  const local = data => {
    const entry = data.review.entries.find(e => e.candidatePlayerId === 'PLY_000013');
    const doc = data.documents.find(d => d.key === entry.localDocumentKey);
    return {doc, row: doc.rows.find(r => r[0] === entry.currentSide && r[1] === entry.currentShirtNumber)};
  };
  reject(data => { local(data).row[2] = 'ชื่ออื่น'; }, /LOCAL_DOCUMENT_ROW_DRIFT/);
  reject(data => { local(data).row[3] = '1999-01-01'; }, /LOCAL_DOCUMENT_ROW_DRIFT/);
  reject(data => { local(data).doc.pagesVisuallyReviewed = []; }, /LOCAL_DOCUMENT_ROW_DRIFT/);
  reject(data => { local(data).doc.sourceReference[3] = 99; }, /LOCAL_DOCUMENT_SCOPE_DRIFT/);
});

test('new alias or provider identity evidence invalidates the unchanged held-variant decision', () => {
  for (const key of ['sourceIdentities', 'aliases', 'aliasEvidence']) {
    reject(data => { data.observation[key].push({player_id: 'PLY_000013', note: 'synthetic new relation'}); },
      /HELD_VARIANT_NEEDS_REVIEW/);
  }
});

test('a reassigned current lineup cannot be accepted by recomputing its report hash', () => {
  reject(data => {
    const row = data.publication.reports[0];
    const selection = row.report.lineups.away.find(p => p.name === 'KENTO NAGASAKI');
    row.report.lineups.away = row.report.lineups.away.filter(p => p !== selection);
    row.report.lineups.home.push(selection);
    row.report_hash = fingerprint(row.report);
  }, /CURRENT_LINEUP_REQUIRED/);
});

test('a five-candidate subset must not claim a complete 75-person screening inventory', () => {
  reject(data => {
    data.observation.people = data.observation.people.filter(p =>
      data.review.entries.some(e => e.candidatePlayerId === p.id));
    assert.equal(data.observation.people.length, 5);
  }, /COMPLETE_PERSON_INVENTORY_REQUIRED/);
  reject(data => { data.observation.scope.people = 'CANDIDATES_ONLY'; }, /COMPLETE_PERSON_INVENTORY_REQUIRED/);
  reject(data => { data.observation.scope.candidatePlayerIds.pop(); }, /COMPLETE_PERSON_INVENTORY_REQUIRED/);
  reject(data => { data.observation.scope.candidatePlayerIds.push('PLY_000001'); }, /COMPLETE_PERSON_INVENTORY_REQUIRED/);
});

test('review and observation times must describe recent preceding reads, not future or stale evidence', () => {
  reject(data => { data.review.reviewedAt = '2099-01-01T00:00:00Z'; });
  reject(data => { data.review.reviewedOn = '2026-01-01'; });
  reject(data => { delete data.review.reviewedAt; });
  for (const key of ['observation', 'publication']) {
    reject(data => { data[key].observedAt = '2099-01-01T00:00:00Z'; }, /READ_ONLY_PERSON_OBSERVATION_REQUIRED/);
    reject(data => {
      data[key].observedAt = new Date(Date.parse(data.review.reviewedAt) - 7 * 3600000).toISOString();
    }, /READ_ONLY_PERSON_OBSERVATION_REQUIRED/);
    reject(data => {
      data[key].observedAt = new Date(Date.parse(data.review.reviewedAt) + 1000).toISOString();
    }, /READ_ONLY_PERSON_OBSERVATION_REQUIRED/);
  }
  reject(data => { data.publication.reports[0].created_at = '2099-01-01T00:00:00Z'; });
});

test('fresh visual review must cover every selected historical and reference page without duplicates', () => {
  reject(data => { delete data.review.visualReview; }, /VISUAL_REVIEW_SCOPE_REQUIRED/);
  reject(data => { data.review.visualReview.historicalPages = []; });
  reject(data => { data.review.visualReview.currentPages = []; });
  reject(data => {
    data.review.visualReview.historicalPages.push(structuredClone(data.review.visualReview.historicalPages[0]));
  }, /VISUAL_REVIEW_SCOPE_REQUIRED/);
  reject(data => {
    data.review.visualReview.currentPages.push(data.review.visualReview.currentPages[0]);
  }, /VISUAL_REVIEW_SCOPE_REQUIRED/);
});

test('workspace loader verifies retained attestation and current and historical PDF bytes', t => {
  const directory = mkdtempSync(join(tmpdir(), 'gm-historical-person-test-'));
  t.after(() => {
    const rel = relative(tmpdir(), directory);
    assert.ok(!isAbsolute(rel) && rel.startsWith('gm-historical-person-test-') && !rel.includes('..'));
    rmSync(directory, {recursive: true, force: true});
  });
  const files = new Set([reviewPath,
    ...Object.values(retained.review.inputs).map(s => s.path),
    ...retained.review.referenceDocuments.map(d => d.path),
    ...retained.identity.rows.map(r => base + r.documentEvidence.filename)]);
  for (const file of files) {
    const target = resolve(directory, file);
    mkdirSync(dirname(target), {recursive: true});
    copyFileSync(resolve(root, file), target);
  }
  assert.deepEqual(build(loadHistoricalPersonEvidence(directory)), build(retained));
  const corruptThenRestore = (file, pattern) => {
    const path = resolve(directory, file), bytes = readFileSync(path);
    writeFileSync(path, Buffer.concat([bytes, Buffer.from('\n')]));
    assert.throws(() => loadHistoricalPersonEvidence(directory), pattern);
    writeFileSync(path, bytes);
  };
  const reference = retained.review.referenceDocuments[0];
  corruptThenRestore(retained.review.inputs[reference.inputKey].path, /PERSON_EVIDENCE_BYTES_DRIFT/);
  corruptThenRestore(reference.path, /CURRENT_PDF_BYTES_DRIFT/);
  corruptThenRestore(base + retained.identity.rows[0].documentEvidence.filename, /HISTORICAL_PDF_BYTES_DRIFT/);
  const manifestPath = resolve(directory, reviewPath), manifestBytes = readFileSync(manifestPath);
  for (const [key, value] of Object.entries({rows: [], document: 'unreviewed.pdf', status: 'APPROVED'})) {
    const changed = JSON.parse(manifestBytes);
    changed.referenceDocuments[0][key] = value;
    writeFileSync(manifestPath, JSON.stringify(changed));
    assert.throws(() => loadHistoricalPersonEvidence(directory), /DOCUMENT_METADATA_OVERRIDE_FORBIDDEN/);
  }
  writeFileSync(manifestPath, manifestBytes);
  const outside = JSON.parse(manifestBytes);
  outside.inputs.identity.path = resolve(root, 'package.json');
  writeFileSync(manifestPath, JSON.stringify(outside));
  assert.throws(() => loadHistoricalPersonEvidence(directory), /RELATIVE_EVIDENCE_PATH_REQUIRED/);
  outside.inputs.identity.path = relative(directory, resolve(root, 'package.json'));
  writeFileSync(manifestPath, JSON.stringify(outside));
  assert.throws(() => loadHistoricalPersonEvidence(directory), /EVIDENCE_OUTSIDE_WORKSPACE/);
  writeFileSync(manifestPath, manifestBytes);
  assert.deepEqual(build(loadHistoricalPersonEvidence(directory)), build(retained));
});
