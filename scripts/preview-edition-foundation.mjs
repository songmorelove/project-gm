// Offline, checksum-bound review. No database client, network, file writer or executor.
import {readFileSync, realpathSync} from 'node:fs';
import {resolve, relative, isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {planEditionFoundation} from './plan-edition-foundation.mjs';

const check = (value, code) => { if (!value) throw Error(code); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);

export function loadEditionFoundationPlan(reviewPath, repositoryRoot = process.cwd()) {
  const root = realpathSync(repositoryRoot);
  const read = path => {
    check(typeof path === 'string' && path.endsWith('.json'), 'JSON_INPUT_REQUIRED');
    const location = realpathSync(resolve(root,path));
    const rel = relative(root,location);
    check(rel && !rel.startsWith('..') && !isAbsolute(rel), 'INPUT_OUTSIDE_REPOSITORY');
    const bytes = readFileSync(location);
    return {value:JSON.parse(bytes.toString('utf8')),sha256:hash(bytes)};
  };
  const reviewInput = read(reviewPath), review = reviewInput.value;
  const expected = ['canonical','provider','inventory','retainedParticipants','mahasarakhamReview'];
  check(review.inputs && equal(Object.keys(review.inputs).sort(),expected.sort()), 'EXACT_INPUT_SET_REQUIRED');
  const loaded = Object.fromEntries(expected.map(key => {
    const ref = review.inputs[key];
    check(ref && /^[a-f0-9]{64}$/.test(ref.sha256), 'INVALID_INPUT_HASH');
    const input = read(ref.path);
    check(input.sha256 === ref.sha256, 'INPUT_CHECKSUM_MISMATCH_' + key);
    return [key,input];
  }));
  const {canonical,provider,inventory,retainedParticipants,mahasarakhamReview} =
    Object.fromEntries(Object.entries(loaded).map(([k,v]) => [k,v.value]));
  const keys = rows => rows.map(p => [p.id,p.club_id,p.name_en]).sort((a,b) => a[0]-b[0]);
  check(inventory.tournamentId === 208 && inventory.seasonLabel === '2025/26' &&
    equal(keys(inventory.participants),keys(provider.participants)), 'INVENTORY_PARTICIPANT_DRIFT');
  for (const d of review.clubDecisions) {
    const p = provider.participants.find(p => p.id === d.tournamentTeamId && p.club_id === d.providerClubId);
    check(p, 'PROVIDER_PARTICIPANT_MISSING');
    if (d.basis === 'EXACT_RETAINED_THAI_IDENTITY') {
      const r = retainedParticipants.participants.find(r => r.id === d.retainedObservationId);
      check(r && r.clubId === d.canonicalClubId && r.sourceName === p.name &&
        r.dataCategory === 'VerifiedFact', 'RETAINED_IDENTITY_MISMATCH');
    }
    if (d.basis === 'PRIOR_SBT_ONLY') {
      const prior = mahasarakhamReview.sources.find(s => s.id === 'FA_PRIOR_T2');
      check(mahasarakhamReview.status === 'UNRESOLVED' && mahasarakhamReview.canonicalMappingApplied === false &&
        mahasarakhamReview.canonicalCandidateId === d.canonicalClubId && prior?.season === '2025/2026' &&
        prior.name === p.name_en && mahasarakhamReview.explicitRenameOrRegistrationContinuityFound === false,
        'PRIOR_SBT_REVIEW_BOUNDARY_CHANGED');
    }
  }
  return {...planEditionFoundation(review,canonical,provider),
    inputSha256:{review:reviewInput.sha256,...Object.fromEntries(Object.entries(loaded).map(([k,v]) => [k,v.sha256]))}};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    check(process.argv.length === 3, 'USAGE_EXPLICIT_REVIEW_JSON');
    console.log(JSON.stringify(loadEditionFoundationPlan(process.argv[2]),null,2));
  } catch (error) { console.error(error.message); process.exitCode=1; }
}
