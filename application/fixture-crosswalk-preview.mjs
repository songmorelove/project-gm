import {reportScope} from './post-match-revisions.mjs';

// Read-only identity gate. Only explicitly reviewed mappings are eligible;
// display-name similarity and candidate IDs never constitute approval.
export function previewFixtureCrosswalk(report,{clubMappings=[],edition=null,matches=[]}={}){
 const blocked=(issue,candidates=[])=>({status:'REVIEW_REQUIRED',issues:[issue],candidateMatchIds:candidates,fixture:null,writesPerformed:0});
 if(!edition||edition.season!==report.season||edition.tournament!==report.tournament||!edition.id||!edition.reviewReference)return blocked('REVIEWED_EDITION_REQUIRED');
 const mapped={};
 for(const side of ['home','away']){
  const rows=clubMappings.filter(m=>m.sourceName===report[side]&&m.season===report.season&&m.tournament===report.tournament);
  if(rows.length!==1||rows[0].status!=='REVIEWED'||!rows[0].clubId||!rows[0].reviewReference)return blocked('REVIEWED_'+side.toUpperCase()+'_CLUB_REQUIRED');
  mapped[side]=rows[0].clubId;
 }
 if(mapped.home===mapped.away)return blocked('SAME_CANONICAL_CLUB');
 const eligible=matches.filter(m=>m.editionId===edition.id&&m.homeClubId===mapped.home&&m.awayClubId===mapped.away);
 const scoped=eligible.filter(m=>m.sourceReference===reportScope(report));
 if(scoped.length>1)return blocked('DUPLICATE_SOURCE_REFERENCE',scoped.map(m=>m.id));
 if(matches.some(m=>m.sourceReference===reportScope(report)&&!eligible.includes(m)))return blocked('SOURCE_REFERENCE_SCOPE_CONFLICT');
 if(!scoped.length)return blocked(eligible.length?'SOURCE_REFERENCE_REVIEW_REQUIRED':'CANONICAL_MATCH_MISSING',eligible.map(m=>m.id));
 const match=scoped[0];
 if(match.date!==report.date)return blocked('RESCHEDULE_REVIEW_REQUIRED',[match.id]);
 if(!match.id||!match.reviewReference)return blocked('MATCH_REVIEW_REQUIRED');
 return {status:'MATCHED_REVIEWED',issues:[],candidateMatchIds:[match.id],writesPerformed:0,fixture:{sourceReference:reportScope(report),matchId:match.id,homeClubId:mapped.home,awayClubId:mapped.away,homeName:report.home,awayName:report.away,date:report.date,season:report.season,tournament:report.tournament,editionId:edition.id,reviewReference:match.reviewReference}};
}
