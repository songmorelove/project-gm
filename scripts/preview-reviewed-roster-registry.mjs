import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {rosterRowToTeamPlayer,teamPlayerObservationReference} from '../application/team-player-observation.mjs';
import {getCommittedRosterIdentity,committedMatch35Identities} from '../application/committed-match35-identities.mjs';
import {createReviewedRosterRegistry,resolveReviewedRosterIdentity} from '../application/reviewed-roster-registry.mjs';
import {loadIdentityPublicationEvidence} from '../validation/pipe03-identity-publication-evidence.mjs';
import {prepareBilingualIdentityPublication} from '../application/bilingual-identity-publication.mjs';
import {squad,squadSeason} from '../app/squad-data.ts';
import {loadNextBatchRehearsal} from './prepare-next-batch-rehearsal.mjs';
import {prepareNextPublicationCandidate} from './prepare-next-publication-candidate.mjs';
import {checkNextLocalEvidence} from './check-next-local-evidence.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+name,import.meta.url),'utf8'));
export function previewReviewedRosterRegistry(){
 const receipt=read('round4-card-1/identity-publication-record.json');
 const plan=prepareBilingualIdentityPublication(loadIdentityPublicationEvidence());
 if(receipt.status!=='COMMITTED_VALIDATION'||receipt.independentReadback!=='COMMITTED'||plan.manifestHash!==receipt.manifestHash||plan.receipt?.digest!==receipt.receiptDigest)throw Error('UNVERIFIED_PUBLISHED_IDENTITY_RECEIPT');
 const records=[],observations=[];
 for(const file of ['pattaya-players.json','phrae-players.json']){
  const dataset=read(file),scope={providerNamespace:'thaileague',season:'2026/27',tournamentId:226,providerClubId:Number(dataset.sourceIdentifiers.club),snapshotVersion:'roster-2026-09-25-v1',snapshotHash:fingerprint(dataset),club:dataset.clubName};
  const refs=new Set();
  for(const [i,row] of dataset.rows.entries()){
   const player=rosterRowToTeamPlayer(dataset,row,i),observationReference=teamPlayerObservationReference(player);
   if(refs.has(observationReference))throw Error('DUPLICATE_SOURCE_OBSERVATION');refs.add(observationReference);
   const identity=getCommittedRosterIdentity(dataset.clubName,player);
   observations.push({scope,player,legacyIdentity:identity});
   if(identity)records.push({status:'COMMITTED_VALIDATION',scope,observation:player,observationReference,canonicalPlayerId:identity.canonicalPlayerId,dateOfBirth:identity.dateOfBirth,reviewReference:identity.reviewReference,evidenceSha256:identity.evidenceSha256,publicationReceiptDigest:receipt.receiptDigest});
  }
 }
 const registry=createReviewedRosterRegistry(records);
 for(const row of observations){
  const resolved=resolveReviewedRosterIdentity(registry,row.scope,row.player);
  if((resolved?.canonicalPlayerId??null)!==(row.legacyIdentity?.canonicalPlayerId??null)||(resolved?.dateOfBirth??null)!==(row.legacyIdentity?.dateOfBirth??null))throw Error('PROFILE_PARITY_FAILED');
 }
 if(registry.length!==committedMatch35Identities.length)throw Error('MISSING_COMMITTED_BINDING');
 return {status:'PARITY_PREVIEW_NOT_CONSUMER_SWITCH',registry,observations,summary:{observations:observations.length,linked:registry.length,unresolved:observations.length-registry.length,registryHash:fingerprint(records),consumerSwitched:false,databaseWrites:0}};
}
// These pins identify the existing evidence being proposed for a NEW roster-row
// review. They are not approval of that review or a publication receipt.
const teroPins=Object.freeze({
 dataset:'8e6d69c1b149c38462243aae526750933a235aa3bea5f222263c7afa69cfa033',
 baseline:'c4274f01ce7255d4bfe5f008ee8b9412cc90bda88d5f0ae1a685e8a39600f896',
 decisions:'8be28ab53826bcacf6da07ca21264d2004d98b284d073fd50a3d6ea4f29b28b7',
 documents:'5a2b96d91ba3195d67c152a28897e49765c775ad210ce3fa2fe312fd843c6d04',
 localDocuments:'24dd7e597a9ce9e075a205391542e3079a41ba9fc6c20d2fe9a8e0443f49a27d',
 reports:'0590f836fe2c594cdba452272182c208387f791922fd050a5dcf5952d26429d3',
});
const next4ManifestHash='0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a';
const norm=value=>value.normalize('NFKC').trim().toUpperCase();

