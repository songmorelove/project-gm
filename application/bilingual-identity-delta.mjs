import {fingerprint} from './ingestion.mjs';

// Validates a frozen reviewed proposal; never chooses or reserves Player IDs.
export function validateBilingualIdentityDelta(manifest,bilingual,existingBindings,reportHash){
 if(!Array.isArray(existingBindings)||existingBindings.some(b=>!b)||!Array.isArray(bilingual?.rows)||bilingual.rows.some(r=>!r))return ['INVALID_REVIEW_INPUT'];
 if(manifest?.status!=='REVIEWED_PROPOSAL_NOT_COMMITTED'||!manifest.batchId||!manifest.reviewReference)return ['REVIEW_REQUIRED'];
 if(bilingual?.status!=='BILINGUAL_CORROBORATED_NOT_CANONICAL'||manifest.sourceReference!==bilingual.sourceReference||fingerprint(manifest.documentHashes)!==fingerprint(bilingual.documentHashes))return ['EVIDENCE_CHANGED'];
 if(manifest.expected?.reportHash!==reportHash||manifest.expected?.existingBindingsHash!==fingerprint(existingBindings))return ['BASELINE_CHANGED'];
 if(!Number.isInteger(manifest.expected.playerCount)||manifest.expected.playerCount<1||!Number.isInteger(manifest.expected.reportRevision)||manifest.expected.reportRevision<1||manifest.expected.performanceCount!==existingBindings.length)return ['INVALID_BASELINE'];
 const expected=bilingual.rows.filter(r=>!existingBindings.some(b=>b.side===r.side&&b.shirtNumber===r.shirtNumber));
 if(!Array.isArray(manifest.proposed)||manifest.proposed.length!==expected.length)return ['INCOMPLETE_DELTA'];
 const ids=new Set(),selections=new Set();
 for(const proposal of manifest.proposed){
  if(!proposal||!/^PLY_\d{6}$/.test(proposal.proposedPlayerId)||ids.has(proposal.proposedPlayerId)||existingBindings.some(b=>b.canonicalPlayerId===proposal.proposedPlayerId))return ['INVALID_PROPOSED_ID'];
  const key=JSON.stringify([proposal.side,proposal.shirtNumber]);
  if(selections.has(key))return ['DUPLICATE_SELECTION'];
  const row=expected.find(r=>r.side===proposal.side&&r.shirtNumber===proposal.shirtNumber);
  if(!row)return ['UNKNOWN_SELECTION'];
  const facts={...row};delete facts.canonicalPlayerId;
  const {proposedPlayerId,...proposedFacts}=proposal;
  if(fingerprint(facts)!==fingerprint(proposedFacts))return ['REVIEWED_FACTS_CHANGED'];
  ids.add(proposedPlayerId);selections.add(key);
 }
 // A shared birth date is not identity proof. Require the exact reviewed
 // collision group, rather than silently accepting a stale approval.
 const dates=new Map();
 for(const row of manifest.proposed){
  const group=dates.get(row.dateOfBirth)||[];
  group.push(row);dates.set(row.dateOfBirth,group);
 }
 const collisions=[...dates.entries()].filter(([,rows])=>rows.length>1);
 if(collisions.length){
  const review=manifest.sharedDobReview;
  if(collisions.length!==1||review?.decision!=='DISTINCT_PEOPLE_DOCUMENT_REVIEW'||!Array.isArray(review.selections))return ['SHARED_DOB_REVIEW_REQUIRED'];
  const [date,rows]=collisions[0];
  const keys=items=>items.map(item=>JSON.stringify(item)).sort();
  if(review.dateOfBirth!==date||fingerprint(keys(review.selections))!==fingerprint(keys(rows.map(r=>[r.side,r.shirtNumber]))))return ['SHARED_DOB_REVIEW_CHANGED'];
  const normalize=value=>value.normalize('NFKC').trim().toUpperCase();
  if(new Set(rows.map(r=>normalize(r.reportedName))).size!==rows.length||new Set(rows.map(r=>normalize(r.localName))).size!==rows.length)return ['SHARED_DOB_IDENTITY_AMBIGUOUS'];
 }else if(manifest.sharedDobReview)return ['STALE_SHARED_DOB_REVIEW'];
 return [];
}
