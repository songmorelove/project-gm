import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {squad} from '../app/squad-data.ts';
import {committedMatch35Identities} from '../application/committed-match35-identities.mjs';
import {reviewSelectionEvidence} from '../application/selection-evidence-review.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {loadNextProviderEvents} from './check-next-provider-events.mjs';
import {loadProviderTeamCrosswalk} from './check-provider-team-crosswalk.mjs';
import {loadNextBatchIdentityReview} from './preview-next-batch-identities.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name,base),'utf8'));
const requireFact=(condition,message)=>{if(!condition)throw Error(message);};

export function checkNextCanonicalDecisions(decisions,canonical,provider,events){
 const storedHash=canonical.fingerprint;
 const data=Object.fromEntries(['fixtures','clubs','aliases','editions','participants','evidence'].map(key=>[key,canonical[key]]));
 requireFact(storedHash===fingerprint(data)&&storedHash===decisions.canonicalObservationHash,'CANONICAL_REFERENCE_DRIFT');
 requireFact(decisions.status==='REVIEWED_FOR_ROLLBACK_REHEARSAL_ONLY'&&decisions.canImport===false,'CANONICAL_REVIEW_REQUIRED');
 const d=decisions.edition,t=provider.tournament,edition=data.editions.find(e=>e.edition_id===d.canonicalEditionId);
 requireFact(t.id===d.providerTournamentId&&t.season===d.providerSeasonId&&t.tier===2&&t.name_en==='BYD SEAL 5 LEAGUE II 2026/27'&&edition?.football_season_id===d.footballSeasonId&&edition.label===d.season&&edition.evidence_id===d.evidenceId&&t.season_start_date.slice(0,4)===String(edition.start_year)&&t.season_end_date.slice(0,4)===String(edition.end_year),'EDITION_REVIEW_MISMATCH');
 requireFact(decisions.clubs.length===5&&new Set(decisions.clubs.map(c=>c.canonicalClubId)).size===5&&new Set(decisions.clubs.map(c=>c.providerClubId)).size===5&&new Set(decisions.clubs.map(c=>c.tournamentTeamId)).size===5,'DUPLICATE_CLUB_REVIEW');
 for(const c of decisions.clubs){
  const source=provider.teams.find(t=>t.id===c.tournamentTeamId),target=data.clubs.find(t=>t.id===c.canonicalClubId);
  requireFact(source?.club_id===c.providerClubId&&target?.official_name===source.name&&target?.evidence_id===c.evidenceId,'CLUB_REVIEW_MISMATCH');
  requireFact(data.participants.some(p=>p.club_id===c.canonicalClubId&&p.competition_season_id===d.canonicalEditionId&&p.evidence_id===c.evidenceId),'PARTICIPANT_REVIEW_MISMATCH');
 }
 for(const evidenceId of [d.evidenceId,...decisions.clubs.map(c=>c.evidenceId)])requireFact(data.evidence.some(e=>e.id===evidenceId&&e.verification==='Verified'),'UNVERIFIED_CANONICAL_REFERENCE');
 requireFact(decisions.fixtures.length===4&&new Set(decisions.fixtures.map(f=>f.providerEventId)).size===4&&new Set(decisions.fixtures.map(f=>f.privateFixtureId)).size===4,'DUPLICATE_FIXTURE_REVIEW');
 return decisions.fixtures.map(f=>{
  const source=events.feed.results.find(e=>e.id===f.providerEventId),target=data.fixtures.find(e=>e.id===f.privateFixtureId);
  const home=decisions.clubs.find(c=>c.tournamentTeamId===source?.home_team),away=decisions.clubs.find(c=>c.tournamentTeamId===source?.away_team);
  requireFact(source?.match_no===f.reportNumber&&source.tournament_id===d.providerTournamentId&&target?.competition_season_id===d.canonicalEditionId&&home&&away&&target.home_club_id===home.canonicalClubId&&target.away_club_id===away.canonicalClubId&&target.date===source.start_date&&/^\d{2}:\d{2}$/.test(source.start_time)&&target.kickoff===source.start_time+':00','FIXTURE_REVIEW_MISMATCH');
  return {...f,editionId:d.canonicalEditionId,homeClubId:home.canonicalClubId,awayClubId:away.canonicalClubId};
 });
}

