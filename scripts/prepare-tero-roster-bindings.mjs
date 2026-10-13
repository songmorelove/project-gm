// New exact-row review plus SELECT-only proof of an EXISTING publication.
// This is not a player import or a COMMITTED_VALIDATION roster receipt.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {createReviewedRosterRegistry} from '../application/reviewed-roster-registry.mjs';
import {previewTeroRosterReview} from './preview-reviewed-roster-registry.mjs';
import {loadTeroPublicationAuditExpectations} from '../validation/pipe03-tero-publication-audit.mjs';

const pins=Object.freeze({
 packet:'59c8af3a74ad2fec08a819843bd8cc03341927957c5222800df9db8b9be46989',
 review:'29f5eae220b0f19e942d18d50a11839d8197af57c961c0efc6797fe7b72d0e02',
 publication:'92aab4cb27594b961a55bcd1854add925156f4bdb06ad3b25cdca59eed5419c9',
});
const read=name=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+name,import.meta.url),'utf8'));
export function loadTeroRosterBindingEvidence(){return {
 packet:previewTeroRosterReview(),review:read('tero-roster-row-review.json'),publication:read('tero-existing-publication-readback.json'),
};}

export function prepareTeroRosterBindings(evidence=loadTeroRosterBindingEvidence()){
 const {packet,review,publication}=evidence;
 // Fixed trusted pins, never caller-provided approval hashes. A fresh snapshot,
 // correction or new identity needs a new explicit review, not auto acceptance.
 if(!packet||packet.evidenceHash!==pins.packet||fingerprint(packet)!==fingerprint(previewTeroRosterReview()))throw Error('TERO_PACKET_DRIFT');
 if(fingerprint(review)!==pins.review)throw Error('TERO_ROW_REVIEW_DRIFT');
 if(fingerprint(publication)!==pins.publication)throw Error('TERO_PUBLICATION_READBACK_DRIFT');
 const expected=loadTeroPublicationAuditExpectations();
 if(review.status!=='REVIEWED_EXACT_SNAPSHOT_ROWS'||review.rosterPacketHash!==packet.evidenceHash||fingerprint(review.scope)!==fingerprint(packet.scope)||review.entries.length!==15||review.unresolvedRows!==18)throw Error('TERO_EXACT_ROW_REVIEW_REQUIRED');
 if(publication.status!=='EXISTING_PUBLICATION_VERIFIED'||publication.issues.length||!publication.currentPublicationVerified||!publication.historicalPayloadsMatch||publication.databaseWrites!==0||publication.mode!=='SELECT_ONLY'||publication.projectRef!==expected.projectRef||publication.manifestHash!==expected.manifestHash||publication.rosterPacketHash!==packet.evidenceHash||fingerprint(publication.canonicalPlayers)!==fingerprint(expected.players)||publication.canonicalPlayersHash!==fingerprint(expected.players))throw Error('TERO_EXISTING_PUBLICATION_REQUIRED');
 const expectedEvents=expected.commands.map(c=>({eventId:c.event.id,sourceReference:c.sourceReference,eventRevision:c.eventRevision,reportRevision:c.reportRevision,
  eventHash:c.eventHash,reportHash:c.reportHash,performanceHash:c.performanceHash,performanceCount:c.performances.length,canonicalPlayerIds:c.performances.map(p=>p.canonicalPlayerId).sort()}));
 if(fingerprint(publication.events)!==fingerprint(expectedEvents))throw Error('TERO_PUBLICATION_SCOPE_DRIFT');
 const records=review.entries.map(decision=>{
  const rows=packet.rows.filter(r=>r.observation.rowKey===decision.rowKey),row=rows[0],candidate=row?.candidate;
  if(rows.length!==1||!candidate||decision.observationReference!==row.observationReference||decision.observationHash!==row.observationHash||decision.canonicalPlayerId!==candidate.candidateCanonicalPlayerId||decision.dateOfBirth!==candidate.baselineDateOfBirth||decision.canonicalReferenceHash!==candidate.baselineReferenceHash||decision.priorMatchDecisionHash!==candidate.decisionHash||decision.shirtComparison!==candidate.shirtComparison||decision.localNameComparison!==candidate.localNameComparison.status)throw Error('TERO_ROW_DECISION_MISMATCH');
  const canonical=publication.canonicalPlayers.find(p=>p.id===decision.canonicalPlayerId);
  if(canonical?.date_of_birth!==decision.dateOfBirth||!row.selections.length||row.selections.some(s=>!publication.events.some(e=>e.sourceReference===JSON.stringify(['thaileague',packet.scope.season,packet.scope.tournamentId,s.reportNumber])&&e.reportHash===s.reportHash&&e.canonicalPlayerIds.includes(decision.canonicalPlayerId))))throw Error('TERO_CANONICAL_PUBLICATION_MISMATCH');
  return {status:'REVIEWED_SNAPSHOT_EXISTING_PUBLICATION',scope:packet.scope,observation:row.observation,observationReference:row.observationReference,
   canonicalPlayerId:decision.canonicalPlayerId,dateOfBirth:decision.dateOfBirth,reviewReference:review.reviewReference,
   evidenceSha256:fingerprint({row,decision,publicationVerificationHash:pins.publication}),
   rosterReviewHash:pins.review,publicationVerificationHash:pins.publication,existingPublicationManifestHash:publication.manifestHash};
 });
 const registry=createReviewedRosterRegistry(records);
 return {status:'REVIEWED_SNAPSHOT_BINDINGS',records:registry,summary:{observations:33,linked:registry.length,unresolved:33-registry.length,
  databaseWrites:0,existingPublicationObservedAt:publication.observedAt,registryHash:fingerprint(registry)}};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(prepareTeroRosterBindings(),null,2));
