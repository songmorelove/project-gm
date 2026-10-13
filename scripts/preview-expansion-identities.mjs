// Offline triage over archived reports; not a new importer or identity registry.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {prepareNextBatchIdentityReview} from '../application/next-batch-identity-review.mjs';
import {committedMatch35Identities} from '../application/committed-match35-identities.mjs';

const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const scope=[['round1-card-33',3],['round1-card-30',7],['round2-card-18',18],['round3-card-14',23]];
const columns=['side','shirtNumber','documentName','dateOfBirth','page'];
const headerFields=['season','tournament','sourceMatchNumber','date','kickoff','venue','home','away','homeScore','awayScore'];
const referencePaths=['round4-card-1/reviewed-identity-delta.json','round4-card-1/identity-publication-record.json','round4-card-1/identity-observations-th.json','round4-card-1/starting-list-th.pdf'];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const requireEqual=(a,b,message)=>{if(fingerprint(a)!==fingerprint(b))throw Error(message);};

export function buildExpansionReview({reports,documents,review,identities}){
  if(review?.status!=='EXPANSION_EVIDENCE_REVIEW_NOT_IDENTITY_APPROVAL'||!Array.isArray(reports)||!Array.isArray(documents)||!Array.isArray(review.entries)||reports.length!==4||documents.length!==4||review.entries.length!==4)throw Error('EXPANSION_SCOPE');
  requireEqual(review.entries.map(e=>[e.folder,e.header.sourceMatchNumber]),scope,'EXPANSION_SCOPE');
  if(fingerprint(identities)!==review.referenceHash)throw Error('REFERENCE_DRIFT');
  const inventory=identities.map(p=>({id:p.canonicalPlayerId,club:p.club,season:'2026/27',shirtNumber:p.shirtNumber,
    names:[p.reportedName,...(p.rosterName?[p.rosterName]:[])],reference:p.reviewReference}));
  const queue=prepareNextBatchIdentityReview(reports,inventory);
  const byId=new Map(identities.map(p=>[p.canonicalPlayerId,p]));
  const evidence=new Map();
  for(const [index,entry] of review.entries.entries()){
    const report=reports[index],document=documents[index];
    if(report.season!=='2026/27'||report.tournament!==226)throw Error('EDITION_SCOPE');
    requireEqual(Object.fromEntries(headerFields.map(k=>[k,report[k]])),entry.header,'HEADER_DRIFT');
    requireEqual(document.sourceReference,['thaileague',report.season,report.tournament,report.sourceMatchNumber],'DOCUMENT_SCOPE');
    if(document.folder!==entry.folder||document.document!=='starting-list-en.pdf'||document.status!=='EXTRACTION_ONLY_REQUIRES_VISUAL_REVIEW'||document.pageCount!==2)throw Error('DOCUMENT_SCOPE');
    requireEqual(document.columns,columns,'OBSERVATION_COLUMNS');
    if(fingerprint(document)!==entry.observationsHash)throw Error('OBSERVATION_DRIFT');
    const pdf=report.lineage.documents.filter(d=>d.filename===document.document);
    if(pdf.length!==1||pdf[0].sha256!==document.sha256)throw Error('DOCUMENT_LINEAGE');
    const keys=entry.reviewedSelectionKeys.map(k=>JSON.stringify(k));
    if(new Set(keys).size!==keys.length)throw Error('DUPLICATE_VISUAL_KEY');
    const seen=new Set();
    for(const row of document.rows){
      if(!Array.isArray(row)||row.length!==5||!['home','away'].includes(row[0])||!Number.isInteger(row[1])||!validDate(row[3])||!Number.isInteger(row[4])||row[4]<1||row[4]>document.pageCount)throw Error('INVALID_OBSERVATION');
      const key=JSON.stringify(row.slice(0,2));
      if(seen.has(key))throw Error('DUPLICATE_OBSERVATION');seen.add(key);
      const selection=report.lineups[row[0]].filter(p=>p.number===row[1]);
      if(selection.length!==1||selection[0].name!==row[2])throw Error('OBSERVATION_SELECTION_DRIFT');
      evidence.set(JSON.stringify([report.sourceMatchNumber,row[0],row[1]]),{
        dateOfBirth:row[3],documentName:row[2],page:row[4],sha256:document.sha256,
        path:`data-staging/thai-league-2/2026-27/${entry.folder}/${document.document}`,
        visualReview:keys.includes(key)?'CANDIDATE_ROW_VISUALLY_CHECKED':'EXTRACTION_ONLY'});
    }
    if(document.rows.length!==report.lineups.home.length+report.lineups.away.length||keys.some(k=>!seen.has(k)))throw Error('OBSERVATION_COVERAGE');
  }
  const rows=queue.rows.map(row=>{
    const documentEvidence=evidence.get(JSON.stringify([row.sourceMatchNumber,row.side,row.shirtNumber]));
    if(!documentEvidence)throw Error('OBSERVATION_COVERAGE');
    const candidates=row.candidates.map(c=>({...c,referenceDateOfBirth:byId.get(c.candidatePlayerId).dateOfBirth,
      dobComparison:!validDate(byId.get(c.candidatePlayerId).dateOfBirth)?'REFERENCE_DOB_MISSING':byId.get(c.candidatePlayerId).dateOfBirth===documentEvidence.dateOfBirth?'MATCH':'CONFLICT'}));
    const gate=candidates.length===0?'NO_EXACT_REFERENCE_CANDIDATE':candidates.length>1?'AMBIGUOUS_REFERENCE':candidates[0].dobComparison!=='MATCH'?candidates[0].dobComparison:documentEvidence.visualReview!=='CANDIDATE_ROW_VISUALLY_CHECKED'?'VISUAL_REVIEW_REQUIRED':'CORROBORATED_CANDIDATE_NOT_APPROVED';
    return {...row,candidates,documentEvidence,gate};
  });
  const summaries=queue.summaries.map(s=>({...s,corroboratedCandidates:rows.filter(r=>r.sourceMatchNumber===s.sourceMatchNumber&&r.gate==='CORROBORATED_CANDIDATE_NOT_APPROVED').length}));
  return {...queue,status:'EXPANSION_EVIDENCE_PACKET_NOT_APPROVAL',summaries,rows,referenceHash:review.referenceHash,
    evidenceHash:fingerprint({review,reports,documents,identities}),reviewedOn:review.reviewedOn,
    nextGates:['Explicit identity review; no automatic bindings','Provider event and canonical club/edition mapping','Fresh database inventory and revision check','Bounded manifest and write authorization','Publication readback, replay and Profile/Report QC']};
}

