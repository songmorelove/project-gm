import type { Tactic, TacticPhase } from "./contracts";
import { emptyTactic, validateMasterTactic, validateTacticMembers, TacticValidationError, type MasterTactic, type ActiveTacticMember } from "./master-tactics";
import { requireClubAction, type AuthorizationContext, type ClubSeasonScope } from "./authorization";
import type { TacticalBoard } from "./master-tactics";

export type FixturePlan = {
  id: string; matchId: string; clubId: string; seasonId: string; revision: number;
  sourceMasterTacticId: string | null; sourceMasterTacticRevision: number | null;
  createdBy: string; updatedBy: string; createdAt: string; updatedAt: string;
  dataCategory: "InternalData"; tactic: Tactic & {boards:Record<TacticPhase,TacticalBoard>};
  plannedXi: string[]; plannedBench: string[];
};
export type SaveFixturePlan = {
  id: string | null; expectedRevision: number | null;
  sourceMasterTacticId: string | null; sourceMasterTacticRevision: number | null;
  tactic: Tactic; plannedXi: string[]; plannedBench: string[];
};
export function blankFixturePlan(): SaveFixturePlan {
  return { id: null, expectedRevision: null, sourceMasterTacticId: null, sourceMasterTacticRevision: null,
    tactic: { ...emptyTactic(), name: "Fixture tactical plan" }, plannedXi: [], plannedBench: [] };
}
// Explicit snapshot import copies tactical state, NEVER infers the planned match squad.
export function snapshotFixturePlan(master: MasterTactic): SaveFixturePlan {
  const value = blankFixturePlan();
  value.tactic = validateMasterTactic({ id: master.id, expectedRevision: master.revision, isActive: master.isActive, isDefault: master.isDefault, tactic: master }).tactic;
  value.sourceMasterTacticId = master.id;
  value.sourceMasterTacticRevision = master.revision;
  return value;
}
export function validateFixturePlan(input: unknown): SaveFixturePlan {
  const fail = (): never => { throw new TacticValidationError("Invalid fixture plan."); };
  if (!input || typeof input !== "object") return fail();
  const c = input as SaveFixturePlan;
  if (c.id !== null && (typeof c.id !== "string" || !/^FPL_[a-f0-9-]{36}$/.test(c.id))) return fail();
  if (c.id === null ? c.expectedRevision !== null : !Number.isSafeInteger(c.expectedRevision) || c.expectedRevision! < 1) return fail();
  if (c.sourceMasterTacticId === null ? c.sourceMasterTacticRevision !== null :
    typeof c.sourceMasterTacticId !== "string" || !/^TAC_[a-f0-9-]{36}$/.test(c.sourceMasterTacticId) || !Number.isSafeInteger(c.sourceMasterTacticRevision) || c.sourceMasterTacticRevision! < 1) return fail();
  if (!Array.isArray(c.plannedXi) || !Array.isArray(c.plannedBench) || c.plannedXi.length > 11) return fail();
  const selected = [...c.plannedXi, ...c.plannedBench];
  if (selected.some(id => typeof id !== "string" || !/^PLY_\d{6}$/.test(id)) || new Set(selected).size !== selected.length) return fail();
  const tactic = validateMasterTactic({ id: null, expectedRevision: null, isActive: true, isDefault: false, tactic: c.tactic }).tactic;
  return { id: c.id, expectedRevision: c.expectedRevision, sourceMasterTacticId: c.sourceMasterTacticId,
    sourceMasterTacticRevision: c.sourceMasterTacticRevision, tactic, plannedXi: [...c.plannedXi], plannedBench: [...c.plannedBench] };
}
export interface FixturePlansRepository {
  read(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string): Promise<FixturePlan | null>;
  members(context: AuthorizationContext, scope: ClubSeasonScope): Promise<ActiveTacticMember[]>;
  matchExists(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string): Promise<boolean>;
  save(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string, command: SaveFixturePlan): Promise<FixturePlan>;
}
export class FixturePlansService {
  constructor(private readonly repository: FixturePlansRepository) {}
  private async authorize(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string) {
    for (const action of ["squad:read", "fixtures:read", "match_plan:read"] as const) requireClubAction(context, scope.clubId, action);
    if (!/^MCH_[A-Za-z0-9_]+$/.test(matchId) || !await this.repository.matchExists(context, scope, matchId)) throw new TacticValidationError("Match is unavailable.");
  }
  async read(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string) {
    await this.authorize(context, scope, matchId);
    return this.repository.read(context, scope, matchId);
  }
  async save(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string, value: unknown) {
    requireClubAction(context, scope.clubId, "match_plan:write");
    await this.authorize(context, scope, matchId);
    const command = validateFixturePlan(value);
    const members = await this.repository.members(context, scope);
    validateTacticMembers({id:null, expectedRevision:null, isActive:true, isDefault:false,tactic:command.tactic}, scope.clubId, scope.seasonId, members);
    const eligible = new Set(members.filter(m => m.active && m.clubId === scope.clubId && m.seasonId === scope.seasonId).map(m => m.playerId));
    if ([...command.plannedXi,...command.plannedBench].some(id => !eligible.has(id))) throw new TacticValidationError("Only active club-season Squad members may be selected.");
    if (command.sourceMasterTacticId && command.id === null) requireClubAction(context, scope.clubId, "tactics:read");
    return this.repository.save(context, scope, matchId, command);
  }
}
