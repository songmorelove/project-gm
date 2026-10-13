// Source-pair queue only. No identity allocation, SQL, network or publication.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadCorroboratedPersonSelections, prepareCorroboratedPersonSelections} from './prepare-corroborated-person-selections.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const sha = b => createHash('sha256').update(b).digest('hex');
const check = (ok, code) => { if (!ok) throw Error(code); };
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const held = row => (row.providerMatchId === 37039 && row.side === 'home' && row.shirtNumber === 24 &&
  row.name === 'PATCHARAPOL INTANEE');

export function previewCorroborationSupplement({baseline, identity, extraction, review}) {
  check(baseline.status === 'CORROBORATED_PERSON_SELECTION_MAPPING_OFFLINE_ONLY' &&
    baseline.canImport === false && baseline.canPublish === false && baseline.summary.proposedLocalLinks === 121 &&
    identity.rows.length === 132, 'BASELINE_SCOPE_DRIFT');
  const linked = new Set(baseline.selectionDecisions.map(d => d.matchLocalReference));
  check(linked.size === 121 && new Set(identity.rows.map(r => r.matchLocalReference)).size === 132 &&
    [...linked].every(key => identity.rows.some(r => r.matchLocalReference === key)), 'SELECTION_KEYS_DRIFT');
  check(extraction.status === 'OFFLINE_STARTING_LIST_EXTRACTION_NOT_IDENTITY' &&
    extraction.canImport === false && extraction.canPublish === false && extraction.writesPerformed === 0 &&
    extraction.canonicalBindings.length === 0, 'EXTRACTION_SCOPE_DRIFT');
  check(review.status === 'FULL_PAGE_SOURCE_REVIEW_NOT_CANONICAL_IDENTITY' && review.canImport === false &&
    review.canPublish === false && review.canonicalBindings.length === 0 && review.originalArtifactsChanged === false,
  'REVIEW_SCOPE_DRIFT');
  check(same(extraction.documents.map(d => d.providerMatchId).sort(), [37021,37022,37023,37025]) &&
    review.documents.length === 4, 'DOCUMENT_SET_DRIFT');
  const sourceRows = extraction.documents.flatMap(doc => {
    const reviewed = review.documents.filter(d => d.providerMatchId === doc.providerMatchId);
    check(reviewed.length === 1 && same(reviewed[0].pagesVisuallyReviewed,[1,2]) && doc.pageCount === 2 &&
      reviewed[0].sourceMatchNumber === doc.sourceMatchNumber && same(reviewed[0].orderedTeams,doc.teams) &&
      same(doc.sourceReference,['thaileague','2025/26',208,doc.sourceMatchNumber]), 'DOCUMENT_REVIEW_DRIFT');
    check(doc.rows.length === doc.selectionCount &&
      new Set(doc.rows.map(r => `${r.side}/${r.shirtNumber}`)).size === doc.rows.length, 'DUPLICATE_SOURCE_SELECTION');
    return doc.rows.map(row => {
      const side = ['home','away'].indexOf(row.side);
      check(side >= 0 && row.providerClubId === doc.providerClubIds[side] &&
        row.tournamentTeamId === doc.tournamentTeamIds[side] && row.club === doc.teams[side] &&
        [1,2].includes(row.page) && Number.isInteger(row.table) && row.table > 0 &&
        Number.isInteger(row.row) && row.row >= 4, 'SOURCE_ROW_CONTEXT_DRIFT');
      return {...row, providerMatchId: doc.providerMatchId, sourceReference: doc.sourceReference,
        documentEvidence: {filename:doc.filename,sha256:doc.sha256,page:row.page,table:row.table,row:row.row,
          rawName:row.rawName,jerseyName:row.jerseyName}};
    });
  });
  check(sourceRows.length === 175, 'SOURCE_ROW_COUNT_DRIFT');
  const pending = identity.rows.filter(r => !linked.has(r.matchLocalReference));
  check(pending.length === 11 && pending.filter(held).length === 1, 'UNRESOLVED_PARTITION_DRIFT');
  const entries = pending.map(row => {
    const matches = sourceRows.filter(r => r.providerMatchId !== row.providerMatchId &&
      r.providerClubId === row.providerClubId && r.name === row.name && r.dateOfBirth === row.dateOfBirth);
    const collisions = sourceRows.filter(r => r.providerClubId === row.providerClubId &&
      r.dateOfBirth === row.dateOfBirth && r.name !== row.name);
    const status = held(row) ? 'RETAINED_IDENTITY_HOLD' : matches.length === 1 ?
      'EXACT_SECOND_DOCUMENT_PAIR_REQUIRES_PERSON_REVIEW' : matches.length > 1 ?
        'AMBIGUOUS_SECOND_DOCUMENT_PAIR' : 'NO_EXACT_PAIR_IN_ACQUIRED_DOCUMENTS';
    return {matchLocalReference:row.matchLocalReference, providerMatchId:row.providerMatchId,
      providerClubId:row.providerClubId, name:row.name, dateOfBirth:row.dateOfBirth,
      historicalEvidence:row.documentEvidence, status, matchingRows:matches,
      sameClubBirthDateCollisions:collisions, canonicalPlayerId:null, identityApproved:false,
      membershipVerified:false};
  });
  const count = status => entries.filter(e => e.status === status).length;
  return {schemaVersion:1,status:'ADDITIONAL_SOURCE_PAIRS_NOT_IDENTITY_APPROVAL',canImport:false,canPublish:false,
    writesPerformed:0,databaseReadsThisRun:0,canonicalBindings:[],newPlayerAllocations:0,
    baselineReference:'edition-208-corroborated-person-selection-preview-20261012.json',entries,
    summary:{previousLocalMappings:121,unresolvedSelections:entries.length,acquiredDocuments:4,sourceRows:175,
      exactPendingPairs:count('EXACT_SECOND_DOCUMENT_PAIR_REQUIRES_PERSON_REVIEW'),
      noExactPair:count('NO_EXACT_PAIR_IN_ACQUIRED_DOCUMENTS'),held:count('RETAINED_IDENTITY_HOLD'),
      ambiguous:count('AMBIGUOUS_SECOND_DOCUMENT_PAIR'),
      exactPendingPairsWithBirthDateCollision:entries.filter(e =>
        e.status === 'EXACT_SECOND_DOCUMENT_PAIR_REQUIRES_PERSON_REVIEW' && e.sameClubBirthDateCollisions.length).length},
    limitations:['Exact pairs are candidate evidence, not new canonical people or persisted selections.',
      'Five missing pairs describe only these four acquired documents; they do not establish source-wide absence.',
      'Held names remain held even when another document repeats the spelling and birth date.',
      'No source events, prior mappings, aliases, membership, audiences or runtime UI were changed.']};
}

