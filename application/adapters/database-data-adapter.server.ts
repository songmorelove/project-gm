import type {
  Competition,
  DataStatus,
  Fixture,
  FixtureSource,
  Match,
  MatchStatus,
  SquadDepth,
  SquadDepthEligibility,
  SquadPlayer,
  SquadSeason,
} from "../contracts";
import type { ProjectGmReadPort } from "../ports";
import { buildSquadDepth, type StaffDepthRecord } from "../squad-depth";

const playerIdPattern = /^PLY_\d{6}$/;
const dataStatuses = new Set<DataStatus>(["Verified", "Public", "Unknown"]);

type DatabaseScope = {club_id:string;season_id:string};
function requireScope(rows:DatabaseScope[],clubId:string,seasonId:string) {
  if(!Array.isArray(rows)||rows.some(r=>!r||r.club_id!==clubId||r.season_id!==seasonId))throw new DatabaseDataError('Canonical response scope mismatch.');
}

type DatabaseSquadRow = {
  player_id: string;
  name: string;
  full_name: string;
  aliases: unknown;
  nationality: string;
  second_nationality: string | null;
  date_of_birth: string | null;
  photo_url: string | null;
  shirt_number: number | null;
  position_code: string | null;
  source_position: string;
  position_status: string;
  height_cm: number | null;
  preferred_foot: string;
  squad_status: string;
  squad_data_status: string;
  squad_source_name: string | null;
  squad_source_url: string | null;
  shirt_number_status: string;
  loan_status: string;
  parent_club: string | null;
  registration_status: string;
  join_date: string | null;
  contract_end: string | null;
  contract_status: string;
  contract_data_status: string;
  contract_source_name: string | null;
  contract_source_url: string | null;
  last_updated_at: string;
};

type DatabaseSeasonRow = {
  label: string;
  cutoff_label: string;
  competitive_matches_played: number;
  stats_source_name: string;
  stats_source_url: string;
};

export type DatabaseSnapshot = {
  squad: readonly SquadPlayer[];
  squadSeason: SquadSeason;
};

type DatabaseMatchRow = {
  match_id: string;
  fixture_id: string;
  sort_order: number;
  matchday: number;
  match_date: string;
  kickoff_time: string;
  opponent_name: string;
  home_away: "H" | "A";
  venue_name: string | null;
  competition_name: string;
  match_status: "SCHEDULED" | "FINISHED" | "POSTPONED" | "CANCELLED";
  home_club_name: string;
  away_club_name: string;
  home_score: number | null;
  away_score: number | null;
  source_name: string;
  source_url: string;
  source_verified_date: string;
};

type DatabaseCompetitionRow = {
  competition_id: string;
  competition_name: string;
  competition_season_id: string;
  season_label: string;
  club_names: unknown;
};

export type FixtureDatabaseSnapshot = {
  matches: readonly Match[];
  fixtureSource: FixtureSource;
  competitions: readonly Competition[];
};

type DatabaseSquadDepthRow = {
  chart_id: string | null;
  club_id: string;
  season_id: string;
  squad_sort_order: number;
  player_id: string;
  player_name: string;
  shirt_number: number | null;
  position_code: string | null;
  position_name: string;
  position_status: string;
  staff_rank: number | null;
  staff_data_category: string | null;
};

export type SquadDepthDatabaseSnapshot = {
  depth: SquadDepth;
};

export class DatabaseDataError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "DatabaseDataError";
  }
}

function requiredEnvironment(name: "SUPABASE_URL" | "SUPABASE_SECRET_KEY") {
  const value = process.env[name];
  if (!value) throw new DatabaseDataError(`${name} is required when PROJECT_GM_DATA_ADAPTER=database.`);
  return value.replace(/\/$/, "");
}

function privilegedProviderHeaders(secretKey: string) {
  const headers: Record<string, string> = { apikey: secretKey };
  if (!secretKey.startsWith("sb_secret_")) headers.Authorization = `Bearer ${secretKey}`;
  return headers;
}

export function authenticatedProviderHeaders(publishableKey: string, accessToken: string) {
  return {
    apikey: publishableKey,
    Authorization: `Bearer ${accessToken}`,
  };
}

