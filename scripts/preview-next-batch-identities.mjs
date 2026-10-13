// Local archived evidence only. Prints a review queue; never writes or imports.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {squad,squadSeason} from '../app/squad-data.ts';
import {committedMatch35Identities} from '../application/committed-match35-identities.mjs';
import {prepareNextBatchIdentityReview} from '../application/next-batch-identity-review.mjs';
import {loadNextEventEvidence} from './check-next-event-evidence.mjs';
const readJson=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const base='data-staging/thai-league-2/2026-27/';
export function loadNextBatchIdentityReview(){
  loadNextEventEvidence();
  const manifest=readJson('supabase/seeds/eng006-squad-player-v1.manifest.json');
  const digest=createHash('sha256').update(JSON.stringify({squadSeason,squad})).digest('hex');
  if(digest!==manifest.contentSha256||squad.length!==manifest.playerCount||committedMatch35Identities.length!==45)throw Error('REFERENCE_INVENTORY_DRIFT');
  const review=readJson(base+'next-event-header-review.json');
  const reports=review.entries.map(v=>{
    const report=readJson(base+v.folder+'/report.json');
    // Verify starting list as well as match report: the first supplies selections.
    for(const filename of ['starting-list-en.pdf','match-report-en.pdf']){
      const docs=report.lineage?.documents?.filter(d=>d.filename===filename);
      if(docs?.length!==1||!/^[a-f0-9]{64}$/.test(docs[0].sha256))throw Error('INVALID_SELECTION_EVIDENCE');
      const bytes=readFileSync(new URL('../'+base+v.folder+'/'+filename,import.meta.url));
      if(createHash('sha256').update(bytes).digest('hex')!==docs[0].sha256)throw Error('SELECTION_EVIDENCE_DRIFT');
    }
    return report;
  });
  const inventory=[...squad.map(p=>({id:p.id,club:'Police Tero FC',season:squadSeason.label,shirtNumber:p.shirtNumber,
    names:[...new Set([p.name,p.fullName,...p.aliases].filter(Boolean))],reference:manifest.snapshotId})),
    ...committedMatch35Identities.map(p=>({id:p.canonicalPlayerId,club:p.club,season:'2026/27',shirtNumber:p.shirtNumber,
      names:[p.reportedName,...(p.rosterName?[p.rosterName]:[])],reference:p.reviewReference}))];
  return prepareNextBatchIdentityReview(reports,inventory);
}
export function renderNextBatchIdentityReview(result){
  const escape=v=>String(v).replaceAll('|','\\|').replace(/[\r\n]+/g,' ');
  const lines=['# PIPE-03 — คิวตรวจนักเตะ 4 นัดถัดไป','','30 กันยายน 2026 · Local evidence review · ยังไม่ใช่การอนุมัติ identity/import','',
    `ตรวจ ${result.reportCount} รายงาน รวม ${result.selectionCount} รายการตัวจริง/สำรอง เทียบข้อมูลอ้างอิงเดิม ${result.referenceInventoryCount} รายการ`,
    `${result.distinctNameClubObservations} กลุ่มชื่อ+สโมสรเป็นกลุ่ม observation เท่านั้น ไม่ใช่จำนวนคนที่ยืนยันแล้ว ไม่มี canonical binding ใหม่`,
    '',`Reference inventory fingerprint: \`${result.referenceInventoryHash}\``,
    '', 'ข้อมูลอ้างอิงมาจาก ENG006 snapshot ที่ตรวจ checksum และ committed match-35 bridge ไม่ใช่การอ่านฐานสดในรอบนี้',
    'ตรวจ PDF Starting List และ Match Report ทั้ง 8 ไฟล์กับ lineage hash ก่อนสร้างคิวนี้ ชื่อตรงไม่ใช่หลักฐานว่าเป็นคนเดียวกัน; ไม่ใช้ fuzzy matching หรือสร้าง ID จากเบอร์เสื้อ',
    '', '| รายงาน | รายการ | ตัวจริง | ชื่อ+สโมสรตรง 1 candidate | ไม่พบชื่อที่ตรง |', '|---|---:|---:|---:|---:|'];
  for(const s of result.summaries)lines.push(`| ${s.sourceMatchNumber} | ${s.selections} | ${s.starters} | ${s.exactCandidates} | ${s.noExactCandidate} |`);
  lines.push('', 'Candidate = คิวตรวจหลักฐานเพิ่ม ไม่ใช่ identity ที่อนุมัติ ส่วน “ยังไม่พบ” ไม่ได้แปลว่าเป็นนักเตะใหม่ในฐานแน่นอน อาจสะกดต่างหรือใช้คนละภาษา',
    '', 'ขั้นถัดไป: เทียบหลักฐานรายบุคคล/วันเกิด/สังกัดที่มีจริง, ยืนยัน provider team → canonical club, แล้วจึงเสนอ exact delta ไม่มีการคำนวณนาที แอสซิสต์ หรือเรตติ้งเพิ่ม',
    '', 'ดูเลขแมตช์จาก API และ gate ที่ยังเหลือใน [Provider event evidence](PIPE03_NEXT_PROVIDER_EVENTS.md)',
    '', '## คิวรายคน');
  for(const s of result.summaries){
    const rows=result.rows.filter(r=>r.sourceMatchNumber===s.sourceMatchNumber);
    lines.push('',`### รายงาน ${s.sourceMatchNumber}: ${escape(s.home)} — ${escape(s.away)}`,'',`Report JSON fingerprint: \`${rows[0].reportHash}\``,
      '', '| ฝั่ง | เบอร์ | ชื่อตามรายงาน | ตัวจริง | Candidate ที่ต้องตรวจ | เบอร์ตรงอ้างอิง |','|---|---:|---|---|---|---|');
    for(const r of rows)lines.push(`| ${r.side} | ${r.shirtNumber} | ${escape(r.name)} | ${r.starter?'ใช่':'สำรอง'} | ${r.candidates.map(c=>c.candidatePlayerId).join(', ')||'ยังไม่พบชื่อที่ตรง'} | ${r.candidates.map(c=>c.shirtAgrees===null?'ไม่ทราบ':c.shirtAgrees?'ตรง':'ไม่ตรง').join(', ')||'—'} |`);
  }
  lines.push('','## ตรวจซ้ำ','','`node scripts/preview-next-batch-identities.mjs --summary`','', '`node --test tests/next-batch-identity-review.test.mjs tests/next-event-evidence.test.mjs`','');
  return lines.join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=loadNextBatchIdentityReview();
  console.log(process.argv.includes('--markdown')?renderNextBatchIdentityReview(result):JSON.stringify(process.argv.includes('--summary')?{...result,groups:undefined,rows:undefined}:result,null,2));
}
