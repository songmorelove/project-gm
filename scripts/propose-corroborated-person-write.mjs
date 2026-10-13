// Offline insert proposal. No database client, SQL execution, credentials or publication.
import {readFileSync, writeFileSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {isAbsolute, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildCorroboratedPeople, loadCorroboratedPeople} from './propose-corroborated-historical-people.mjs';
import {assessPersonWriteDelta, resolvePersonSources} from './propose-historical-person-write.mjs';
import {screenCrossSeasonRows} from './propose-historical-cross-season-people.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
export const corroboratedWritePaths = {
  batch: base + 'edition-208-corroborated-person-proposal-20261012.json',
  inventory: base + 'edition-208-corroborated-person-write-inventory-20261012.json',
  availability: base + 'edition-208-report-availability-batch02.json',
  acquisition: base + 'edition-208-corroboration-acquisition-20261012.json',
  priorProposal: base + 'edition-208-person-write-proposal-20261011.json',
  query: 'validation/pipe03-historical-person-write-inventory-read.sql',
};
export const corroboratedWriteOutput = base + 'edition-208-corroborated-person-write-proposal-20261012.json';
const tables = ['sourceRecords', 'sourcePolicies', 'people', 'observations', 'facts'];
const inventoryTables = [...tables, 'aliases', 'aliasEvidence', 'sourceIdentities'];
const check = (ok, code) => { if (!ok) throw Error(code); };
const sha = x => createHash('sha256').update(x).digest('hex');
const order = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const stable = x => Array.isArray(x) ? x.map(stable) : x && typeof x === 'object' ?
  Object.fromEntries(Object.keys(x).sort().map(k => [k, stable(x[k])])) : x;
const fingerprint = rows => sha(JSON.stringify(stable([...rows].sort((a,b) => order(JSON.stringify(stable(a)), JSON.stringify(stable(b)))))));
const single = (rows, fn, code) => { const found = rows.filter(fn); check(found.length === 1, code); return found[0]; };
const time = x => typeof x === 'string' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(x) && Number.isFinite(Date.parse(x));
const normalizedSource = row => ({...row, retrieved_at: row.retrieved_at.replace(/\+00:00$/, 'Z')
  .replace(/\.([0-9]+)Z$/, (_,digits) => { const fraction = digits.replace(/0+$/,''); return (fraction ? '.' + fraction : '') + 'Z'; })});
const officialUrl = value => {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password &&
    ['thaileague.co.th', 'competition.tl.prod.c0d1um.io'].includes(u.hostname); } catch { return false; }
};

