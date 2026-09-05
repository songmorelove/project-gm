import type {
  DataCategory,
  SaveSquadDepthPositionCommand,
  SquadDepth,
  SquadDepthEligibility,
  SquadDepthGroup,
} from "./contracts";

const POSITION_ORDER = ["GK", "RB", "CB", "LB", "DM", "CM", "AM", "RW", "LW", "ST"];

export type StaffDepthRecord = {
  chartId: string;
  playerId: string;
  positionCode: string;
  rank: number;
  dataCategory: DataCategory;
};

export class SquadDepthDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SquadDepthDataError";
  }
}

function groupOrder(code: string | null) {
  if (code === null) return Number.MAX_SAFE_INTEGER;
  const index = POSITION_ORDER.indexOf(code);
  return index === -1 ? POSITION_ORDER.length : index;
}

function factualCategory(statuses: readonly SquadDepthEligibility["positionStatus"][]) {
  if (!statuses.length || statuses.every((status) => status === "Unknown")) return "Unknown" as const;
  if (statuses.some((status) => status === "Verified")) return "VerifiedFact" as const;
  return "PublicFact" as const;
}

export function buildSquadDepth(
  clubId: string,
  seasonId: string,
  eligibilities: readonly SquadDepthEligibility[],
  staffEntries: readonly StaffDepthRecord[],
): SquadDepth {
  const eligibilityKeys = new Set<string>();
  for (const eligibility of eligibilities) {
    const key = `${eligibility.playerId}:${eligibility.positionCode ?? "UNASSIGNED"}`;
    if (eligibilityKeys.has(key)) throw new SquadDepthDataError(`Duplicate factual eligibility: ${key}.`);
    eligibilityKeys.add(key);
    if (eligibility.squadOrder < 1) throw new SquadDepthDataError("Squad order must be positive.");
  }

  const chartIds = [...new Set(staffEntries.map((entry) => entry.chartId))];
  if (chartIds.length > 1) throw new SquadDepthDataError("Squad Depth rows contain more than one active chart.");

  const groups = new Map<string, SquadDepthEligibility[]>();
  for (const eligibility of eligibilities) {
    const key = eligibility.positionCode ?? "__UNASSIGNED__";
    groups.set(key, [...(groups.get(key) ?? []), eligibility]);
  }

  const result: SquadDepthGroup[] = [];
  for (const [key, groupEligibilities] of groups) {
    const positionCode = key === "__UNASSIGNED__" ? null : key;
    const entries = staffEntries.filter((entry) => entry.positionCode === positionCode);
    if (positionCode === null && entries.length) {
      throw new SquadDepthDataError("Unknown positions cannot contain staff ordering.");
    }
    if (entries.some((entry) => entry.dataCategory !== "InternalData")) {
      throw new SquadDepthDataError("Staff depth ordering must be Internal Data.");
    }
    const entryPlayers = new Set(entries.map((entry) => entry.playerId));
    const entryRanks = new Set(entries.map((entry) => entry.rank));
    if (entryPlayers.size !== entries.length || entryRanks.size !== entries.length) {
      throw new SquadDepthDataError(`Duplicate player or rank in ${positionCode ?? "UNASSIGNED"}.`);
    }
    if (entries.length && entries.length !== groupEligibilities.length) {
      throw new SquadDepthDataError(`Staff ordering for ${positionCode} must cover every eligible player.`);
    }
    for (const entry of entries) {
      if (!eligibilityKeys.has(`${entry.playerId}:${entry.positionCode}`)) {
        throw new SquadDepthDataError(`Staff ordering contains an ineligible player: ${entry.playerId}.`);
      }
      if (entry.rank < 1 || entry.rank > entries.length) {
        throw new SquadDepthDataError(`Invalid staff rank for ${entry.playerId}.`);
      }
    }

    const ranks = new Map(entries.map((entry) => [entry.playerId, entry.rank]));
    const players = groupEligibilities
      .map((eligibility) => ({ ...eligibility, staffRank: ranks.get(eligibility.playerId) ?? null }))
      .sort((a, b) => {
        if (a.staffRank !== null && b.staffRank !== null) return a.staffRank - b.staffRank;
        return a.squadOrder - b.squadOrder || a.playerName.localeCompare(b.playerName) || a.playerId.localeCompare(b.playerId);
      });
    result.push({
      positionCode,
      positionName: groupEligibilities[0]?.positionName ?? "Unknown position",
      orderingStatus: entries.length ? "StaffOrderedDepth" : "UnrankedFactualGroup",
      factualDataCategory: factualCategory(groupEligibilities.map((item) => item.positionStatus)),
      staffDataCategory: entries.length ? "InternalData" : null,
      players,
    });
  }

  result.sort((a, b) =>
    groupOrder(a.positionCode) - groupOrder(b.positionCode) || a.positionName.localeCompare(b.positionName),
  );

  return { chartId: chartIds[0] ?? null, clubId, seasonId, groups: result };
}

export function createDepthDraft(group: SquadDepthGroup) {
  return group.players.map((player) => player.playerId);
}

export function moveDepthPlayer(playerIds: readonly string[], playerId: string, direction: -1 | 1) {
  const currentIndex = playerIds.indexOf(playerId);
  const nextIndex = currentIndex + direction;
  if (currentIndex === -1 || nextIndex < 0 || nextIndex >= playerIds.length) return [...playerIds];
  const next = [...playerIds];
  [next[currentIndex], next[nextIndex]] = [next[nextIndex], next[currentIndex]];
  return next;
}

export function validateSaveSquadDepthPosition(
  depth: SquadDepth,
  command: SaveSquadDepthPositionCommand,
) {
  const group = depth.groups.find((item) => item.positionCode === command.positionCode);
  if (!group || group.positionCode === null) throw new SquadDepthDataError("Position is not eligible for staff ordering.");
  if (new Set(command.playerIds).size !== command.playerIds.length) {
    throw new SquadDepthDataError("A player cannot appear twice in one position order.");
  }
  if (command.playerIds.length !== 0) {
    const eligible = group.players.map((player) => player.playerId).sort();
    const submitted = [...command.playerIds].sort();
    if (eligible.length !== submitted.length || eligible.some((playerId, index) => playerId !== submitted[index])) {
      throw new SquadDepthDataError("Staff ordering must contain every and only eligible player.");
    }
  }
}