export function loadTeroRosterReviewEvidence(){
 // Existing offline loaders verify PDF bytes, reviewed decisions and references.
 // No hosted rehearsal, preflight, replay or database client runs here.
 const batch=loadNextBatchRehearsal();
 checkNextLocalEvidence();
 if(prepareNextPublicationCandidate(batch).manifestHash!==next4ManifestHash)throw Error('TERO_PUBLICATION_REFERENCE_DRIFT');
 return {dataset:read('next-tero-roster-observation.json'),baseline:{squadSeason,squad},
  decisions:read('next-existing-player-decisions.json'),documents:read('next-selection-dob-observations.json'),
  localDocuments:read('next-selection-local-observations.json'),reports:batch.inputs.map(i=>i.reportPublication.report)};
}

export function buildTeroRosterReviewPacket(evidence){
 // Fixed corpus: changed snapshots or modified/duplicated decisions require a
 // separate review. Recomputing caller-provided hashes cannot approve them.
 for(const [key,expected] of Object.entries(teroPins))if(fingerprint(evidence?.[key])!==expected)throw Error(`TERO_REVIEW_EVIDENCE_DRIFT:${key}`);
 const {dataset,baseline,decisions,documents,localDocuments,reports}=evidence;
 const scope={providerNamespace:'thaileague',season:'2026/27',tournamentId:226,providerClubId:94,
  snapshotVersion:'roster-2026-09-30-v1',snapshotHash:teroPins.dataset,club:dataset.clubName};
 const ownDecisions=decisions.entries.filter(d=>d.club===dataset.clubName&&d.season===scope.season);
 if(new Set(ownDecisions.map(d=>norm(d.reportedName))).size!==ownDecisions.length||new Set(ownDecisions.map(d=>d.canonicalPlayerId)).size!==ownDecisions.length)throw Error('TERO_AMBIGUOUS_DECISION');
 const selectedKeys=new Set(),candidateIds=new Set();
 const rows=dataset.rows.map((row,index)=>{
  const observation=rosterRowToTeamPlayer(dataset,row,index);
  const localNames=dataset.localNames.filter(r=>r[0]===observation.shirtNumber);
  if(localNames.length!==1)throw Error('TERO_AMBIGUOUS_ROSTER_ROW');
  const matching=ownDecisions.filter(d=>norm(d.reportedName)===norm(observation.name));
  if(matching.length>1)throw Error('TERO_AMBIGUOUS_DECISION');
  const decision=matching[0],reference=decision?baseline.squad.find(p=>p.id===decision.canonicalPlayerId):null;
  if(decision&&(!reference||fingerprint(reference)!==decision.referenceEvidenceHash||reference.dateOfBirth!==decision.dateOfBirth||candidateIds.has(reference.id)))throw Error('TERO_CONFLICTING_REFERENCE');
  if(reference)candidateIds.add(reference.id);
  const selections=[];
  for(const doc of documents){
   const report=reports.find(r=>r.sourceMatchNumber===doc.sourceReference[3]);
   const peers=localDocuments.filter(d=>JSON.stringify(d.sourceReference)===JSON.stringify(doc.sourceReference));
   if(!report||peers.length!==1)throw Error('TERO_DOCUMENT_SCOPE_CONFLICT');
   const local=peers[0];
   for(const entry of doc.rows.filter(r=>report[r[0]]===dataset.clubName&&r[1]===observation.shirtNumber&&norm(r[2])===norm(observation.name))){
    const key=JSON.stringify([...doc.sourceReference,entry[0],entry[1]]),localRows=local.rows.filter(r=>r[0]===entry[0]&&r[1]===entry[1]);
    if(selectedKeys.has(key)||localRows.length!==1||localRows[0][3]!==entry[3]||decision&&(decision.reportedName!==entry[2]||decision.dateOfBirth!==entry[3]))throw Error('TERO_SELECTION_CONFLICT');
    selectedKeys.add(key);
    const thai=localRows[0],glyphIssue=/[\uE000-\uF8FF]/u.test(thai[2]);
    if(decision&&(glyphIssue||norm(thai[2])!==norm(localNames[0][1])))throw Error('TERO_LOCAL_NAME_REVIEW_REQUIRED');
    selections.push({selectionKey:key,reportNumber:report.sourceMatchNumber,reportHash:fingerprint(report),side:entry[0],shirtNumber:entry[1],
     reportedName:entry[2],documentDateOfBirth:entry[3],localTextReviewRequired:glyphIssue,
     english:{path:`data-staging/thai-league-2/2026-27/${doc.folder}/${doc.document}`,page:entry[4],sha256:doc.sha256,reportedName:entry[2]},
     thai:{path:`data-staging/thai-league-2/2026-27/${local.folder}/${local.document}`,page:thai[4],sha256:local.sha256,reportedName:thai[2]},
     reviewedMatchDecisionHash:decision?fingerprint(decision):null});
   }
  }
  if(decision&&!selections.length)throw Error('TERO_REVIEW_WITHOUT_SELECTION');
  // Expose the pinned canonical name evidence separately from document/roster
  // agreement. A missing Thai alias is not a conflicting spelling, and neither
  // comparison approves a roster binding or changes the historical decision.
  let localNameComparison=null;
  if(reference){
   const baselineNames=[...new Set([reference.name,reference.fullName,...reference.aliases])];
   const matchedBaselineNames=baselineNames.filter(name=>norm(name)===norm(localNames[0][1]));
   const baselineThaiNames=baselineNames.filter(name=>/\p{Script=Thai}/u.test(name));
   localNameComparison={normalization:'NFKC_TRIM_UPPERCASE',observedLocalName:localNames[0][1],
    baselineThaiNames,matchedBaselineNames,normalizedMatch:matchedBaselineNames.length>0,
    status:matchedBaselineNames.length?'MATCHES_BASELINE_NAME_OR_ALIAS':baselineThaiNames.length?'DIFFERENT_BASELINE_THAI_NAME':'NO_BASELINE_THAI_NAME'};
  }
  return {status:'REVIEW_REQUIRED',canPublish:false,canonicalPlayerId:null,observation,localName:localNames[0][1],
   observationReference:teamPlayerObservationReference(observation),observationHash:fingerprint({observation,localName:localNames[0][1]}),
   evidenceState:decision?'REVIEWED_MATCH_IDENTITY_CANDIDATE':selections.length?'DOCUMENT_OBSERVATION_WITHOUT_REVIEWED_CANONICAL_LINK':'ROSTER_OBSERVATION_ONLY',
   candidate:decision?{candidateCanonicalPlayerId:reference.id,baselineName:reference.name,baselineDateOfBirth:reference.dateOfBirth,
    baselineFullName:reference.fullName,baselineAliases:[...reference.aliases],localNameComparison,
    baselineReference:decision.referenceEvidence,baselineReferenceHash:decision.referenceEvidenceHash,decisionHash:fingerprint(decision),
    decisionReviewReference:decisions.reviewReference,baselineShirt:reference.shirtNumber,observedShirt:observation.shirtNumber,
    shirtComparison:reference.shirtNumber===null?'BASELINE_UNKNOWN':reference.shirtNumber===observation.shirtNumber?'SAME':'DIFFERENT_DATED_OBSERVATIONS'}:null,
   selections,missingEvidence:decision?['Explicit review binding this exact roster snapshot/row to the existing canonical identity; match-selection approval does not approve this row']:
    ['Reviewed canonical identity evidence; absence of a reviewed decision does not establish a new person']};
 });
 const candidates=rows.filter(r=>r.candidate),withoutSelections=rows.filter(r=>!r.selections.length);
 const summary={rosterObservations:rows.length,reviewCandidates:candidates.length,withoutReviewedCanonicalLink:rows.length-candidates.length,
  rosterOnlyObservations:withoutSelections.length,documentObservationsWithoutReviewedCanonicalLink:rows.filter(r=>!r.candidate&&r.selections.length).length,
  matchedSelections:selectedKeys.size,reviewedMatchSelections:candidates.reduce((n,r)=>n+r.selections.length,0),unresolvedRosterBindings:rows.length,approvedBindings:0,
  differingKnownShirts:candidates.filter(r=>r.candidate.shirtComparison==='DIFFERENT_DATED_OBSERVATIONS').length};
 if(summary.reviewCandidates!==15||summary.matchedSelections!==90||summary.reviewedMatchSelections!==48)throw Error('TERO_REVIEW_COVERAGE_DRIFT');
 return {status:'REVIEW_REQUIRED',canPublish:false,canImport:false,databaseWrites:0,liveDatabaseChecked:false,canonicalBindings:[],scope,
  sourceContext:{baselinePath:'app/squad-data.ts',baselineCutoff:baseline.squadSeason.cutoff,
   rosterPath:'data-staging/thai-league-2/2026-27/next-tero-roster-observation.json',rosterObservedOn:dataset.observedOn,rosterSourceUrl:dataset.sourceUrl,
   decisionsPath:'data-staging/thai-league-2/2026-27/next-existing-player-decisions.json',
   meaning:'Dated observations only; this packet does not establish current registration, membership or shirt effective dates.'},
  sourceHashes:{...teroPins},publicationProvenance:{document:'docs/PIPE03_NEXT4_COMMITTED.md',manifestHash:next4ManifestHash,
   meaning:'Historical four-report publication documentation; regenerated candidate agrees with its recorded manifest. No Tero roster-row receipt exists in this packet.',
   receiptVerified:false,currentReadbackPerformed:false},summary,rows,evidenceHash:fingerprint({scope,sourceHashes:teroPins,rows})};
}

export function previewTeroRosterReview(){return buildTeroRosterReviewPacket(loadTeroRosterReviewEvidence());}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length>1||args.length===1&&args[0]!=='--tero-review')throw Error('Usage: preview-reviewed-roster-registry.mjs [--tero-review]');
 console.log(JSON.stringify(args.length?previewTeroRosterReview():previewReviewedRosterRegistry().summary,null,2));
}
