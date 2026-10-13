// Offline release candidate. Does not grant publication authority or reserve IDs.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {loadNextBatchRehearsal} from './prepare-next-batch-rehearsal.mjs';

// Explicit allocations, independent of mutable dates, scores and player names.
// Provider keys here have already passed the retained crosswalk review.
const allocations = Object.freeze([
  {report:6,providerKey:'37655',eventId:'EVT_PIPE03_20260930_0001'},
  {report:10,providerKey:'37669',eventId:'EVT_PIPE03_20260930_0002'},
  {report:20,providerKey:'37677',eventId:'EVT_PIPE03_20260930_0003'},
  {report:29,providerKey:'37686',eventId:'EVT_PIPE03_20260930_0004'},
]);

export function prepareNextPublicationCandidate(batch=loadNextBatchRehearsal()) {
  if(batch?.status!=='READY_FOR_ROLLBACK_ONLY'||batch.canImport!==false||batch.inputs?.length!==4)
    throw Error('REVIEWED_REHEARSAL_REQUIRED');
  const reviewReference='PIPE03_NEXT4_PUBLICATION_CANDIDATE_20260930';
  const seen=new Set();
  const inputs=batch.inputs.map(original=>{
    const input=structuredClone(original),event=input.eventPublication.event;
    const allocation=allocations.find(a=>a.report===input.reportPublication.report.sourceMatchNumber);
    if(!allocation||seen.has(allocation.report)||event.providerNamespace!=='thaileague'||
      event.providerEventKey!==allocation.providerKey||event.id!==`EVT_REHEARSAL_NEXT4_${allocation.report}`)
      throw Error('CANDIDATE_ALLOCATION_MISMATCH');
    seen.add(allocation.report);
    event.id=allocation.eventId;
    event.reviewReference=reviewReference;
    input.mapping.eventId=allocation.eventId;
    input.mapping.reviewReference=reviewReference;
    input.eventPublication.reviewReference=reviewReference;
    input.reportPublication.reviewReference=reviewReference;
    return input;
  });
  const commands=inputs.map(input=>{
    const result=prepareCombinedMatchPublication(input,undefined,batch.playerSnapshot.rows.map(p=>p.id));
    if(result.status!=='READY')throw Error('CANDIDATE_PREPARATION_FAILED');
    return result.command;
  });
  const delta={events:commands.length,eventRevisions:commands.length,reportRevisions:commands.length,
    performances:commands.reduce((n,c)=>n+c.performances.length,0),links:commands.length,
    players:0,privateFixtures:0,coachingRecords:0,audienceChanges:0};
  if(delta.performances!==70)throw Error('CANDIDATE_DELTA_DRIFT');
  const manifest={version:1,projectRef:'fkfzuvuiqlvioamcnyqe',reviewReference,
    inputHash:fingerprint(inputs),canonicalSnapshotHash:batch.canonicalSnapshot.fingerprint,
    playerSnapshotHash:batch.playerSnapshot.fingerprint,delta,
    events:commands.map(c=>({eventId:c.event.id,providerKey:c.event.providerEventKey,
      sourceReference:c.sourceReference,eventHash:c.eventHash,reportHash:c.reportHash,
      performanceHash:c.performanceHash,performanceCount:c.performances.length}))};
  return {status:'CANDIDATE_REQUIRES_LIVE_PREFLIGHT',canImport:false,
    manifest,manifestHash:fingerprint(manifest),inputs};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const candidate=prepareNextPublicationCandidate();
  const summary={status:candidate.status,canImport:candidate.canImport,manifest:candidate.manifest,manifestHash:candidate.manifestHash};
  console.log(JSON.stringify(summary,null,2));
}
