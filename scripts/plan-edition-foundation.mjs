// Pure, bounded row proposal. No SQL, IO, identity inference or commit authority.
const check = (value, code) => { if (!value) throw Error(code); };
const text = value => typeof value === 'string' && value.trim().length > 0;
const positive = value => Number.isSafeInteger(value) && value > 0;
const norm = value => value.normalize('NFC').trim().toLowerCase();
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
const instant = value => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|\+00:00)$/.test(value) &&
  date(value.slice(0,10)) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,19) === value.slice(0,19);
const fields = {
  sourceRecords:['source_records','id','id source_name source_url data_category retrieved_at'],
  evidence:['foundation_evidence','id','id source_record_id source_entity_id reference retrieved_at verified_at category verification'],
  countries:['countries','id','id name evidence_id'],
  competitions:['competitions','id','id name source_record_id'],
  competitionDetails:['competition_details','competition_id','competition_id country_id tier evidence_id'],
  footballSeasons:['football_seasons','id','id label start_year end_year evidence_id'],
  competitionSeasons:['competition_seasons','id','id competition_id season_id source_record_id'],
  editionDetails:['competition_edition_details','edition_id','edition_id competition_id football_season_id sponsored_name expected_participants unresolved_count evidence_id'],
  clubs:['clubs','id','id name source_record_id'],
  clubDetails:['club_details','club_id','club_id country_id official_name short_name evidence_id'],
  clubAliases:['club_aliases','id','id club_id name locale provider_namespace source_entity_id evidence_id'],
  participants:['competition_participants','competition_season_id club_id','competition_season_id club_id ordinal data_status source_record_id'],
  participantEvidence:['participant_evidence','edition_id club_id','edition_id club_id evidence_id'],
};
const key = (row, columns) => JSON.stringify(columns.split(' ').map(c => row[c]));
const image = row => JSON.stringify(Object.fromEntries(Object.keys(row).sort().map(k =>
  [k, /^(retrieved_at|verified_at)$/.test(k) && row[k] !== null ? new Date(row[k]).toISOString() : row[k]])));
const empty = () => Object.fromEntries(Object.keys(fields).map(k => [k,[]]));
const unique = (rows, columns) => new Set(rows.map(r => key(r,columns))).size === rows.length;
const uniqueKeys = {sourceRecords:['source_name source_url data_category'],competitions:['name'],
  editionDetails:['competition_id football_season_id'],clubs:['name'],clubAliases:['club_id locale name'],
  participants:['competition_season_id ordinal']};
const sourceUrl = (value, path, query) => {
  let u; try { u = new URL(value); } catch { return false; }
  return u.origin === 'https://competition.tl.prod.c0d1um.io' && u.pathname === '/thaileague/api/'+path+'/' &&
    !u.username && !u.password && !u.hash && [...u.searchParams].length === Object.keys(query).length &&
    Object.entries(query).every(([k,v]) => u.searchParams.get(k) === v);
};

