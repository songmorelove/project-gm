// Second historical person batch: source-reviewed offline proposals, never SQL or IDs.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {loadCorroboration,previewCorroboration} from './preview-historical-corroboration.mjs';
import {screenCrossSeasonRows} from './propose-historical-cross-season-people.mjs';

const base='data-staging/thai-league-2/2025-26/';
const hash=b=>createHash('sha256').update(b).digest('hex');
const digest=x=>hash(JSON.stringify(x));
const check=(ok,code)=>{if(!ok)throw Error(code);};
const single=(rows,fn,code)=>{const found=rows.filter(fn);check(found.length===1,code);return found[0];};
const reviewPath=base+'edition-208-corroboration-person-review-20261012.json';
const inventoryPath=base+'edition-208-corroboration-person-inventory-20261012.json';
const groups=[
  {id:'BANGKOK_DISTINCT_SOURCE_ROWS_20261012',names:['YANNASIT SUKCHAROEN','YANNARIT SUKCHAROEN'],
    dateOfBirth:'1998-01-20',providerClubId:27,shirts:[45,28],matches:[
      {providerMatchId:37038,side:'home',pages:[1,1],positions:['GK','DF']},
      {providerMatchId:37029,side:'away',pages:[1,2],positions:['GK','DF']}]},
  {id:'RASISALAI_DISTINCT_SOURCE_ROWS_20261012',names:['NATCHANON YONGSAKOOL','NATTAPON YONGSAKOOL'],
    dateOfBirth:'2001-02-14',providerClubId:196,shirts:[8,77],matches:[
      {providerMatchId:37037,side:'away',pages:[1,1],positions:['MF','MF']},
      {providerMatchId:37036,side:'home',pages:[1,1],positions:['MF','MF']}]},
];

