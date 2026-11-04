import { cookies } from "next/headers";
import Link from "next/link";
import { ClubWorkspaceShell } from "../club-workspace";
import { CoachesRoute } from "../coaches-page";
import { isPublicDemo, DEMO_WORKSPACE } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";

export const dynamic = "force-dynamic";

// Coaches tab (3 Nov 2026): head coaches of a league, changes of coach, and a page per coach (?coach=).
export default async function CoachesPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  if (!token && isPublicDemo()) {
    return <ClubWorkspaceShell workspace={DEMO_WORKSPACE} workspaces={[DEMO_WORKSPACE]}><CoachesRoute /></ClubWorkspaceShell>;
  }
  try {
    const app = await masterTacticsApplication(token, { selectedWorkspace: cookieStore.get(ACTIVE_CLUB_COOKIE)?.value });
    return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><CoachesRoute /></ClubWorkspaceShell>;
  } catch {
    return <main className="gm-message"><h1>Sign in to view coaches</h1><Link href="/login">Sign in</Link></main>;
  }
}
