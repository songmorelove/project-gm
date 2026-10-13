import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {loadNextBatchRehearsal} from './prepare-next-batch-rehearsal.mjs';
import {checkNextLocalEvidence} from './check-next-local-evidence.mjs';
import {squad} from '../app/squad-data.ts';

// Groups observations for review only. Repeated rows are not verified people;
// a DOB collision is a warning, never a proposed canonical binding.
export function previewNextUnresolvedIdentities(){
 const batch=loadNextBatchRehearsal(),local=checkNextLocalEvidence();
 const inventory=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/next-player-inventory-observation.json',import.meta.url),'utf8')).rows;
 const groups=new Map();
 for(const row of batch.identities.rows.filter(r=>r.status==='UNRESOLVED')){
  const scope=JSON.parse(row.sourceReference);
  const matches=local.rows.filter(r=>r.report===scope[3]&&r.side===row.side&&r.shirtNumber===row.shirtNumber);
  if(matches.length!==1||matches[0].englishName!==row.name||matches[0].dateOfBirth!==row.dateOfBirth)throw Error('UNRESOLVED_EVIDENCE_CONFLICT');
  const evidence=matches[0],key=JSON.stringify([scope[1],scope[2],evidence.club,row.name,row.dateOfBirth]);
  if(!groups.has(key))groups.set(key,{observationKey:key,season:scope[1],tournament:scope[2],club:evidence.club,reportedName:row.name,dateOfBirth:row.dateOfBirth,localNames:[],selections:[],dobCollisionCandidates:inventory.filter(p=>p.date_of_birth===row.dateOfBirth).map(p=>({id:p.id,name:p.name})),canonicalPlayerId:null});
  const group=groups.get(key);
  if(!group.localNames.includes(evidence.localName))group.localNames.push(evidence.localName);
  group.selections.push({report:scope[3],side:row.side,shirtNumber:row.shirtNumber,evidenceStatus:evidence.status});
 }
 const rows=[...groups.values()].map(g=>({...g,reviewGate:g.selections.some(s=>s.evidenceStatus!=='DOCUMENT_ROSTER_CORROBORATED_NOT_CANONICAL')?'DOCUMENT_TEXT_REVIEW':g.dobCollisionCandidates.length?'EXISTING_PERSON_COLLISION_REVIEW':'CANONICAL_IDENTITY_REVIEW'}));
 const summary={unresolvedSelections:rows.reduce((n,r)=>n+r.selections.length,0),observationGroups:rows.length,groupsWithDobCollision:rows.filter(r=>r.dobCollisionCandidates.length).length,textReviewGroups:rows.filter(r=>r.reviewGate==='DOCUMENT_TEXT_REVIEW').length,byClub:Object.fromEntries([...new Set(rows.map(r=>r.club))].map(club=>[club,{groups:rows.filter(r=>r.club===club).length,selections:rows.filter(r=>r.club===club).reduce((n,r)=>n+r.selections.length,0)}]))};
 if(summary.unresolvedSelections!==batch.summary.unresolvedSelections)throw Error('UNRESOLVED_COVERAGE_MISMATCH');
 return {status:'REVIEW_QUEUE_NOT_IDENTITY_APPROVAL',canImport:false,newPlayerAllocations:0,evidenceHash:fingerprint({local:local.summary.evidenceHash,inventory,rows}),summary,rows};
}
// A review view over the existing queue, not another identity registry or import path.
// Even an exact name match is evidence for a reviewer, never approval to bind a person.
export function buildCollisionReview({queue,referenceSquad,englishDocuments,localDocuments,club='Police Tero FC'}){
 if(queue?.status!=='REVIEW_QUEUE_NOT_IDENTITY_APPROVAL'||queue.canImport!==false||!Array.isArray(queue.rows)||new Set(referenceSquad.map(p=>p.id)).size!==referenceSquad.length)throw Error('COLLISION_REVIEW_INPUT');
 const groups=queue.rows.filter(g=>g.club===club&&g.dobCollisionCandidates.length>0);
 if(new Set(groups.map(g=>g.observationKey)).size!==groups.length)throw Error('DUPLICATE_COLLISION_GROUP');
 const seen=new Set();
 const normalize=s=>s.normalize('NFKC').trim().toUpperCase();
 const documentEvidence=(documents,g,s,language)=>{
  const docs=documents.filter(d=>JSON.stringify(d.sourceReference)===JSON.stringify(['thaileague',g.season,g.tournament,s.report]));
  if(docs.length!==1)throw Error('COLLISION_DOCUMENT_SCOPE');
  const d=docs[0];
  if(d.status!=='DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY'||!/^starting-list-(en|th)\.pdf$/.test(d.document)||d.document!==`starting-list-${language}.pdf`||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(d.folder)||!/^[a-f0-9]{64}$/.test(d.sha256))throw Error('COLLISION_DOCUMENT_LINEAGE');
  const matches=d.rows.filter(r=>r[0]===s.side&&r[1]===s.shirtNumber);
  if(matches.length!==1)throw Error('COLLISION_SELECTION_AMBIGUOUS');
  const row=matches[0];
  if(row[3]!==g.dateOfBirth||!Number.isInteger(row[4])||row[4]<1||row[4]>d.pageCount||(language==='en'?row[2]!==g.reportedName:!g.localNames.includes(row[2])))throw Error('COLLISION_SELECTION_DRIFT');
  return {path:`data-staging/thai-league-2/2026-27/${d.folder}/${d.document}`,page:row[4],documentName:row[2],sha256:d.sha256};
 };
 const rows=groups.map(g=>{
  if(g.canonicalPlayerId!==null||g.season!=='2026/27'||g.tournament!==226)throw Error('COLLISION_SCOPE_OR_APPROVAL_DRIFT');
  const candidates=g.dobCollisionCandidates.map(candidate=>{
   const reference=referenceSquad.find(p=>p.id===candidate.id);
   if(!reference||reference.dateOfBirth!==g.dateOfBirth||reference.name!==candidate.name)throw Error('COLLISION_REFERENCE_DRIFT');
   const names=[reference.name,reference.fullName,...(reference.aliases??[])].filter(Boolean);
   return {candidatePlayerId:reference.id,name:reference.name,fullName:reference.fullName,aliases:reference.aliases??[],dateOfBirth:reference.dateOfBirth,
    shirtNumber:reference.shirtNumber,shirtNumberStatus:reference.shirtNumberStatus,sourceUrl:reference.squadSourceUrl,lastUpdatedAt:reference.lastUpdatedAt,
    referenceSha256:fingerprint(reference),exactReviewedNameMatch:names.some(n=>normalize(n)===normalize(g.reportedName)),
    meaning:'DOB collision candidate only; source URL is a stored reference, not newly retrieved evidence'};
  });
  const selections=g.selections.map(s=>{
   const key=JSON.stringify([g.season,g.tournament,s.report,s.side,s.shirtNumber]);
   if(seen.has(key))throw Error('DUPLICATE_COLLISION_SELECTION');seen.add(key);
   return {...s,english:documentEvidence(englishDocuments,g,s,'en'),local:documentEvidence(localDocuments,g,s,'th')};
  });
  return {observationKey:g.observationKey,reportedName:g.reportedName,localNames:g.localNames,dateOfBirth:g.dateOfBirth,club:g.club,candidates,selections,
   outcome:'UNRESOLVED',canonicalPlayerId:null,
   missingEvidence:['Independent evidence connecting the reported full/local name to the existing Squad identity','Explicit identity review; DOB, shirt or transliteration alone cannot approve a link'],
   publicationGate:'Separate versioned correction review, current revisions and write authorization required; this packet is not a manifest'};
 });
 const reportNumbers=[...new Set(rows.flatMap(r=>r.selections.map(s=>s.report)))].sort((a,b)=>a-b);
 return {status:'COLLISION_EVIDENCE_PACKET_NOT_APPROVAL',canImport:false,writesPerformed:0,newPlayerAllocations:0,sourceQueueHash:queue.evidenceHash,
  evidenceHash:fingerprint({queueHash:queue.evidenceHash,rows}),summary:{club,observationGroups:rows.length,selections:seen.size,reportNumbers,
   documentFiles:new Set(rows.flatMap(r=>r.selections.flatMap(s=>[s.english.path,s.local.path]))).size,linkedSelections:0},rows};
}
export function previewCollisionReview(){
 // The original loader verifies both language PDF checksums and canonical snapshots.
 const queue=previewNextUnresolvedIdentities();
 const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
 const read=name=>JSON.parse(readFileSync(new URL(name,base),'utf8'));
 return buildCollisionReview({queue,referenceSquad:squad,englishDocuments:read('next-selection-dob-observations.json'),localDocuments:read('next-selection-local-observations.json')});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length>1||args.length===1&&args[0]!=='--collision-review')throw Error('Usage: preview-next-unresolved-identities.mjs [--collision-review]');
 console.log(JSON.stringify(args[0]==='--collision-review'?previewCollisionReview():previewNextUnresolvedIdentities(),null,2));
}
