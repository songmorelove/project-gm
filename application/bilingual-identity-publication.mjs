import {fingerprint} from './ingestion.mjs';
import {validateBilingualIdentityDelta} from './bilingual-identity-delta.mjs';
import {projectPostMatch} from './post-match-revisions.mjs';
import {createIdentityBatchReceipt} from './identity-batch-receipt.mjs';

// Trusted, bounded match35 publication, not a general automatic identity matcher.
export function prepareBilingualIdentityPublication({manifest,reviewed,report,existingBindings,english,local}){
 const issues=validateBilingualIdentityDelta(manifest,reviewed,existingBindings,fingerprint(report));
 if(issues.length)throw Error(issues.join(','));
 if(manifest.batchId!=='PIPE03_MATCH35_BILINGUAL_20260929'||manifest.proposed.length!==37||manifest.reviewedOn!=='2026-09-29'||english.sha256!==manifest.documentHashes[0]||local.sha256!==manifest.documentHashes[1])throw Error('BATCH_SCOPE_CHANGED');
 const sourceId='SRC_PIPE03_MATCH35_TH_REVIEW';
 const reviewReference=manifest.batchId+'; '+manifest.reviewReference;
 const bindings=[...existingBindings,...manifest.proposed.map(r=>({fixtureReference:manifest.sourceReference,side:r.side,shirtNumber:r.shirtNumber,canonicalPlayerId:r.proposedPlayerId,reportedName:r.reportedName,club:report[r.side],reviewReference,evidenceSha256:english.sha256}))];
 const rows={players:[],sources:[{id:sourceId,source_name:'Thai League match 35 bilingual identity review',source_url:local.documentUrl,data_category:'PublicFact'}],policies:[{id:sourceId,namespace:'thaileague:2026-27:226:35:bilingual-review',rights:'OfficialApproved',reference:reviewReference+'; official bilingual documents and season roster reviewed; no redistribution license asserted'}],observations:[],facts:[],performances:[]};
 for(const r of manifest.proposed){
  rows.players.push({id:r.proposedPlayerId,name:r.reportedName,full_name:r.reportedName,date_of_birth:r.dateOfBirth});
  for(const [lang,doc,name,source] of [['EN',english,r.reportedName,'SRC_PIPE03_MATCH35'],['TH',local,r.localName,sourceId]]){
   const id='OBS_PIPE03_BILINGUAL_'+lang+'_'+r.proposedPlayerId;
   rows.observations.push({id,source_id:source,source_player_id:null,reference:'match35:'+r.side+':'+r.shirtNumber,player_id:r.proposedPlayerId,state:'Verified',review_basis:'IndependentEvidence',review_reference:reviewReference+'; sha256 '+doc.sha256,observed_name:name});
   if(lang==='EN')for(const [field,value] of [['officialName',r.reportedName],['dob',r.dateOfBirth]])rows.facts.push({id:'FACT_PIPE03_BILINGUAL_'+field+'_'+r.proposedPlayerId,player_id:r.proposedPlayerId,observation_id:id,field,value,state:'Verified'});
  }
 }
 const ids=new Set(rows.players.map(p=>p.id));
 const projected=projectPostMatch({[manifest.sourceReference]:{report,hash:manifest.expected.reportHash,revision:manifest.expected.reportRevision}},bindings).appearances;
 rows.performances=projected.filter(p=>ids.has(p.canonicalPlayerId)).map(p=>({source_reference:manifest.sourceReference,revision:manifest.expected.reportRevision,player_id:p.canonicalPlayerId,performance:{...p,identityReview:{...p.identityReview,enrichmentReviewReference:reviewReference}}}));
 if(rows.performances.length!==37)throw Error('INCOMPLETE_PERFORMANCE_PROJECTION');
 const receipt=createIdentityBatchReceipt({batchId:manifest.batchId,sourceReference:manifest.sourceReference,revision:manifest.expected.reportRevision,reportHash:manifest.expected.reportHash,rows});
 return {manifestHash:fingerprint(manifest),expected:manifest.expected,reviewedOn:manifest.reviewedOn,readerClubId:'CLB_POLICE_TERO',bindings,rows,receipt};
}
