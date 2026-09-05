import { competition, fixtureSource, fixtures, matches } from "@/app/fixture-data";
import { squad, squadSeason } from "@/app/squad-data";
import type { Competition, Fixture, FixtureSource, Match, SquadDepth, SquadPlayer, SquadSeason } from "../contracts";
import type { ProjectGmReadPort } from "../ports";
import { buildSquadDepth } from "../squad-depth";

const positionNames: Record<string, string> = {
  GK: "Goalkeeper",
  RB: "Right Back",
  CB: "Centre Back",
  LB: "Left Back",
  DM: "Defensive Midfielder",
  CM: "Central Midfielder",
  AM: "Attacking Midfielder",
  RW: "Right Winger",
  LW: "Left Winger",
  ST: "Striker",
};

export function buildStaticSquadDepth(): SquadDepth {
  return buildSquadDepth(
    "CLB_POLICE_TERO",
    "SEA_2026_27",
    squad.map((player, index) => ({
      playerId: player.id,
      playerName: player.name,
      shirtNumber: player.shirtNumber,
      squadOrder: index + 1,
      positionCode: player.positionCode,
      positionName: player.positionCode ? positionNames[player.positionCode] ?? player.positionCode : "Unassigned / Unknown Position",
      positionStatus: player.positionCode ? player.positionStatus : "Unknown",
    })),
    [],
  );
}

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

  readSquadDepth(): SquadDepth {
    return buildStaticSquadDepth();
  }
}
