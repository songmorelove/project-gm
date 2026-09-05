import type { FormationName, TacticPhaseFormations, TacticPlacements } from "./contracts";

export const tacticalPhases = [
  { id: "formation", label: "Formation", short: "Base" },
  { id: "in-possession", label: "In Possession", short: "With ball" },
  { id: "out-of-possession", label: "Out of Possession", short: "Without ball" },
  { id: "possession-won", label: "Possession Won", short: "Transition +" },
  { id: "possession-lost", label: "Possession Lost", short: "Transition −" },
] as const;

type SlotTemplate = {
  id: string;
  role: string;
  x: number;
  y: number;
};

export const formationNames: FormationName[] = ["4-3-3", "4-2-3-1", "4-4-2", "3-4-3", "3-5-2", "4-1-4-1"];

export const formations: Record<FormationName, SlotTemplate[]> = {
  "4-3-3": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lb", role: "LB", x: 16, y: 72 },
    { id: "lcb", role: "CB", x: 38, y: 76 },
    { id: "rcb", role: "CB", x: 62, y: 76 },
    { id: "rb", role: "RB", x: 84, y: 72 },
    { id: "lcm", role: "CM", x: 28, y: 51 },
    { id: "dm", role: "DM", x: 50, y: 59 },
    { id: "rcm", role: "CM", x: 72, y: 51 },
    { id: "lw", role: "LW", x: 18, y: 24 },
    { id: "st", role: "ST", x: 50, y: 17 },
    { id: "rw", role: "RW", x: 82, y: 24 },
  ],
  "4-2-3-1": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lb", role: "LB", x: 16, y: 72 },
    { id: "lcb", role: "CB", x: 38, y: 76 },
    { id: "rcb", role: "CB", x: 62, y: 76 },
    { id: "rb", role: "RB", x: 84, y: 72 },
    { id: "ldm", role: "DM", x: 38, y: 57 },
    { id: "rdm", role: "DM", x: 62, y: 57 },
    { id: "lam", role: "AM", x: 22, y: 35 },
    { id: "am", role: "AM", x: 50, y: 39 },
    { id: "ram", role: "AM", x: 78, y: 35 },
    { id: "st", role: "ST", x: 50, y: 16 },
  ],
  "4-4-2": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lb", role: "LB", x: 16, y: 72 },
    { id: "lcb", role: "CB", x: 38, y: 76 },
    { id: "rcb", role: "CB", x: 62, y: 76 },
    { id: "rb", role: "RB", x: 84, y: 72 },
    { id: "lm", role: "LM", x: 16, y: 47 },
    { id: "lcm", role: "CM", x: 39, y: 52 },
    { id: "rcm", role: "CM", x: 61, y: 52 },
    { id: "rm", role: "RM", x: 84, y: 47 },
    { id: "lst", role: "ST", x: 38, y: 20 },
    { id: "rst", role: "ST", x: 62, y: 20 },
  ],
  "3-4-3": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lcb", role: "CB", x: 25, y: 74 },
    { id: "cb", role: "CB", x: 50, y: 78 },
    { id: "rcb", role: "CB", x: 75, y: 74 },
    { id: "lm", role: "LM", x: 13, y: 49 },
    { id: "lcm", role: "CM", x: 39, y: 54 },
    { id: "rcm", role: "CM", x: 61, y: 54 },
    { id: "rm", role: "RM", x: 87, y: 49 },
    { id: "lw", role: "LW", x: 20, y: 23 },
    { id: "st", role: "ST", x: 50, y: 16 },
    { id: "rw", role: "RW", x: 80, y: 23 },
  ],
  "3-5-2": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lcb", role: "CB", x: 25, y: 74 },
    { id: "cb", role: "CB", x: 50, y: 78 },
    { id: "rcb", role: "CB", x: 75, y: 74 },
    { id: "lwb", role: "LWB", x: 12, y: 50 },
    { id: "lcm", role: "CM", x: 35, y: 54 },
    { id: "dm", role: "DM", x: 50, y: 62 },
    { id: "rcm", role: "CM", x: 65, y: 54 },
    { id: "rwb", role: "RWB", x: 88, y: 50 },
    { id: "lst", role: "ST", x: 38, y: 20 },
    { id: "rst", role: "ST", x: 62, y: 20 },
  ],
  "4-1-4-1": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lb", role: "LB", x: 16, y: 72 },
    { id: "lcb", role: "CB", x: 38, y: 76 },
    { id: "rcb", role: "CB", x: 62, y: 76 },
    { id: "rb", role: "RB", x: 84, y: 72 },
    { id: "dm", role: "DM", x: 50, y: 61 },
    { id: "lm", role: "LM", x: 15, y: 42 },
    { id: "lcm", role: "CM", x: 39, y: 48 },
    { id: "rcm", role: "CM", x: 61, y: 48 },
    { id: "rm", role: "RM", x: 85, y: 42 },
    { id: "st", role: "ST", x: 50, y: 17 },
  ],
};

export const defaultPhaseFormations: TacticPhaseFormations = {
  formation: "4-3-3",
  "in-possession": "4-3-3",
  "out-of-possession": "4-3-3",
  "possession-won": "4-3-3",
  "possession-lost": "4-3-3",
};

export function createEmptyPlacements(phaseFormations: TacticPhaseFormations): TacticPlacements {
  return Object.fromEntries(
    tacticalPhases.map((phase) => [phase.id, Object.fromEntries(formations[phaseFormations[phase.id]].map((slot) => [slot.id, null]))]),
  ) as TacticPlacements;
}
