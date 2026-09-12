import { requireClubAction, type AuthorizationContext, type ClubSeasonScope } from "../authorization";
import { authenticatedProviderHeaders } from "./database-data-adapter.server";
import { MasterTacticsDatabaseAdapter } from "./master-tactics.server";
import { boardsForTactic, TacticConflictError, TacticValidationError } from "../master-tactics";
import {tacticalPhases} from "../tactic-shapes";
import { validateFixturePlan, type FixturePlan, type FixturePlansRepository, type SaveFixturePlan } from "../fixture-plans";

export class FixturePlansDatabaseAdapter implements FixturePlansRepository {
  constructor(private readonly token: string, private readonly url = process.env.SUPABASE_URL ?? "", private readonly key = process.env.SUPABASE_PUBLISHABLE_KEY ?? "") {}
  private async request(path: string, body?: unknown) {
    if (!this.url || !this.key || !this.token) throw new Error("Authenticated Match Centre configuration unavailable.");
    const response = await fetch(`${this.url.replace(/\/$/, "")}/rest/v1/${path}`, {
      method: body ? "POST" : "GET", cache: "no-store",
      headers: {...authenticatedProviderHeaders(this.key,this.token),"Content-Type":"application/json"},
      ...(body ? {body:JSON.stringify(body)} : {})
    });
    if (response.status === 409) throw new TacticConflictError("Plan changed. Reload before saving.");
    if (response.status === 400 || response.status === 422) throw new TacticValidationError("Invalid fixture plan.");
    if (!response.ok) throw new Error("Match Centre provider request failed.");
    return response.json();
  }
  private scope(scope: ClubSeasonScope) { return `club_id=eq.${encodeURIComponent(scope.clubId)}&season_id=eq.${encodeURIComponent(scope.seasonId)}`; }
  async matchExists(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string) {
    requireClubAction(context,scope.clubId,"fixtures:read");
    const rows = await this.request(`project_gm_fixture_v1?select=match_id&${this.scope(scope)}&match_id=eq.${encodeURIComponent(matchId)}`);
    return Array.isArray(rows) && rows.length === 1 && rows[0].match_id === matchId;
  }
  async read(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string): Promise<FixturePlan | null> {
    requireClubAction(context,scope.clubId,"match_plan:read");
    const rows = await this.request(`project_gm_fixture_plans_v1?${this.scope(scope)}&match_id=eq.${encodeURIComponent(matchId)}`) as {payload:FixturePlan}[];
    if (!Array.isArray(rows) || rows.length > 1) throw new Error("Invalid plan result.");
    if (!rows.length) return null;
    const plan = rows[0].payload;
    if (plan.clubId !== scope.clubId || plan.seasonId !== scope.seasonId || plan.matchId !== matchId || plan.dataCategory !== "InternalData") throw new Error("Invalid plan scope.");
    validateFixturePlan({...plan,expectedRevision:plan.revision});
    const expected=boardsForTactic(plan.tactic);
    for(const {id} of tacticalPhases){
      const board=plan.tactic.boards?.[id];
      if(!board || board.coordinateSystem!=="PERCENT_TOP_LEFT" || board.frames.length!==1 || board.frames[0].index!==0 || board.frames[0].objects.length!==11)throw new Error("Invalid fixture board.");
      for(const marker of expected[id].frames[0].objects){
        const actual=board.frames[0].objects.find(o=>o.slotId===marker.slotId);
        if(!actual || actual.type!==marker.type || actual.playerId!==marker.playerId || actual.x!==marker.x || actual.y!==marker.y || actual.role!==marker.role)throw new Error("Invalid fixture marker.");
      }
    }
    return plan;
  }
  members(context: AuthorizationContext, scope: ClubSeasonScope) {
    return new MasterTacticsDatabaseAdapter(this.token,this.url,this.key).readActiveTacticMembers(context,scope);
  }
  async save(context: AuthorizationContext, scope: ClubSeasonScope, matchId: string, command: SaveFixturePlan) {
    requireClubAction(context,scope.clubId,"match_plan:write");
    const id = await this.request("rpc/project_gm_save_fixture_plan",{p_club_id:scope.clubId,p_season_id:scope.seasonId,p_match_id:matchId,p_command:command});
    const plan = await this.read(context,scope,matchId);
    if (!plan || plan.id !== id) throw new Error("Saved plan unavailable.");
    return plan;
  }
}
import {boundedFetch as fetch} from '../request';
