// Shared presentation-only observation shape. Never a canonical player ID.
const countries={TH:'Thailand',BR:'Brazil',FR:'France',KR:'South Korea',AU:'Australia',NG:'Nigeria',US:'United States',IN:'India',JP:'Japan',PH:'Philippines',DE:'Germany',IR:'Iran',CI:"Côte d'Ivoire",CO:'Colombia',MG:'Madagascar',TL:'Timor-Leste'};
// Explicit snapshot pins. The original 17 clubs retain their existing references;
// Tero's later observation does not inherit that earlier snapshot date.
const snapshotVersionsByScope=Object.freeze({'tl226-club94':'roster-2026-09-30-v1'});
export function rosterRowToTeamPlayer(dataset,row,index){
 return {rowKey:`tl${dataset.sourceIdentifiers.tournament}-club${dataset.sourceIdentifiers.club}-row-${index}`,shirtNumber:Number(row[0]),name:String(row[1]),position:String(row[2]),country:countries[String(row[3])]??String(row[3])};
}
export function teamPlayerObservationReference(player){
 const scope=player.rowKey.split('-row-')[0];
 const version=snapshotVersionsByScope[scope]??'roster-2026-09-25-v1';
 return JSON.stringify([version,scope,player.shirtNumber,player.name,player.position,player.country]);
}