function validateSnapshot(snapshot) {
  check(snapshot?.schemaVersion === 1 && snapshot.status === 'READ_ONLY_FOUNDATION_PROPOSAL_OBSERVATION' &&
    snapshot.projectId === 'fkfzuvuiqlvioamcnyqe' && snapshot.canImport === false && snapshot.writesPerformed === 0 &&
    snapshot.observedTimezone === 'Asia/Bangkok' && date(snapshot.observedOn),
    'READ_ONLY_FOUNDATION_OBSERVATION_REQUIRED');
  const db = snapshot.observation;
  check(db?.readOnly === 'on' && db.isolation === 'repeatable read' && instant(db.observedAt) &&
    new Date(Date.parse(db.observedAt)+7*60*60*1000).toISOString().slice(0,10) === snapshot.observedOn,
    'INVALID_OBSERVATION_TRANSACTION');
  for (const [table,[sql,pk,columns]] of Object.entries(fields)) {
    check(snapshot.scope?.completeTables?.[table] === 'project_gm_'+sql, 'INCOMPLETE_REFERENCE_SCOPE_'+table);
    check(Array.isArray(db[table]) && db[table].every(r => r && !Array.isArray(r) &&
      Object.keys(r).sort().join(' ') === columns.split(' ').sort().join(' ') && pk.split(' ').every(k => text(r[k]))) &&
      unique(db[table],pk), 'INVALID_OR_DUPLICATE_REFERENCE_ROWS_'+table);
    for (const r of db[table]) for (const [k,v] of Object.entries(r)) {
      if (['retrieved_at','verified_at'].includes(k)) check((k === 'verified_at' && v === null) || instant(v), 'INVALID_REFERENCE_TIMESTAMP');
      else if (['tier','start_year','end_year','ordinal','expected_participants','unresolved_count'].includes(k))
        check(v === null || (Number.isSafeInteger(v) && v >= 0), 'INVALID_REFERENCE_NUMBER');
      else check(v === null || text(v), 'INVALID_REFERENCE_VALUE');
    }
    check((uniqueKeys[table] ?? []).every(k => unique(db[table],k)), 'DUPLICATE_REFERENCE_UNIQUE_KEY_'+table);
  }
  const has = (table,id,column='id') => db[table].some(r => r[column] === id);
  for (const [table,rows] of Object.entries(db)) if (Array.isArray(rows)) for (const r of rows) {
    check(!r.evidence_id || has('evidence',r.evidence_id), 'ORPHAN_REFERENCE_EVIDENCE');
    check(!r.source_record_id || has('sourceRecords',r.source_record_id), 'ORPHAN_REFERENCE_SOURCE');
    check(!r.club_id || has('clubs',r.club_id), 'ORPHAN_REFERENCE_CLUB');
    check(!r.country_id || has('countries',r.country_id), 'ORPHAN_REFERENCE_COUNTRY');
    check(!r.competition_id || has('competitions',r.competition_id), 'ORPHAN_REFERENCE_COMPETITION');
    if (table === 'editionDetails') check(has('footballSeasons',r.football_season_id) && db.competitionSeasons.some(e =>
      e.id === r.edition_id && e.competition_id === r.competition_id), 'INVALID_REFERENCE_EDITION');
    if (table === 'participants') check(has('competitionSeasons',r.competition_season_id), 'ORPHAN_REFERENCE_EDITION');
    if (table === 'participantEvidence') check(has('editionDetails',r.edition_id,'edition_id') && db.participants.some(p =>
      p.competition_season_id === r.edition_id && p.club_id === r.club_id), 'ORPHAN_REFERENCE_PARTICIPANT');
  }
  check(db.clubAliases.every(a => (a.provider_namespace === null) === (a.source_entity_id === null)) &&
    unique(db.clubAliases.filter(a => a.provider_namespace !== null),'provider_namespace source_entity_id'), 'INVALID_PROVIDER_ALIAS');
  check(db.footballSeasons.every(s => Number.isSafeInteger(s.start_year) && Number.isSafeInteger(s.end_year) &&
    s.start_year <= s.end_year) && db.participants.every(p => positive(p.ordinal) && ['Verified','Public','Unknown'].includes(p.data_status)),
    'INVALID_REFERENCE_SEASON_OR_PARTICIPANT');
  check(db.evidence.every(e => ['PublicFact','VerifiedFact'].includes(e.category) &&
    ['Verified','Unverified','Conflict'].includes(e.verification) &&
    (e.category !== 'VerifiedFact' || (e.verification === 'Verified' && e.verified_at !== null))), 'INVALID_REFERENCE_EVIDENCE');
  return db;
}

