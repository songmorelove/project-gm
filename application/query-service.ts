import type { Fixture, FixtureSource, SquadPlayer, SquadSeason } from "./contracts";
import type { FixtureQueries, PlayerQueries, ProjectGmReadPort, SquadQueries } from "./ports";

export class ProjectGmQueryService implements PlayerQueries, SquadQueries, FixtureQueries {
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
}
