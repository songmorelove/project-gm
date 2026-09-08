import type { DataCategory } from './contracts';

/** Public football reference data never conveys workspace authorization. */
export type FoundationEvidence = {
  id: string; sourceRecordId: string; sourceEntityId: string | null;
  reference: string; retrievedAt: string; verifiedAt: string | null;
  category: Extract<DataCategory, 'PublicFact' | 'VerifiedFact'>;
  verification: 'Verified' | 'Unverified' | 'Conflict';
};
export type CountryIdentity = { id: string; name: string; evidenceId: string };
export type FootballSeason = { id: string; label: string; startYear: number; endYear: number; evidenceId: string };
export type CompetitionIdentity = { id: string; name: string; countryId: string; tier: number | null; evidenceId: string };
export type CompetitionEdition = { id: string; competitionId: string; footballSeasonId: string; sponsoredName: string | null; expectedParticipants: number | null; unresolvedCount: number | null; evidenceId: string };
export type CompetitionStage = { id: string; editionId: string; parentId: string | null; kind: 'League' | 'Regional' | 'Championship' | 'Knockout' | 'Placement'; sequence: number; expectedParticipants: number | null; evidenceId: string };
export type CompetitionGroup = { id: string; editionId: string; stageId: string; name: string | null; ordinal: number; expectedParticipants: number | null; evidenceId: string };
export type ClubIdentity = { id: string; countryId: string; officialName: string; shortName: string | null; evidenceId: string };
export type ClubAlias = { id: string; clubId: string; name: string; locale: string; providerNamespace: string | null; sourceEntityId: string | null; evidenceId: string };
export type SeasonParticipant = { editionId: string; clubId: string; evidenceId: string };
export type GroupMembership = { editionId: string; stageId: string; groupId: string; clubId: string; evidenceId: string };
export type CompetitionFoundation = {
  countries: CountryIdentity[]; seasons: FootballSeason[]; competitions: CompetitionIdentity[];
  editions: CompetitionEdition[]; stages: CompetitionStage[]; groups: CompetitionGroup[];
  clubs: ClubIdentity[]; aliases: ClubAlias[]; participants: SeasonParticipant[];
  memberships: GroupMembership[]; evidence: FoundationEvidence[];
};
export interface CompetitionFoundationRepository {
  read(): Promise<CompetitionFoundation>;
}

export type CompetitionCoverage = {
  officialParticipantCount: number | null; canonicalResolvedCount: number;
  unresolvedCount: number | null; status: 'Complete' | 'Partial' | 'Unknown';
};
/** Counts use reviewed participant mappings, never the frozen ENG-008 reference list. */
export function competitionCoverage(data: CompetitionFoundation, editionId: string): CompetitionCoverage {
  const edition = data.editions.find(e => e.id === editionId);
  if (!edition) throw new Error('Unknown competition edition');
  const resolved = data.participants.filter(p => p.editionId === editionId).length;
  const official = edition.expectedParticipants, unresolved = edition.unresolvedCount;
  if ((official === null) !== (unresolved === null)) throw new Error('Incomplete coverage metadata');
  if (official !== null && (unresolved === null || !Number.isInteger(unresolved) || unresolved < 0 || resolved + unresolved !== official)) throw new Error('Participant accounting mismatch');
  return {officialParticipantCount: official, canonicalResolvedCount: resolved, unresolvedCount: unresolved,
    status: official === null ? 'Unknown' : unresolved === 0 ? 'Complete' : 'Partial'};
}

/** Candidate lookup only: never use a comparison key as canonical identity. */
export function clubComparisonKey(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}
export function resolveClubAlias(aliases: readonly ClubAlias[], name: string, locale: string): string | null {
  const ids = new Set(aliases.filter(a => a.locale === locale && clubComparisonKey(a.name) === clubComparisonKey(name)).map(a => a.clubId));
  if (ids.size > 1) throw new Error('Ambiguous club alias; evidence review required.');
  return ids.size === 1 ? [...ids][0] : null;
}