export function resolveCorroboratedSources({batchInputs, batch, availability, acquisition, priorProposal, inventory}) {
  // Re-derive the original three source rows from their acquisition evidence; reuse only exact pairs.
  const original = {proposedPeople: batch.proposedPeople.map(p => ({
    evidence: {historical: {...p.evidence.historical, date: single(batchInputs.candidate.matches,
      m => m.providerMatchId === p.evidence.historical.providerMatchId, 'ORIGINAL_MATCH_REQUIRED').header.date}},
    proposedObservations: [{evidenceRole: 'historical'}],
  }))};
  const documents = resolvePersonSources(original, availability, {}, {sourceRecords: [], sourcePolicies: []});
  check(documents.length === 3, 'THREE_ORIGINAL_SOURCES_REQUIRED');
  for (const d of documents) {
    const approved = single(priorProposal.documents, old => old.path === d.path, 'PREVIOUS_SOURCE_PROPOSAL_REQUIRED');
    check(same(approved.proposedSource, d.proposedSource) && same(approved.proposedPolicy, d.proposedPolicy) &&
      approved.sha256 === d.sha256, 'PREVIOUS_SOURCE_METADATA_DRIFT');
    const source = single(inventory.sourceRecords, s => s.id === d.proposedSource.id ||
      s.source_url === d.proposedSource.source_url, 'EXACT_EXISTING_SOURCE_REQUIRED');
    const policy = single(inventory.sourcePolicies, p => p.id === d.proposedPolicy.id ||
      p.namespace === d.proposedPolicy.namespace, 'EXACT_EXISTING_POLICY_REQUIRED');
    check(same(normalizedSource(source), normalizedSource(d.proposedSource)), 'REUSED_SOURCE_DRIFT');
    check(same(policy, d.proposedPolicy), 'REUSED_POLICY_DRIFT');
    d.action = 'REUSE_UNCHANGED';
    d.existingSource = source; d.existingPolicy = policy;
  }
  check(acquisition.tournamentId === 208 && acquisition.seasonLabel === '2025/26' &&
    acquisition.kind === 'starting_list' && acquisition.language === 'en' &&
    acquisition.entryUrl === 'https://thaileague.co.th/results/224' && acquisition.documents.length === 5, 'ACQUISITION_SCOPE_DRIFT');
  for (const a of acquisition.documents) {
    const extracted = single(batchInputs.corroboration.extraction.documents,
      d => d.providerMatchId === a.providerMatchId,'REVIEWED_ACQUISITION_DOCUMENT_REQUIRED');
    check(Object.entries(a).every(([key,value]) => same(extracted[key],value)), 'REVIEWED_ACQUISITION_METADATA_DRIFT');
    const used = batch.proposedPeople.filter(p => p.evidence.corroborating.providerMatchId === a.providerMatchId);
    check(used.length > 0 && time(a.archivedAt) && Date.parse(a.archivedAt) <= Date.parse(batch.reviewedAt),
      'REVIEWED_ACQUISITION_TIME_REQUIRED');
    for (const p of used) check(same(p.evidence.corroborating.sourceReference,
      ['thaileague','2025/26',208,a.sourceMatchNumber]) && p.evidence.corroborating.documentEvidence.filename === a.filename &&
      p.evidence.corroborating.documentEvidence.sha256 === a.sha256, 'CORROBORATING_DOCUMENT_CONTEXT_DRIFT');
    check(officialUrl(a.documentUrl), 'OFFICIAL_DOCUMENT_URL_REQUIRED');
    const id = `SRC_PIPE03_E208_M${a.sourceMatchNumber}_SL_EN`;
    const namespace = `thaileague:2025-26:208:${a.sourceMatchNumber}:starting-list-en:person-review`;
    check(!inventory.sourceRecords.some(s => s.id === id || s.source_url === a.documentUrl), 'NEW_SOURCE_COLLISION');
    check(!inventory.sourcePolicies.some(p => p.id === id || p.namespace === namespace), 'NEW_POLICY_COLLISION');
    documents.push({path: base + a.filename, sha256: a.sha256, matchReference: ['thaileague','2025/26',208,a.sourceMatchNumber],
      metadataPath: corroboratedWritePaths.acquisition, directDocumentUrl: a.documentUrl, entryUrl: acquisition.entryUrl,
      urlPrecision: 'document', acquisition: {recordedValue:a.archivedAt, precision:'timestamp', basis:'recorded archive write time'},
      action:'PROPOSE_INSERT',
      proposedSource:{id,source_name:`Thai League 2025/26 edition 208 match ${a.sourceMatchNumber} Starting List EN`,
        source_url:a.documentUrl,data_category:'PublicFact',retrieved_at:a.archivedAt},
      proposedPolicy:{id,namespace,rights:'OfficialApproved',reference:
        `Proposed validation person review only; requires owner approval before insertion. Archived SHA256 ${a.sha256}; ${corroboratedWritePaths.acquisition}; recorded archive write time; no redistribution license asserted.`}});
  }
  for (const key of ['id','source_url']) check(new Set(documents.map(d => d.proposedSource[key])).size === 8, 'DUPLICATE_SOURCE_CONTEXT');
  return documents.sort((a,b) => order(a.path,b.path));
}

