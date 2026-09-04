import { competition, fixtureSource, fixtures, matches } from "@/app/fixture-data";
import { squad, squadSeason } from "@/app/squad-data";
import type { Competition, Fixture, FixtureSource, Match, SquadPlayer, SquadSeason } from "../contracts";
import type { ProjectGmReadPort } from "../ports";

export class StaticDataAdapter implements ProjectGmReadPort {
  readSquad(): readonly SquadPlayer[] {
    return squad;
  }

  readSquadSeason(): SquadSeason {
    return squadSeason;
  }

  readFixtures(): readonly Fixture[] {
    return fixtures;
  }

  readFixtureSource(): FixtureSource {
    return fixtureSource;
  }

  readMatches(): readonly Match[] {
    return matches;
  }

  readCompetitions(): readonly Competition[] {
    return [competition];
  }
}
