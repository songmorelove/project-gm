import { cookies } from "next/headers";
import { PresentationTactics } from "../presentation-tactics";
import { loadMasterTacticsSquad } from "@/application/server-application";
import { masterTacticsApplication } from '@/application/server-application';
import { ACTIVE_CLUB_COOKIE, ClubSelectionRequiredError } from '@/application/club-context';
import Link from 'next/link';
import { ClubWorkspaceShell } from '../club-workspace';
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";
import { AuthenticationRequiredError, AuthorizationDeniedError } from "@/application/authorization";
import { isPublicDemo, DEMO_WORKSPACE } from "@/application/demo-mode";
import { projectGmQueries } from "@/application/static-application";

export const dynamic = "force-dynamic";
export default async function MasterTacticsPage() {
  let squad;
  let app;
  const cookieStore=await cookies();
  const token = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  if (!token && isPublicDemo()) {
    return <ClubWorkspaceShell workspace={DEMO_WORKSPACE} workspaces={[DEMO_WORKSPACE]}><PresentationTactics squad={projectGmQueries.getSquad()} /></ClubWorkspaceShell>;
  }
  try {
    const options={selectedWorkspace:cookieStore.get(ACTIVE_CLUB_COOKIE)?.value};
    app=await masterTacticsApplication(token,options);
    squad = await loadMasterTacticsSquad(token,options);
  } catch (error) {
    if(error instanceof ClubSelectionRequiredError)return <main className="gm-message"><h1>Select a club workspace</h1><Link href="/">Choose authorized club</Link></main>;
    if (error instanceof AuthenticationRequiredError || error instanceof AuthorizationDeniedError) {
      return <main className="gm-message"><h1>Access denied</h1><p>Sign in with an account that has access to this club.</p><Link href="/">Choose authorized club</Link></main>;
    }
    throw error;
  }
  return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><PresentationTactics squad={squad} /></ClubWorkspaceShell>;
}
