import type {
  Competition,
  Fixture,
  FixtureSource,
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

export interface CompetitionQueries {
  getCompetition(competitionId: string, seasonId: string): Competition | null;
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

export interface ProjectGmReadPort extends SquadDataPort, FixtureDataPort {}
