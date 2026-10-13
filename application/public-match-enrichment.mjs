import {fingerprint} from './ingestion.mjs';
import {projectPostMatch,reportScope,validatePostMatch} from './post-match-revisions.mjs';

// Additive identity enrichment of an unchanged accepted report. The trusted
// caller must reload current state under the same publication transaction lock.
export function preparePublicMatchEnrichment({current,expectedRevision,expectedHash,readerClubId,bindings=[],knownPlayerIds=[],existingPerformances=[],reviewReference}){
 const reject=issue=>({status:'BLOCKED',issues:[issue],inserts:[]});
 if(typeof reviewReference!=='string'||!reviewReference.trim())return reject('REVIEW_REQUIRED');
 if(!Number.isInteger(expectedRevision)||expectedRevision<1||!Number.isInteger(current?.revision)||current.revision<1)return reject('INVALID_REVISION');
 if(!Array.isArray(bindings)||!Array.isArray(knownPlayerIds)||!Array.isArray(existingPerformances))return reject('INVALID_COLLECTION');
 if(bindings.some(b=>!b||typeof b!=='object'))return reject('INVALID_REVIEWED_BINDING');
 if(!current?.report||validatePostMatch(current.report).length)return reject('INVALID_REPORT');
 if(current.sourceReference!==reportScope(current.report)||current.readerClubId!==readerClubId)return reject('SCOPE_MISMATCH');
 if(current.reportHash!==fingerprint(current.report))return reject('REPORT_HASH_MISMATCH');
 if(current.revision!==expectedRevision||current.reportHash!==expectedHash)return reject('STALE_REVIEW');
 const known=new Set(knownPlayerIds),byId=new Map(),bySelection=new Map();
 for(const p of existingPerformances){
  if(!p||p.fixtureReference!==current.sourceReference||p.revision!==current.revision||!p.canonicalPlayerId||!p.matchLocalReference||byId.has(p.canonicalPlayerId)||bySelection.has(p.matchLocalReference))return reject('INVALID_EXISTING_PERFORMANCES');
  byId.set(p.canonicalPlayerId,p);bySelection.set(p.matchLocalReference,p);
 }
 const state={[current.sourceReference]:{report:current.report,hash:current.reportHash,revision:current.revision,reviewReference:current.reviewReference,history:[]}};
 const projected=projectPostMatch(state,bindings).appearances;
 // Explicitly supplied bad links are review errors, not a successful no-op.
 if(bindings.some(b=>!b||b.fixtureReference!==current.sourceReference||!projected.some(p=>p.canonicalPlayerId&&p.canonicalPlayerId===b.canonicalPlayerId&&p.matchLocalReference===JSON.stringify([b.fixtureReference,b.side,b.shirtNumber]))))return reject('INVALID_REVIEWED_BINDING');
 const inserts=[];
 for(const p of projected.filter(p=>p.canonicalPlayerId)){
  if(!known.has(p.canonicalPlayerId))return reject('PLAYER_NOT_IN_VERIFIED_INVENTORY');
  const previous=byId.get(p.canonicalPlayerId)||bySelection.get(p.matchLocalReference);
  if(previous){
   // Review metadata may differ; football facts and identity must not.
   const oldFacts={...previous};delete oldFacts.identityReview;
   const newFacts={...p};delete newFacts.identityReview;
   if(fingerprint(oldFacts)!==fingerprint(newFacts))return reject('EXISTING_LINK_CHANGE_REQUIRES_REVIEW');
  }else inserts.push({...p,identityReview:{...p.identityReview,enrichmentReviewReference:reviewReference}});
 }
 return {status:inserts.length?'READY':'NO_CHANGE',issues:[],sourceReference:current.sourceReference,revision:current.revision,reportHash:current.reportHash,inserts};
}
