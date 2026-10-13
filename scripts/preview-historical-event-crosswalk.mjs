// Edition-208 candidate review only. No DB client, credentials, executor or write mode.
import {readFileSync, realpathSync} from 'node:fs';
import {resolve, relative, isAbsolute, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {foundationDigest} from './rehearse-edition-foundation.mjs';
import {adaptExtractionReport, loadExtractionIdentityReview} from './preview-extraction-identities.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {prepareCompetitionEventPublication} from '../application/competition-event-publication.mjs';

const check=(ok,code)=>{if(!ok)throw Error(code);};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const same=(a,b)=>isDeepStrictEqual(a,b);
const editionId='CPS_PIPE03_T2_2025_26';
const projectId='fkfzuvuiqlvioamcnyqe';
// The actual independently read-back foundation commit, not a replaceable
// manifest's claim of success. A future foundation batch needs a new review.
const committedReceiptDigest='c3e4d4ac5f41aae921df34953a0b9b90d4f968c792d1402d74dd36d46398ba22';
const matchIds=[37039,37038,37037];
const foundationTables={sourceRecords:'source_records',evidence:'foundation_evidence',countries:'countries',
  competitions:'competitions',competitionDetails:'competition_details',footballSeasons:'football_seasons',
  competitionSeasons:'competition_seasons',editionDetails:'competition_edition_details',clubs:'clubs',
  clubDetails:'club_details',clubAliases:'club_aliases',participants:'competition_participants',participantEvidence:'participant_evidence'};
const collisionTables={events:'competition_events',eventRevisions:'competition_event_revisions',
  reportLinks:'event_report_links',privateLinks:'club_event_links',audiences:'edition_audiences'};
const records=query=>`(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r)::text),'[]'::jsonb) FROM (${query}) r)`;
const all=table=>records(`SELECT * FROM public.project_gm_${table}`);
const foundationSql=`jsonb_build_object(${Object.entries(foundationTables).map(([key,table])=>`'${key}',${all(table)}`).join(',')})`;
const collisionSql=`jsonb_build_object(${Object.entries(collisionTables).map(([key,table])=>`'${key}',${all(table)}`).join(',')},
 'reports',${records('SELECT source_reference,revision,published,report_hash FROM public.project_gm_public_match_revisions')})`;
const collisionCountsSql=`jsonb_build_object(${Object.entries({...collisionTables,reports:'public_match_revisions'})
  .map(([key,table])=>`'${key}',(SELECT count(*) FROM public.project_gm_${table})`).join(',')})`;

// Shared read-only projection; fixed identifiers, no caller-supplied SQL.
export function historicalEventObservationValueSql(){
  return `jsonb_build_object('schemaVersion',1,'projectId','${projectId}',
 'observedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'readOnly',current_setting('transaction_read_only'),'isolation',current_setting('transaction_isolation'),
 'rowSecurity',current_setting('row_security'),
 'bypassRls',(SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname=current_user),
 'scope','ALL_FOUNDATION_AND_SHARED_IDENTITIES_INCLUDING_UNPUBLISHED',
 'foundation',${foundationSql},'collisions',${collisionSql},'collisionCounts',${collisionCountsSql})`;
}

// Entire identity/link tables, including unpublished rows. No pair/date/name inference.
export function renderHistoricalEventObservationSql(){
  return `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='10s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='30s';
SET LOCAL timezone='UTC';
SET LOCAL search_path=pg_catalog,public;
SELECT ${historicalEventObservationValueSql()} AS observation;
ROLLBACK;
`;
}

const one=(rows,predicate,code)=>{
  check(Array.isArray(rows),code);
  const found=rows.filter(predicate);check(found.length===1,code);return found[0];
};
const exactRows=(expected,actual,code)=>{
  check(Array.isArray(expected)&&Array.isArray(actual),code);
  for(const row of expected)check(actual.filter(r=>same(r,row)).length===1,code);
};
const validTime=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)&&
  Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;

