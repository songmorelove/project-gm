import {fingerprint} from './ingestion.mjs';
import {parseReportReference,validReportShape} from './match-report-read.mjs';

// RLS-empty means no readable published row, NOT proof that a report never existed.
export function readPublishedMatchReport(rows,contentRange,{sourceReference,readerClubId}){
 if(!parseReportReference(sourceReference)||!Array.isArray(rows))throw Error('Invalid report response');
 if(rows.length===0&&contentRange==='*/0')return {status:'unavailable',sourceReference,revision:null,report:null};
 if(rows.length!==1||contentRange!=='0-0/1')throw Error('Ambiguous or incomplete report');
 const r=rows[0];
 if(!r||r.source_reference!==sourceReference||r.reader_club_id!==readerClubId||r.published!==true||
  !Number.isSafeInteger(r.revision)||r.revision<1||!validReportShape(r.report,sourceReference)||fingerprint(r.report)!==r.report_hash)throw Error('Invalid published report');
 return {status:'published',sourceReference,revision:r.revision,report:r.report};
}
