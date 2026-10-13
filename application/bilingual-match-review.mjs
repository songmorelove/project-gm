import {reportScope,validatePostMatch} from './post-match-revisions.mjs';

// Evidence bridge, never canonical identity allocation or transliteration.
// NFKC handles Thai sara-am's composed/decomposed printed representations.
export function reviewBilingualMatch({report,english,local,rosters}){
 const blocked=issue=>({status:'REVIEW_REQUIRED',issues:[issue],rows:[]});
 if(validatePostMatch(report).length)return blocked('INVALID_REPORT');
 const scope=reportScope(report),norm=s=>String(s??'').normalize('NFKC').trim();
 for(const doc of [english,local]){
  if(doc?.status!=='DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY'||JSON.stringify(doc.sourceReference)!==scope||!/^[a-f0-9]{64}$/.test(doc.sha256??'')||!Array.isArray(doc.rows))return blocked('DOCUMENT_SCOPE_OR_EVIDENCE');
  if(new Set(doc.rows.map(r=>JSON.stringify(r.slice(0,2)))).size!==doc.rows.length)return blocked('DUPLICATE_DOCUMENT_SELECTION');
 }
 if(english.sha256===local.sha256)return blocked('DISTINCT_DOCUMENTS_REQUIRED');
 const selections=['home','away'].flatMap(side=>report.lineups[side].map(p=>({side,...p})));
 if(english.rows.length!==selections.length||local.rows.length!==selections.length)return blocked('INCOMPLETE_DOCUMENT_COVERAGE');
 const rows=[];
 for(const p of selections){
  const en=english.rows.find(r=>r[0]===p.side&&r[1]===p.number),th=local.rows.find(r=>r[0]===p.side&&r[1]===p.number);
  if(!en||!th||en[2]!==p.name||!String(th[2]??'').trim()||en[3]!==th[3])return blocked('SELECTION_OR_BIRTH_DATE_CONFLICT');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(en[3])||!Number.isFinite(Date.parse(en[3]))||new Date(en[3]).toISOString().slice(0,10)!==en[3]||en[3]>=report.date)return blocked('INVALID_BIRTH_DATE');
  const roster=rosters[p.side];
  if(!roster||roster.clubName!==report[p.side]||roster.season!==report.season.replace('/', '/20')||String(roster.sourceIdentifiers?.tournament)!==String(report.tournament))return blocked('ROSTER_SCOPE_MISMATCH');
  const candidates=roster.rows.map((r,index)=>({row:r,index})).filter(({row:r})=>r[0]===p.number&&norm(r[1])===norm(th[2]));
  if(candidates.length!==1)return blocked('ROSTER_NAME_OR_SHIRT_REVIEW');
  rows.push({side:p.side,shirtNumber:p.number,reportedName:en[2],localName:th[2],dateOfBirth:en[3],englishPage:en[4],localPage:th[4],rosterRowIndex:candidates[0].index,canonicalPlayerId:null});
 }
 return {status:'BILINGUAL_CORROBORATED_NOT_CANONICAL',issues:[],sourceReference:scope,documentHashes:[english.sha256,local.sha256],rows};
}