// Inputs must originate from the checksum-bound loader below. This pure function
// is exposed for adversarial tests, not as an import/publication authorization API.
export function buildHistoricalEventCrosswalk(inputs,{asOf=new Date().toISOString()}={}){
  const {review,candidate,identityReview,foundationReview,foundationReceipt,foundationPostflight,observation}=inputs;
  check(review?.schemaVersion===1&&review.status==='DRAFT_SHARED_EVENT_CROSSWALK_NOT_APPROVAL'&&
    review.canImport===false&&review.writesPerformed===0&&review.projectId===projectId&&
    review.editionId===editionId&&review.reviewId==='PIPE03_E208_EVENT_CROSSWALK_20261010'&&
    same(review.matchIds,matchIds)&&Array.isArray(review.matches)&&review.matches.length===3,'REVIEW_SCOPE_REQUIRED');
  check(foundationReceipt?.status==='VALIDATION_FOUNDATION_COMMITTED_AND_READ_BACK'&&
    foundationDigest(foundationReceipt)===committedReceiptDigest&&
    foundationReceipt.projectId===projectId&&foundationReceipt.committedRows===66&&
    foundationReceipt.updatedRows===0&&foundationReceipt.deletedRows===0&&foundationReceipt.independentReadback===true&&
    foundationReceipt.afterSha256===foundationDigest(foundationPostflight),'FOUNDATION_RECEIPT_REQUIRED');
  check(foundationReview?.scope?.season==='2025/26'&&foundationReview.scope.tournamentId===208&&
    foundationReview.proposedIds?.edition===editionId,'FOUNDATION_SCOPE_MISMATCH');
  check(observation?.schemaVersion===1&&observation.projectId===projectId&&observation.readOnly==='on'&&
    observation.isolation==='repeatable read'&&observation.bypassRls===true&&
    observation.scope==='ALL_FOUNDATION_AND_SHARED_IDENTITIES_INCLUDING_UNPUBLISHED','COMPLETE_READ_ONLY_OBSERVATION_REQUIRED');
  check(validTime(asOf)&&validTime(observation.observedAt)&&validTime(foundationReceipt.afterAt)&&
    Date.parse(observation.observedAt)>=Date.parse(foundationReceipt.afterAt)&&
    Date.parse(observation.observedAt)<=Date.parse(asOf)&&
    Date.parse(asOf)-Date.parse(observation.observedAt)<=6*3600000,'FRESH_POST_COMMIT_OBSERVATION_REQUIRED');
  for(const key of Object.keys(foundationTables)){
    // Conservative checkpoint: every prior foundation row must remain present,
    // not just the 66 inserts. Parent rows predate this commit as well.
    exactRows(foundationReceipt.insertedRows[key],foundationPostflight.foundation[key],'COMMIT_READBACK_MISMATCH');
    exactRows(foundationReceipt.insertedRows[key],observation.foundation?.[key],'LIVE_FOUNDATION_MISMATCH');
    exactRows(foundationPostflight.foundation[key],observation.foundation?.[key],'FOUNDATION_BASELINE_CHANGED');
  }
  const foundation=observation.foundation;
  const edition=one(foundation.editionDetails,r=>r.edition_id===editionId,'EDITION_REQUIRED');
  check(edition.football_season_id==='FSE_PIPE03_2025_26'&&edition.competition_id==='CMP_ENG008_001'&&
    edition.expected_participants===18&&edition.unresolved_count===0,'EDITION_MISMATCH');
  check(foundation.participants.filter(r=>r.competition_season_id===editionId).length===18,'EXACT_EDITION_PARTICIPANTS_REQUIRED');
  const state=observation.collisions;
  const rowKeys={events:['id','edition_id','provider_namespace','provider_event_key'],eventRevisions:['event_id','revision'],
    reportLinks:['event_id','source_reference','event_revision','report_revision'],privateLinks:['event_id','match_id'],
    audiences:['edition_id','reader_club_id'],reports:['source_reference','revision']};
  for(const key of Object.keys(rowKeys)){
    check(Array.isArray(state?.[key])&&state[key].length===observation.collisionCounts?.[key],'COMPLETE_COLLISION_STATE_REQUIRED');
    check(state[key].every(row=>row&&rowKeys[key].every(k=>k.endsWith('revision')?
      Number.isSafeInteger(row[k])&&row[k]>0:typeof row[k]==='string'&&row[k].trim().length>0)&&
      (!['events','eventRevisions','reports'].includes(key)||typeof row.published==='boolean')&&
      (key!=='audiences'||typeof row.active==='boolean')), 'MALFORMED_COLLISION_ROW');
    check(new Set(state[key].map(row=>JSON.stringify(rowKeys[key].map(k=>row[k])))).size===state[key].length,
      'DUPLICATE_COLLISION_ROW');
  }
  check(identityReview?.canImport===false&&identityReview.writesPerformed===0&&identityReview.canonicalBindings?.length===0&&
    same(identityReview.matches?.map(m=>m.providerMatchId),matchIds),'UNBOUND_IDENTITY_REVIEW_REQUIRED');
  check(candidate?.canImport===false,'CANDIDATE_IMPORT_DISABLED_REQUIRED');
  const ids=new Set(),scopes=new Set();
  const matches=review.matches.map(decision=>{
    const id=decision.providerMatchId;
    check(matchIds.includes(id)&&!ids.has(id),'DUPLICATE_OR_UNSCOPED_MATCH');ids.add(id);
    const source=one(identityReview.matches,m=>m.providerMatchId===id,'IDENTITY_MATCH_REQUIRED');
    const extraction=one(candidate.matches,m=>m.providerMatchId===id,'EXTRACTION_MATCH_REQUIRED');
    const sourceReference=JSON.stringify(['thaileague','2025/26',208,source.sourceMatchNumber]);
    check(sourceReference===source.sourceReference&&!scopes.has(sourceReference),'REPORT_SCOPE_MISMATCH');scopes.add(sourceReference);
    const report=adaptExtractionReport(extraction,{tournamentId:208,seasonLabel:'2025/26',
      sourceMatchNumber:source.sourceMatchNumber,date:source.date,
      printedHomeTeam:source.clubs.home.printedName,printedAwayTeam:source.clubs.away.printedName});
    check(fingerprint(report)===source.reportFingerprint&&same(extraction.documents,source.documents),'REPORT_EVIDENCE_MISMATCH');
    check(source.rawSourceStatus===2&&source.score.shootout===null&&source.season==='2025/26'&&
      source.tournamentId===208&&same(extraction.header.score,source.score),'FINISHED_SOURCE_REQUIRED');
    check(decision.sourceReference===sourceReference&&decision.sourceMatchNumber===source.sourceMatchNumber&&
      decision.date===source.date&&decision.stageId===source.stageId&&decision.matchDayId===source.matchDayId,
    'EXPLICIT_SOURCE_CONTEXT_MISMATCH');
    const clubs={};
    for(const side of ['home','away']){
      const observed=source.clubs[side],chosen=decision.clubs?.[side];
      check(chosen&&chosen.providerClubId===observed.providerClubId&&chosen.tournamentTeamId===observed.tournamentTeamId,
        'ORDERED_PROVIDER_CLUB_MISMATCH');
      const approved=one(foundationReview.clubDecisions,r=>r.providerClubId===observed.providerClubId&&
        r.tournamentTeamId===observed.tournamentTeamId,'FOUNDATION_CLUB_DECISION_REQUIRED');
      check(chosen.canonicalClubId===approved.canonicalClubId,'CANONICAL_CLUB_MISMATCH');
      const club=one(foundation.clubs,r=>r.id===approved.canonicalClubId,'CANONICAL_CLUB_REQUIRED');
      exactRows([one(foundationPostflight.foundation.clubs,r=>r.id===club.id,'COMMITTED_CLUB_REQUIRED')],[club],'CLUB_CHANGED_SINCE_COMMIT');
      one(foundation.participants,r=>r.competition_season_id===editionId&&r.club_id===club.id,'PARTICIPATION_REQUIRED');
      const pe=one(foundation.participantEvidence,r=>r.edition_id===editionId&&r.club_id===club.id,'PARTICIPANT_EVIDENCE_REQUIRED');
      const evidence=one(foundation.evidence,r=>r.id===pe.evidence_id,'FOUNDATION_EVIDENCE_REQUIRED');
      check(evidence.source_entity_id===`tournament_team:${observed.tournamentTeamId}`&&
        evidence.reference==='https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=208',
      'PROVIDER_PARTICIPATION_EVIDENCE_MISMATCH');
      clubs[side]={...observed,canonicalClubId:club.id,participantEvidenceId:pe.evidence_id};
    }
    check(decision.proposedEventId===`EVT_PIPE03_TL208_${id}`,'PROPOSED_ID_MISMATCH');
    // Evidence identity excludes volatile DB timestamps/state. Refreshing the
    // observation must not silently change the immutable event identity.
    const evidenceSha256=foundationDigest({reviewId:review.reviewId,editionId,decision,
      reportFingerprint:source.reportFingerprint,documents:source.documents,
      foundationReviewSha256:foundationReceipt.inputSha256.review});
    const event={id:decision.proposedEventId,editionId,providerNamespace:'thaileague',providerEventKey:String(id),
      homeClubId:clubs.home.canonicalClubId,awayClubId:clubs.away.canonicalClubId,
      reviewReference:review.reviewId,evidenceSha256};
    check(decision.kickoffAt===null&&decision.kickoffAsPrinted===extraction.header.kickoffAsPrinted&&
      decision.venueName===extraction.header.venueAsPrinted,'PRINTED_FACT_PROJECTION_MISMATCH');
    const facts={localDate:source.date,kickoffAt:null,venueName:decision.venueName,status:'FINISHED',
      homeScore:source.score.home,awayScore:source.score.away};
    const conflicts=[];
    if(state.events.some(e=>e.id===event.id||(e.provider_namespace===event.providerNamespace&&
      e.edition_id===editionId&&e.provider_event_key===event.providerEventKey)))conflicts.push('EXISTING_EVENT_REQUIRES_RECONCILIATION');
    if(state.eventRevisions.some(r=>r.event_id===event.id))conflicts.push('EXISTING_EVENT_REVISION');
    if(state.reportLinks.some(r=>r.event_id===event.id||r.source_reference===sourceReference))conflicts.push('EXISTING_REPORT_LINK');
    if(state.reports.some(r=>r.source_reference===sourceReference))conflicts.push('EXISTING_REPORT_REQUIRES_RECONCILIATION');
    if(state.privateLinks.some(r=>r.event_id===event.id))conflicts.push('EXISTING_PRIVATE_LINK');
    const preparation=conflicts.length?null:prepareCompetitionEventPublication({event,facts,
      reviewReference:review.reviewId,expectedRevision:0,expectedHash:null});
    check(!preparation||preparation.status==='READY','SHARED_EVENT_CONTRACT_REJECTED');
    return {providerMatchId:id,sourceReference,sourceMatchNumber:source.sourceMatchNumber,
      status:conflicts.length?'RECONCILIATION_REQUIRED':'CANDIDATE_FOR_EVENT_REVIEW',
      canonicalEventId:null,proposedEvent:event,facts,clubs,conflicts,
      initialTokens:preparation?{expectedRevision:0,expectedHash:null}:null,
      contractCheck:preparation?.status??'NOT_PREPARED',
      kickoffAsPrinted:decision.kickoffAsPrinted,kickoffResolution:'TIMEZONE_NOT_BOUND',
      reportFingerprint:source.reportFingerprint,documents:source.documents,
      selectionCount:source.selectionCount,candidateEventCount:source.candidateEventCount,
      canImport:false};
  });
  return {schemaVersion:1,status:'SHARED_EVENT_CROSSWALK_PREVIEW_NOT_APPROVAL',canImport:false,writesPerformed:0,
    canonicalBindings:[],playerBindings:[],audienceChanges:[],projectId,editionId,
    reviewId:review.reviewId,inputFiles:structuredClone(review.inputs),
    observation:{observedAt:observation.observedAt,asOf,sha256:foundationDigest(observation),
      scope:observation.scope,counts:Object.fromEntries(Object.entries(state).map(([k,v])=>[k,v.length])),
      existingEditionAudiences:state.audiences.filter(a=>a.edition_id===editionId)},
    summary:{matches:matches.length,candidateMatches:matches.filter(m=>m.conflicts.length===0).length,
      conflicts:matches.reduce((n,m)=>n+m.conflicts.length,0),canonicalEventsBound:0,
      selections:matches.reduce((n,m)=>n+m.selectionCount,0)},matches,
    limitations:['Candidate identities are not committed events or publication approval.',
      'Fresh collision observation is a dated check, not a lock or permission to import later.',
      'Kickoff clock text is retained; no unreviewed timezone conversion or canonical venue binding.',
      'No person identity, private workspace fixture, report publication, audience or runtime season change.',
      'Three sampled matches do not establish season totals, assists or complete coverage.']};
}

