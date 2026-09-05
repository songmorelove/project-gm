import type {
  AuthorizedSquadDepthRepository,
  SquadDepthCommandRepository,
} from "./authorization-ports";
import {
  AuthorizationDeniedError,
  requireClubAction,
  SQUAD_DEPTH_READ_ACTION,
  SQUAD_DEPTH_WRITE_ACTION,
  type AuthorizationContext,
  type ClubSeasonScope,
} from "./authorization";
import type { SaveSquadDepthPositionCommand } from "./contracts";
import { validateSaveSquadDepthPosition } from "./squad-depth";

type SquadDepthRepository = AuthorizedSquadDepthRepository & SquadDepthCommandRepository;

export class SquadDepthService {
  constructor(private readonly repository: SquadDepthRepository) {}

  async savePositionOrder(
    context: AuthorizationContext | null,
    scope: ClubSeasonScope,
    command: SaveSquadDepthPositionCommand,
  ) {
    if (!context) throw new AuthorizationDeniedError();
    requireClubAction(context, scope.clubId, SQUAD_DEPTH_READ_ACTION);
    requireClubAction(context, scope.clubId, SQUAD_DEPTH_WRITE_ACTION);
    const current = (await this.repository.loadSquadDepthSnapshot(context, scope)).depth;
    validateSaveSquadDepthPosition(current, command);
    return this.repository.saveSquadDepthPosition(context, scope, command);
  }
}