export function loadNextBatchRehearsal(){
 loadNextProviderEvents();loadProviderTeamCrosswalk();loadNextBatchIdentityReview();
 const documents=read('next-selection-dob-observations.json'),inventoryObservation=read('next-player-inventory-observation.json');
 requireFact(inventoryObservation.fingerprint===fingerprint(inventoryObservation.rows),'PLAYER_INVENTORY_DRIFT');
 const decisions=read('next-existing-player-decisions.json');
 for(const d of decisions.entries){
  const reference=squad.find(p=>p.id===d.canonicalPlayerId)??committedMatch35Identities.find(p=>p.canonicalPlayerId===d.canonicalPlayerId);
  requireFact(reference&&fingerprint(reference)===d.referenceEvidenceHash,'IDENTITY_REFERENCE_DRIFT');
  const baseline=squad.find(p=>p.id===d.canonicalPlayerId);
  requireFact(d.season==='2026/27'&&d.club===(baseline?'Police Tero FC':reference.club),'IDENTITY_CLUB_SCOPE_DRIFT');
  requireFact(fingerprint(d.reviewedAliases)===fingerprint(baseline?.aliases??[]),'ALIAS_REFERENCE_DRIFT');
 }
 const reports=documents.map(doc=>{
  requireFact(/^(round1-card-29|round2-card-26|round3-card-16|match-29)$/.test(doc.folder)&&doc.document==='starting-list-en.pdf','DOCUMENT_PATH_NOT_REVIEWED');
  const bytes=readFileSync(new URL(doc.folder+'/'+doc.document,base));
  requireFact(createHash('sha256').update(bytes).digest('hex')===doc.sha256,'DOCUMENT_BYTES_DRIFT');
  return read(doc.folder+'/report.json');
 });
 const identities=reviewSelectionEvidence({reports,documents,inventory:inventoryObservation.rows,decisions});
 const canonicalDecisions=read('next-canonical-decisions.json');
 const canonical=read('next-canonical-reference-observation.json'),provider=read('next-provider-reference-details.json'),events=read('next-provider-event-observations.json');
 const mappings=checkNextCanonicalDecisions(canonicalDecisions,canonical,provider,events);
 const inputs=reports.map(report=>{
  const reviewed=mappings.find(m=>m.reportNumber===report.sourceMatchNumber);
  const sourceReference=JSON.stringify(['thaileague',report.season,report.tournament,report.sourceMatchNumber]);
  const evidenceSha256=fingerprint({canonicalDecisions,provider,events});
  const reviewReference='PIPE03_NEXT4_ROLLBACK_ONLY';
  const event={id:'EVT_REHEARSAL_NEXT4_'+report.sourceMatchNumber,editionId:reviewed.editionId,providerNamespace:'thaileague',providerEventKey:String(reviewed.providerEventId),homeClubId:reviewed.homeClubId,awayClubId:reviewed.awayClubId,reviewReference,evidenceSha256};
  return {eventPublication:{event,facts:{localDate:report.date,kickoffAt:new Date(`${report.date}T${report.kickoff}:00+07:00`).toISOString(),venueName:report.venue,status:'FINISHED',homeScore:report.homeScore,awayScore:report.awayScore},reviewReference,expectedRevision:0,expectedHash:null},
   reportPublication:{report,bindings:identities.bindings.filter(b=>b.fixtureReference===sourceReference),readerClubId:'CLB_POLICE_TERO',reviewReference,expectedRevision:0,expectedHash:null},
   mapping:{sourceReference,eventId:event.id,editionId:event.editionId,homeClubId:event.homeClubId,awayClubId:event.awayClubId,reportHome:report.home,reportAway:report.away,reviewReference,evidenceSha256}};
 });
 const prepared=inputs.map(input=>prepareCombinedMatchPublication(input,undefined,inventoryObservation.rows.map(p=>p.id)));
 requireFact(prepared.every(p=>p.status==='READY'),'BATCH_PREPARATION_FAILED');
 return {status:'READY_FOR_ROLLBACK_ONLY',canImport:false,inputs,canonicalSnapshot:canonical,playerSnapshot:inventoryObservation,identities,
  summary:{reports:reports.length,linkedSelections:identities.linkedCount,unresolvedSelections:identities.unresolvedCount,uniqueLinkedPlayers:identities.uniqueLinkedPlayers,
   events:prepared.map((p,i)=>({report:reports[i].sourceMatchNumber,providerEventId:inputs[i].eventPublication.event.providerEventKey,performanceCount:p.command.performances.length,eventHash:p.command.eventHash,reportHash:p.command.reportHash,performanceHash:p.command.performanceHash})),
   newPlayers:0,privateFixtureUpdates:0,audienceChanges:0}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(loadNextBatchRehearsal().summary,null,2));
