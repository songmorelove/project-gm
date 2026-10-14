import {parseReportReference,validReportShape} from './match-report-read.mjs';

export const reportReference=r=>JSON.stringify(['thaileague',r.season,r.tournament,r.sourceMatchNumber]);

// A LOCAL snapshot anchor, never a provider/canonical event ID. Bind only the
// frozen, approved baseline once; mutable dates/scores are not runtime identity.
export function createFixtureCatalog(matches,reports,season='2026/27',tournament=226){
 const seen=new Set(),refs=new Set();
 const catalog=matches.map(m=>{
  let fixtureKey=JSON.stringify(['snapshot',season,tournament,m.round,m.home,m.away]);
  // Cups can repeat a pairing in one round (two legs): the official match id keeps them apart.
  if(seen.has(fixtureKey)&&m.providerMatchId)fixtureKey=JSON.stringify(['snapshot',season,tournament,m.round,m.home,m.away,m.providerMatchId]);
  if(seen.has(fixtureKey))throw Error('Ambiguous snapshot fixture');seen.add(fixtureKey);
  return {...m,fixtureKey,sourceReference:null,reportRevision:null};
 });
 for(const r of reports){
  const reference=reportReference(r);
  if(r.season!==season||r.tournament!==tournament||refs.has(reference)||!parseReportReference(reference))throw Error('Invalid archive scope');
  refs.add(reference);
  const matches=catalog.filter(m=>m.date===r.date&&m.home===r.home&&m.away===r.away&&m.homeScore===r.homeScore&&m.awayScore===r.awayScore);
  if(matches.length!==1||matches[0].sourceReference!==null)throw Error('Unreviewed archive binding');
  matches[0].sourceReference=reference;
 }
 return catalog;
}

// Updates only an already bound fixture, never allocates identity from names.
// An unseen report must enter through a separately reviewed catalog binding.
export function applyPublishedFixture(catalog,report,revision){
 const reference=reportReference(report);
 if(!Number.isSafeInteger(revision)||revision<1||!validReportShape(report,reference))return catalog;
 const targets=catalog.filter(m=>m.sourceReference===reference);
 if(targets.length!==1)return catalog;
 const prior=targets[0];
 if(prior.eventAvailability==='unavailable'||prior.home!==report.home||prior.away!==report.away||(prior.reportRevision??0)>=revision)return catalog;
 return catalog.map(m=>m!==prior?m:{...m,date:report.date,kickoffAsDisplayed:report.kickoff??'—',venue:report.venue,
  homeScore:report.homeScore,awayScore:report.awayScore,reportRevision:revision});
}
