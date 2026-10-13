// Bounded offline person review; no network, SQL, ID allocation or publication.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {loadCorroborationSupplement,previewCorroborationSupplement} from './preview-historical-corroboration-supplement.mjs';
import {screenCrossSeasonRows} from './propose-historical-cross-season-people.mjs';

const base='data-staging/thai-league-2/2025-26/';
export const supplementPersonPaths={
  inventory:base+'edition-208-supplement-person-inventory-20261012.json',
  proposal:base+'edition-208-supplement-person-proposal-20261012.json',
  preview:base+'edition-208-corroboration-supplement-preview-20261012.json',
  query:'validation/pipe03-cross-season-person-inventory-read.sql',
};
const sha=b=>createHash('sha256').update(b).digest('hex');
const digest=x=>sha(JSON.stringify(x));
const check=(ok,code)=>{if(!ok)throw Error(code);};
const one=(rows,fn,code)=>{const found=rows.filter(fn);check(found.length===1,code);return found[0];};

export function buildSupplementPeople({supplement,frozenPreview,inventory,candidate,originalReview,sourceFiles}) {
  const preview=previewCorroborationSupplement(supplement);
  check(same(preview,frozenPreview),'REVIEWED_SUPPLEMENT_PREVIEW_DRIFT');
  check(inventory.projectName==='project-gm-validation' && Number.isFinite(Date.parse(inventory.observedAt)) &&
    Date.parse(inventory.observedAt)>=Date.parse('2026-10-11T20:25:29.032Z') &&
    Date.parse(inventory.observedAt)<=Date.now() &&
    new Date(Date.parse(inventory.observedAt)+7*60*60*1000).toISOString().slice(0,10)>=supplement.review.reviewedOn &&
    supplement.extraction.documents.every(d=>Date.parse(inventory.observedAt)>=Date.parse(d.archivedAt)),
  'POST_EVIDENCE_INVENTORY_REQUIRED');
  check(new Set(sourceFiles.map(s=>s.path)).size===sourceFiles.length &&
    sourceFiles.every(s=>/^[a-f0-9]{64}$/.test(s.sha256)) &&
    inventory.query.path===supplementPersonPaths.query &&
    sourceFiles.some(s=>s.path===inventory.query.path&&s.sha256===inventory.query.sha256) &&
    sourceFiles.some(s=>s.path===supplementPersonPaths.inventory&&s.sha256===inventory.fileSha256),
  'INVENTORY_INPUT_PINS_REQUIRED');
  check(originalReview.status==='VISUALLY_REVIEWED_PERSON_PAIRS_OFFLINE_ONLY' &&
    originalReview.canImport===false && originalReview.canPublish===false && originalReview.identityApproved===false,
  'ORIGINAL_REVIEW_BOUNDARY_DRIFT');
  const selected=preview.entries.filter(e=>e.status==='EXACT_SECOND_DOCUMENT_PAIR_REQUIRES_PERSON_REVIEW');
  check(selected.length===5,'EXACT_FIVE_PAIRS_REQUIRED');
  const comparison=supplement.identity.rows.map(h=>({matchLocalReference:h.matchLocalReference,
    sourceGroupId:digest([h.providerClubId,h.name,h.dateOfBirth]),historical:{...h,nameAsPrinted:h.name}}));
  const pairs=selected.map(e=>{
    const h=one(supplement.identity.rows,h=>h.matchLocalReference===e.matchLocalReference,'HISTORICAL_SELECTION_REQUIRED');
    const c=one(e.matchingRows,()=>true,'SINGLE_SECOND_DOCUMENT_REQUIRED');
    const m=one(candidate.matches,m=>m.providerMatchId===h.providerMatchId,'HISTORICAL_MATCH_REQUIRED');
    const r=one(m.lineups[h.side],r=>r.number===h.shirtNumber,'HISTORICAL_ROW_REQUIRED');
    check(r.name===h.name && r.dobRaw===h.dobRaw &&
      ['page','table','row','rawName','jerseyName'].every(k=>same(r[k],h.documentEvidence[k])),
    'HISTORICAL_EXTRACTED_ROW_DRIFT');
    const visual=one(originalReview.originalPagesReviewed,v=>v.providerMatchId===h.providerMatchId,'ORIGINAL_REVIEW_REQUIRED');
    check(same(visual.pages,[1,2]) && visual.sha256===h.documentEvidence.sha256 &&
      h.name===c.name && h.dateOfBirth===c.dateOfBirth && h.providerClubId===c.providerClubId &&
      h.providerMatchId!==c.providerMatchId && h.documentEvidence.sha256!==c.documentEvidence.sha256,
    'REVIEWED_PAIR_CONTEXT_DRIFT');
    for(const d of [h.documentEvidence,c.documentEvidence])
      check(sourceFiles.some(s=>s.path===base+d.filename&&s.sha256===d.sha256),'PAIR_DOCUMENT_PIN_REQUIRED');
    return {matchLocalReference:h.matchLocalReference,historical:{...h,nameAsPrinted:h.name,position:r.position},corroborating:c};
  });
  const screens=screenCrossSeasonRows(pairs,inventory,comparison);
  const proposedPeople=[],heldSelections=[];
  for(const pair of pairs) {
    const screening=one(screens,s=>s.matchLocalReference===pair.matchLocalReference,'SCREEN_REQUIRED');
    const h=pair.historical,c=pair.corroborating;
    const common={matchLocalReference:pair.matchLocalReference,canonicalPlayerId:null,identityApproved:false,
      screening,evidence:{historical:h,corroborating:c},membershipVerified:false,sourcePlayerId:null};
    if(screening.existingInventoryHit||screening.batchConflicts.length) {
      heldSelections.push({...common,status:'HELD_CANONICAL_OR_BATCH_COLLISION'});continue;
    }
    proposedPeople.push({...common,status:'PROPOSED_NEW_PERSON_NO_EXACT_INVENTORY_OR_BATCH_HIT',
      provisionalPersonKey:'PROPOSED_E208_SUPPLEMENT_'+digest(pair.matchLocalReference).slice(0,20),
      proposedCore:{name:h.name,fullName:h.name,dateOfBirth:h.dateOfBirth},
      proposedObservations:[{reference:h.matchLocalReference,name:h.name,document:h.documentEvidence},
        {reference:JSON.stringify([JSON.stringify(c.sourceReference),c.side,c.shirtNumber]),name:c.name,document:c.documentEvidence}]});
  }
  const retainedQueue=preview.entries.filter(e=>!selected.includes(e));
  check(retainedQueue.length===6 && retainedQueue.filter(e=>e.status==='RETAINED_IDENTITY_HOLD').length===1 &&
    retainedQueue.find(e=>e.status==='RETAINED_IDENTITY_HOLD').name==='PATCHARAPOL INTANEE','RETAINED_QUEUE_DRIFT');
  return {schemaVersion:1,status:'OFFLINE_SUPPLEMENT_PERSON_PROPOSAL_NOT_APPROVED',canImport:false,canPublish:false,
    identityApproved:false,databaseWrites:0,newPlayerAllocations:0,reservedPlayerIds:[],canonicalBindings:[],commands:[],
    inventoryReadDuringRegeneration:false,inventorySnapshot:{path:supplementPersonPaths.inventory,sha256:inventory.fileSha256,
      observedAt:inventory.observedAt,projectId:inventory.projectId,query:inventory.query,
      counts:Object.fromEntries(['people','aliases','observations','aliasEvidence','sourceIdentities'].map(k=>[k,inventory[k].length]))},
    sourceFiles,proposedPeople,heldSelections,retainedQueue,
    summary:{reviewedPairs:5,proposedPeople:proposedPeople.length,newlyHeldSelections:heldSelections.length,
      withoutSecondPair:5,retainedSpellingHolds:1,priorLocalMappingsUnchanged:121,canonicalBindingsAdded:0},
    limitations:['Exact name/DOB/alias/observed-name collision screening is not proof against all spelling variants or duplicate identities.',
      'The dated read-only snapshot is not a future write preflight. Source/policy reuse and an exact write proposal remain required.',
      'No permanent IDs, aliases, memberships, captaincy, selection/performance bindings, minutes, assists or publication are granted.',
      'Original and supplemental visual reviews are retained evidence, not new visual inspection in this run. Supplemental review has date precision.']};
}

