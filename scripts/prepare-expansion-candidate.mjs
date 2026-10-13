// Offline candidate for exactly four reports. Not an importer or permission grant.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../application/ingestion.mjs';
import {reportScope} from '../application/post-match-revisions.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {loadExpansionSelectionReview} from './review-expansion-selections.mjs';
import {loadExpansionExportLinks} from './check-expansion-export-links.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,base),'utf8'));
const dataKeys=['clubs','aliases','editions','participants','evidence','players','events','revisions','reports','performances','links','audiences'];
export const expansionSnapshotHash=s=>fingerprint(Object.fromEntries(dataKeys.map(k=>[k,s[k]])));
const requireFact=(ok,code)=>{if(!ok)throw Error(code);};

export function checkExpansionMappings({decisions:d,snapshot:s,provider:p,feed:f,reports,exports,identities,oldInventory}){
 requireFact(d?.status==='REVIEWED_CROSSWALK_FOR_CANDIDATE_ONLY'&&d.canImport===false,'EXPLICIT_CROSSWALK_REQUIRED');
 requireFact(s.status==='READ_ONLY_EXPANSION_REFERENCE_SNAPSHOT'&&s.canImport===false&&s.readOnly===true&&s.writesPerformed===0&&s.target==='fkfzuvuiqlvioamcnyqe','SNAPSHOT_SCOPE');
 requireFact(expansionSnapshotHash(s)===s.fingerprint&&s.fingerprint===d.canonicalObservationHash&&
   fingerprint(p)===d.providerReferenceHash&&fingerprint(f)===d.providerEventHash,'CROSSWALK_EVIDENCE_DRIFT');
 requireFact(p.status==='READ_ONLY_PROVIDER_REFERENCE_SUBSET'&&p.canImport===false&&p.tournament.length===1&&p.teams.length===5&&
   p.teamSourceUrl==='https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=226'&&
   p.tournamentSourceUrl==='https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-public/?latest_activated_season=True&show_in_public_website=True','PROVIDER_REFERENCE_SCOPE');
 requireFact(f.status==='READ_ONLY_PROVIDER_SUBSET_NOT_IMPORT_APPROVAL'&&f.canImport===false&&f.records.length===4&&
   f.sourceUrl==='https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=226&tournament_team=&stage=&match_day=&match_status=results&only_valid_match=true&page=1&show_have_photo_field=true'&&
   Number.isInteger(f.page.returned)&&f.page.returned>=4&&f.page.count===f.page.returned&&f.page.next===null&&f.page.previous===null,'PROVIDER_FEED_SCOPE');
 const e=d.edition,t=p.tournament[0],ce=s.editions[0];
 requireFact(s.editions.length===1&&e.providerTournamentId===226&&e.providerSeasonId===33&&e.season==='2026/27'&&
   e.canonicalEditionId===s.scope.editionId&&t.id===226&&t.season===33&&t.tier===2&&t.name_en==='BYD SEAL 5 LEAGUE II 2026/27'&&
   ce.edition_id===e.canonicalEditionId&&ce.football_season_id===e.footballSeasonId&&ce.label===e.season&&ce.evidence_id===e.evidenceId&&
   t.season_start_date.slice(0,4)===String(ce.start_year)&&t.season_end_date.slice(0,4)===String(ce.end_year),'EDITION_MAPPING_MISMATCH');
 for(const list of [d.clubs,p.teams,s.clubs,s.participants])requireFact(list.length===5,'CLUB_SCOPE');
 for(const key of ['providerClubId','tournamentTeamId','canonicalClubId'])requireFact(new Set(d.clubs.map(c=>c[key])).size===5,'DUPLICATE_CLUB_MAPPING');
 for(const c of d.clubs){
  const pt=p.teams.filter(v=>v.id===c.tournamentTeamId),ct=s.clubs.filter(v=>v.id===c.canonicalClubId);
  requireFact(pt.length===1&&ct.length===1&&pt[0].club_id===c.providerClubId&&ct[0].official_name===pt[0].name&&ct[0].evidence_id===c.evidenceId&&
   s.participants.filter(v=>v.club_id===c.canonicalClubId&&v.competition_season_id===e.canonicalEditionId&&v.evidence_id===c.evidenceId).length===1,'CLUB_MAPPING_MISMATCH');
 }
 for(const id of [e.evidenceId,...d.clubs.map(c=>c.evidenceId)])requireFact(s.evidence.filter(v=>v.id===id&&v.verification==='Verified').length===1,'CANONICAL_EVIDENCE_MISSING');
 requireFact(identities.canImport===false&&identities.status==='REVIEWED_PARTIAL_BATCH_REHEARSAL_ONLY'&&identities.linkedCount===80&&identities.uniqueLinkedPlayers===42&&
   identities.eventReview?.status==='OFFLINE_REVIEWED_EVENTS_NOT_PUBLICATION','REVIEWED_IDENTITIES_REQUIRED');
 const ids=[...new Set(identities.bindings.map(b=>b.canonicalPlayerId))].sort();
 requireFact(fingerprint(s.players.map(v=>v.id).sort())===fingerprint(ids)&&fingerprint(s.scope.playerIds)===fingerprint(ids)&&
   s.players.every(v=>fingerprint(v)===fingerprint(oldInventory.find(o=>o.id===v.id))),'FRESH_PLAYER_DRIFT');
 for(const key of ['events','revisions','reports','performances','links'])requireFact(s[key].length===0,'EXISTING_PUBLICATION_REQUIRES_RECONCILIATION');
 requireFact(fingerprint(d.events.map(v=>v.reportNumber))===fingerprint([3,7,18,23])&&reports.length===4&&new Set(reports.map(r=>r.sourceMatchNumber)).size===4,'REPORT_SCOPE');
 for(const key of ['providerEventKey','proposedEventId'])requireFact(new Set(d.events.map(v=>v[key])).size===4,'DUPLICATE_EVENT_MAPPING');
 requireFact(fingerprint(s.scope.providerKeys)===fingerprint(d.events.map(v=>v.providerEventKey))&&
   fingerprint(s.scope.sourceReferences)===fingerprint(d.events.map(v=>JSON.stringify(['thaileague','2026/27',226,v.reportNumber]))),'SNAPSHOT_EVENT_SCOPE');
 return d.events.map(mapping=>{
  requireFact(/^EVT_PIPE03_20261005_000[1-4]$/.test(mapping.proposedEventId),'UNREVIEWED_EVENT_ALLOCATION');
  const observed=exports.entries.filter(v=>v.sourceMatchNumber===mapping.reportNumber&&v.providerMatchKey===mapping.providerEventKey);
  const records=f.records.filter(v=>String(v.id)===mapping.providerEventKey&&v.match_no===mapping.reportNumber),record=records[0];
  const report=reports.find(r=>r.sourceMatchNumber===mapping.reportNumber);
  requireFact(observed.length===1&&records.length===1&&record.tournament_id===226&&record.tournament_name_en===t.name_en&&
   record.match_status===2&&record.is_ca_approve===true&&record.is_cancel===false,'PROVIDER_EVENT_STATE');
  const home=d.clubs.find(v=>v.tournamentTeamId===record.home_team),away=d.clubs.find(v=>v.tournamentTeamId===record.away_team);
  requireFact(home&&away&&home!==away,'PROVIDER_EVENT_PARTICIPANTS');
  for(const [side,club] of [['home',home],['away',away]]){
   const pt=p.teams.find(v=>v.id===club.tournamentTeamId);
   requireFact(pt.name_en===record[side+'_team_name_en']&&pt.name===record[side+'_team_name'],'PROVIDER_TEAM_LABEL_DRIFT');
  }
  const facts={season:'2026/27',tournament:226,sourceMatchNumber:record.match_no,date:record.start_date,kickoff:record.start_time,
   venue:record.stadium_name_en,home:record.home_team_name_en,away:record.away_team_name_en,homeScore:record.home_goal_count,awayScore:record.away_goal_count};
  requireFact(fingerprint(facts)===fingerprint(Object.fromEntries(Object.keys(facts).map(k=>[k,report[k]]))),'PROVIDER_REPORT_DRIFT');
  return {...mapping,editionId:e.canonicalEditionId,homeClubId:home.canonicalClubId,awayClubId:away.canonicalClubId};
 });
}
export function loadExpansionCandidateEvidence(){
 const identities=loadExpansionSelectionReview(),exports=loadExpansionExportLinks();
 const review=read('expansion-evidence-review.json');
 return {identities,exports,reports:review.entries.map(e=>read(e.folder+'/report.json')),decisions:read('expansion-canonical-decisions.json'),
  snapshot:read('expansion-canonical-observation.json'),provider:read('expansion-provider-reference-observation.json'),
  feed:read('expansion-provider-event-observation.json'),oldInventory:read('next-player-inventory-observation.json').rows};
}
export function prepareExpansionCandidate(evidence=loadExpansionCandidateEvidence()){
 const mappings=checkExpansionMappings(evidence),reviewReference='P2_EXPANSION_CANDIDATE_20261005',evidenceSha256=fingerprint(evidence.decisions);
 const inputs=mappings.map(m=>{
  const report=evidence.reports.find(r=>r.sourceMatchNumber===m.reportNumber),sourceReference=reportScope(report);
  const event={id:m.proposedEventId,editionId:m.editionId,providerNamespace:'thaileague',providerEventKey:m.providerEventKey,
   homeClubId:m.homeClubId,awayClubId:m.awayClubId,reviewReference,evidenceSha256};
  return {eventPublication:{event,facts:{localDate:report.date,kickoffAt:new Date(`${report.date}T${report.kickoff}:00+07:00`).toISOString(),venueName:report.venue,status:'FINISHED',homeScore:report.homeScore,awayScore:report.awayScore},reviewReference,expectedRevision:0,expectedHash:null},
   reportPublication:{report,bindings:evidence.identities.bindings.filter(b=>b.fixtureReference===sourceReference),readerClubId:'CLB_POLICE_TERO',reviewReference,expectedRevision:0,expectedHash:null},
   mapping:{sourceReference,eventId:event.id,editionId:event.editionId,homeClubId:event.homeClubId,awayClubId:event.awayClubId,reportHome:report.home,reportAway:report.away,reviewReference,evidenceSha256}};
 });
 const commands=inputs.map(input=>{const result=prepareCombinedMatchPublication(input,undefined,evidence.snapshot.players.map(p=>p.id));requireFact(result.status==='READY','COMBINED_PREPARATION_FAILED');return result.command;});
 const manifest={version:1,projectRef:evidence.snapshot.target,reviewReference,inputHash:fingerprint(inputs),canonicalSnapshotHash:evidence.snapshot.fingerprint,
  identityReviewHash:evidence.identities.evidenceHash,eventReviewHash:evidence.identities.eventReview.evidenceHash,providerObservationHash:fingerprint(evidence.feed),
  delta:{events:4,eventRevisions:4,reportRevisions:4,performances:commands.reduce((n,c)=>n+c.performances.length,0),links:4,players:0,clubs:0,privateFixtures:0,coachingRecords:0,audienceChanges:0},
  events:commands.map(c=>({eventId:c.event.id,providerKey:c.event.providerEventKey,sourceReference:c.sourceReference,eventHash:c.eventHash,reportHash:c.reportHash,performanceHash:c.performanceHash,performanceCount:c.performances.length}))};
 requireFact(manifest.delta.performances===80,'PERFORMANCE_DELTA_DRIFT');
 return {status:'CANDIDATE_REQUIRES_LIVE_PREFLIGHT_AND_AUTHORIZATION',canImport:false,writesPerformed:0,manifest,manifestHash:fingerprint(manifest),inputs};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const r=prepareExpansionCandidate();console.log(JSON.stringify({...r,inputs:undefined},null,2));
}
