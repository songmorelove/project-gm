import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {previewReviewedRosterRegistry} from './preview-reviewed-roster-registry.mjs';
import {prepareTeroRosterBindings} from './prepare-tero-roster-bindings.mjs';
import {fingerprint} from '../application/ingestion.mjs';

// Read-only generation: review the output before replacing the pinned artifact.
export function preparePublishedRosterArtifact(){
 const preview=previewReviewedRosterRegistry();
 const registry=[...preview.registry,...prepareTeroRosterBindings().records];
 const snapshots=['pattaya-players.json','phrae-players.json','next-tero-roster-observation.json'].map(file=>{
  const expectedDataset=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+file,import.meta.url),'utf8'));
  const records=registry.filter(record=>record.scope.club===expectedDataset.clubName);
  if(!records.length)throw Error('EMPTY_PUBLISHED_SNAPSHOT');
  return {file,expectedDataset,scope:records[0].scope,records};
 });
 return {version:2,registryHash:fingerprint(registry),snapshots};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(preparePublishedRosterArtifact(),null,2));