function assertStatus(value: string, field: string): DataStatus {
  if (!dataStatuses.has(value as DataStatus)) {
    throw new DatabaseDataError(`Canonical row contains invalid ${field}: ${value}`);
  }
  return value as DataStatus;
}

function aliases(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((alias) => typeof alias !== "string")) {
    throw new DatabaseDataError("Canonical player aliases are not a string array.");
  }
  return value;
}

function strings(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new DatabaseDataError(`Canonical ${field} is not a string array.`);
  }
  return value;
}

function matchStatus(value: DatabaseMatchRow["match_status"]): MatchStatus {
  const statuses: Record<DatabaseMatchRow["match_status"], MatchStatus> = {
    SCHEDULED: "Scheduled",
    FINISHED: "Finished",
    POSTPONED: "Postponed",
    CANCELLED: "Cancelled",
  };
  const status = statuses[value];
  if (!status) throw new DatabaseDataError(`Canonical match contains invalid status: ${value}`);
  return status;
}

function fixtureVerifiedLabel(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new DatabaseDataError(`Invalid fixture source verification date: ${value}`);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(match[3])} ${months[Number(match[2]) - 1]} ${match[1]}`;
}

function formatIctTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) throw new DatabaseDataError(`Invalid canonical timestamp: ${value}`);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")} ICT`;
}

export function mapDatabaseSquadRow(row: DatabaseSquadRow): SquadPlayer {
  if (!playerIdPattern.test(row.player_id)) throw new DatabaseDataError(`Invalid canonical player ID: ${row.player_id}`);
  return {
    id: row.player_id,
    name: row.name,
    fullName: row.full_name,
    aliases: aliases(row.aliases),
    nationality: row.nationality,
    secondNationality: row.second_nationality,
    dateOfBirth: row.date_of_birth,
    ...(row.photo_url === null ? {} : { photoUrl: row.photo_url }),
    shirtNumber: row.shirt_number,
    positionCode: row.position_code,
    sourcePosition: row.source_position,
    positionStatus: assertStatus(row.position_status, "position_status"),
    heightCm: row.height_cm,
    preferredFoot: row.preferred_foot,
    squadStatus: row.squad_status,
    squadDataStatus: assertStatus(row.squad_data_status, "squad_data_status"),
    squadSourceName: row.squad_source_name,
    squadSourceUrl: row.squad_source_url,
    shirtNumberStatus: assertStatus(row.shirt_number_status, "shirt_number_status"),
    loanStatus: row.loan_status,
    parentClub: row.parent_club,
    registrationStatus: row.registration_status,
    joinDate: row.join_date,
    contractEnd: row.contract_end,
    contractStatus: row.contract_status,
    contractDataStatus: assertStatus(row.contract_data_status, "contract_data_status"),
    contractSourceName: row.contract_source_name,
    contractSourceUrl: row.contract_source_url,
    lastUpdatedAt: formatIctTimestamp(row.last_updated_at),
  };
}

export function mapDatabaseMatchRow(row: DatabaseMatchRow): Match {
  if (!/^MCH_[A-Z0-9_]+$/.test(row.match_id)) {
    throw new DatabaseDataError(`Invalid canonical match ID: ${row.match_id}`);
  }
  if (!row.fixture_id) throw new DatabaseDataError("Canonical match has no fixture identity.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.match_date) || !/^\d{2}:\d{2}$/.test(row.kickoff_time)) {
    throw new DatabaseDataError(`Canonical match has invalid local kickoff: ${row.match_id}`);
  }
  return {
    id: row.match_id,
    fixture: {
      id: row.fixture_id,
      matchday: row.matchday,
      date: row.match_date,
      time: row.kickoff_time,
      opponent: row.opponent_name,
      homeAway: row.home_away,
      venue: row.venue_name,
      competition: row.competition_name,
    },
    status: matchStatus(row.match_status),
    homeClubName: row.home_club_name,
    awayClubName: row.away_club_name,
    homeScore: row.home_score,
    awayScore: row.away_score,
  };
}

export function mapDatabaseCompetitionRow(row: DatabaseCompetitionRow): Competition {
  return {
    id: row.competition_id,
    name: row.competition_name,
    seasonId: row.competition_season_id,
    seasonLabel: row.season_label,
    clubNames: strings(row.club_names, "competition club_names"),
  };
}

