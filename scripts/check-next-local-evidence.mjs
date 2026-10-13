import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name,base),'utf8'));
const norm=value=>value.normalize('NFKC').trim();
const targets={6:['round1-card-29','muang-loei-players.json'],10:['round2-card-26','pattaya-players.json'],20:['round3-card-16','songkhla-players.json'],29:['match-29','khon-kaen-players.json']};

export function checkNextLocalEvidence(){
 const english=read('next-selection-dob-observations.json'),local=read('next-selection-local-observations.json');
 if(local.length!==4||new Set(local.map(d=>JSON.stringify(d.sourceReference))).size!==4)throw Error('LOCAL_DOCUMENT_COVERAGE');
 const rows=[],rosterEvidence=[],ownRoster=read('next-tero-roster-observation.json');
 if(ownRoster.clubName!=='Police Tero FC'||ownRoster.season!=='2026/2027'||ownRoster.sourceIdentifiers.tournament!=='226'||ownRoster.sourceIdentifiers.club!=='94'||ownRoster.rows.length!==33||ownRoster.localNames.length!==33||new Set(ownRoster.localNames.map(r=>r[0])).size!==33)throw Error('OWN_ROSTER_SCOPE');
 for(const doc of local){
  const target=targets[doc.sourceReference?.[3]];
  if(!target||doc.folder!==target[0]||doc.document!=='starting-list-th.pdf'||doc.status!=='DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY'||doc.pageCount!==2)throw Error('LOCAL_DOCUMENT_SCOPE');
  const digest=createHash('sha256').update(readFileSync(new URL(doc.folder+'/'+doc.document,base))).digest('hex');
  if(digest!==doc.sha256)throw Error('LOCAL_DOCUMENT_BYTES_DRIFT');
  const en=english.find(d=>JSON.stringify(d.sourceReference)===JSON.stringify(doc.sourceReference));
  if(!en||en.rows.length!==doc.rows.length||new Set(doc.rows.map(r=>JSON.stringify(r.slice(0,2)))).size!==doc.rows.length)throw Error('LOCAL_SELECTION_COVERAGE');
  const report=read(doc.folder+'/report.json'),roster=read(target[1]);
  rosterEvidence.push(roster);
  if(roster.season!=='2026/2027'||String(roster.sourceIdentifiers.tournament)!=='226')throw Error('LOCAL_ROSTER_SCOPE');
  for(const row of doc.rows){
   const peer=en.rows.find(r=>r[0]===row[0]&&r[1]===row[1]);
   if(!peer||peer[3]!==row[3]||typeof row[2]!=='string'||!row[2].trim()||![1,2].includes(row[4]))throw Error('LOCAL_SELECTION_CONFLICT');
   const club=report[row[0]],hasGlyphIssue=/[\uE000-\uF8FF]/u.test(row[2]);
   const own=club===ownRoster.clubName;
   const candidateRows=own?ownRoster.localNames:club===roster.clubName?roster.rows:[];
   const candidates=!hasGlyphIssue?candidateRows.filter(r=>r[0]===row[1]&&norm(r[1])===norm(row[2])):[];
   if(own&&!ownRoster.rows.some(r=>r[0]===row[1]&&norm(r[1]).toUpperCase()===norm(peer[2]).toUpperCase()))throw Error('OWN_ENGLISH_ROSTER_CONFLICT');
   rows.push({report:report.sourceMatchNumber,side:row[0],shirtNumber:row[1],club,englishName:peer[2],localName:row[2],dateOfBirth:row[3],rosterCandidates:candidates.length,status:hasGlyphIssue?'TEXT_GLYPH_REVIEW':candidates.length===1?'DOCUMENT_ROSTER_CORROBORATED_NOT_CANONICAL':'ROSTER_NAME_OR_SHIRT_REVIEW'});
  }
 }
 return {status:'EVIDENCE_ONLY_NOT_IDENTITY_APPROVAL',canImport:false,writesPerformed:0,summary:{documents:local.length,selections:rows.length,rosterCorroborated:rows.filter(r=>r.status==='DOCUMENT_ROSTER_CORROBORATED_NOT_CANONICAL').length,ownRosterReview:rows.filter(r=>r.status==='OWN_ROSTER_REVIEW').length,glyphReview:rows.filter(r=>r.status==='TEXT_GLYPH_REVIEW').length,rosterReview:rows.filter(r=>r.status==='ROSTER_NAME_OR_SHIRT_REVIEW').length,evidenceHash:fingerprint({local,english,ownRoster,rosterEvidence})},rows};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(checkNextLocalEvidence().summary,null,2));