export function loadCorroborationSupplement(root=process.cwd()) {
  const read = name => readFileSync(resolve(root,base+name));
  const manifestBytes=read('edition-208-corroboration-supplement-acquisition-20261012.json');
  const extractionBytes=read('edition-208-corroboration-supplement-extraction-20261012.json');
  const review=JSON.parse(read('edition-208-corroboration-supplement-visual-review-20261012.json'));
  check(sha(manifestBytes) === review.manifestSha256 && sha(extractionBytes) === review.extractionSha256,
    'REVIEWED_INPUT_BYTES_DRIFT');
  const manifest=JSON.parse(manifestBytes),extraction=JSON.parse(extractionBytes);
  check(extraction.manifestSha256 === sha(manifestBytes) && manifest.documents.length === 4,
    'MANIFEST_EXTRACTION_DRIFT');
  for(const d of extraction.documents) {
    const source=manifest.documents.filter(x => x.providerMatchId === d.providerMatchId);
    check(source.length === 1 && Object.entries(source[0]).every(([k,v]) => same(d[k],v)), 'SOURCE_METADATA_DRIFT');
    check(/^corroboration-matchday32-20261012\/\d+-starting-list-en\.pdf$/.test(d.filename), 'SOURCE_PATH_INVALID');
    const bytes=read(d.filename);
    check(bytes.length === d.bytes && sha(bytes) === d.sha256, 'ARCHIVED_DOCUMENT_BYTES_DRIFT');
  }
  const input=loadCorroboratedPersonSelections(root);
  const baseline=prepareCorroboratedPersonSelections(input);
  check(same(baseline,JSON.parse(read('edition-208-corroborated-person-selection-preview-20261012.json'))),
    'FROZEN_MAPPING_PREVIEW_DRIFT');
  return {baseline,identity:input.priorInputs.selectionInputs.personInputs.identity,extraction,review};
}

if(process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result=previewCorroborationSupplement(loadCorroborationSupplement());
  console.log(JSON.stringify(process.argv.includes('--summary') ? result.summary : result,null,2));
}
