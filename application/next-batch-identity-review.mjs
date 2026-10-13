import {fingerprint} from './ingestion.mjs';
import {reportScope,validatePostMatch} from './post-match-revisions.mjs';

const normalize=name=>name.normalize('NFKC').trim().toUpperCase();
const nonempty=v=>typeof v==='string'&&v.trim().length>0;

// Review queue ONLY. Exact normalized names suggest where a human should look;
// they never establish a player identity, membership or an import command.
export function prepareNextBatchIdentityReview(reports,inventory){
  if(!Array.isArray(reports)||!reports.length||!Array.isArray(inventory))throw Error('INVALID_REVIEW_INPUT');
  const seenIds=new Set();
  for(const p of inventory){
    if(!p||!/^PLY_\d{6}$/.test(p.id??'')||seenIds.has(p.id)||!nonempty(p.club)||!nonempty(p.season)||!nonempty(p.reference)||
      !Array.isArray(p.names)||!p.names.length||p.names.some(n=>!nonempty(n)))throw Error('INVALID_REFERENCE_INVENTORY');
    seenIds.add(p.id);
  }
  const seenReports=new Set(),observations=new Map(),rows=[];
  for(const report of reports){
    let invalid=true;try{invalid=validatePostMatch(report).length>0;}catch{/* malformed transcription */}
    if(invalid||!nonempty(report.home)||!nonempty(report.away)||['home','away'].some(side=>report.lineups[side].some(v=>!nonempty(v.name))))throw Error('INVALID_REPORT');
    const reference=reportScope(report);
    if(seenReports.has(reference))throw Error('DUPLICATE_REPORT');seenReports.add(reference);
    for(const side of ['home','away'])for(const selection of report.lineups[side]){
      const name=normalize(selection.name),club=report[side];
      const exact=inventory.filter(p=>p.season===report.season&&p.club===club&&p.names.some(n=>normalize(n)===name));
      const otherClub=inventory.filter(p=>p.season===report.season&&p.club!==club&&p.names.some(n=>normalize(n)===name));
      const observationKey=JSON.stringify([report.season,club,name]);
      const group=observations.get(observationKey)??{key:observationKey,club,name:selection.name,shirts:new Set(),reportReferences:new Set()};
      group.shirts.add(selection.number);group.reportReferences.add(reference);observations.set(observationKey,group);
      rows.push({sourceReference:reference,reportHash:fingerprint(report),sourceMatchNumber:report.sourceMatchNumber,side,club,
        shirtNumber:selection.number,name:selection.name,starter:selection.starter,observationKey,
        status:exact.length===1?'EXACT_NAME_CANDIDATE_REQUIRES_REVIEW':exact.length>1?'AMBIGUOUS_NAME_REQUIRES_REVIEW':otherClub.length?'OTHER_CLUB_NAME_REQUIRES_REVIEW':'NO_EXACT_REFERENCE_CANDIDATE',
        candidates:exact.map(p=>({candidatePlayerId:p.id,reference:p.reference,shirtAgrees:p.shirtNumber==null?null:p.shirtNumber===selection.number})),
        otherClubCandidates:otherClub.map(p=>({candidatePlayerId:p.id,club:p.club,reference:p.reference})),canonicalPlayerId:null,canImport:false});
    }
  }
  const summaries=reports.map(r=>{
    const selected=rows.filter(v=>v.sourceReference===reportScope(r));
    return {sourceMatchNumber:r.sourceMatchNumber,home:r.home,away:r.away,selections:selected.length,starters:selected.filter(v=>v.starter).length,
      exactCandidates:selected.filter(v=>v.status==='EXACT_NAME_CANDIDATE_REQUIRES_REVIEW').length,
      ambiguous:selected.filter(v=>v.status==='AMBIGUOUS_NAME_REQUIRES_REVIEW').length,
      otherClubOnly:selected.filter(v=>v.status==='OTHER_CLUB_NAME_REQUIRES_REVIEW').length,
      noExactCandidate:selected.filter(v=>v.status==='NO_EXACT_REFERENCE_CANDIDATE').length};
  });
  const groups=[...observations.values()].map(v=>({...v,shirts:[...v.shirts].sort((a,b)=>a-b),reportReferences:[...v.reportReferences]}));
  return {status:'REVIEW_QUEUE_NOT_IDENTITY_APPROVAL',canImport:false,writesPerformed:0,referenceInventoryCount:inventory.length,
    referenceInventoryHash:fingerprint(inventory),reportCount:reports.length,selectionCount:rows.length,
    distinctNameClubObservations:groups.length,uniquePeopleCount:null,canonicalBindings:[],summaries,groups,rows};
}