const contained=(root,path)=>{
  check(typeof path==='string'&&!isAbsolute(path),'RELATIVE_INPUT_PATH_REQUIRED');
  const absolute=realpathSync(resolve(root,path)),rel=relative(root,absolute);
  check(rel!==''&&!rel.startsWith('..')&&!isAbsolute(rel),'INPUT_OUTSIDE_ROOT');return absolute;
};

export function loadHistoricalEventInputs(reviewPath,root=process.cwd(),{python,run}={}){
  root=realpathSync(root);
  const reviewBytes=readFileSync(contained(root,reviewPath));
  const review=JSON.parse(reviewBytes.toString('utf8'));
  const keys=['candidate','identityReview','ledger','inventory','extractionReview','canonicalObservation',
    'foundationReview','foundationReceipt','foundationPostflight','observation'];
  check(same(Object.keys(review.inputs??{}).sort(),[...keys].sort()),'EXACT_INPUT_MANIFEST_REQUIRED');
  const inputs={review},buffers={};
  for(const key of keys){
    const input=review.inputs[key];const bytes=readFileSync(contained(root,input.path));
    check(sha(bytes)===input.sha256,`INPUT_CHECKSUM_MISMATCH:${key}`);
    buffers[key]=bytes;inputs[key]=JSON.parse(bytes.toString('utf8'));
  }
  const {candidate,identityReview,foundationReceipt,foundationReview}=inputs;
  for(const [old,key] of Object.entries({candidate:'candidate',ledger:'ledger',inventory:'inventory',review:'extractionReview',canonical:'canonicalObservation'}))
    check(identityReview.inputFiles?.[old]?.sha256===sha(buffers[key]),'FROZEN_IDENTITY_INPUT_MISMATCH');
  check(candidate.reviewSha256===sha(buffers.extractionReview)&&candidate.ledgerSha256===sha(buffers.ledger)&&
    candidate.inventorySha256===sha(buffers.inventory),'EXTRACTION_SOURCE_HASH_MISMATCH');
  check(foundationReceipt.inputSha256.review===sha(buffers.foundationReview)&&
    foundationReceipt.inputSha256.inventory===sha(buffers.inventory),'COMMITTED_FOUNDATION_INPUT_MISMATCH');
  // Follow all foundation evidence input hashes, rather than trusting a label.
  for(const input of Object.values(foundationReview.inputs))
    check(sha(readFileSync(contained(root,input.path)))===input.sha256,'FOUNDATION_SOURCE_HASH_MISMATCH');
  const regenerated=loadExtractionIdentityReview({candidatePath:resolve(root,review.inputs.candidate.path),
    ledgerPath:resolve(root,review.inputs.ledger.path),inventoryPath:resolve(root,review.inputs.inventory.path),
    reviewPath:resolve(root,review.inputs.extractionReview.path),canonicalPath:resolve(root,review.inputs.canonicalObservation.path),
    matchIds,python},run);
  check(same(regenerated,identityReview),'RETAINED_IDENTITY_PACKET_MISMATCH');
  check(sha(readFileSync(contained(root,reviewPath)))===sha(reviewBytes),'CROSSWALK_REVIEW_CHANGED_DURING_EXTRACTION');
  for(const key of keys)check(sha(readFileSync(contained(root,review.inputs[key].path)))===sha(buffers[key]),
    'CROSSWALK_INPUT_CHANGED_DURING_EXTRACTION');
  for(const input of Object.values(foundationReview.inputs))
    check(sha(readFileSync(contained(root,input.path)))===input.sha256,'FOUNDATION_SOURCE_CHANGED_DURING_EXTRACTION');
  const archiveRoot=dirname(resolve(root,review.inputs.candidate.path));
  for(const m of identityReview.matches)for(const doc of m.documents){
    const absolute=contained(root,relative(root,resolve(archiveRoot,doc.filename)));
    const bytes=readFileSync(absolute);
    check(bytes.length===doc.bytes&&sha(bytes)===doc.sha256,'ARCHIVED_PDF_CHANGED');
  }
  return inputs;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--observation-sql')process.stdout.write(renderHistoricalEventObservationSql());
  else {
    check(args.length===3&&args[1]==='--python','Usage: node scripts/preview-historical-event-crosswalk.mjs <review.json> --python <executable> | --observation-sql');
    process.stdout.write(JSON.stringify(buildHistoricalEventCrosswalk(loadHistoricalEventInputs(args[0],process.cwd(),
      {python:args[2]})),null,2)+'\n');
  }
}
