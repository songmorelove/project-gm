import { requireClubAction, type AuthorizationContext, type ClubSeasonScope } from "./authorization";
import { validateMasterTactic, validateTacticMembers, type MasterTactic, type SaveMasterTactic, type ActiveTacticMember } from "./master-tactics";

export interface MasterTacticsRepository {
  readMasterTactics(context: AuthorizationContext, scope: ClubSeasonScope): Promise<MasterTactic[]>;
  readActiveTacticMembers(context: AuthorizationContext, scope: ClubSeasonScope): Promise<ActiveTacticMember[]>;
  saveMasterTactic(context: AuthorizationContext, scope: ClubSeasonScope, command: SaveMasterTactic): Promise<MasterTactic>;
}
export class MasterTacticsService {
  constructor(private readonly repository: MasterTacticsRepository) {}
  read(context: AuthorizationContext, scope: ClubSeasonScope) {
    requireClubAction(context, scope.clubId, "tactics:read");
    return this.repository.readMasterTactics(context, scope);
  }
  async save(context: AuthorizationContext, scope: ClubSeasonScope, value: unknown) {
    requireClubAction(context, scope.clubId, "tactics:read");
    requireClubAction(context, scope.clubId, "tactics:write");
    const command = validateMasterTactic(value);
    validateTacticMembers(command, scope.clubId, scope.seasonId, await this.repository.readActiveTacticMembers(context, scope));
    return this.repository.saveMasterTactic(context, scope, command);
  }
}
