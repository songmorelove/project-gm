import type {
  Competition,
  Fixture,
  FixtureSource,
  Match,
  SquadDepth,
  SquadPlayer,
  SquadSeason,
  Tactic,
} from "./contracts";

export interface PlayerQueries {
  getPlayer(playerId: string): SquadPlayer | null;
}

export interface SquadQueries {
  getSquad(): readonly SquadPlayer[];
  getSquadSeason(): SquadSeason;
}

export interface FixtureQueries {
  getFixture(fixtureId: string): Fixture | null;
  getFixtures(): readonly Fixture[];
  getFixtureSource(): FixtureSource;
}

export interface MatchQueries {
  getMatch(matchId: string): Match | null;
  getMatches(): readonly Match[];
}

export interface CompetitionQueries {
  getCompetition(competitionId: string, seasonId: string): Competition | null;
}

export interface SquadDepthQueries {
  getSquadDepth(): SquadDepth;
}

export interface TacticQueries {
  getTactic(tacticId: string): Promise<Tactic | null>;
}

export interface TacticCommands {
  saveTactic(tactic: Tactic): Promise<void>;
}

export interface SquadDataPort {
  readSquad(): readonly SquadPlayer[];
  readSquadSeason(): SquadSeason;
}

export interface FixtureDataPort {
  readFixtures(): readonly Fixture[];
  readFixtureSource(): FixtureSource;
}

export interface MatchDataPort {
  readMatches(): readonly Match[];
}

export interface CompetitionDataPort {
  readCompetitions(): readonly Competition[];
}

export interface SquadDepthDataPort {
  readSquadDepth(): SquadDepth;
}

export interface ProjectGmReadPort
  extends SquadDataPort, FixtureDataPort, MatchDataPort, CompetitionDataPort, SquadDepthDataPort {}
