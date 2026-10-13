// Offline, explicitly reviewed existing identities. No publication command or DB client.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {committedMatch35Identities} from '../application/committed-match35-identities.mjs';
import {reviewSelectionEvidence} from '../application/selection-evidence-review.mjs';
import {projectPostMatch,reportScope,validatePostMatch} from '../application/post-match-revisions.mjs';
import {loadExpansionReview} from './preview-expansion-identities.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,base),'utf8'));

export function reviewExpansionSelections({packet,review,rawDocuments,reports,inventoryObservation,decisions,references}){
 if(packet?.status!=='EXPANSION_EVIDENCE_PACKET_NOT_APPROVAL'||packet.evidenceHash!==decisions?.evidencePacketHash||
   review.referenceHash!==fingerprint(references))throw Error('EXPANSION_REVIEW_DRIFT');
 if(inventoryObservation.status!=='READ_ONLY_CANONICAL_PLAYER_OBSERVATION'||
   inventoryObservation.fingerprint!==fingerprint(inventoryObservation.rows)||
   decisions.inventoryObservedOn!==inventoryObservation.observedOn)throw Error('PLAYER_INVENTORY_DRIFT');
 // Keep raw extraction unchanged; only the recorded visual keys are elevated to partial review.
 const documents=rawDocuments.map(doc=>{
  const matched=review.entries.filter(e=>e.folder===doc.folder);
  if(matched.length!==1||doc.status!=='EXTRACTION_ONLY_REQUIRES_VISUAL_REVIEW'||fingerprint(doc)!==matched[0].observationsHash)throw Error('RAW_OBSERVATION_DRIFT');
  return {...doc,status:'PARTIAL_DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY',reviewedSelectionKeys:matched[0].reviewedSelectionKeys};
 });
 for(const d of decisions.entries){
  const refs=references.filter(p=>p.canonicalPlayerId===d.canonicalPlayerId);
  const ref=refs[0],player=inventoryObservation.rows.find(p=>p.id===d.canonicalPlayerId);
  if(refs.length!==1||fingerprint(ref)!==d.referenceEvidenceHash||d.referenceEvidence!==ref.reviewReference)throw Error('IDENTITY_REFERENCE_DRIFT');
  if(d.season!=='2026/27'||d.club!==ref.club||d.reportedName!==ref.reportedName||d.dateOfBirth!==ref.dateOfBirth||
    player?.full_name!==d.reportedName||!Array.isArray(d.reviewedAliases)||d.reviewedAliases.length)throw Error('EXACT_IDENTITY_SCOPE_DRIFT');
  const candidates=packet.rows.filter(r=>r.club===d.club&&r.name===d.reportedName);
  if(!candidates.length||candidates.some(r=>r.gate!=='CORROBORATED_CANDIDATE_NOT_APPROVED'||r.candidates.length!==1||r.candidates[0].candidatePlayerId!==d.canonicalPlayerId))throw Error('IDENTITY_CANDIDATE_DRIFT');
 }
 const identities=reviewSelectionEvidence({reports,documents,inventory:inventoryObservation.rows,decisions});
 return {...identities,inventoryObservedOn:inventoryObservation.observedOn,newPlayers:0,
  evidenceHash:fingerprint({packetHash:packet.evidenceHash,decisions,inventoryHash:inventoryObservation.fingerprint}),
  summaries:reports.map(r=>{
   const scope=JSON.stringify(['thaileague',r.season,r.tournament,r.sourceMatchNumber]);
   const rows=identities.rows.filter(row=>row.sourceReference===scope);
   return {report:r.sourceMatchNumber,selections:rows.length,linked:rows.filter(row=>row.canonicalPlayerId!==null).length,unresolved:rows.filter(row=>row.canonicalPlayerId===null).length};
  }),
  nextGates:['Provider event state and canonical club/edition mapping','Full report event/minute consistency','Fresh database inventory and revisions','Bounded publication authorization, readback and replay','Authenticated Profile/Report QC']};
}
export function loadExpansionSelectionReview(){
 const packet=loadExpansionReview(); // checks bounded reports, PDF bytes, visual record and reference bytes
 const review=read('expansion-evidence-review.json');
 const reports=review.entries.map(e=>read(e.folder+'/report.json'));
 const identities=reviewExpansionSelections({packet,review,rawDocuments:read('expansion-selection-dob-observations.json'),
  reports,inventoryObservation:read('next-player-inventory-observation.json'),
  decisions:read('expansion-existing-player-decisions.json'),references:committedMatch35Identities});
 return {...identities,nextGates:identities.nextGates.filter(g=>g!=='Full report event/minute consistency'),
  eventReview:reviewExpansionEvents(read('expansion-match-event-review.json'),reports,identities.bindings)};
}
export function reviewExpansionEvents(review,reports,bindings){
 if(review?.status!=='VISUAL_EVENT_REVIEW_NOT_PUBLICATION'||review.canImport!==false||
   !Array.isArray(review.entries)||review.entries.length!==4||reports.length!==4||
   fingerprint(review.entries.map(e=>e.sourceMatchNumber))!==fingerprint([3,7,18,23])||
   new Set(reports.map(r=>r.sourceMatchNumber)).size!==4)throw Error('EVENT_REVIEW_SCOPE');
 const summaries=reports.map(report=>{
  const entries=review.entries.filter(e=>e.sourceMatchNumber===report.sourceMatchNumber),entry=entries[0];
  if(entries.length!==1||report.season!=='2026/27'||report.tournament!==226||entry.document!=='match-report-en.pdf'||
    fingerprint(entry.pages)!==fingerprint([1,2])||entry.eventsHash!==fingerprint(report.events)||entry.eventCount!==report.events.length||
    report.lineage.documents.find(d=>d.filename===entry.document)?.sha256!==entry.sha256||validatePostMatch(report).length)throw Error('EVENT_REVIEW_DRIFT');
  // Existing projection deliberately leaves minutes/assists unknown and does not persist anything.
  const view=projectPostMatch({[reportScope(report)]:{report,revision:1}},bindings);
  const linked=view.appearances.filter(p=>p.canonicalPlayerId);
  return {report:report.sourceMatchNumber,events:report.events.length,linkedSelections:linked.length,
    linkedAppearances:linked.filter(p=>p.appeared).length,linkedUnusedSubstitutes:linked.filter(p=>!p.appeared).length,
    totalPlayingMinutes:null,assists:null};
 });
 return {status:'OFFLINE_REVIEWED_EVENTS_NOT_PUBLICATION',canImport:false,writesPerformed:0,reviewedOn:review.reviewedOn,
  evidenceHash:fingerprint(review),summaries};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);if(args.length>1||args.length===1&&args[0]!=='--summary')throw Error('Usage: review-expansion-selections.mjs [--summary]');
 const result=loadExpansionSelectionReview();console.log(JSON.stringify(args[0]==='--summary'?{...result,bindings:undefined,rows:undefined}:result,null,2));
}
