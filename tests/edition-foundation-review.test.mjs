import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {loadEditionFoundationReview, reviewEditionFoundation} from '../scripts/review-edition-foundation.mjs';

const root = new URL('../', import.meta.url);
const base = new URL('data-staging/thai-league-2/2025-26/', root);
const identityPath = fileURLToPath(new URL('edition-208-identity-dry-run-batch02.json', base));
const snapshotPath = fileURLToPath(new URL('edition-208-canonical-observation-20261010.json', base));
const input = () => ({identity: JSON.parse(readFileSync(identityPath, 'utf8')),
  snapshot: JSON.parse(readFileSync(snapshotPath, 'utf8'))});
const review = ({identity, snapshot}) => reviewEditionFoundation(identity, snapshot);
const reject = (change, pattern) => {
  const data = input();
  change(data);
  assert.throws(() => review(data), pattern);
};

test('real complete observation identifies foundation gaps without allocating any mapping', () => {
  const data = input(), result = review(data);
  assert.equal(result.status, 'CANONICAL_FOUNDATION_GAP_REVIEW_NOT_APPROVAL');
  assert.equal(result.canImport, false);
  assert.equal(result.writesPerformed, 0);
  assert.deepEqual(result.sourceScope, {tournamentId: 208, season: '2025/26',
    providerMatchIds: [37039, 37038, 37037]});
  assert.deepEqual(result.summary, {matches: 3, selections: 132, clubs: 6,
    selectionsWithPersonCandidates: 5, selectionsWithoutPersonCandidates: 127,
    approvedPlayerLinks: 0, approvedClubLinks: 0, approvedEditionLinks: 0, approvedEventLinks: 0, importRows: 0});
  assert.equal(result.databaseObservation.personInventoryCount, 75);
  assert.equal(result.databaseObservation.clubInventoryCount, 103);
  assert.equal(result.databaseObservation.fingerprint, fingerprint(data.snapshot.observation));
  assert.deepEqual(result.foundation.seasonRecords, []);
  assert.deepEqual(result.foundation.editionCandidates, []);
  assert.equal(result.foundation.seasonGap, 'NOT_PRESENT_IN_OBSERVED_DATABASE');
  assert.equal(result.foundation.editionGap, 'NO_EDITION_CANDIDATE_IN_OBSERVED_DATABASE');
  assert.deepEqual(result.foundation.competitionCandidates.map(c => c.id), ['CMP_ENG008_001']);
  assert.ok(result.matches.every(m => m.providerEventCandidates.length === 0 &&
    m.canonicalEventId === null && m.status === 'REVIEW_REQUIRED'));
});

test('three exact club-name matches remain hints and three unmatched names do not imply missing clubs', () => {
  const result = review(input());
  assert.deepEqual(result.clubs.map(c => [c.providerClubId, c.exactNameCandidates.map(m => m.id)]), [
    [27, []], [116, []], [119, ['CLB_ENG008_009']], [126, ['CLB_ENG008_007']],
    [127, ['CLB_ENG008_015']], [196, []],
  ]);
  assert.ok(result.clubs.every(c => c.canonicalClubId === null && c.status === 'REVIEW_REQUIRED' &&
    c.storedProviderAliases.length === 0));
  assert.equal(result.summary.approvedClubLinks, 0);
});

test('real person candidates retain four name-and-DOB hints plus one DOB-only hint without approval', () => {
  const result = review(input());
  const candidates = result.personCandidates.flatMap(r => r.candidates);
  assert.equal(candidates.filter(c => c.sameName && c.sameBirthDate).length, 4);
  const patcharapol = result.personCandidates.find(r => r.reportedName === 'PATCHARAPOL INTANEE');
  assert.equal(patcharapol.dateOfBirth, '1998-10-12');
  assert.equal(patcharapol.candidates.length, 1);
  assert.equal(patcharapol.candidates[0].playerId, 'PLY_000013');
  assert.equal(patcharapol.candidates[0].sameName, false);
  assert.equal(patcharapol.candidates[0].sameBirthDate, true);
  assert.ok(result.personCandidates.every(r => r.canonicalPlayerId === null && r.crossSeasonIdentityApproved === false));
  assert.ok(candidates.every(c => c.sourceIdentityScopeChecked === true &&
    c.storedSourceIdentities.length === 0 && c.storedAliases.length === 0));
});

