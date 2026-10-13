// Offline evidence drift check only. No database, network, ID allocation or write path.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {publishedPaths} from './preview-league-readiness.mjs';

const factKeys=['season','tournament','sourceMatchNumber','date','kickoff','venue','home','away','homeScore','awayScore'];
const status='HEADER_EVIDENCE_ONLY_NOT_IDENTITY_APPROVAL';

export function checkNextEventEvidence(review, loadEvidence) {
  if(review?.status!==status||review.canImport!==false||!Array.isArray(review.entries)||!review.entries.length)throw Error('INVALID_REVIEW');
  const seenFolders=new Set(), seenReports=new Set(), seenCandidates=new Set();
  const entries=review.entries.map(entry=>{
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.folder??'')||seenFolders.has(entry.folder))throw Error('INVALID_OR_DUPLICATE_FOLDER');
    if(!/^MCH_[A-Z0-9_]+$/.test(entry.candidatePrivateMatchId??'')||seenCandidates.has(entry.candidatePrivateMatchId))throw Error('INVALID_OR_DUPLICATE_CANDIDATE');
    if(!/^[a-f0-9]{64}$/.test(entry.reportSha256??''))throw Error('INVALID_EVIDENCE_HASH');
    if(!entry.facts||Object.keys(entry.facts).sort().join('|')!==[...factKeys].sort().join('|'))throw Error('INVALID_REVIEW_FACTS');
    seenFolders.add(entry.folder);seenCandidates.add(entry.candidatePrivateMatchId);
    const key=JSON.stringify([entry.facts.season,entry.facts.tournament,entry.facts.sourceMatchNumber]);
    if(seenReports.has(key))throw Error('DUPLICATE_REPORT_REFERENCE');
    seenReports.add(key);
    const {report, bytes, published}=loadEvidence(entry.folder);
    if(!published)throw Error('REPORT_NOT_IN_LOCAL_REGISTRY');
    for(const field of factKeys)if(report[field]!==entry.facts[field])throw Error('REVIEWED_FACT_CHANGED:'+field);
    const documents=report.lineage?.documents?.filter(d=>d.filename==='match-report-en.pdf');
    if(documents?.length!==1||documents[0].sha256!==entry.reportSha256)throw Error('LINEAGE_HASH_CHANGED');
    if(createHash('sha256').update(bytes).digest('hex')!==entry.reportSha256)throw Error('PDF_BYTES_CHANGED');
    const document=documents[0];
    if(document.url===null&&document.urlStatus!=='LEGACY_DIRECT_URL_NOT_RECORDED')throw Error('UNEXPLAINED_MISSING_DOCUMENT_URL');
    if(document.url!==null&&!(typeof document.url==='string'&&document.url.startsWith('https://competition.tl.prod.c0d1um.io/media/')))throw Error('UNREVIEWED_DOCUMENT_ORIGIN');
    return {candidatePrivateMatchId:entry.candidatePrivateMatchId,sourceMatchNumber:entry.facts.sourceMatchNumber,
      headerAndBytesMatch:true,directDocumentUrlRecorded:document.url!==null,
      canonicalEventId:null,providerFixtureKey:null,canImport:false};
  });
  return {status,canImport:false,writesPerformed:0,count:entries.length,entries,
    remaining:['provider_event_reference_semantics','canonical_club_bindings','reviewed_private_fixture_link','exact_bounded_batch_approval']};
}

export function loadNextEventEvidence(root=new URL('../',import.meta.url)) {
  const base='data-staging/thai-league-2/2026-27/';
  const readJson=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
  const registry=new Set(publishedPaths(readFileSync(new URL('application/match-report.ts',root),'utf8')));
  return checkNextEventEvidence(readJson(base+'next-event-header-review.json'),folder=>({
    report:readJson(base+folder+'/report.json'),
    bytes:readFileSync(new URL(base+folder+'/match-report-en.pdf',root)),
    published:registry.has(base+folder+'/report.json'),
  }));
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(loadNextEventEvidence(),null,2));
