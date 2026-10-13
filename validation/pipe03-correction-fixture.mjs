// Synthetic input for rollback-only validation, never a publishable correction.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareExpansionCandidate} from '../scripts/prepare-expansion-candidate.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {fingerprint} from '../application/ingestion.mjs';

export const syntheticReview='SYNTHETIC_P3_CORRECTION_ROLLBACK_ONLY_20261005';
const manifestHash='1102c98bc4b9aca1bbf1ba43f3cae0addcfd9b61572ced9f30731b60fbb5a5bf';

export function loadCorrectionFixture(){
 const candidate=prepareExpansionCandidate();
 const publication=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/expansion-publication-receipt.json',import.meta.url),'utf8'));
 assert.equal(candidate.manifestHash,manifestHash,'FROZEN_MANIFEST_REQUIRED');
 assert.equal(publication.manifestHash,manifestHash,'COMMITTED_MANIFEST_REQUIRED');
 assert.equal(publication.status,'COMMITTED_AND_RECONCILED');
 assert.equal(publication.target,'fkfzuvuiqlvioamcnyqe');
 const original=candidate.inputs[0],receipt=publication.receipts[0];
 assert.equal(original.reportPublication.report.sourceMatchNumber,3);
 const ids=original.reportPublication.bindings.map(b=>b.canonicalPlayerId);
 const first=prepareCombinedMatchPublication(original,undefined,ids);
 assert.equal(first.status,'READY');
 const c=first.command;
 assert.deepEqual(receipt,{event:c.event,eventRevision:c.eventRevision,eventHash:c.eventHash,sourceReference:c.sourceReference,
  reportRevision:c.reportRevision,reportHash:c.reportHash,readerClubId:c.readerClubId,performanceHash:c.performanceHash,
  performanceCount:c.performances.length,linkReviewReference:c.mapping.reviewReference,reusedReport:false});
 const correction=structuredClone(original);
 const goal=correction.reportPublication.report.events.find(e=>e.type==='goal');
 assert.ok(goal,'ONE_GOAL_FIXTURE_REQUIRED');
 const oldBinding=original.reportPublication.bindings.find(b=>b.side===goal.side&&b.shirtNumber===goal.player);
 const newBinding=original.reportPublication.bindings.find(b=>b.side===goal.side&&b.shirtNumber!==goal.player&&
  original.reportPublication.report.lineups[goal.side].some(p=>p.number===b.shirtNumber&&p.starter));
 assert.ok(oldBinding&&newBinding,'TWO_EXISTING_REVIEWED_PLAYERS_REQUIRED');
 goal.player=newBinding.shirtNumber;
 Object.assign(correction.eventPublication,{expectedRevision:receipt.eventRevision,expectedHash:receipt.eventHash,reviewReference:syntheticReview});
 Object.assign(correction.reportPublication,{expectedRevision:receipt.reportRevision,expectedHash:receipt.reportHash,reviewReference:syntheticReview});
 correction.mapping.reviewReference=syntheticReview;
 correction.mapping.evidenceSha256=fingerprint({synthetic:true,rollbackOnly:true,baseline:receipt.reportHash});
 return {original,receipt,correction,ids,command:c,manifestHash,
  oldScorer:oldBinding.canonicalPlayerId,newScorer:newBinding.canonicalPlayerId};
}

// Mirrors the existing writer's state contract, without any database or source IO.
export function stateFromCommand(c){
 return {event:{identity:c.event,published:true},revisions:[{revision:c.eventRevision,published:true,contentHash:c.eventHash,facts:c.facts}],
  report:{sourceReference:c.sourceReference,revision:c.reportRevision,readerClubId:c.readerClubId,reportHash:c.reportHash,report:c.report},
  performances:c.performances,links:[{sourceReference:c.sourceReference,reportRevision:c.reportRevision,eventId:c.event.id,eventRevision:c.eventRevision}]};
}

export function lateReportFixture(original){
 const input=structuredClone(original);
 // Deliberately nonexistent test scope; no source fetch or real event remapping.
 input.reportPublication.report.sourceMatchNumber=900000003;
 const sourceReference=JSON.stringify(['thaileague','2026/27',226,900000003]);
 Object.assign(input.eventPublication.event,{id:'EVT_SYNTHETIC_P3_LATE_20261005',providerNamespace:'synthetic-rollback-only',
  providerEventKey:'P3_LATE_REPORT_20261005',reviewReference:syntheticReview,evidenceSha256:fingerprint({syntheticReview,late:true})});
 input.eventPublication.reviewReference=syntheticReview;
 input.reportPublication.reviewReference=syntheticReview;
 input.reportPublication.bindings=input.reportPublication.bindings.map(b=>({...b,fixtureReference:sourceReference,reviewReference:syntheticReview}));
 Object.assign(input.mapping,{sourceReference,eventId:input.eventPublication.event.id,reviewReference:syntheticReview,
  evidenceSha256:fingerprint({syntheticReview,late:true})});
 return input;
}

// No caller receives the raw connection. Even writer COMMIT becomes RELEASE.
// The outer transaction has no success/commit branch and always rolls back.
export async function inRollbackScope(client,work){
 await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
 let active=true;
 const nested={async query(sql,args){
  assert.ok(active,'ROLLBACK_SCOPE_CLOSED');
  if(sql==='BEGIN'||sql==='BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')return client.query('SAVEPOINT p3_writer');
  if(sql==='COMMIT')return client.query('RELEASE SAVEPOINT p3_writer');
  if(sql==='ROLLBACK'){
   await client.query('ROLLBACK TO SAVEPOINT p3_writer');
   return client.query('RELEASE SAVEPOINT p3_writer');
  }
  // Reject transaction escape variants rather than passing them through.
  assert.ok(!/^\s*(BEGIN|COMMIT|END|ABORT|ROLLBACK|START|PREPARE|SAVEPOINT|RELEASE)\b/i.test(sql),'UNSUPPORTED_TRANSACTION_COMMAND');
  return client.query(sql,args);
 }};
 try{
  await client.query("SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='3s'; SET LOCAL idle_in_transaction_session_timeout='60s'");
  return await work(nested);
 }finally{active=false;await client.query('ROLLBACK');}
}

export function requireRollbackOnlyArgs(args){
 assert.equal(args.length,0,'ROLLBACK_ONLY_NO_OPTIONS_ALLOWED');
}