export function loadSupplementPeople(root=process.cwd()) {
  const sources=new Map();
  const read=path=>{const b=readFileSync(resolve(root,path));sources.set(path,sha(b));return b;};
  const json=path=>JSON.parse(read(path));
  const supplement=loadCorroborationSupplement(root);
  const frozenPreview=json(supplementPersonPaths.preview),inventory=json(supplementPersonPaths.inventory);
  inventory.fileSha256=sources.get(supplementPersonPaths.inventory);
  check(inventory.query.path===supplementPersonPaths.query,'INVENTORY_QUERY_PATH_DRIFT');
  check(sha(read(inventory.query.path))===inventory.query.sha256,'INVENTORY_QUERY_BYTES_DRIFT');
  const candidate=json(base+'edition-208-extraction-candidate-batch02.json');
  const originalReview=json(base+'edition-208-corroboration-person-review-20261012.json');
  for(const kind of ['acquisition','extraction','visual-review'])read(base+`edition-208-corroboration-supplement-${kind}-20261012.json`);
  read(base+'edition-208-corroborated-person-selection-preview-20261012.json');
  for(const d of [...supplement.extraction.documents,...supplement.identity.rows.map(h=>h.documentEvidence)])
    check(sha(read(base+d.filename))===d.sha256,'ARCHIVED_PAIR_DOCUMENT_DRIFT');
  return {supplement,frozenPreview,inventory,candidate,originalReview,sourceFiles:[...sources].map(([path,sha256])=>({path,sha256}))};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const result=buildSupplementPeople(loadSupplementPeople());
  console.log(JSON.stringify(process.argv.includes('--summary')?result.summary:result,null,2));
}
