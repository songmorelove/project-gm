// Offline comparison only. This cannot allocate identities, approve mappings or publish.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {fingerprint} from '../application/ingestion.mjs';
import {reviewPlayerObservations} from '../application/player-identity-review.mjs';

const check = (value, code) => { if (!value) throw Error(code); };
const norm = value => String(value ?? '').normalize('NFKC').trim().toUpperCase();
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const rows = (value, key) => {
  check(Array.isArray(value) && value.every(r => r && typeof r[key] === 'string' && r[key].length) &&
    new Set(value.map(r => r[key])).size === value.length, 'INVALID_REFERENCE_ROWS_' + key);
};

export function reviewEditionFoundation(identity, snapshot) {
  check(identity?.status === 'EXTRACTION_IDENTITY_REVIEW_NOT_APPROVAL' && identity.canImport === false &&
    identity.writesPerformed === 0 && identity.canonicalBindings?.length === 0 &&
    Array.isArray(identity.matches) && identity.matches.length > 0 && Array.isArray(identity.rows),
    'IDENTITY_REVIEW_REQUIRED');
  check(snapshot?.schemaVersion === 1 && snapshot.status === 'READ_ONLY_CANONICAL_FOUNDATION_OBSERVATION' &&
    snapshot.projectId === 'fkfzuvuiqlvioamcnyqe' && snapshot.canImport === false && snapshot.writesPerformed === 0 &&
    snapshot.observedTimezone === 'Asia/Bangkok' && date(snapshot.observedOn), 'READ_ONLY_OBSERVATION_REQUIRED');
  const db = snapshot.observation;
  check(db?.transactionReadOnly === 'on' && db.transactionIsolation === 'repeatable read' &&
    typeof db.observedAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(db.observedAt) &&
    Number.isFinite(Date.parse(db.observedAt)) && new Date(db.observedAt).toISOString().replace('.000Z','Z') === db.observedAt &&
    new Date(Date.parse(db.observedAt) + 7 * 60 * 60 * 1000).toISOString().slice(0,10) === snapshot.observedOn,
    'OBSERVATION_TRANSACTION_OR_DATE_INVALID');
  const complete = ['competitions','footballSeasons','competitionSeasons','editionDetails','clubs','events','people'];
  check(complete.every(k => snapshot.scope?.completeTables?.includes(k)), 'INCOMPLETE_REFERENCE_SCOPE');
  for (const key of complete) rows(db[key], key === 'editionDetails' ? 'edition_id' : 'id');
  for (const key of ['providerClubAliases','candidateSourceIdentities','candidateAliases'])
    check(Array.isArray(db[key]), 'MISSING_REFERENCE_COLLECTION');
  check(db.people.every(p => /^PLY_\d{6}$/.test(p.id) && typeof p.name === 'string' && p.name.trim() &&
    (p.full_name === null || typeof p.full_name === 'string') &&
    (p.date_of_birth === null || date(p.date_of_birth))), 'INVALID_PERSON_INVENTORY');
  const selectedPeople = snapshot.scope.candidatePlayerIds;
  check(Array.isArray(selectedPeople) && new Set(selectedPeople).size === selectedPeople.length &&
    selectedPeople.every(id => db.people.some(p => p.id === id)) &&
    db.candidateSourceIdentities.every(i => selectedPeople.includes(i.player_id) &&
      typeof i.source_id === 'string' && i.source_id && typeof i.source_player_id === 'string' && i.source_player_id) &&
    db.candidateAliases.every(a => selectedPeople.includes(a.player_id) && typeof a.alias === 'string' && a.alias),
    'INVALID_FILTERED_PERSON_SCOPE');
  check(db.editionDetails.every(e => db.footballSeasons.some(s => s.id === e.football_season_id) &&
    db.competitionSeasons.some(s => s.id === e.edition_id && s.competition_id === e.competition_id) &&
    db.competitions.some(c => c.id === e.competition_id)) &&
    db.events.every(e => db.editionDetails.some(d => d.edition_id === e.edition_id) &&
      e.home_club_id !== e.away_club_id && [e.home_club_id,e.away_club_id].every(id => db.clubs.some(c => c.id === id))),
    'REFERENCE_RELATIONSHIP_INVALID');
  const {season,tournamentId} = identity.matches[0];
  check(season === '2025/26' && tournamentId === 208 &&
    identity.matches.every(m => m.season === season && m.tournamentId === tournamentId &&
      m.canonicalEditionId === null && m.canonicalEventId === null && Number.isSafeInteger(m.providerMatchId) &&
      m.providerMatchId > 0 && Number.isSafeInteger(m.sourceMatchNumber) && m.sourceMatchNumber > 0 &&
      m.sourceReference === JSON.stringify(['thaileague',season,tournamentId,m.sourceMatchNumber])) &&
    new Set(identity.matches.map(m => m.providerMatchId)).size === identity.matches.length,
    'EDITION_REVIEW_SCOPE_INVALID');
  check(identity.rows.length === identity.summary.selections &&
    new Set(identity.rows.map(r => r.matchLocalReference)).size === identity.rows.length &&
    identity.rows.every(r => r.canonicalPlayerId === null && r.canImport === false &&
      ['home','away'].includes(r.side) && Number.isSafeInteger(r.shirtNumber) && r.shirtNumber > 0 &&
      typeof r.name === 'string' && r.name.trim() && (r.dateOfBirth === null || date(r.dateOfBirth)) &&
      r.matchLocalReference === JSON.stringify([r.sourceReference,r.side,r.shirtNumber]) &&
      identity.matches.some(m => m.providerMatchId === r.providerMatchId && m.sourceReference === r.sourceReference)) &&
    identity.matches.every(m => identity.rows.filter(r => r.providerMatchId === m.providerMatchId).length === m.selectionCount),
    'SELECTION_REVIEW_SCOPE_INVALID');
  const seasonRecords = db.footballSeasons.filter(s => s.label === season);
  // Exact names/season labels are hints only; no record becomes an approved source mapping.
  const competitionCandidates = db.competitions.filter(c => norm(c.name) === 'THAI LEAGUE 2');
  const editionCandidates = db.editionDetails.filter(e => seasonRecords.some(s => s.id === e.football_season_id) &&
    competitionCandidates.some(c => c.id === e.competition_id));
  const clubMap = new Map();
  for (const match of identity.matches) for (const side of ['home','away']) {
    const c = match.clubs[side];
    check(c && Number.isSafeInteger(c.providerClubId) && c.providerClubId > 0 && c.canonicalClubId === null &&
      typeof c.providerName === 'string' && c.providerName.trim(), 'PROVIDER_CLUB_REVIEW_INVALID');
    const previous = clubMap.get(c.providerClubId);
    check(!previous || previous.providerName === c.providerName, 'PROVIDER_CLUB_LABEL_CONFLICT');
    clubMap.set(c.providerClubId, {providerClubId:c.providerClubId, providerName:c.providerName,
      exactNameCandidates:db.clubs.filter(x => norm(x.name) === norm(c.providerName)).map(x => ({id:x.id,name:x.name})),
      storedProviderAliases:db.providerClubAliases.filter(a => a.provider_namespace === 'thaileague' &&
        a.source_entity_id === String(c.providerClubId)),
      canonicalClubId:null, status:'REVIEW_REQUIRED'});
  }
  const personCandidates = [];
  for (const match of identity.matches) {
    const original = identity.rows.filter(r => r.providerMatchId === match.providerMatchId);
    const screened = reviewPlayerObservations({rows:original.map(r =>
      [r.side,r.shirtNumber,r.name,r.dateOfBirth,r.page])}, db.people);
    for (let i = 0; i < screened.length; i++) {
      const r = screened[i];
      if (!r.candidates.length) continue;
      personCandidates.push({providerMatchId:match.providerMatchId,matchLocalReference:original[i].matchLocalReference,
        side:r.side,shirtNumber:r.shirtNumber,reportedName:r.name,dateOfBirth:r.dateOfBirth,
        candidates:r.candidates.map(c => ({...c,
          referenceRecordFingerprint:fingerprint(db.people.find(p => p.id === c.playerId)),
          storedSourceIdentities:db.candidateSourceIdentities.filter(x => x.player_id === c.playerId),
          storedAliases:db.candidateAliases.filter(x => x.player_id === c.playerId),
          sourceIdentityScopeChecked:snapshot.scope.candidatePlayerIds.includes(c.playerId)})),
        canonicalPlayerId:null,crossSeasonIdentityApproved:false});
    }
  }
  const matches = identity.matches.map(m => ({
    providerMatchId:m.providerMatchId,sourceReference:m.sourceReference,
    providerEventCandidates:db.events.filter(e => e.provider_namespace === 'thaileague' &&
      e.provider_event_key === String(m.providerMatchId)),
    canonicalEventId:null,status:'REVIEW_REQUIRED',
  }));
  return {schemaVersion:1,status:'CANONICAL_FOUNDATION_GAP_REVIEW_NOT_APPROVAL',canImport:false,writesPerformed:0,
    sourceScope:{tournamentId,season,providerMatchIds:matches.map(m => m.providerMatchId)},
    databaseObservation:{projectId:snapshot.projectId,observedAt:db.observedAt,observedOn:snapshot.observedOn,
      fingerprint:fingerprint(db),personInventoryCount:db.people.length,clubInventoryCount:db.clubs.length},
    foundation:{seasonRecords,competitionCandidates,editionCandidates,
      seasonGap:seasonRecords.length === 0 ? 'NOT_PRESENT_IN_OBSERVED_DATABASE' : 'SOURCE_MAPPING_REVIEW_REQUIRED',
      editionGap:editionCandidates.length === 0 ? 'NO_EDITION_CANDIDATE_IN_OBSERVED_DATABASE' : 'SOURCE_MAPPING_REVIEW_REQUIRED'},
    clubs:[...clubMap.values()].sort((a,b) => a.providerClubId-b.providerClubId),matches,personCandidates,
    summary:{matches:matches.length,selections:identity.rows.length,clubs:clubMap.size,
      selectionsWithPersonCandidates:personCandidates.length,
      selectionsWithoutPersonCandidates:identity.rows.length-personCandidates.length,
      approvedPlayerLinks:0,approvedClubLinks:0,approvedEditionLinks:0,approvedEventLinks:0,importRows:0},
    limitations:['Freshness applies only at the recorded database observation time.',
      'Name/season-label and stored provider matches remain review candidates, not approved crosswalks.',
      'No historical membership or cross-season identity is inferred from current canonical records.',
      'Filtered source identities/aliases cover only the declared candidate IDs; empty out-of-scope lookups are not absence evidence.',
      'No canonical IDs, source bindings, imports, grants or publication are created.']};
}

export function loadEditionFoundationReview(identityPath, observationPath) {
  const input = [identityPath,observationPath].map(p => {
    check(typeof p === 'string' && p.trim(), 'EXPLICIT_INPUT_PATHS_REQUIRED');
    const bytes=readFileSync(resolve(p));
    return {value:JSON.parse(bytes.toString('utf8')),sha256:createHash('sha256').update(bytes).digest('hex')};
  });
  return {...reviewEditionFoundation(input[0].value,input[1].value),
    inputSha256:{identity:input[0].sha256,canonicalObservation:input[1].sha256}};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    check(process.argv.length === 4, 'USAGE_IDENTITY_PACKET_CANONICAL_OBSERVATION');
    console.log(JSON.stringify(loadEditionFoundationReview(process.argv[2],process.argv[3]),null,2));
  } catch (error) { console.error(error.message); process.exitCode=1; }
}