function mapDatabaseSquadDepthEligibility(row: DatabaseSquadDepthRow): SquadDepthEligibility {
  if (!playerIdPattern.test(row.player_id)) throw new DatabaseDataError(`Invalid Squad Depth player ID: ${row.player_id}`);
  if (row.position_code === null && row.position_status !== "Unknown") {
    throw new DatabaseDataError(`Unassigned Squad Depth player must retain Unknown position status: ${row.player_id}`);
  }
  return {
    playerId: row.player_id,
    playerName: row.player_name,
    shirtNumber: row.shirt_number,
    squadOrder: row.squad_sort_order,
    positionCode: row.position_code,
    positionName: row.position_name,
    positionStatus: assertStatus(row.position_status, "position_status"),
  };
}

export function mapDatabaseSquadDepthRows(rows: readonly DatabaseSquadDepthRow[]): SquadDepth {
  const scopes = [...new Set(rows.map((row) => `${row.club_id}:${row.season_id}`))];
  if (scopes.length !== 1 || !rows[0]) throw new DatabaseDataError("Expected one canonical Squad Depth scope.");
  const chartIds = [...new Set(rows.map((row) => row.chart_id).filter((id): id is string => id !== null))];
  if (chartIds.length > 1) throw new DatabaseDataError("Expected at most one active Squad Depth chart.");
  const entries: StaffDepthRecord[] = rows.flatMap((row) => {
    if (row.staff_rank === null) return [];
    if (!row.chart_id || !row.position_code || row.staff_data_category !== "InternalData") {
      throw new DatabaseDataError(`Invalid staff Squad Depth row: ${row.player_id}`);
    }
    return [{
      chartId: row.chart_id,
      playerId: row.player_id,
      positionCode: row.position_code,
      rank: row.staff_rank,
      dataCategory: "InternalData",
    }];
  });
  const depth = buildSquadDepth(
    rows[0].club_id,
    rows[0].season_id,
    rows.map(mapDatabaseSquadDepthEligibility),
    entries,
  );
  return { ...depth, chartId: chartIds[0] ?? null };
}