export function buildCorroboratedPersonWrite(input) {
  const {batchInputs,batch,inventory,sourceFiles} = input;
  check(same(batch, buildCorroboratedPeople(batchInputs)) && batch.proposedPeople.length === 60 &&
    batch.heldSelections.length === 0, 'REVIEWED_SIXTY_PERSON_BATCH_DRIFT');
  check(inventory.status === 'READ_ONLY_HISTORICAL_PERSON_WRITE_INVENTORY' &&
    inventory.projectId === 'fkfzuvuiqlvioamcnyqe' && inventory.projectName === 'project-gm-validation' &&
    inventory.transactionReadOnly === 'on' && inventory.transactionIsolation === 'repeatable read' &&
    inventory.databaseWrites === 0 && inventory.canImport === false && time(inventory.observedAt) &&
    Date.parse(inventory.observedAt) > Date.parse(batch.inventorySnapshot.observedAt) &&
    Date.parse(inventory.observedAt) <= Date.now(), 'NEWER_READ_ONLY_INVENTORY_REQUIRED');
  for (const table of inventoryTables) check(Array.isArray(inventory[table]), 'COMPLETE_WRITE_INVENTORY_REQUIRED');
  check(Array.isArray(sourceFiles) && new Set(sourceFiles.map(s => s.path)).size === sourceFiles.length &&
    sourceFiles.every(s => /^[a-f0-9]{64}$/.test(s.sha256)), 'INPUT_PINS_INVALID');
  for (const s of batch.sourceFiles) check(sourceFiles.some(p => same(p,s)), 'MISSING_REVIEWED_SOURCE_PIN');
  for (const path of Object.values(corroboratedWritePaths)) check(sourceFiles.some(p => p.path === path), 'MISSING_WRITE_INPUT_PIN');
  check(inventory.query.path === corroboratedWritePaths.query && sourceFiles.some(s => s.path === inventory.query.path &&
    s.sha256 === inventory.query.sha256), 'INVENTORY_QUERY_HASH_DRIFT');
  const compare = batchInputs.corroboration.identity.rows.map(h => ({matchLocalReference:h.matchLocalReference,
    historical:{...h,nameAsPrinted:h.name}}));
  const rows = batch.proposedPeople.map(p => ({matchLocalReference:p.matchLocalReference,historical:p.evidence.historical}));
  const screens = screenCrossSeasonRows(rows,{...inventory,status:'READ_ONLY_CROSS_SEASON_PERSON_INVENTORY'},compare);
  for (const p of batch.proposedPeople) {
    const s = single(screens,s => s.matchLocalReference === p.matchLocalReference,'FRESH_SCREEN_REQUIRED');
    check(!s.existingInventoryHit,'FRESH_PERSON_COLLISION: ' + p.proposedCore.name);
    const collisions = x => x.batchConflicts.map(({matchLocalReference,name,dateOfBirth}) => ({matchLocalReference,name,dateOfBirth}));
    check(same(collisions(s),collisions(p.screening)) && (!s.batchConflicts.length || p.manualDisposition !== null),
      'MANUAL_COLLISION_DISPOSITION_DRIFT');
  }
  const documents = resolveCorroboratedSources(input);
  for (const d of documents) {
    check(sourceFiles.some(s => s.path === d.path && s.sha256 === d.sha256),'SOURCE_DOCUMENT_PIN_REQUIRED');
    d.metadataHash = single(sourceFiles,s => s.path === d.metadataPath,'SOURCE_METADATA_PIN_REQUIRED').sha256;
  }
  const inserts = Object.fromEntries(tables.map(t => [t,[]]));
  const newDocuments = documents.filter(d => d.action === 'PROPOSE_INSERT');
  inserts.sourceRecords = newDocuments.map(d => d.proposedSource);
  inserts.sourcePolicies = newDocuments.map(d => d.proposedPolicy);
  const max = Math.max(...inventory.people.map(p => Number(p.id.slice(4))));
  check(Number.isSafeInteger(max) && max + 60 <= 999999,'PLAYER_ID_RANGE_EXHAUSTED');
  const decisions = batch.proposedPeople.map((p,i) => {
    const id = 'PLY_' + String(max + i + 1).padStart(6,'0'), core = p.proposedCore;
    inserts.people.push({id,name:core.name,full_name:core.fullName,nationality:null,second_nationality:null,
      date_of_birth:core.dateOfBirth,height_cm:null,preferred_foot:null,photo_url:null,last_updated_at:inventory.observedAt});
    const observationIds = {};
    for (const [j,o] of p.proposedObservations.entries()) {
      const role = j === 0 ? 'historical' : 'corroborating';
      const d = single(documents,d => d.path === base + o.document.filename,'OBSERVATION_DOCUMENT_REQUIRED');
      const oid = 'OBS_PIPE03_E208_' + sha(o.reference).slice(0,24);
      check(!inventory.observations.some(old => old.source_id === d.proposedSource.id && old.reference === o.reference),
        'OBSERVATION_REFERENCE_COLLISION');
      observationIds[role] = oid;
      inserts.observations.push({id:oid,source_id:d.proposedSource.id,source_player_id:null,reference:o.reference,
        observed_at:batch.reviewedAt,player_id:id,state:'Verified',review_basis:'IndependentEvidence',observed_name:o.name,
        review_reference:`${batch.reviewReference}; ${d.path}; SHA256 ${d.sha256}; page ${o.document.page}, table ${o.document.table}, row ${o.document.row}; proposed person ${p.provisionalPersonKey}; same-name/DOB source pair from one publisher, not provider-ID proof; requires explicit person approval`});
    }
    for (const [field,value] of [['fullName',core.fullName],['dob',core.dateOfBirth]])
      inserts.facts.push({id:`FACT_PIPE03_E208_${id}_${field}`,player_id:id,observation_id:observationIds.historical,
        field,value,state:'Verified'});
    return {provisionalPersonKey:p.provisionalPersonKey,matchLocalReference:p.matchLocalReference,proposedPlayerId:id,
      decision:'PROPOSE_NEW_PERSON_FROM_REVIEWED_SOURCE_PAIR',approved:false,reviewReference:batch.reviewReference,
      manualDisposition:p.manualDisposition,proposedCore:core,observationIds};
  });
  for (const t of tables) check(new Set(inserts[t].map(r => r.id)).size === inserts[t].length,'DUPLICATE_PROPOSED_ROW_ID');
  const baseline = Object.fromEntries(inventoryTables.map(t => [t,{count:inventory[t].length,sha256:fingerprint(inventory[t])}]));
  const result = {schemaVersion:1,status:'OFFLINE_CORROBORATED_PERSON_WRITE_PROPOSAL_REQUIRES_APPROVAL',
    projectId:inventory.projectId,canImport:false,canPublish:false,identityApproved:false,databaseReads:0,databaseWrites:0,
    allocatedPlayerIds:[],reservedPlayerIds:[],canonicalBindings:[],commands:[],
    inventorySnapshot:{path:corroboratedWritePaths.inventory,observedAt:inventory.observedAt,query:inventory.query},
    sourceFiles:[...sourceFiles].sort((a,b) => order(a.path,b.path)),baseline,documents,decisions,inserts,
    summary:{proposedPeople:60,proposedObservations:inserts.observations.length,proposedNameDobFacts:inserts.facts.length,
      proposedSourceRecords:inserts.sourceRecords.length,proposedSourcePolicies:inserts.sourcePolicies.length,
      reusedSourceRecords:3,reusedSourcePolicies:3,totalProposedInserts:tables.reduce((n,t) => n + inserts[t].length,0),
      proposedUpdates:0,proposedDeletes:0,manualClassifiedPeople:4,heldSelections:1,remainingWithoutReviewedPair:10},
    retainedQueue:batch.retainedQueue,
    requirementsBeforeWrite:[
      'Explicit owner approval of these 60 person decisions and 5 new source policies, restricted to validation. Conditional Verified/OfficialApproved values are not approval.',
      'Fresh full inventory plus schema and protected-table checks; exact baseline validation under locks in a rollback-only rehearsal before a separately authorized commit.',
      'Three exact source/policy pairs are reused unchanged, never upserted. Any baseline drift or partial insert blocks the entire batch.',
      'Player IDs are proposed, not reserved. Rebuild and reapprove if IDs or evidence change.',
      'IndependentEvidence denotes visually corroborated different match documents from the SAME publisher, not independent providers or provider-player IDs.',
      'Retain the two manual same-DOB classifications; no aliases, inferred family relationships, registrations, memberships, event-selection bindings, performances, audiences or UI publication.',
      'Ten missing pairs and the Patcharapol spelling hold remain unresolved. This does not complete the historical league.',
      'last_updated_at is the inventory timestamp, not provider publication time. Source archive timestamps retain their actual recorded precision.',
    ]};
  result.offlineDelta = assessPersonWriteDelta(result,inventory);
  check(result.offlineDelta.status === 'EXACT_INSERT_PROPOSAL','PROPOSED_IDS_OR_BASELINE_COLLIDE');
  return result;
}