export function validateCompetitionFoundation(data: CompetitionFoundation): void {
  const fail = (message: string): never => { throw new Error(message); };
  function index<T extends { id: string }>(rows: T[], label: string): Map<string, T> {
    const map = new Map<string, T>();
    for (const row of rows) { if (!row.id || map.has(row.id)) fail('Duplicate/empty ' + label); map.set(row.id, row); }
    return map;
  }
  const countries = index(data.countries, 'country'), seasons = index(data.seasons, 'season');
  const competitions = index(data.competitions, 'competition'), editions = index(data.editions, 'edition');
  const clubs = index(data.clubs, 'club'), stages = index(data.stages, 'stage'), groups = index(data.groups, 'group');
  const evidence = index(data.evidence, 'evidence'); index(data.aliases, 'alias');
  const count = (n: number | null) => { if (n !== null && (!Number.isInteger(n) || n < 0)) fail('Invalid expected count'); };
  for (const e of data.evidence) {
    if (!e.sourceRecordId || !e.reference || !Number.isFinite(Date.parse(e.retrievedAt))) fail('Invalid lineage');
    if (!['PublicFact', 'VerifiedFact'].includes(e.category) || !['Verified', 'Unverified', 'Conflict'].includes(e.verification)) fail('Invalid classification');
    if (e.verifiedAt !== null && !Number.isFinite(Date.parse(e.verifiedAt))) fail('Invalid verification time');
    if (e.category === 'VerifiedFact' && (e.verification !== 'Verified' || !e.verifiedAt)) fail('Unverified fact');
  }
  for (const rows of [data.countries, data.seasons, data.competitions, data.editions, data.clubs, data.aliases, data.stages, data.groups, data.participants, data.memberships]) {
    for (const row of rows) if (!evidence.has(row.evidenceId)) fail('Orphan evidence');
  }
  for (const s of data.seasons) if (!Number.isInteger(s.startYear) || !Number.isInteger(s.endYear) || s.endYear < s.startYear) fail('Invalid season');
  for (const c of data.competitions) if (!countries.has(c.countryId) || (c.tier !== null && (!Number.isInteger(c.tier) || c.tier < 1))) fail('Invalid country/tier');
  const editionKeys = new Set<string>();
  for (const e of data.editions) {
    const key = JSON.stringify([e.competitionId, e.footballSeasonId]);
    if (!competitions.has(e.competitionId) || !seasons.has(e.footballSeasonId) || editionKeys.has(key)) fail('Invalid/duplicate edition');
    editionKeys.add(key); count(e.expectedParticipants);
  }
  for (const c of data.clubs) if (!countries.has(c.countryId) || !c.officialName.trim()) fail('Invalid club');
  const aliasKeys = new Set<string>(), providerKeys = new Set<string>();
  for (const a of data.aliases) {
    const key = JSON.stringify([a.clubId,a.locale,a.name]);
    if (!clubs.has(a.clubId) || !a.name.trim() || !a.locale || aliasKeys.has(key)) fail('Orphan/invalid alias');
    aliasKeys.add(key);
    if ((a.providerNamespace === null) !== (a.sourceEntityId === null)) fail('Incomplete provider identity');
    if (a.providerNamespace !== null) {
      const providerKey = JSON.stringify([a.providerNamespace,a.sourceEntityId]);
      if (providerKeys.has(providerKey)) fail('Duplicate provider identity');
      providerKeys.add(providerKey);
    }
  }
  for (const s of data.stages) {
    if (!editions.has(s.editionId) || !Number.isInteger(s.sequence) || s.sequence < 0) fail('Invalid stage');
    if (!['League','Regional','Championship','Knockout','Placement'].includes(s.kind)) fail('Invalid stage kind');
    count(s.expectedParticipants);
    if (s.parentId !== null) {
      const parent = stages.get(s.parentId);
      if (!parent || parent.editionId !== s.editionId || parent.sequence >= s.sequence) fail('Cyclic/cross-season stage');
    }
  }
  const groupKeys = new Set<string>();
  for (const g of data.groups) {
    const key = JSON.stringify([g.stageId,g.ordinal]);
    if (stages.get(g.stageId)?.editionId !== g.editionId || !Number.isInteger(g.ordinal) || g.ordinal < 1) fail('Orphan/invalid group');
    if (groupKeys.has(key)) fail('Duplicate group ordinal');
    groupKeys.add(key);
    count(g.expectedParticipants);
  }
  const participants = new Set<string>();
  for (const p of data.participants) {
    const key = JSON.stringify([p.editionId, p.clubId]);
    if (!editions.has(p.editionId) || !clubs.has(p.clubId) || participants.has(key)) fail('Orphan/duplicate participant');
    participants.add(key);
  }
  const placements = new Set<string>();
  for (const m of data.memberships) {
    const g = groups.get(m.groupId), key = JSON.stringify([m.stageId,m.clubId]);
    if (!g || g.editionId !== m.editionId || g.stageId !== m.stageId || !participants.has(JSON.stringify([m.editionId,m.clubId])) || placements.has(key)) fail('Invalid/duplicate group placement');
    placements.add(key);
  }
  // Expected structure capacity is not proof that future qualifiers are known.
  for (const e of data.editions) competitionCoverage(data, e.id);
}
