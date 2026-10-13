import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCorrectionFixture,stateFromCommand,inRollbackScope,requireRollbackOnlyArgs,syntheticReview,lateReportFixture} from '../validation/pipe03-correction-fixture.mjs';
import {prepareCombinedMatchPublication as prepare} from '../application/combined-match-publication.mjs';
import {projectPostMatch} from '../application/post-match-revisions.mjs';

const f=loadCorrectionFixture();
const corrected=()=>prepare(f.correction,stateFromCommand(f.command),f.ids);
test('correction fixture is explicitly synthetic and retains the frozen identity, facts and bindings',()=>{
 assert.equal(f.correction.reportPublication.reviewReference,syntheticReview);
 assert.deepEqual(f.correction.eventPublication.event,f.original.eventPublication.event);
 assert.deepEqual(f.correction.eventPublication.facts,f.original.eventPublication.facts);
 assert.deepEqual(f.correction.reportPublication.bindings,f.original.reportPublication.bindings);
 assert.equal(f.receipt.performanceCount,21);
 const c=corrected();assert.equal(c.status,'READY');
 assert.equal(c.command.eventRevision,2);assert.equal(c.command.reportRevision,2);
 assert.equal(c.command.eventHash,f.receipt.eventHash);
 assert.notEqual(c.command.reportHash,f.receipt.reportHash);
 assert.equal(c.command.performances.find(p=>p.canonicalPlayerId===f.oldScorer).goals,0);
 assert.equal(c.command.performances.find(p=>p.canonicalPlayerId===f.newScorer).goals,1);
 assert.equal(f.command.performances.find(p=>p.canonicalPlayerId===f.oldScorer).goals,1);
 assert.deepEqual(c.command.performances.map(p=>p.canonicalPlayerId),f.command.performances.map(p=>p.canonicalPlayerId));
 assert.ok(c.command.performances.every(p=>p.minutes===null&&p.assists===null));
});
test('corrected retry is no-change; delayed old report and either stale token cannot revert it',()=>{
 const c=corrected().command,s=stateFromCommand(c);
 assert.equal(prepare(f.correction,s,f.ids).status,'NO_CHANGE');
 assert.equal(prepare(f.original,s,f.ids).status,'CONFLICT');
 for(const part of ['reportPublication','eventPublication']){
  const input=structuredClone(f.correction);input[part].expectedRevision=0;input[part].expectedHash=null;
  assert.equal(prepare(input,stateFromCommand(f.command),f.ids).status,'CONFLICT');
 }
});
test('late first report attaches to existing unchanged event without manufacturing a new event revision',()=>{
 const state=stateFromCommand(f.command);state.report=null;state.performances=[];state.links=[];
 const input=structuredClone(f.original);
 Object.assign(input.eventPublication,{expectedRevision:1,expectedHash:f.receipt.eventHash});
 const r=prepare(input,state,f.ids);assert.equal(r.status,'READY');
 assert.equal(r.command.insertEvent,false);assert.equal(r.command.writeEvent,false);
 assert.equal(r.command.eventRevision,1);assert.equal(r.command.writeReport,true);assert.equal(r.command.performances.length,21);
 assert.equal(prepare(input,stateFromCommand(r.command),f.ids).status,'NO_CHANGE');
});
test('hosted late-report fixture has a separate synthetic scope and cannot collide with the real report',()=>{
 const input=lateReportFixture(f.original),r=prepare(input,undefined,f.ids);
 assert.equal(r.status,'READY');assert.match(input.eventPublication.event.id,/^EVT_SYNTHETIC_/);
 assert.equal(input.eventPublication.event.providerNamespace,'synthetic-rollback-only');
 assert.notEqual(input.mapping.sourceReference,f.receipt.sourceReference);
 assert.ok(input.reportPublication.bindings.every(b=>b.fixtureReference===input.mapping.sourceReference&&b.reviewReference===syntheticReview));
 assert.equal(r.command.performances.length,21);
 assert.equal(f.original.reportPublication.report.sourceMatchNumber,3);
});
test('subset summaries rebuild only the active revision, never add both revisions or claim a whole season',()=>{
 const c=corrected().command;
 const projection=projectPostMatch({[c.sourceReference]:{report:c.report,revision:2}},f.correction.reportPublication.bindings);
 assert.equal(projection.scope,'ACCEPTED_MATCHES_ONLY_NOT_FULL_SEASON');
 assert.deepEqual(projection.teams.map(t=>[t.played,t.goalsFor]),[[1,0],[1,1]]);
 assert.equal(projection.appearances.filter(p=>p.canonicalPlayerId).length,21);
 assert.equal(projection.appearances.reduce((n,p)=>n+p.goals,0),1);
});
test('rollback wrapper never emits outer COMMIT, including success, failure and a lost savepoint acknowledgement',async()=>{
 for(const mode of ['success','failure','lost-ack']){
  const calls=[];let leaked;
  const client={async query(sql){calls.push(sql);if(mode==='lost-ack'&&sql==='RELEASE SAVEPOINT p3_writer')throw Error('ACK_LOST');return {rows:[]};}};
  const run=inRollbackScope(client,async nested=>{leaked=nested;await nested.query('BEGIN');await nested.query('SELECT 1');
   if(mode==='failure')throw Error('FAULT');await nested.query('COMMIT');});
  if(mode==='success')await run;else await assert.rejects(run,/FAULT|ACK_LOST/);
  assert.equal(calls.at(-1),'ROLLBACK');assert.ok(!calls.includes('COMMIT'));
  await assert.rejects(leaked.query('SELECT 1'),/ROLLBACK_SCOPE_CLOSED/);
 }
});
test('no commit CLI switch or alternate transaction escape is accepted',async()=>{
 requireRollbackOnlyArgs([]);
 for(const args of [['--commit'],['--commit-reviewed-manifest='+f.manifestHash],['--help']])assert.throws(()=>requireRollbackOnlyArgs(args),/ROLLBACK_ONLY/);
 await inRollbackScope({async query(){return {rows:[]};}},async nested=>{
  for(const sql of ['COMMIT;','END','ROLLBACK;','PREPARE TRANSACTION \'x\'','START TRANSACTION'])await assert.rejects(nested.query(sql),/UNSUPPORTED_TRANSACTION_COMMAND/);
 });
});
