// Verify UI-observed export references; deliberately not a match-feed importer.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {loadExpansionReview} from './preview-expansion-identities.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=path=>JSON.parse(readFileSync(new URL(path,base),'utf8'));
export function checkExpansionExportLinks(observation,review,reports){
  if(observation?.status!=='BROWSER_EXPORT_REFERENCE_OBSERVATION_NOT_IMPORT_APPROVAL'||observation.canImport!==false||
    observation.pageUrl!=='https://thaileague.co.th/results/224'||observation.selectedSeason!=='2026/2027'||
    observation.selectedTournament!=='BYD SEAL 5 LEAGUE II 2026/27'||!Array.isArray(observation.entries)||
    observation.entries.length!==4||review?.status!=='EXPANSION_EVIDENCE_REVIEW_NOT_IDENTITY_APPROVAL'||
    !Array.isArray(review.entries)||review.entries.length!==4||!Array.isArray(reports)||reports.length!==4)throw Error('EXPORT_REVIEW_SCOPE');
  const keys=new Set(),numbers=new Set();
  const entries=observation.entries.map(e=>{
    const expected=review.entries.filter(v=>v.folder===e.folder&&v.header.sourceMatchNumber===e.sourceMatchNumber);
    const matches=reports.filter(r=>r.sourceMatchNumber===e.sourceMatchNumber);
    if(expected.length!==1||matches.length!==1||numbers.has(e.sourceMatchNumber)||keys.has(e.providerMatchKey)||
      typeof e.providerMatchKey!=='string'||!/^[1-9]\d*$/.test(e.providerMatchKey)||!Number.isSafeInteger(Number(e.providerMatchKey))||
      e.canonicalEventId!==null||e.document!=='starting-list-en.pdf')throw Error('EXPORT_REFERENCE_CONFLICT');
    numbers.add(e.sourceMatchNumber);keys.add(e.providerMatchKey);
    const report=matches[0];
    if(report.season!=='2026/27'||report.tournament!==226)throw Error('EXPORT_EDITION_MISMATCH');
    const observedUrl=new URL(e.exportUrl);
    if(observedUrl.origin!=='https://competition.tl.prod.c0d1um.io'||observedUrl.pathname!=='/thaileague/api/exports-competition-match/'||
      observedUrl.username||observedUrl.password||observedUrl.hash||[...observedUrl.searchParams].length!==4||
      observedUrl.searchParams.get('match_id')!==e.providerMatchKey||observedUrl.searchParams.get('type')!=='start_list_public'||
      observedUrl.searchParams.get('is_thai_language')!=='false'||observedUrl.searchParams.get('tournament')!=='224')throw Error('EXPORT_URL_NOT_OBSERVED_SCOPE');
    const document=report.lineage.documents.filter(d=>d.filename===e.document);
    if(document.length!==1||document[0].url!==e.resultDocumentUrl)throw Error('EXPORT_DOCUMENT_MISMATCH');
    return {...e,archivedDocumentSha256:document[0].sha256,freshDocumentBytesVerified:false,
      canonicalEditionId:null,canImport:false,status:'EXPORT_KEY_CORROBORATED_FEED_AND_CANONICAL_MAPPING_PENDING'};
  });
  return {status:'EXPORT_REFERENCES_ONLY_NOT_PUBLICATION',canImport:false,writesPerformed:0,
    evidenceHash:fingerprint({observation,review,reports}),entries:entries.sort((a,b)=>a.sourceMatchNumber-b.sourceMatchNumber)};
}
export function loadExpansionExportLinks(){
  loadExpansionReview(); // verifies the archived source bytes and the bounded four-report scope
  const review=read('expansion-evidence-review.json');
  return checkExpansionExportLinks(read('expansion-export-observations.json'),review,review.entries.map(e=>read(e.folder+'/report.json')));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(loadExpansionExportLinks(),null,2));