test('review is deterministic and never mutates either retained input', () => {
  const data = input(), before = structuredClone(data);
  assert.deepEqual(review(data), review(data));
  assert.deepEqual(data, before);
});

test('UTC observation time is compared with its Bangkok calendar date across midnight', () => {
  const data = input();
  assert.equal(data.snapshot.observation.observedAt, '2026-10-09T20:34:30Z');
  assert.equal(review(data).databaseObservation.observedOn, '2026-10-10');
  data.snapshot.observation.observedAt = '2026-10-09T17:00:00Z';
  assert.equal(review(data).databaseObservation.observedOn, '2026-10-10');
  data.snapshot.observation.observedAt = '2026-10-09T16:59:59Z';
  assert.throws(() => review(data), /OBSERVATION_TRANSACTION_OR_DATE_INVALID/);
  data.snapshot.observedOn = '2026-10-09';
  assert.equal(review(data).databaseObservation.observedOn, '2026-10-09');
});

test('wrong project, write-capable observation, timezone and invalid dates are rejected', () => {
  for (const change of [
    s => { s.projectId = 'other-project'; }, s => { s.canImport = true; },
    s => { s.writesPerformed = 1; }, s => { s.observedTimezone = 'UTC'; },
    s => { s.observedOn = '2026-02-30'; },
  ]) reject(({snapshot}) => change(snapshot), /READ_ONLY_OBSERVATION_REQUIRED/);
  for (const change of [
    db => { db.transactionReadOnly = 'off'; }, db => { db.transactionIsolation = 'read committed'; },
    db => { db.observedAt = 'invalid'; }, db => { db.observedAt = '2026-10-10'; },
  ]) reject(({snapshot}) => change(snapshot.observation), /OBSERVATION_TRANSACTION_OR_DATE_INVALID/);
});

test('absence conclusions require every declared complete collection', () => {
  for (const key of input().snapshot.scope.completeTables) {
    reject(({snapshot}) => { snapshot.scope.completeTables = snapshot.scope.completeTables.filter(k => k !== key); },
      /INCOMPLETE_REFERENCE_SCOPE/);
    reject(({snapshot}) => { delete snapshot.observation[key]; }, /INVALID_REFERENCE_ROWS/);
  }
  for (const key of ['providerClubAliases', 'candidateSourceIdentities', 'candidateAliases']) {
    reject(({snapshot}) => { delete snapshot.observation[key]; }, /MISSING_REFERENCE_COLLECTION/);
  }
});

test('duplicate IDs in every complete reference collection are rejected', () => {
  for (const key of input().snapshot.scope.completeTables) {
    reject(({snapshot}) => { snapshot.observation[key].push(structuredClone(snapshot.observation[key][0])); },
      /INVALID_REFERENCE_ROWS/);
  }
});

test('foreign source editions, approved identities and duplicate provider matches are rejected', () => {
  reject(({identity}) => { identity.canImport = true; }, /IDENTITY_REVIEW_REQUIRED/);
  reject(({identity}) => { identity.canonicalBindings.push({canonicalPlayerId: 'PLY_000018'}); }, /IDENTITY_REVIEW_REQUIRED/);
  for (const change of [
    m => { m.season = '2026/27'; }, m => { m.tournamentId = 226; },
    m => { m.canonicalEditionId = 'CPS_ENG008_001'; }, m => { m.canonicalEventId = 'EVT_EXISTING'; },
  ]) reject(({identity}) => change(identity.matches[0]), /EDITION_REVIEW_SCOPE_INVALID/);
  reject(({identity}) => { identity.matches.push(structuredClone(identity.matches[0])); }, /EDITION_REVIEW_SCOPE_INVALID/);
});

test('a report reference cannot silently name another edition or printed match number', () => {
  for (const sourceReference of ['["thaileague","2026/27",226,304]', '["thaileague","2025/26",208,999]']) {
    reject(({identity}) => {
      const m = identity.matches[0];
      m.sourceReference = sourceReference;
      for (const r of identity.rows.filter(r => r.providerMatchId === m.providerMatchId)) {
        r.sourceReference = sourceReference;
        r.matchLocalReference = JSON.stringify([sourceReference, r.side, r.shirtNumber]);
      }
    }, /EDITION_REVIEW_SCOPE_INVALID|SELECTION_REVIEW_SCOPE_INVALID/);
  }
});

