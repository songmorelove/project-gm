import {fingerprint} from './ingestion.mjs';
import {reportScope,validatePostMatch} from './post-match-revisions.mjs';

const norm=s=>s.normalize('NFKC').trim().toUpperCase();
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);

// Combines reviewed document observations with explicit, bounded identity
// decisions. Never allocates players or resolves solely by shirt/name/DOB.
// The caller must verify the source PDF bytes before using document rows.
export function reviewSelectionEvidence({reports,documents,inventory,decisions}){
  if(!Array.isArray(reports)||!reports.length||!Array.isArray(documents)||documents.length!==reports.length||!Array.isArray(inventory))throw Error('INVALID_EVIDENCE_INPUT');
  if(decisions?.status!=='REVIEWED_FOR_ROLLBACK_REHEARSAL_ONLY'||decisions.canImport!==false||!nonempty(decisions.reviewReference)||!Array.isArray(decisions.entries))throw Error('EXPLICIT_REVIEW_REQUIRED');
  if(decisions.inventoryHash!==fingerprint(inventory)||decisions.documentsHash!==fingerprint(documents))throw Error('REVIEW_EVIDENCE_DRIFT');
  const playerIds=new Set();
  for(const p of inventory){
    if(!/^PLY_\d{6}$/.test(p?.id??'')||playerIds.has(p.id)||!nonempty(p.name)||!(p.date_of_birth===null||validDate(p.date_of_birth)))throw Error('INVALID_CANONICAL_INVENTORY');
    playerIds.add(p.id);
  }
  const keys=new Set(),recordIds=new Set();
  for(const d of decisions.entries){
    const key=JSON.stringify([d.season,d.club,d.reportedName]);
    const player=inventory.find(p=>p.id===d.canonicalPlayerId);
    if(!nonempty(d.season)||!nonempty(d.club)||!nonempty(d.reportedName)||!validDate(d.dateOfBirth)||!hash(d.referenceEvidenceHash)||!nonempty(d.referenceEvidence)||
      !player||player.date_of_birth!==d.dateOfBirth||keys.has(key)||recordIds.has(JSON.stringify([d.season,d.club,d.canonicalPlayerId])))throw Error('INVALID_OR_DUPLICATE_REVIEW_DECISION');
    keys.add(key);recordIds.add(JSON.stringify([d.season,d.club,d.canonicalPlayerId]));
    if(![player.name,player.full_name,...(d.reviewedAliases??[])].filter(nonempty).some(n=>norm(n)===norm(d.reportedName)))throw Error('UNREVIEWED_NAME_ALIAS');
  }
  const seen=new Set(),usedDecisions=new Set(),rows=[],bindings=[];
  for(const report of reports){
    if(validatePostMatch(report).length)throw Error('INVALID_REPORT');
    const scope=reportScope(report);
    if(seen.has(scope))throw Error('DUPLICATE_REPORT');seen.add(scope);
    const matches=documents.filter(d=>JSON.stringify(d.sourceReference)===scope);
    if(matches.length!==1)throw Error('DOCUMENT_SCOPE_MISMATCH');
    const doc=matches[0];
    const partial=doc.status==='PARTIAL_DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY';
    if((doc.status!=='DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY'&&!partial)||!hash(doc.sha256)||!Number.isInteger(doc.pageCount)||doc.pageCount<1||!Array.isArray(doc.rows))throw Error('UNREVIEWED_DOCUMENT');
    const selected=['home','away'].flatMap(side=>report.lineups[side].map(p=>({side,...p})));
    if(doc.rows.length!==selected.length||new Set(doc.rows.map(r=>JSON.stringify(r.slice(0,2)))).size!==doc.rows.length)throw Error('DOCUMENT_COVERAGE_MISMATCH');
    let reviewedKeys=null;
    if(partial){
      if(!Array.isArray(doc.reviewedSelectionKeys)||doc.reviewedSelectionKeys.some(k=>!Array.isArray(k)||k.length!==2||!['home','away'].includes(k[0])||!Number.isInteger(k[1])))throw Error('INVALID_PARTIAL_REVIEW');
      reviewedKeys=new Set(doc.reviewedSelectionKeys.map(k=>JSON.stringify(k)));
      const selectedKeys=new Set(selected.map(p=>JSON.stringify([p.side,p.number])));
      if(reviewedKeys.size!==doc.reviewedSelectionKeys.length||[...reviewedKeys].some(k=>!selectedKeys.has(k)))throw Error('INVALID_PARTIAL_REVIEW');
    }
    const linkedIds=new Set();
    for(const p of selected){
      const row=doc.rows.find(r=>r[0]===p.side&&r[1]===p.number);
      if(!row||row[2]!==p.name||!validDate(row[3])||row[3]>=report.date||!Number.isInteger(row[4])||row[4]<1||row[4]>doc.pageCount)throw Error('DOCUMENT_SELECTION_MISMATCH');
      const decisionsForRow=decisions.entries.filter(d=>d.season===report.season&&d.club===report[p.side]&&d.reportedName===p.name);
      const decision=decisionsForRow[0];
      if(decisionsForRow.length>1||decision&&decision.dateOfBirth!==row[3])throw Error('DECISION_DOB_CONFLICT');
      if(decision){
        if(reviewedKeys&&!reviewedKeys.has(JSON.stringify([p.side,p.number])))throw Error('SELECTION_NOT_VISUALLY_REVIEWED');
        usedDecisions.add(decision);
        if(linkedIds.has(decision.canonicalPlayerId))throw Error('DUPLICATE_MATCH_IDENTITY');linkedIds.add(decision.canonicalPlayerId);
        bindings.push({fixtureReference:scope,side:p.side,shirtNumber:p.number,reportedName:p.name,club:report[p.side],canonicalPlayerId:decision.canonicalPlayerId,
          reviewReference:decisions.reviewReference,evidenceSha256:doc.sha256});
      }
      rows.push({sourceReference:scope,side:p.side,shirtNumber:p.number,name:p.name,dateOfBirth:row[3],page:row[4],
        status:decision?'REVIEWED_EXISTING_IDENTITY_FOR_REHEARSAL':'UNRESOLVED',canonicalPlayerId:decision?.canonicalPlayerId??null,documentHash:doc.sha256});
    }
  }
  if(decisions.entries.some(d=>!usedDecisions.has(d)))throw Error('UNUSED_REVIEW_DECISION');
  return {status:'REVIEWED_PARTIAL_BATCH_REHEARSAL_ONLY',canImport:false,writesPerformed:0,selectionCount:rows.length,linkedCount:bindings.length,unresolvedCount:rows.length-bindings.length,uniqueLinkedPlayers:new Set(bindings.map(b=>b.canonicalPlayerId)).size,bindings,rows};
}
