// Explicit, manually reviewed validation batch. Not a name-matching rule.
// Evidence and committed database IDs: docs/PIPE03_IDENTITY_IMPORT.md.
export const match35Identities = Object.freeze([
 ['home',5,'PLY_000031','EVSON PATRICIO VASCONCELOS DO NASCIMENTO'],
 ['home',10,'PLY_000032','MERITAN SHABANI'],
 ['home',70,'PLY_000033','TIAGO OLIVEIRA DE SOUZA'],
 ['home',77,'PLY_000034','ANDRE LUIS LEITE'],
 ['away',7,'PLY_000035','KENTO NAGASAKI'],
 ['away',9,'PLY_000036','KAINA NUNES DA SILVA AMARANTE'],
 ['away',10,'PLY_000037','TAKU ITO'],
 ['away',95,'PLY_000038','VICTOR CLEMENTE DE OLIVEIRA CAPINAN'],
].map(([side,shirtNumber,canonicalPlayerId,reportedName])=>Object.freeze({
 fixtureReference:JSON.stringify(['thaileague','2026/27',226,35]),side,shirtNumber,canonicalPlayerId,reportedName,
 club:side==='home'?'PATTAYA UNITED':'Phrae United',
 reviewReference:'PIPE03_IDENTITY_IMPORT',
 evidenceSha256:'fb35e2d5d6c5375cb90cee3da3b315113ad54092cffdf20042b4516f85356e11',
})));

// Fail closed for ambiguous links or changed selection identity. Corrections to
// events can reuse a reviewed identity; changed names/teams require a new review.
export function linkReviewedAppearances(appearances,bindings){
 return appearances.map(appearance=>{
  const candidates=bindings.filter(b=>JSON.stringify([b.fixtureReference,b.side,b.shirtNumber])===appearance.matchLocalReference);
  const b=candidates[0];
  const valid=candidates.length===1&&/^PLY_\d{6}$/.test(b.canonicalPlayerId)&&
   b.reviewReference&&/^[a-f0-9]{64}$/.test(b.evidenceSha256??'')&&
   b.fixtureReference===appearance.fixtureReference&&b.club===appearance.club&&b.reportedName===appearance.name&&
   bindings.filter(other=>other.fixtureReference===b.fixtureReference&&other.canonicalPlayerId===b.canonicalPlayerId).length===1;
  return {...appearance,canonicalPlayerId:valid?b.canonicalPlayerId:null,
   identityReview:valid?{reference:b.reviewReference,evidenceSha256:b.evidenceSha256}:null};
 });
}
