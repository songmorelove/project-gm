import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preparePublicMatchPublication} from '../application/public-match-publication.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url)));
const options={report,bindings:match35Identities,readerClubId:'CLB_POLICE_TERO',reviewReference:'reviewed-pilot',knownPlayerIds:match35Identities.map(b=>b.canonicalPlayerId)};
const first=preparePublicMatchPublication(options).command;
const current={...first,linkedPlayerIds:options.knownPlayerIds};
test('prepares atomic report/performance revision without inventing identities',()=>{
 assert.equal(first.revision,1);assert.equal(first.expectedHash,null);assert.equal(first.performances.length,8);assert.equal(first.unresolvedCount,37);
 assert.equal(first.teamSummaries.length,2);assert.equal(first.summaryScope,'ACCEPTED_MATCHES_ONLY_NOT_FULL_SEASON');
 assert.ok(first.performances.every(p=>p.revision===1));
});
test('identical replay has no mutation command',()=>{
 assert.equal(preparePublicMatchPublication({...options,current}).status,'NO_CHANGE');
 assert.equal(preparePublicMatchPublication({...options,current}).command,null);
});
test('synthetic correction carries compare-and-swap tokens and rebuilt rows',()=>{
 const changed=structuredClone(report);changed.events.find(e=>e.type==='goal').player=7;
 const result=preparePublicMatchPublication({...options,report:changed,current,expectedRevision:1});
 assert.equal(result.status,'READY');assert.equal(result.command.revision,2);assert.equal(result.command.expectedHash,first.reportHash);
 assert.ok(result.command.performances.every(p=>p.revision===2));
 assert.equal(result.command.performances.find(p=>p.canonicalPlayerId==='PLY_000035').goals,1);
 assert.equal(current.revision,1);
});
test('stale correction, reader change and invalid current hash are rejected',()=>{
 const changed={...report,venue:'SYNTHETIC'};
 assert.equal(preparePublicMatchPublication({...options,report:changed,current}).status,'CONFLICT');
 assert.equal(preparePublicMatchPublication({...options,current,readerClubId:'CLB_OTHER'}).status,'BLOCKED');
 assert.equal(preparePublicMatchPublication({...options,current:{...current,reportHash:'bad'}}).status,'BLOCKED');
});
test('a changed player identity cannot silently remove its published history',()=>{
 const changed=structuredClone(report);changed.lineups.away.find(p=>p.number===7).name='SYNTHETIC NEW NAME';
 const v=preparePublicMatchPublication({...options,report:changed,current,expectedRevision:1});
 assert.deepEqual(v.issues,['LINK_REMOVAL_REQUIRES_REVIEW']);
});
test('unknown players, empty links and invalid report cannot yield writes',()=>{
 for(const o of [{knownPlayerIds:[]},{bindings:[]},{report:{...report,homeScore:99}},{readerClubId:''},{expectedRevision:-1}])assert.equal(preparePublicMatchPublication({...options,...o}).command,null);
});