export function loadCorroboratedPersonWrite(root = process.cwd()) {
  root = realpathSync(root);
  const pins = new Map();
  const read = path => {
    check(typeof path === 'string' && /^[a-zA-Z0-9_./-]+$/.test(path) && !isAbsolute(path) &&
      !path.split('/').some(p => !p || p === '.' || p === '..'),'SAFE_SOURCE_PATH_REQUIRED');
    const full = realpathSync(resolve(root,path)), rel = relative(root,full);
    check(rel && !rel.startsWith('..') && !isAbsolute(rel),'SOURCE_OUTSIDE_WORKSPACE');
    const bytes = readFileSync(full), hash = sha(bytes);
    check(!pins.has(path) || pins.get(path) === hash,'INPUT_CHANGED_DURING_READ');
    pins.set(path,hash); return bytes;
  };
  const json = path => JSON.parse(read(path));
  const batchInputs = loadCorroboratedPeople(root), batch = json(corroboratedWritePaths.batch);
  const inventory = json(corroboratedWritePaths.inventory), availability = json(corroboratedWritePaths.availability);
  const acquisition = json(corroboratedWritePaths.acquisition), priorProposal = json(corroboratedWritePaths.priorProposal);
  for (const s of [...batch.sourceFiles,...priorProposal.sourceFiles])
    check(sha(read(s.path)) === s.sha256,'FROZEN_SOURCE_CHANGED');
  check(sha(read(corroboratedWritePaths.query)) === inventory.query.sha256,'INVENTORY_QUERY_CHANGED');
  for (const p of ['scripts/propose-corroborated-person-write.mjs','scripts/propose-corroborated-historical-people.mjs',
    'scripts/preview-historical-corroboration.mjs','scripts/propose-historical-person-write.mjs',
    'scripts/propose-historical-cross-season-people.mjs']) read(p);
  return {batchInputs,batch,inventory,availability,acquisition,priorProposal,
    sourceFiles:[...pins].map(([path,sha256]) => ({path,sha256}))};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  check(process.argv.slice(2).every(arg => ['--summary','--write'].includes(arg)),'UNSUPPORTED_ARGUMENT');
  const proposal = buildCorroboratedPersonWrite(loadCorroboratedPersonWrite());
  if (process.argv.includes('--write')) writeFileSync(corroboratedWriteOutput,JSON.stringify(proposal,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(process.argv.includes('--summary') ? proposal.summary : proposal,null,2));
}
