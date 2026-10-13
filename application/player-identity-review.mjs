// Candidate screening only. Even exact name+DOB does not auto-merge identities.
const validBirthDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
 Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;

export function reviewPlayerObservations(observations,inventory){
 const norm=s=>String(s??'').normalize('NFKC').trim().toUpperCase();
 return observations.rows.map(([side,shirtNumber,name,dateOfBirth,page])=>{
  const sameName=p=>[p.full_name,p.name].some(value=>value&&norm(value)===norm(name));
  const sameBirthDate=value=>validBirthDate(dateOfBirth)&&value===dateOfBirth;
  const candidates=inventory.filter(p=>sameName(p)||sameBirthDate(p.date_of_birth)).map(p=>({playerId:p.id,sameName:!!sameName(p),sameBirthDate:sameBirthDate(p.date_of_birth)}));
  const batchConflicts=observations.rows.filter(r=>(r[0]!==side||r[1]!==shirtNumber)&&(norm(r[2])===norm(name)||sameBirthDate(r[3]))).map(r=>({side:r[0],shirtNumber:r[1],sameName:norm(r[2])===norm(name),sameBirthDate:sameBirthDate(r[3])}));
  return {side,shirtNumber,name,dateOfBirth,page,candidates,batchConflicts,state:candidates.length?'EXISTING_CANDIDATE_REVIEW':batchConflicts.length?'BATCH_COLLISION_REVIEW':'NO_EXACT_INVENTORY_COLLISION',canonicalPlayerId:null};
 });
}