export function buildCorroboratedPeople({corroboration,review,inventory,candidate,sourceFiles}) {
  const preview=previewCorroboration(corroboration);
  check(review.status==='VISUALLY_REVIEWED_PERSON_PAIRS_OFFLINE_ONLY' && review.canImport===false &&
    review.canPublish===false && review.identityApproved===false && same(review.canonicalBindings,[]) &&
    same(review.reviewedFields,['fullName','dateOfBirth','shirtNumber','teamSide','club','matchHeader']),
  'PERSON_REVIEW_BOUNDARY_DRIFT');
  check(inventory.projectName==='project-gm-validation' && inventory.canImport===false &&
    inventory.databaseWrites===0 && Number.isFinite(Date.parse(review.reviewedAt)) &&
    Date.parse(inventory.observedAt)>=Date.parse(review.reviewedAt) &&
    Date.parse(inventory.observedAt)<=Date.now(), 'POST_REVIEW_INVENTORY_REQUIRED');
  check(inventory.query.path==='validation/pipe03-cross-season-person-inventory-read.sql' &&
    sourceFiles.some(s=>s.path===inventory.query.path && s.sha256===inventory.query.sha256) &&
    sourceFiles.some(s=>s.path===inventoryPath && s.sha256===inventory.fileSha256), 'INVENTORY_QUERY_PIN_REQUIRED');
  check(new Set(sourceFiles.map(s=>s.path)).size===sourceFiles.length &&
    sourceFiles.every(s=>/^[a-f0-9]{64}$/.test(s.sha256)), 'INPUT_PINS_INVALID');
  const selected=preview.entries.filter(e=>e.status==='EXACT_SECOND_DOCUMENT_PAIR_REQUIRES_PERSON_REVIEW' ||
    e.name==='YANNARIT SUKCHAROEN');
  check(selected.length===60 && review.rows.length===60 &&
    new Set(review.rows.map(r=>r.matchLocalReference)).size===60, 'EXACT_SIXTY_REVIEWS_REQUIRED');
  const sourceRow=h=>{
    const m=single(candidate.matches,m=>m.providerMatchId===h.providerMatchId,'HISTORICAL_MATCH_REQUIRED');
    const r=single(m.lineups[h.side],r=>r.number===h.shirtNumber,'HISTORICAL_ROW_REQUIRED');
    check(r.name===h.name && r.dobRaw===h.dobRaw &&
      ['page','table','row','rawName','jerseyName'].every(k=>same(r[k],h.documentEvidence[k])),
    'HISTORICAL_EXTRACTED_ROW_DRIFT');
    return r;
  };
  const pairs=selected.map(e=>{
    const h=single(corroboration.identity.rows,h=>h.matchLocalReference===e.matchLocalReference,'HISTORICAL_SELECTION_REQUIRED');
    const d=single(review.rows,d=>d.matchLocalReference===h.matchLocalReference,'ROW_REVIEW_REQUIRED');
    check(e.matchingRows.length===1 && d.historicalRowSha256===digest(h) &&
      d.corroboratingRowSha256===digest(e.matchingRows[0]), 'REVIEWED_PAIR_BYTES_DRIFT');
    const c=e.matchingRows[0],r=sourceRow(h);
    const visual=single(review.originalPagesReviewed,v=>v.providerMatchId===h.providerMatchId,'ORIGINAL_VISUAL_REVIEW_REQUIRED');
    check(same(visual.pages,[1,2]) && visual.sha256===h.documentEvidence.sha256 &&
      h.name===c.name && h.dateOfBirth===c.dateOfBirth && h.providerClubId===c.providerClubId,
    'SOURCE_PAIR_CONTEXT_DRIFT');
    return {matchLocalReference:h.matchLocalReference,sourceGroupId:digest([h.providerClubId,h.name,h.dateOfBirth]),
      historical:{...h,nameAsPrinted:h.name,clubAsPrinted:c.club,position:r.position},corroborating:c};
  });
  check(review.manualDispositions.length===2,'MANUAL_GROUP_SCOPE_DRIFT');
  for(const expected of groups) {
    const d=single(review.manualDispositions,d=>d.id===expected.id,'MANUAL_GROUP_REQUIRED');
    check(d.decision==='DISTINCT_PROVISIONAL_PEOPLE_NOT_CANONICAL_APPROVAL' &&
      Object.entries(expected).every(([k,v])=>same(d[k],v)), 'MANUAL_DISPOSITION_DRIFT');
    expected.names.forEach((name,index)=>{
      const pair=single(pairs,p=>p.historical.name===name,'MANUAL_PERSON_PAIR_REQUIRED');
      for(const [j,r] of [pair.historical,pair.corroborating].entries()) {
        const m=expected.matches[j];
        check(r.providerMatchId===m.providerMatchId && r.side===m.side && r.shirtNumber===expected.shirts[index] &&
          r.dateOfBirth===expected.dateOfBirth && r.providerClubId===expected.providerClubId &&
          r.position===m.positions[index] && r.documentEvidence.page===m.pages[index], 'MANUAL_PAIR_SOURCE_DRIFT');
      }
    });
  }
  const comparison=corroboration.identity.rows.map(h=>({matchLocalReference:h.matchLocalReference,
    sourceGroupId:digest([h.providerClubId,h.name,h.dateOfBirth]),historical:{...h,nameAsPrinted:h.name}}));
  const screens=screenCrossSeasonRows(pairs,inventory,comparison);
  const proposedPeople=[],heldSelections=[];
  for(const pair of pairs) {
    const raw=single(screens,s=>s.matchLocalReference===pair.matchLocalReference,'PERSON_SCREEN_REQUIRED');
    const screening={...raw,batchConflicts:raw.batchConflicts.map(c=>{
      const {includedIn52PairVisualReview,...rest}=c;
      // The shared screener has optional display fields. Omit absent values
      // explicitly so in-memory and serialized evidence have identical shape.
      return {...Object.fromEntries(Object.entries(rest).filter(([,value])=>value!==undefined)),
        includedInThisPairReview:includedIn52PairVisualReview};
    })};
    const h=pair.historical,c=pair.corroborating;
    const disposition=review.manualDispositions.find(d=>d.names.includes(h.name))??null;
    const manualClear=disposition && screening.batchConflicts.length===1 &&
      screening.batchConflicts.every(b=>disposition.names.includes(b.name)&&b.sameBirthDate&&!b.sameName);
    const common={matchLocalReference:pair.matchLocalReference,canonicalPlayerId:null,identityApproved:false,
      screening,evidence:{historical:h,corroborating:c},manualDisposition:disposition?.id??null};
    if(screening.existingInventoryHit || (screening.batchConflicts.length&&!manualClear)) {
      heldSelections.push({...common,status:'HELD_CANONICAL_OR_UNCLASSIFIED_COLLISION'});continue;
    }
    const key='PROPOSED_E208_PAIR_'+digest(pair.matchLocalReference).slice(0,20);
    proposedPeople.push({...common,status:manualClear?'PROPOSED_DISTINCT_SOURCE_PERSON_MANUALLY_CLASSIFIED':
      'PROPOSED_NEW_PERSON_NO_INVENTORY_OR_BATCH_HIT',provisionalPersonKey:key,
      proposedCore:{name:h.name,fullName:h.name,dateOfBirth:h.dateOfBirth},
      proposedObservations:[{reference:h.matchLocalReference,name:h.name,document:h.documentEvidence},
        {reference:JSON.stringify([JSON.stringify(c.sourceReference),c.side,c.shirtNumber]),name:c.name,document:c.documentEvidence}],
      membershipVerified:false,sourcePlayerId:null});
  }
  const retained=preview.entries.filter(e=>!selected.some(s=>s.matchLocalReference===e.matchLocalReference));
  check(retained.length===11 && retained.filter(e=>e.status==='RETAINED_IDENTITY_HOLD').length===1 &&
    retained.some(e=>e.name==='PATCHARAPOL INTANEE'), 'RETAINED_QUEUE_DRIFT');
  return {schemaVersion:1,status:'OFFLINE_CORROBORATED_PERSON_BATCH_NOT_APPROVED',canImport:false,canPublish:false,
    identityApproved:false,databaseWrites:0,newPlayerAllocations:0,reservedPlayerIds:[],canonicalBindings:[],commands:[],
    inventorySnapshot:{path:inventoryPath,sha256:inventory.fileSha256,observedAt:inventory.observedAt,
      projectId:inventory.projectId,query:inventory.query,counts:Object.fromEntries(
        ['people','aliases','observations','aliasEvidence','sourceIdentities'].map(k=>[k,inventory[k].length]))},
    inventoryReadDuringRegeneration:false,reviewReference:reviewPath,reviewedAt:review.reviewedAt,
    sourceFiles,proposedPeople,heldSelections,retainedQueue:retained,manualDispositions:review.manualDispositions,
    summary:{reviewedPairs:60,proposedPeople:proposedPeople.length,manualClassifiedPeople:proposedPeople.filter(p=>p.manualDisposition).length,
      newlyHeldSelections:heldSelections.length,retainedSpellingHolds:1,withoutSecondPair:10,
      priorLocalMappingsUnchanged:61,canonicalBindingsAdded:0},
    limitations:['Dated read-only inventory is not a future write preflight. All source/policy and live dependency checks remain required.',
      'This is a provisional person proposal, not a database commit, allocated ID, registration, alias or match-performance binding.',
      'Two explicit simultaneous-row classifications retain source DOB collisions; no family relationship is inferred.',
      'The earlier 59/10/2 preview remains unchanged; this separate review reconsiders Yannarit only for an offline distinct-person proposal.']};
}