test('selection count, provider relationship and exact match-local identity must agree', () => {
  for (const change of [
    i => { i.summary.selections++; }, i => { i.matches[0].selectionCount--; },
    i => { i.rows[0].providerMatchId = 37655; }, i => { i.rows[0].sourceReference = 'other'; },
    i => { i.rows[0].canonicalPlayerId = 'PLY_000018'; }, i => { i.rows[0].canImport = true; },
    i => { i.rows[0].matchLocalReference = i.rows[1].matchLocalReference; },
    i => { i.rows[0].side = 'away'; }, i => { i.rows[0].shirtNumber = 999; },
  ]) reject(({identity}) => change(identity), /SELECTION_REVIEW_SCOPE_INVALID/);
});

test('synthetic null DOB does not create a null-date collision or an identity binding', () => {
  const data = input();
  const row = data.identity.rows.find(r => r.name === 'THEERAPAT KAEWPHUNG');
  row.dateOfBirth = null;
  const nameOnly = review(data).personCandidates.find(r => r.reportedName === row.name);
  assert.equal(nameOnly.candidates.length, 1);
  assert.equal(nameOnly.candidates[0].sameName, true);
  assert.equal(nameOnly.candidates[0].sameBirthDate, false);
  assert.equal(nameOnly.canonicalPlayerId, null);
  row.name = 'SYNTHETIC PERSON WITHOUT A MATCH';
  assert.equal(review(data).personCandidates.some(r => r.reportedName === row.name), false);
});

test('synthetic matching provider event in another edition remains a candidate, never an approved link', () => {
  const data = input(), event = {...data.snapshot.observation.events[0], id: 'EVT_SYNTHETIC_OTHER_EDITION',
    provider_event_key: '37039'};
  assert.equal(event.edition_id, 'CPS_ENG008_001');
  data.snapshot.observation.events.push(event);
  const result = review(data), match = result.matches.find(m => m.providerMatchId === 37039);
  assert.deepEqual(match.providerEventCandidates, [event]);
  assert.equal(match.canonicalEventId, null);
  assert.equal(match.status, 'REVIEW_REQUIRED');
  assert.equal(result.summary.approvedEventLinks, 0);
  data.snapshot.observation.events.at(-1).provider_namespace = 'another-provider';
  assert.deepEqual(review(data).matches[0].providerEventCandidates, []);
});

test('synthetic season and edition labels provide candidates without approving a source mapping', () => {
  const data = input(), db = data.snapshot.observation;
  db.footballSeasons.push({id: 'FSE_SYNTHETIC_2025_26', label: '2025/26', start_year: 2025, end_year: 2026});
  db.competitionSeasons.push({id: 'CPS_SYNTHETIC_2025_26', season_id: null, competition_id: 'CMP_ENG008_001'});
  db.editionDetails.push({edition_id: 'CPS_SYNTHETIC_2025_26', competition_id: 'CMP_ENG008_001',
    football_season_id: 'FSE_SYNTHETIC_2025_26'});
  const result = review(data);
  assert.equal(result.foundation.seasonRecords.length, 1);
  assert.equal(result.foundation.editionCandidates.length, 1);
  assert.equal(result.foundation.seasonGap, 'SOURCE_MAPPING_REVIEW_REQUIRED');
  assert.equal(result.foundation.editionGap, 'SOURCE_MAPPING_REVIEW_REQUIRED');
  assert.equal(result.summary.approvedEditionLinks, 0);
});

test('filtered source-identity scope marks unchecked candidates without claiming absence', () => {
  const data = input();
  data.snapshot.scope.candidatePlayerIds = data.snapshot.scope.candidatePlayerIds.filter(id => id !== 'PLY_000018');
  const result = review(data), theerapat = result.personCandidates.find(r => r.reportedName === 'THEERAPAT KAEWPHUNG');
  assert.equal(theerapat.candidates[0].sourceIdentityScopeChecked, false);
  assert.deepEqual(theerapat.candidates[0].storedSourceIdentities, []);
  assert.equal(theerapat.canonicalPlayerId, null);
  assert.match(result.limitations.join(' '), /empty out-of-scope lookups are not absence evidence/);
});

