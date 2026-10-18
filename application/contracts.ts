export type DataStatus = "Verified" | "Public" | "Unknown";

export type DataCategory =
  | "PublicFact"
  | "VerifiedFact"
  | "InternalData"
  | "Analysis"
  | "Unknown";

export type SourceReference = {
  label: string;
  url: string;
  verifiedAt?: string;
};

export type Player = {
  id: string;
  name: string;
  fullName: string;
  aliases: string[];
  nationality: string;
  secondNationality: string | null;
  dateOfBirth: string | null;
  photoUrl?: string | null;
};

export type SquadPlayer = Player & {
  shirtNumber: number | null;
  positionCode: string | null;
  sourcePosition: string;
  positionStatus: DataStatus;
  heightCm: number | null;
  preferredFoot: string;
  squadStatus: string;
  squadDataStatus: DataStatus;
  squadSourceName: string | null;
  squadSourceUrl: string | null;
  shirtNumberStatus: DataStatus;
  loanStatus: string;
  parentClub: string | null;
  registrationStatus: string;
  joinDate: string | null;
  contractEnd: string | null;
  contractStatus: string;
  contractDataStatus: DataStatus;
  contractSourceName: string | null;
  contractSourceUrl: string | null;
  lastUpdatedAt: string;
  salary?: number | null;
  appearances?: number | null;
  substituteAppearances?: number | null;
  goals?: number | null;
  assists?: number | null;
  averageRating?: number | null;
  recentForm?: Array<number | null>;
};

export type SquadSeason = {
  label: string;
  cutoff: string;
  competitiveMatchesPlayed: number;
  statsSourceName: string;
  statsSourceUrl: string;
};

export type Fixture = {
  id: string;
  matchday: number;
  date: string;
  time: string;
  opponent: string;
  homeAway: "H" | "A";
  venue: string | null;
  competition: string;
};

export type FixtureSource = SourceReference;

export type MatchStatus = "Scheduled" | "Finished" | "Postponed" | "Cancelled";

export type Match = {
  id: string;
  fixture: Fixture;
  status: MatchStatus;
  homeClubName: string;
  awayClubName: string;
  homeScore: number | null;
  awayScore: number | null;
};

export type Competition = {
  id: string;
  name: string;
  seasonId: string;
  seasonLabel: string;
  clubNames: string[];
};

export type SquadDepthEligibility = {
  playerId: string;
  playerName: string;
  shirtNumber: number | null;
  squadOrder: number;
  positionCode: string | null;
  positionName: string;
  positionStatus: DataStatus;
};

export type SquadDepthPlayer = SquadDepthEligibility & {
  staffRank: number | null;
};

export type SquadDepthGroup = {
  positionCode: string | null;
  positionName: string;
  orderingStatus: "UnrankedFactualGroup" | "StaffOrderedDepth";
  factualDataCategory: "PublicFact" | "VerifiedFact" | "Unknown";
  staffDataCategory: "InternalData" | null;
  players: readonly SquadDepthPlayer[];
};

export type SquadDepth = {
  chartId: string | null;
  clubId: string;
  seasonId: string;
  groups: readonly SquadDepthGroup[];
};

export type SaveSquadDepthPositionCommand = {
  positionCode: string;
  playerIds: readonly string[];
};

export type TacticPhase =
  | "formation"
  | "in-possession"
  | "out-of-possession"
  | "possession-won"
  | "possession-lost";

export type FormationName =
  | "4-3-3"
  | "4-2-3-1"
  | "4-4-2"
  | "3-4-3"
  | "3-5-2"
  | "4-1-4-1"
  | "4-4-1-1"
  | "4-3-1-2"
  | "4-1-2-1-2"
  | "4-2-2-2"
  | "4-5-1"
  | "4-2-4"
  | "3-4-2-1"
  | "3-4-1-2"
  | "3-1-4-2"
  | "5-3-2"
  | "5-4-1"
  | "5-2-3";

export type TacticPlacements = Record<TacticPhase, Record<string, string | null>>;
export type TacticPhaseFormations = Record<TacticPhase, FormationName>;

export type Tactic = {
  version: 1;
  name: string;
  baseFormation: FormationName;
  phaseFormations: TacticPhaseFormations;
  placements: TacticPlacements;
  xiPlayerIds: string[];
  benchPlayerIds: string[];
  lastEdited: string;
};