export function loadCorroboratedPeople(root=process.cwd()) {
  const sources=new Map();
  const read=path=>{const b=readFileSync(resolve(root,path));sources.set(path,hash(b));return b;};
  const json=path=>JSON.parse(read(path));
  const corroboration=loadCorroboration(root);
  const review=json(reviewPath),inventory=json(inventoryPath);
  inventory.fileSha256=sources.get(inventoryPath);
  check(inventory.query.path==='validation/pipe03-cross-season-person-inventory-read.sql','QUERY_PATH_DRIFT');
  check(hash(read(inventory.query.path))===inventory.query.sha256,'QUERY_BYTES_DRIFT');
  for(const name of ['acquisition','extraction','preview','visual-review'])
    read(base+`edition-208-corroboration-${name}-20261012.json`);
  const candidate=json(base+'edition-208-extraction-candidate-batch02.json');
  for(const d of corroboration.extraction.documents)check(hash(read(base+d.filename))===d.sha256,'NEW_DOCUMENT_DRIFT');
  for(const h of corroboration.identity.rows)check(hash(read(base+h.documentEvidence.filename))===h.documentEvidence.sha256,
    'ORIGINAL_DOCUMENT_DRIFT');
  read(base+'edition-208-committed-person-selection-preview-20261011.json');
  return {corroboration,review,inventory,candidate,sourceFiles:[...sources].map(([path,sha256])=>({path,sha256}))};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const result=buildCorroboratedPeople(loadCorroboratedPeople());
  if(process.argv.includes('--write'))writeFileSync(base+'edition-208-corroborated-person-proposal-20261012.json',
    JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(process.argv.includes('--summary')?result.summary:result,null,2));
}