async function readJson<T>(path: string, headers: Record<string, string>): Promise<T> {
  const url = requiredEnvironment("SUPABASE_URL");
  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/${path}`, {
      cache: "no-store",
      headers,
    });
  } catch (error) {
    throw new DatabaseDataError("Canonical database is unavailable.", { cause: error });
  }
  if (!response.ok) {
    throw new DatabaseDataError(`Canonical database request failed with HTTP ${response.status}.`);
  }
  return response.json() as Promise<T>;
}

export async function loadDatabaseSnapshotWithHeaders(
  headers: Record<string, string>,
  clubId: string,
  seasonId: string,
): Promise<DatabaseSnapshot> {
  const encodedClub = encodeURIComponent(clubId);
  const encodedSeason = encodeURIComponent(seasonId);
  const [rows, seasons] = await Promise.all([
    readJson<(DatabaseSquadRow & DatabaseScope)[]>(`project_gm_squad_player_v1?club_id=eq.${encodedClub}&season_id=eq.${encodedSeason}&order=sort_order.asc`, headers),
    readJson<(DatabaseSeasonRow & DatabaseScope)[]>(`project_gm_squad_season_v1?club_id=eq.${encodedClub}&season_id=eq.${encodedSeason}&limit=2`, headers),
  ]);
  requireScope(rows,clubId,seasonId);requireScope(seasons,clubId,seasonId);
  if (new Set(rows.map(r=>r.player_id)).size!==rows.length) throw new DatabaseDataError('Duplicate canonical Squad identity.');
  if (seasons.length !== 1) throw new DatabaseDataError(`Expected one canonical season row; received ${seasons.length}.`);
  const season = seasons[0];
  return {
    squad: rows.map(mapDatabaseSquadRow),
    squadSeason: {
      label: season.label,
      cutoff: season.cutoff_label,
      competitiveMatchesPlayed: season.competitive_matches_played,
      statsSourceName: season.stats_source_name,
      statsSourceUrl: season.stats_source_url,
    },
  };
}

export async function loadFixtureDatabaseSnapshotWithHeaders(
  headers: Record<string, string>,
  clubId: string,
  seasonId: string,
): Promise<FixtureDatabaseSnapshot> {
  const encodedClub = encodeURIComponent(clubId);
  const encodedSeason = encodeURIComponent(seasonId);
  const [rows, competitionRows] = await Promise.all([
    readJson<(DatabaseMatchRow & DatabaseScope)[]>(`project_gm_fixture_v1?club_id=eq.${encodedClub}&season_id=eq.${encodedSeason}&order=sort_order.asc`, headers),
    readJson<(DatabaseCompetitionRow & DatabaseScope)[]>(`project_gm_competition_context_v1?club_id=eq.${encodedClub}&season_id=eq.${encodedSeason}&order=competition_id.asc,competition_season_id.asc`, headers),
  ]);
  requireScope(rows,clubId,seasonId);requireScope(competitionRows,clubId,seasonId);
  if (new Set(rows.map(r=>r.match_id)).size!==rows.length) throw new DatabaseDataError('Duplicate canonical Match identity.');
  if(!rows.length)return {matches:[],fixtureSource:{label:'No fixture source available',url:''},competitions:competitionRows.map(mapDatabaseCompetitionRow)};
  const first = rows[0];
  if (!first || rows.some((row) =>
    row.source_name !== first.source_name ||
    row.source_url !== first.source_url ||
    row.source_verified_date !== first.source_verified_date
  )) {
    throw new DatabaseDataError("Canonical fixture source lineage is missing or inconsistent.");
  }
  return {
    matches: rows.map(mapDatabaseMatchRow),
    fixtureSource: {
      label: first.source_name,
      url: first.source_url,
      verifiedAt: fixtureVerifiedLabel(first.source_verified_date),
    },
    competitions: competitionRows.map(mapDatabaseCompetitionRow),
  };
}

export async function loadSquadDepthDatabaseSnapshotWithHeaders(
  headers: Record<string, string>,
  clubId: string,
  seasonId: string,
): Promise<SquadDepthDatabaseSnapshot> {
  const encodedClub = encodeURIComponent(clubId);
  const encodedSeason = encodeURIComponent(seasonId);
  const rows = await readJson<DatabaseSquadDepthRow[]>(
    `project_gm_squad_depth_v1?club_id=eq.${encodedClub}&season_id=eq.${encodedSeason}&order=position_code.asc.nullslast,squad_sort_order.asc`,
    headers,
  );
  if(!rows.length)return {depth:{clubId,seasonId,chartId:null,groups:[]}};
  if(rows.some(r=>r.club_id!==clubId||r.season_id!==seasonId))throw new DatabaseDataError('Squad Depth scope mismatch.');
  return { depth: mapDatabaseSquadDepthRows(rows) };
}

export async function loadDatabaseSnapshot(
  clubId: string,
  seasonId: string,
): Promise<DatabaseSnapshot> {
  const secret = requiredEnvironment("SUPABASE_SECRET_KEY");
  return loadDatabaseSnapshotWithHeaders(privilegedProviderHeaders(secret), clubId, seasonId);
}

export class DatabaseDataAdapter implements ProjectGmReadPort {
  constructor(
    private readonly snapshot: DatabaseSnapshot,
    private readonly fixtureSnapshot: FixtureDatabaseSnapshot,
    private readonly squadDepthSnapshot: SquadDepthDatabaseSnapshot,
  ) {}

  readSquad() { return this.snapshot.squad; }
  readSquadSeason() { return this.snapshot.squadSeason; }
  readFixtures(): readonly Fixture[] { return this.fixtureSnapshot.matches.map((match) => match.fixture); }
  readFixtureSource(): FixtureSource { return this.fixtureSnapshot.fixtureSource; }
  readMatches(): readonly Match[] { return this.fixtureSnapshot.matches; }
  readCompetitions(): readonly Competition[] { return this.fixtureSnapshot.competitions; }
  readSquadDepth(): SquadDepth { return this.squadDepthSnapshot.depth; }
}
import {boundedFetch as fetch} from '../request';
