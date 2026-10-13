// Candidate-only comparison. Never assigns a Match ID or authorizes an import.
// Home/away pairs are review hints, not stable provider identities.
export function previewFixtureDatabaseReview(readiness, matches) {
 if(!Array.isArray(readiness?.fixtures)||!Array.isArray(matches)||!readiness.competitionSeasonCandidate)throw Error('REVIEW_INPUT_REQUIRED');
 const errors=[...(readiness.errors??[])];
 const ids=new Set();
 for(const match of matches){
  if(!match.id||ids.has(match.id))errors.push('INVALID_OR_DUPLICATE_DATABASE_MATCH_ID');
  ids.add(match.id);
  if(![match.home_club_id,match.away_club_id].includes(match.club_scope_id))errors.push('INVALID_DATABASE_CLUB_SCOPE:'+match.id);
 }
 const edition=readiness.competitionSeasonCandidate;
 const rows=readiness.fixtures.map(f=>{
  const candidates=f.candidateHomeId&&f.candidateAwayId?matches.filter(m=>m.competition_season_id===edition&&m.home_club_id===f.candidateHomeId&&m.away_club_id===f.candidateAwayId):[];
  const reasons=[...f.reasons];
  if(f.identityState!=='CANDIDATES_ONLY')reasons.push('CLUB_IDENTITY_REVIEW_REQUIRED');
  if(candidates.length>1)reasons.push('AMBIGUOUS_DATABASE_PAIR');
  if(candidates.length===0)reasons.push('NO_DATABASE_PAIR_CANDIDATE');
  const dates=candidates.map(m=>{
   // PostgreSQL runner supplies Bangkok calendar date; no timezone inference here.
   if(!/^\d{4}-\d{2}-\d{2}$/.test(m.local_date??''))reasons.push('DATABASE_DATE_UNKNOWN');
   else if(m.local_date!==f.date)reasons.push('DATE_DIFFERENCE_REQUIRES_REVIEW');
   return {candidateMatchId:m.id,localDate:m.local_date??null,clubScopeId:m.club_scope_id};
  });
  reasons.push('STABLE_PROVIDER_FIXTURE_LINK_REQUIRED');
  return {reviewKey:f.reviewKey,home:f.home,away:f.away,date:f.date,publishedReport:f.publishedReport,candidateMatches:dates,reasons:[...new Set(reasons)],canonicalMatchId:null};
 });
 const referenced=new Set(rows.flatMap(r=>r.candidateMatches.map(m=>m.candidateMatchId)));
 return {status:'READ_ONLY_CANDIDATE_REVIEW_NOT_IMPORT_AUTHORIZATION',canImport:false,writesPerformed:0,errors:[...new Set(errors)],counts:{fixtures:rows.length,databaseMatches:matches.length,pairCandidates:rows.filter(r=>r.candidateMatches.length===1).length,withoutPairCandidate:rows.filter(r=>!r.candidateMatches.length).length,ambiguousPairs:rows.filter(r=>r.candidateMatches.length>1).length,dateDifferences:rows.filter(r=>r.reasons.includes('DATE_DIFFERENCE_REQUIRES_REVIEW')).length,clubIdentityReview:rows.filter(r=>r.reasons.includes('CLUB_IDENTITY_REVIEW_REQUIRED')).length},unreferencedDatabaseMatches:matches.filter(m=>!referenced.has(m.id)).map(m=>m.id),fixtures:rows};
}
