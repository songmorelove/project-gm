import { cookies } from "next/headers";
import Link from "next/link";
import { ClubWorkspaceShell } from "../club-workspace";
import { DreamTeamRoute } from "../dream-team-page";
import { isPublicDemo, DEMO_WORKSPACE } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";

export const dynamic = "force-dynamic";

// สร้างทีมในฝัน (16 Nov 2026, owner): build a dream team from this season's Thai League 1–3 players, for fans.
export default async function DreamTeam() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  if (!token && isPublicDemo()) {
    return <ClubWorkspaceShell workspace={DEMO_WORKSPACE} workspaces={[DEMO_WORKSPACE]}><DreamTeamRoute /></ClubWorkspaceShell>;
  }
  try {
    const app = await masterTacticsApplication(token, { selectedWorkspace: cookieStore.get(ACTIVE_CLUB_COOKIE)?.value });
    return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><DreamTeamRoute /></ClubWorkspaceShell>;
  } catch {
    return <main className="gm-message"><h1>Sign in to view this page</h1><Link href="/login">Sign in</Link></main>;
  }
}
