// Browser-safe, snapshot-scoped lookup. No canonical IDs are inferred here.
// Construct only from a pinned artifact backed by a verified publication receipt
// or a new exact-row review plus independently verified existing publication.
// Proof hashes are validated by the offline artifact builder, not inferred here.
// A lookup is NOT registration, membership, authorization or season coverage.
const text=v=>typeof v==='string'&&v.trim().length>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const playerId=v=>/^PLY_\d{6}$/.test(v??'');
const scopeKey=s=>JSON.stringify([s.providerNamespace,s.season,s.tournamentId,s.providerClubId,s.snapshotVersion,s.snapshotHash,s.club]);
const rowKey=p=>JSON.stringify([p.rowKey,p.shirtNumber,p.name,p.position,p.country]);
const validScope=s=>s&&text(s.providerNamespace)&&text(s.season)&&Number.isSafeInteger(s.tournamentId)&&s.tournamentId>0&&Number.isSafeInteger(s.providerClubId)&&s.providerClubId>0&&text(s.snapshotVersion)&&hash(s.snapshotHash)&&text(s.club);
const validRow=p=>p&&text(p.rowKey)&&Number.isSafeInteger(p.shirtNumber)&&p.shirtNumber>=0&&text(p.name)&&text(p.position)&&text(p.country);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const existingPublicationProofFields=['rosterReviewHash','publicationVerificationHash','existingPublicationManifestHash'];
const validPublicationProof=record=>{
 if(record.status==='COMMITTED_VALIDATION')return hash(record.publicationReceiptDigest)&&existingPublicationProofFields.every(field=>!(field in record));
 if(record.status==='REVIEWED_SNAPSHOT_EXISTING_PUBLICATION')return !('publicationReceiptDigest' in record)&&existingPublicationProofFields.every(field=>hash(record[field]));
 return false;
};
const validated=new WeakSet();

export function createReviewedRosterRegistry(records){
 if(!Array.isArray(records))throw Error('INVALID_REGISTRY');
 const observations=new Set(),people=new Set();
 const frozen=records.map(record=>{
  if(!validScope(record?.scope)||!validRow(record?.observation)||!validPublicationProof(record)||!playerId(record.canonicalPlayerId)||!date(record.dateOfBirth)||!text(record.reviewReference)||!hash(record.evidenceSha256))throw Error('UNVERIFIED_REGISTRY_RECORD');
  const prefix=`tl${record.scope.tournamentId}-club${record.scope.providerClubId}-row-`;
  if(!record.observation.rowKey.startsWith(prefix)||!/^\d+$/.test(record.observation.rowKey.slice(prefix.length)))throw Error('ROW_RESOURCE_MISMATCH');
  // A row within one immutable snapshot cannot describe two people, even if
  // their other observation fields differ. Exact fields are still checked on lookup.
  const observation=JSON.stringify([scopeKey(record.scope),record.observation.rowKey]);
  const person=JSON.stringify([scopeKey(record.scope),record.canonicalPlayerId]);
  if(observations.has(observation)||people.has(person))throw Error('AMBIGUOUS_REGISTRY_BINDING');
  observations.add(observation);people.add(person);
  const copy=structuredClone(record);Object.freeze(copy.scope);Object.freeze(copy.observation);return Object.freeze(copy);
 });
 Object.freeze(frozen);validated.add(frozen);return frozen;
}

export function resolveReviewedRosterIdentity(registry,scope,player){
 if(!Array.isArray(registry)||!validated.has(registry)||!validScope(scope)||!validRow(player))return null;
 const matches=registry.filter(r=>scopeKey(r.scope)===scopeKey(scope)&&rowKey(r.observation)===rowKey(player));
 if(matches.length!==1)return null;
 // A registry built by the validator is immutable; reject externally constructed
 // or edited arrays so malformed records cannot enter through the read adapter.
 if(!Object.isFrozen(registry)||!Object.isFrozen(matches[0])||!Object.isFrozen(matches[0].scope)||!Object.isFrozen(matches[0].observation))return null;
 return matches[0];
}