test('malformed, duplicate and nonexistent filtered person scopes are rejected', () => {
  for (const candidatePlayerIds of ['PLY_000018', ['PLY_000018', 'PLY_000018'], ['PLY_999999']]) {
    reject(({snapshot}) => { snapshot.scope.candidatePlayerIds = candidatePlayerIds; }, /SCOPE|REFERENCE/);
  }
});

test('synthetic stored person identity stays evidence, and out-of-scope rows are rejected', () => {
  const data = input();
  const row = {source_id: 'SRC_SYNTHETIC', source_player_id: 'synthetic-provider-person', player_id: 'PLY_000018'};
  data.snapshot.observation.candidateSourceIdentities.push(row);
  const result = review(data), person = result.personCandidates.find(r => r.reportedName === 'THEERAPAT KAEWPHUNG');
  assert.deepEqual(person.candidates[0].storedSourceIdentities, [row]);
  assert.equal(person.crossSeasonIdentityApproved, false);
  assert.equal(person.canonicalPlayerId, null);
  data.snapshot.scope.candidatePlayerIds = data.snapshot.scope.candidatePlayerIds.filter(id => id !== row.player_id);
  assert.throws(() => review(data), /SCOPE|REFERENCE/);
});

test('loader requires explicit paths and records the exact input byte hashes', () => {
  assert.throws(() => loadEditionFoundationReview('', snapshotPath), /EXPLICIT_INPUT_PATHS_REQUIRED/);
  assert.throws(() => loadEditionFoundationReview(identityPath, undefined), /EXPLICIT_INPUT_PATHS_REQUIRED/);
  const result = loadEditionFoundationReview(identityPath, snapshotPath);
  const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex');
  assert.deepEqual(result.inputSha256, {identity: sha(identityPath), canonicalObservation: sha(snapshotPath)});
  const {inputSha256, ...body} = result;
  assert.ok(inputSha256.identity);
  assert.deepEqual(body, review(input()));
});

test('retained gap report exactly reproduces from the bound observation and screening packet', () => {
  const stored = JSON.parse(readFileSync(new URL('edition-208-foundation-gap-review-20261010.json', base), 'utf8'));
  assert.deepEqual(loadEditionFoundationReview(identityPath, snapshotPath), stored);
  const priorPeople = JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/next-player-inventory-observation.json', root), 'utf8'));
  assert.equal(fingerprint(input().snapshot.observation.people), priorPeople.fingerprint);
});

test('captured query matches the retained read-only SQL and declares only its actual selected scopes', () => {
  const {snapshot} = input();
  const sql = readFileSync(new URL('validation/pipe03-edition208-canonical-inventory.sql', root), 'utf8');
  const normalize = value => value.replaceAll('\r\n', '\n').trim();
  assert.equal(normalize(snapshot.executedQuery), normalize(sql));
  assert.match(sql, /BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;/);
  assert.match(sql, /SET LOCAL statement_timeout = '10s';/);
  assert.match(sql.trim(), /ROLLBACK;$/);
  assert.doesNotMatch(sql, /\b(?:INSERT|UPDATE|DELETE|TRUNCATE|COMMIT|ALTER|DROP|GRANT|REVOKE)\b/i);
  assert.equal(snapshot.transport, 'supabase.execute_sql');
  assert.deepEqual(snapshot.scope.candidatePlayerIds, ['PLY_000013','PLY_000018','PLY_000035','PLY_000041','PLY_000046']);
  for (const id of snapshot.scope.candidatePlayerIds) assert.ok(sql.includes("'" + id + "'"));
});

test('offline CLI accepts exactly two explicit file paths and does not infer defaults', () => {
  const script = fileURLToPath(new URL('scripts/review-edition-foundation.mjs', root));
  const run = args => spawnSync(process.execPath, [script, ...args], {encoding: 'utf8', timeout: 10000,
    windowsHide: true, shell: false, cwd: fileURLToPath(root)});
  for (const args of [[], [identityPath], [identityPath, snapshotPath, '--extra']]) {
    const result = run(args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /USAGE_IDENTITY_PACKET_CANONICAL_OBSERVATION/);
    assert.equal(result.stdout, '');
  }
  const result = run([identityPath, snapshotPath]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), loadEditionFoundationReview(identityPath, snapshotPath));
});
