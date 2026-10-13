import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {createValidationClient} from './pipe03-validation-client.mjs';
import {auditExpansionReferences} from './pipe03-expansion-reference-audit.mjs';
import {prepareExpansionCandidate,expansionSnapshotHash} from '../scripts/prepare-expansion-candidate.mjs';

export function checkExpansionPreflight(candidate,snapshot){
 if(candidate?.status!=='CANDIDATE_REQUIRES_LIVE_PREFLIGHT_AND_AUTHORIZATION'||candidate.canImport!==false||
   candidate.manifestHash!==fingerprint(candidate.manifest)||candidate.manifest.inputHash!==fingerprint(candidate.inputs))throw Error('CANDIDATE_DRIFT');
 if(snapshot.status!=='READ_ONLY_EXPANSION_REFERENCE_SNAPSHOT'||snapshot.target!==candidate.manifest.projectRef||!snapshot.readOnly||snapshot.writesPerformed!==0||
   snapshot.fingerprint!==expansionSnapshotHash(snapshot))throw Error('PREFLIGHT_SNAPSHOT_SCOPE');
 for(const key of ['events','revisions','reports','performances','links'])if(snapshot[key].length)throw Error('PUBLICATION_COLLISION_RECONCILE_BEFORE_WRITING');
 if(snapshot.fingerprint!==candidate.manifest.canonicalSnapshotHash)throw Error('CANONICAL_OR_PLAYER_REFERENCE_DRIFT');
 const ids=candidate.manifest.events.map(e=>e.eventId).sort();
 if(fingerprint([...(snapshot.scope.proposedEventIds??[])].sort())!==fingerprint(ids))throw Error('EVENT_IDS_NOT_CHECKED');
 return {status:'PASSED_READ_ONLY_EXPANSION_PREFLIGHT',canImport:false,durableWrites:0,observedAt:snapshot.observedAt,
  manifestHash:candidate.manifestHash,canonicalSnapshotHash:snapshot.fingerprint,proposedIdCollisions:0,providerKeyCollisions:0,
  reportRevisionCollisions:0,delta:candidate.manifest.delta,nextGate:'Exact-candidate rollback rehearsal and scoped write authorization; no commit is enabled by this result.'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const candidate=prepareExpansionCandidate(),client=createValidationClient();
 try{await client.connect();const snapshot=await auditExpansionReferences(client,candidate.manifest.events.map(e=>e.eventId));console.log(JSON.stringify(checkExpansionPreflight(candidate,snapshot),null,2));}
 catch(e){console.error(JSON.stringify({status:'PREFLIGHT_FAILED',code:e.code??null,message:e.message}));process.exitCode=1;}
 finally{await client.end();}
}
