import {fingerprint} from './ingestion.mjs';
import {applyReportRevision,projectPostMatch,reportScope} from './post-match-revisions.mjs';

// Trusted-writer preparation only: not an HTTP mutation endpoint and not a DB
// authorization substitute. The persistence adapter must compare expectedHash
// and expectedRevision under a transaction lock before publishing all rows.
export function preparePublicMatchPublication({report,bindings=[],current=null,expectedRevision=0,readerClubId,reviewReference,knownPlayerIds=[]}){
 const blocked=issue=>({status:'BLOCKED',issues:[issue],command:null});
 if(!/^CLB_[A-Z0-9_]+$/.test(readerClubId??''))return blocked('INVALID_READER_SCOPE');
 if(!Number.isInteger(expectedRevision)||expectedRevision<0)return blocked('INVALID_EXPECTED_REVISION');
 if(current){
  if(current.sourceReference!==reportScope(report)||current.readerClubId!==readerClubId)return blocked('SCOPE_CHANGE');
  if(current.reportHash!==fingerprint(current.report))return blocked('CURRENT_REPORT_HASH_MISMATCH');
  if(!Number.isInteger(current.revision)||current.revision<1)return blocked('INVALID_CURRENT_REVISION');
 }
 const key=reportScope(report),state=current?{[key]:{report:current.report,hash:current.reportHash,revision:current.revision,reviewReference:current.reviewReference,history:[]}}:{};
 const result=applyReportRevision(state,report,{expectedRevision,reviewReference});
 if(result.status==='NO_CHANGE')return {status:'NO_CHANGE',issues:[],command:null};
 if(result.status!=='APPLIED')return {status:result.status,issues:result.issues,command:null};
 const entry=result.state[key],projection=projectPostMatch({[key]:entry},bindings);
 const linked=projection.appearances.filter(p=>p.canonicalPlayerId),known=new Set(knownPlayerIds);
 if(linked.some(p=>!known.has(p.canonicalPlayerId)))return blocked('PLAYER_NOT_IN_VERIFIED_INVENTORY');
 if(!linked.length)return blocked('NO_VERIFIED_PERFORMANCES');
 // Corrections must not silently unpublish a previously linked person when
 // revised spelling/selection no longer matches the reviewed identity bridge.
 const previousIds=current?.linkedPlayerIds??[];
 if(previousIds.some(id=>!linked.some(p=>p.canonicalPlayerId===id)))return blocked('LINK_REMOVAL_REQUIRES_REVIEW');
 return {status:'READY',issues:[],command:{sourceReference:key,expectedRevision,expectedHash:current?.reportHash??null,
  revision:entry.revision,reportHash:entry.hash,readerClubId,reviewReference,
  report:structuredClone(report),performances:linked,unresolvedCount:projection.appearances.length-linked.length,
  teamSummaries:projection.teams,summaryScope:projection.scope}};
}
