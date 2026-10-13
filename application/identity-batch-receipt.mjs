import {fingerprint} from './ingestion.mjs';

// These receipts describe exact inserted fields, not counts or a preexisting
// match report. Server-generated timestamps may be omitted intentionally.
export const identityReceiptKinds=['players','sources','policies','observations','facts','performances'];
export function createIdentityBatchReceipt({batchId,sourceReference,revision,reportHash,rows}){
 if(typeof batchId!=='string'||!batchId.trim()||typeof sourceReference!=='string'||!sourceReference||!Number.isInteger(revision)||revision<1||!/^[a-f0-9]{64}$/.test(reportHash))throw Error('INVALID_RECEIPT_SCOPE');
 if(!rows||Object.keys(rows).some(k=>!identityReceiptKinds.includes(k)))throw Error('INVALID_RECEIPT_ROWS');
 const entries={};
 for(const kind of identityReceiptKinds){
  if(!Array.isArray(rows[kind])||!rows[kind].length)throw Error('INCOMPLETE_RECEIPT');
  const seen=new Set();
  entries[kind]=rows[kind].map(row=>{
   const key=kind==='performances'?row?.player_id:row?.id;
   if(typeof key!=='string'||!key||seen.has(key))throw Error('INVALID_RECEIPT_KEY');
   seen.add(key);
   if(kind==='performances'&&(row.source_reference!==sourceReference||row.revision!==revision||row.performance?.canonicalPlayerId!==key))throw Error('INVALID_PERFORMANCE_SCOPE');
   const fields=Object.keys(row).sort();
   if(fields.some(field=>row[field]===undefined))throw Error('UNDEFINED_RECEIPT_FIELD');
   return {key,fields,hash:fingerprint(row)};
  }).sort((a,b)=>a.key.localeCompare(b.key));
 }
 const receipt={version:1,batchId,sourceReference,revision,reportHash,entries};
 return {...receipt,digest:fingerprint(receipt)};
}

export function validateIdentityBatchReceipt(receipt){
 if(!receipt||receipt.version!==1||!receipt.entries)return false;
 const {digest,...body}=receipt;
 if(digest!==fingerprint(body))return false;
 if(!Number.isInteger(receipt.revision)||receipt.revision<1||typeof receipt.sourceReference!=='string'||!receipt.sourceReference||typeof receipt.batchId!=='string'||!receipt.batchId.trim()||!/^[a-f0-9]{64}$/.test(receipt.reportHash))return false;
 if(Object.keys(receipt.entries).length!==identityReceiptKinds.length)return false;
 return identityReceiptKinds.every(kind=>Array.isArray(receipt.entries[kind])&&receipt.entries[kind].length>0&&new Set(receipt.entries[kind].map(e=>e?.key)).size===receipt.entries[kind].length&&receipt.entries[kind].every(e=>e&&typeof e.key==='string'&&e.key&&/^[a-f0-9]{64}$/.test(e.hash)&&Array.isArray(e.fields)&&e.fields.length&&e.fields.every(f=>typeof f==='string'&&/^[a-z_]+$/.test(f))&&new Set(e.fields).size===e.fields.length&&e.fields.includes(kind==='performances'?'player_id':'id')));
}

export function inspectIdentityBatchReceipt(receipt,snapshot){
 if(!validateIdentityBatchReceipt(receipt))throw Error('INVALID_RECEIPT');
 if(!snapshot||!Array.isArray(snapshot.reports)||snapshot.reports.length>1)return {status:'CONFLICT'};
 if(snapshot.reports.length!==1||snapshot.reports[0].report_hash!==receipt.reportHash)return {status:'CONFLICT'};
 let observed=0,total=0;
 for(const kind of identityReceiptKinds){
  if(!Array.isArray(snapshot[kind]))return {status:'CONFLICT'};
  const keyField=kind==='performances'?'player_id':'id';
  const found=new Map(snapshot[kind].map(r=>[r[keyField],r]));
  if(found.size!==snapshot[kind].length)return {status:'CONFLICT'};
  for(const expected of receipt.entries[kind]){
   total++;
   if(!found.has(expected.key))continue;
   const row=found.get(expected.key);
   if(expected.fields.some(f=>!Object.hasOwn(row,f)))return {status:'CONFLICT'};
   if(fingerprint(Object.fromEntries(expected.fields.map(f=>[f,row[f]])))!==expected.hash)return {status:'CONFLICT'};
   observed++;
  }
 }
 return {status:observed===total?'COMMITTED':observed?'PARTIAL_REVIEW_REQUIRED':'NOT_OBSERVED',observed,total};
}
