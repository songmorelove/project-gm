import { requireClubAction, type AuthorizationContext, type ClubSeasonScope } from "../authorization";
import { authenticatedProviderHeaders } from "./database-data-adapter.server";
import { boardsForTactic, phaseCodes, TacticConflictError, TacticValidationError, validateMasterTactic, type MasterTactic, type SaveMasterTactic, type ActiveTacticMember } from "../master-tactics";
import type { MasterTacticsRepository } from "../master-tactics-service";

export class MasterTacticsDatabaseAdapter implements MasterTacticsRepository {
  constructor(private readonly token: string, private readonly url = process.env.SUPABASE_URL ?? "", private readonly key = process.env.SUPABASE_PUBLISHABLE_KEY ?? "") {}
  private async request(path: string, body?: unknown) {
    if (!this.url || !this.key || !this.token) throw new Error("Authenticated Tactics provider configuration is unavailable.");
    const response = await fetch(`${this.url.replace(/\/$/, "")}/rest/v1/${path}`, { method: body ? "POST" : "GET", cache: "no-store", headers: { ...authenticatedProviderHeaders(this.key, this.token), "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    if (response.status === 409) throw new TacticConflictError("Tactic changed. Reload before saving.");
    if (response.status === 400 || response.status === 422) throw new TacticValidationError("Tactic could not be saved.");
    if (!response.ok) throw new Error("Tactics provider request failed.");
    return response.json();
  }
  async readMasterTactics(context: AuthorizationContext, scope: ClubSeasonScope): Promise<MasterTactic[]> {
    requireClubAction(context, scope.clubId, "tactics:read");
    const rows = await this.request(`project_gm_master_tactics_v1?club_id=eq.${encodeURIComponent(scope.clubId)}&season_id=eq.${encodeURIComponent(scope.seasonId)}&order=created_at.asc,id.asc`) as { payload: MasterTactic }[];
    return rows.map(({ payload }) => {
      if (payload.clubId !== scope.clubId || payload.seasonId !== scope.seasonId || payload.dataCategory !== "InternalData") throw new Error("Tactic scope is invalid.");
      validateMasterTactic({ id: payload.id, expectedRevision: payload.revision, isActive: payload.isActive, isDefault: payload.isDefault, tactic: payload });
      if (JSON.stringify(payload.boards) !== JSON.stringify(boardsForTactic(payload))) {
        // JSONB key ordering is not significant; compare each marker value explicitly.
        const expected = boardsForTactic(payload);
        for (const phase of Object.keys(phaseCodes) as (keyof typeof phaseCodes)[]) {
          const board = payload.boards[phase];
          if (!board || board.coordinateSystem !== "PERCENT_TOP_LEFT" || board.frames.length !== 1 || board.frames[0].objects.length !== 11) throw new Error("Invalid tactical board.");
          for (const marker of expected[phase].frames[0].objects) {
            const actual = board.frames[0].objects.find(o => o.slotId === marker.slotId);
            if (!actual || actual.x !== marker.x || actual.y !== marker.y || actual.role !== marker.role || actual.type !== marker.type || actual.playerId !== marker.playerId) throw new Error("Invalid tactical board marker.");
          }
        }
      }
      return payload;
    });
  }
  async readActiveTacticMembers(context: AuthorizationContext, scope: ClubSeasonScope): Promise<ActiveTacticMember[]> {
    requireClubAction(context, scope.clubId, "squad:read");
    const rows = await this.request(`project_gm_squad_memberships?select=player_id,club_id,season_id,squad_status&club_id=eq.${encodeURIComponent(scope.clubId)}&season_id=eq.${encodeURIComponent(scope.seasonId)}`) as { player_id: string; club_id: string; season_id: string; squad_status: string }[];
    return rows.map(r => ({ playerId: r.player_id, clubId: r.club_id, seasonId: r.season_id, active: ["Current squad — club confirmed", "Current squad — public listing only"].includes(r.squad_status) }));
  }
  async saveMasterTactic(context: AuthorizationContext, scope: ClubSeasonScope, command: SaveMasterTactic) {
    requireClubAction(context, scope.clubId, "tactics:write");
    const id = await this.request("rpc/project_gm_save_master_tactic", { p_club_id: scope.clubId, p_season_id: scope.seasonId, p_command: command });
    const result = (await this.readMasterTactics(context, scope)).find(t => t.id === id);
    if (!result) throw new Error("Saved tactic is unavailable.");
    return result;
  }
}
import {boundedFetch as fetch} from '../request';
