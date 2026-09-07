import type { Competition, Fixture, FixtureSource, Match, SquadDepth, SquadPlayer, SquadSeason } from "./contracts";
import type {
  CompetitionQueries,
  FixtureQueries,
  MatchQueries,
  PlayerQueries,
  ProjectGmReadPort,
  SquadQueries,
  SquadDepthQueries,
} from "./ports";

export class ProjectGmQueryService
  implements PlayerQueries, SquadQueries, FixtureQueries, MatchQueries, CompetitionQueries, SquadDepthQueries {
  constructor(private readonly data: ProjectGmReadPort) {}

  getPlayer(playerId: string): SquadPlayer | null {
    return this.data.readSquad().find((player) => player.id === playerId) ?? null;
  }

  getSquad(): readonly SquadPlayer[] {
    return this.data.readSquad();
  }

  getSquadSeason(): SquadSeason {
    return this.data.readSquadSeason();
  }

  getFixture(fixtureId: string): Fixture | null {
    return this.data.readFixtures().find((fixture) => fixture.id === fixtureId) ?? null;
  }

  getFixtures(): readonly Fixture[] {
    return this.data.readFixtures();
  }

  getFixtureSource(): FixtureSource {
    return this.data.readFixtureSource();
  }

  getMatch(matchId: string): Match | null {
    return this.data.readMatches().find((match) => match.id === matchId) ?? null;
  }

  getMatches(): readonly Match[] {
    return this.data.readMatches();
  }

  getCompetition(competitionId: string, seasonId: string): Competition | null {
    return this.data.readCompetitions().find(
      (competition) => competition.id === competitionId && competition.seasonId === seasonId,
    ) ?? null;
  }

  getCompetitions(): readonly Competition[] { return this.data.readCompetitions(); }

  getSquadDepth(): SquadDepth {
    return this.data.readSquadDepth();
  }
}