export function planEditionFoundation(review, snapshot, provider) {
  const db = validateSnapshot(snapshot);
  check(review?.schemaVersion === 1 && review.status === 'REVIEWED_FOUNDATION_PROPOSAL_NOT_COMMIT_APPROVAL' &&
    review.reviewId === 'PIPE03_E208_FOUNDATION_20261010' && instant(review.reviewedAt) &&
    review.canImport === false && review.writesPerformed === 0 && review.crossSeasonRenameApproved === false &&
    review.globalProviderAliasesApproved === false && review.scope?.season === '2025/26' && review.scope.tournamentId === 208 &&
    review.scope.competitionId === 'CMP_ENG008_001' && review.scope.countryId === 'CTY_TH' &&
    review.proposedIds?.footballSeason === 'FSE_PIPE03_2025_26' && review.proposedIds.edition === 'CPS_PIPE03_T2_2025_26',
    'INVALID_FOUNDATION_REVIEW_SCOPE');
  check(Date.parse(db.observedAt) <= Date.parse(review.reviewedAt), 'OBSERVATION_AFTER_REVIEW');
  check(review.baselineCounts && Object.keys(review.baselineCounts).sort().join(' ') === Object.keys(fields).sort().join(' ') &&
    Object.keys(fields).every(k => Number.isSafeInteger(review.baselineCounts[k]) && review.baselineCounts[k] >= 0 &&
      db[k].length >= review.baselineCounts[k]), 'INCOMPLETE_REVIEWED_BASELINE');
  const t = provider?.tournament;
  check(provider?.schemaVersion === 1 && provider.status === 'SELECTED_PUBLIC_FOUNDATION_OBSERVATION' &&
    provider.canImport === false && provider.writesPerformed === 0 && provider.seasonLabel === '2025/26' &&
    provider.seasonDisplay === '2025/2026' && provider.seasonId === 32 && t?.id === 208 && t.season === 32 &&
    t.tier === 2 && t.max_team === 18 && t.tournament_type_name_en === 'League' && text(t.name) && text(t.name_en) &&
    ['season_start_date','season_end_date','start_date','end_date'].every(k => date(t[k])) &&
    t.season_start_date.slice(0,4) === '2025' && t.season_end_date.slice(0,4) === '2026' &&
    t.season_start_date <= t.start_date && t.start_date <= t.end_date && t.end_date <= t.season_end_date,
    'INVALID_PROVIDER_EDITION');
  check(sourceUrl(provider.participantSource?.url,'tournament-team-dropdown-public',{tournament:'208'}) &&
    sourceUrl(provider.editionSource?.url,'tournament-public',{show_in_public_website:'true',season_id:'32'}) &&
    [provider.participantSource,provider.editionSource].every(s => instant(s.observedAt) &&
      Date.parse(s.observedAt) <= Date.parse(review.reviewedAt)), 'INVALID_PROVIDER_SOURCE');
  check(Array.isArray(provider.participants) && provider.participants.length === 18 &&
    provider.participants.every(p => positive(p.id) && positive(p.club_id) && text(p.name) && text(p.name_en)) &&
    unique(provider.participants,'id') && unique(provider.participants,'club_id'), 'INVALID_PROVIDER_PARTICIPANTS');
  check(Array.isArray(review.clubDecisions) && review.clubDecisions.length === 18 &&
    unique(review.clubDecisions,'providerClubId') && unique(review.clubDecisions,'tournamentTeamId') &&
    unique(review.clubDecisions,'canonicalClubId'), 'INVALID_OR_DUPLICATE_CLUB_DECISIONS');
  check(db.countries.some(c => c.id === 'CTY_TH' && c.name === 'Thailand') &&
    db.competitions.some(c => c.id === 'CMP_ENG008_001' && c.name === 'Thai League 2') &&
    db.competitionDetails.some(c => c.competition_id === 'CMP_ENG008_001' && c.country_id === 'CTY_TH' && c.tier === 2),
    'CANONICAL_COMPETITION_OR_COUNTRY_MISMATCH');
  const candidateRows = empty(), conflicts = [], insertRows = empty(), noopRows = empty();
  const addConflict = (code,table,details) => conflicts.push({code,table,...details});
  const sourceIds = {editionSource:'SRC_PIPE03_E208_META',participantSource:'SRC_PIPE03_E208_TEAMS'};
  for (const [which,id] of Object.entries(sourceIds)) candidateRows.sourceRecords.push({id,
    source_name:which === 'editionSource' ? 'Thai League public edition 208 metadata' : 'Thai League public edition 208 participants',
    source_url:provider[which].url,data_category:'PublicFact',retrieved_at:provider[which].observedAt});
  const evidence = (id,which,entity) => candidateRows.evidence.push({id,source_record_id:sourceIds[which],source_entity_id:entity,
    reference:provider[which].url,retrieved_at:provider[which].observedAt,verified_at:review.reviewedAt,category:'PublicFact',verification:'Verified'});
  evidence('EVD_PIPE03_E208_SEASON','editionSource','season:32');
  evidence('EVD_PIPE03_E208_EDITION','editionSource','tournament:208');
  const edition = review.proposedIds.edition, season = review.proposedIds.footballSeason;
  candidateRows.footballSeasons.push({id:season,label:'2025/26',start_year:2025,end_year:2026,evidence_id:'EVD_PIPE03_E208_SEASON'});
  candidateRows.competitionSeasons.push({id:edition,competition_id:'CMP_ENG008_001',season_id:null,source_record_id:sourceIds.editionSource});
  candidateRows.editionDetails.push({edition_id:edition,competition_id:'CMP_ENG008_001',football_season_id:season,
    sponsored_name:null,expected_participants:18,unresolved_count:0,evidence_id:'EVD_PIPE03_E208_EDITION'});
  for (const [i,p] of [...provider.participants].sort((a,b) => a.id-b.id).entries()) {
    const d = review.clubDecisions.find(d => d.providerClubId === p.club_id && d.tournamentTeamId === p.id);
    check(d && /^CLB_[A-Z0-9_]+$/.test(d.canonicalClubId) && text(d.reviewedName) &&
      (d.reviewedOfficialName === null || text(d.reviewedOfficialName)) &&
      (d.qualification === null || text(d.qualification)), 'MISSING_OR_FOREIGN_CLUB_DECISION');
    const club = db.clubs.find(c => c.id === d.canonicalClubId), detail = db.clubDetails.find(c => c.club_id === d.canonicalClubId);
    if (d.basis === 'EXACT_RETAINED_THAI_IDENTITY') {
      check(d.action === 'reuse' && club?.name === d.reviewedName && detail?.official_name === d.reviewedOfficialName &&
        detail?.official_name === p.name && detail.country_id === 'CTY_TH' && text(d.retainedObservationId) &&
        detail.evidence_id === 'EVD_'+d.retainedObservationId, 'RETAINED_CLUB_IDENTITY_MISMATCH');
    } else if (d.basis === 'PRIOR_SBT_ONLY') {
      check(d.action === 'reuse' && p.club_id === 63 && d.canonicalClubId === 'CLB_ENG008_014' &&
        club?.name === d.reviewedName && norm(d.reviewedName) === norm(p.name_en) &&
        p.name === 'มหาสารคาม เอสบีที เอฟซี' && d.reviewedOfficialName === null && d.retainedObservationId === null &&
        text(d.qualification), 'PRIOR_SBT_ONLY_REQUIRED');
    } else {
      check(d.basis === 'NEW_OFFICIAL_CLUB' && d.action === 'propose_new' && p.club_id === 116 &&
        d.canonicalClubId === 'CLB_PIPE03_TRAT' && d.reviewedName === p.name_en &&
        p.name === 'ตราด เอฟซี' && d.reviewedOfficialName === null && d.retainedObservationId === null &&
        text(d.qualification), 'NEW_CLUB_REVIEW_REQUIRED');
      candidateRows.clubs.push({id:d.canonicalClubId,name:d.reviewedName,source_record_id:sourceIds.participantSource});
      const names = [norm(p.name),norm(p.name_en)];
      if (db.clubs.some(c => c.id !== d.canonicalClubId && names.includes(norm(c.name))) ||
        db.clubDetails.some(c => c.club_id !== d.canonicalClubId && names.includes(norm(c.official_name))) ||
        db.clubAliases.some(c => c.club_id !== d.canonicalClubId && names.includes(norm(c.name))))
        addConflict('NEW_CLUB_NAME_COLLISION','clubs',{canonicalClubId:d.canonicalClubId});
    }
    if (p.club_id === 27) check(d.canonicalClubId === 'CLB_ENG013_064' && p.name === 'บางกอก เอฟซี', 'BANGKOK_FC_IDENTITY_MISMATCH');
    if (db.clubAliases.some(a => a.provider_namespace === 'thaileague' && a.source_entity_id === String(p.club_id) && a.club_id !== d.canonicalClubId))
      addConflict('PROVIDER_CLUB_IDENTITY_CONFLICT','clubAliases',{providerClubId:p.club_id});
    const evidenceId = 'EVD_PIPE03_E208_TT_'+p.id;
    evidence(evidenceId,'participantSource','tournament_team:'+p.id);
    if (d.basis !== 'EXACT_RETAINED_THAI_IDENTITY') {
      candidateRows.clubDetails.push({club_id:d.canonicalClubId,country_id:'CTY_TH',official_name:p.name,short_name:null,evidence_id:evidenceId});
      candidateRows.clubAliases.push({id:'ALS_PIPE03_E208_TT_'+p.id,club_id:d.canonicalClubId,name:p.name,locale:'th',
        provider_namespace:null,source_entity_id:null,evidence_id:evidenceId});
    }
    candidateRows.participants.push({competition_season_id:edition,club_id:d.canonicalClubId,ordinal:i+1,data_status:'Public',source_record_id:sourceIds.participantSource});
    candidateRows.participantEvidence.push({edition_id:edition,club_id:d.canonicalClubId,evidence_id:evidenceId});
  }
  check(candidateRows.clubs.length === 1 && candidateRows.clubDetails.length === 2, 'EXPECTED_BOUNDED_CLUB_DECISIONS');
  for (const table of ['participants','participantEvidence']) {
    const editionKey = table === 'participants' ? 'competition_season_id' : 'edition_id';
    if (db[table].some(r => r[editionKey] === edition && !candidateRows[table].some(c => c.club_id === r.club_id)))
      addConflict('UNEXPECTED_EDITION_PARTICIPANT',table,{editionId:edition});
  }
  for (const [table,[,pk]] of Object.entries(fields)) for (const row of candidateRows[table]) {
    const current = db[table].find(r => key(r,pk) === key(row,pk));
    const collisions = db[table].filter(r => key(r,pk) !== key(row,pk) && (uniqueKeys[table] ?? []).some(k => key(r,k) === key(row,k)));
    if (table === 'footballSeasons') collisions.push(...db[table].filter(r => r.id !== row.id &&
      (['2025/26','2025/2026'].includes(r.label.trim()) || (r.start_year === 2025 && r.end_year === 2026))));
    if (collisions.length || (current && image(current) !== image(row)))
      addConflict(collisions.length ? 'SEMANTIC_OR_UNIQUE_COLLISION' : 'ROW_IMAGE_CONFLICT',table,{key:JSON.parse(key(row,pk))});
    else (current ? noopRows : insertRows)[table].push(row);
  }
  const count = rows => Object.values(rows).reduce((n,rs) => n+rs.length,0);
  if (count(insertRows) && count(noopRows)) addConflict('PARTIAL_REPLAY',null,{});
  return {schemaVersion:1,status:'OFFLINE_FOUNDATION_DELTA_NOT_APPROVAL',canImport:false,writesPerformed:0,
    reviewId:review.reviewId,projectId:snapshot.projectId,observedAt:db.observedAt,insertRows,noopRows,conflicts,
    summary:{candidateRows:count(candidateRows),insertRows:count(insertRows),noopRows:count(noopRows),conflicts:conflicts.length,
      participants:18,existingClubsReused:17,newClubsProposed:1,globalProviderAliases:0,updates:0,deletes:0,
      replay:conflicts.length ? 'CONFLICT' : count(noopRows) ? 'EXACT_NOOP' : 'ABSENT_DELTA'},
    rollback:{status:'METADATA_ONLY_NOT_AUTHORIZED',freshDependencyCheckRequired:true,exactRowImageCheckRequired:true,
      insertedKeys:Object.fromEntries(Object.entries(insertRows).map(([table,rows]) => [table,rows.map(row =>
        Object.fromEntries(fields[table][1].split(' ').map(k => [k,row[k]])))])),
      tableOrder:Object.keys(fields).reverse().filter(table => insertRows[table].length),
      limitations:['Only proposed insert keys are listed; none have been written.','Never delete reused rows or cascade into later dependencies.']}};
}