export function loadExpansionReview(readBytes=path=>readFileSync(new URL(path,base))){
  const read=path=>JSON.parse(readBytes(path).toString('utf8'));
  const review=read('expansion-evidence-review.json'),documents=read('expansion-selection-dob-observations.json');
  requireEqual(review.entries.map(e=>[e.folder,e.header.sourceMatchNumber]),scope,'EXPANSION_SCOPE');
  requireEqual(review.referenceFiles.map(f=>f.path),referencePaths,'REFERENCE_SCOPE');
  for(const ref of review.referenceFiles)if(sha(readBytes(ref.path))!==ref.sha256)throw Error('REFERENCE_FILE_DRIFT');
  const reports=review.entries.map(entry=>{
    const bytes=readBytes(entry.folder+'/report.json');
    if(sha(bytes)!==entry.reportFileSha256)throw Error('REPORT_FILE_DRIFT');
    const report=JSON.parse(bytes.toString('utf8'));
    for(const filename of ['starting-list-en.pdf','match-report-en.pdf']){
      const docs=report.lineage.documents.filter(d=>d.filename===filename);
      if(docs.length!==1||sha(readBytes(entry.folder+'/'+filename))!==docs[0].sha256)throw Error('PDF_DRIFT');
      if(filename==='match-report-en.pdf'&&docs[0].sha256!==entry.matchReportSha256)throw Error('HEADER_PDF_DRIFT');
    }
    return report;
  });
  return buildExpansionReview({reports,documents,review,identities:committedMatch35Identities});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  if(args.length>1||args.length===1&&args[0]!=='--summary')throw Error('Usage: preview-expansion-identities.mjs [--summary]');
  const result=loadExpansionReview();
  console.log(JSON.stringify(args[0]==='--summary'?{...result,rows:undefined,groups:undefined}:result,null,2));
}
