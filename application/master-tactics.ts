import type { FormationName, Tactic, TacticPhase } from "./contracts";
import { formations, tacticalPhases, defaultPhaseFormations, createEmptyPlacements } from "./tactic-shapes";

export const phaseCodes = { formation: "BASE", "in-possession": "IN_POSSESSION", "out-of-possession": "OUT_OF_POSSESSION", "possession-won": "POSSESSION_WON", "possession-lost": "POSSESSION_LOST" } as const;
export type TacticalPhaseCode = typeof phaseCodes[TacticPhase];
export type BoardObject = { id: string; type: "PLAYER_MARKER"; slotId: string; role: string; x: number; y: number; playerId: string | null };
export type TacticalBoard = { id: string; coordinateSystem: "PERCENT_TOP_LEFT"; frames: { id: string; index: number; objects: BoardObject[] }[] };
export type MasterTactic = Tactic & { id: string; clubId: string; seasonId: string; isActive: boolean; isDefault: boolean; revision: number; dataCategory: "InternalData"; createdBy: string; updatedBy: string; createdAt: string; boards: Record<TacticPhase, TacticalBoard> };
export type SaveMasterTactic = { id: string | null; expectedRevision: number | null; isActive: boolean; isDefault: boolean; tactic: Tactic };
export type ActiveTacticMember = { playerId: string; clubId: string; seasonId: string; active: boolean };
export class TacticValidationError extends Error {}
export class TacticConflictError extends Error {}

export function emptyTactic(): Tactic {
  return { version: 1, name: "Untitled Master Tactic", baseFormation: "4-3-3", phaseFormations: { ...defaultPhaseFormations }, placements: createEmptyPlacements(defaultPhaseFormations), xiPlayerIds: [], benchPlayerIds: [], lastEdited: "" };
}

export function boardsForTactic(tactic: Tactic): Record<TacticPhase, TacticalBoard> {
  return Object.fromEntries(tacticalPhases.map(({ id }) => [id, { id: id, coordinateSystem: "PERCENT_TOP_LEFT", frames: [{ id: "0", index: 0, objects: formations[tactic.phaseFormations[id]].map(slot => ({ ...slot, id: slot.id, slotId: slot.id, type: "PLAYER_MARKER", playerId: tactic.placements[id][slot.id] })) }] }])) as Record<TacticPhase, TacticalBoard>;
}

export function validateMasterTactic(value: unknown): SaveMasterTactic {
  const fail = (): never => { throw new TacticValidationError("Invalid Master Tactic."); };
  if (!value || typeof value !== "object") return fail();
  const c = value as SaveMasterTactic;
  if (c.id !== null && (typeof c.id !== "string" || !/^TAC_[a-f0-9-]{36}$/.test(c.id))) return fail();
  if (c.id === null ? c.expectedRevision !== null : !Number.isSafeInteger(c.expectedRevision) || c.expectedRevision! < 1) return fail();
  if (typeof c.isActive !== "boolean" || typeof c.isDefault !== "boolean" || (c.isDefault && !c.isActive)) return fail();
  const t = c.tactic;
  if (!t || t.version !== 1 || typeof t.name !== "string" || !t.name.trim() || t.name.trim().length > 120 || !t.phaseFormations || !t.placements) return fail();
  if (!Array.isArray(t.xiPlayerIds) || !Array.isArray(t.benchPlayerIds) || t.xiPlayerIds.length > 11 || t.benchPlayerIds.length > 30) return fail();
  const all = [...t.xiPlayerIds, ...t.benchPlayerIds];
  if (all.some(id => typeof id !== "string" || !/^PLY_\d{6}$/.test(id)) || new Set(all).size !== all.length) return fail();
  if (Object.keys(t.phaseFormations).length !== 5 || Object.keys(t.placements).length !== 5 || t.baseFormation !== t.phaseFormations.formation) return fail();
  for (const { id } of tacticalPhases) {
    const slots = formations[t.phaseFormations[id] as FormationName];
    const places = t.placements[id];
    if (!slots || !places || Object.keys(places).length !== 11 || slots.some(s => !Object.hasOwn(places, s.id))) return fail();
    const ids = Object.values(places).filter(v => v !== null);
    if (ids.some(player => !t.xiPlayerIds.includes(player)) || new Set(ids).size !== ids.length || ids.length !== t.xiPlayerIds.length) return fail();
  }
  return { id: c.id, expectedRevision: c.expectedRevision, isActive: c.isActive, isDefault: c.isDefault, tactic: { version: 1, name: t.name.trim(), baseFormation: t.baseFormation, phaseFormations: structuredClone(t.phaseFormations), placements: structuredClone(t.placements), xiPlayerIds: [...t.xiPlayerIds], benchPlayerIds: [...t.benchPlayerIds], lastEdited: "" } };
}

export function validateTacticMembers(command: SaveMasterTactic, clubId: string, seasonId: string, members: readonly ActiveTacticMember[]) {
  const eligible = new Set(members.filter(m => m.active && m.clubId === clubId && m.seasonId === seasonId).map(m => m.playerId));
  if ([...command.tactic.xiPlayerIds, ...command.tactic.benchPlayerIds].some(id => !eligible.has(id))) throw new TacticValidationError("Only active club-season Squad members may be assigned.");
}
