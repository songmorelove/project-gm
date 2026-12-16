import { cookies } from "next/headers";
import Link from "next/link";
import { ClubWorkspaceShell } from "../club-workspace";
import { FindTeamRoute } from "../seeking-page";
import { isPublicDemo, DEMO_WORKSPACE } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";

export const dynamic = "force-dynamic";

// หาทีม / นักเตะหาทีม (16 Dec 2026): app/seeking-page.tsx.
export default async function SeekingPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  if (!token && isPublicDemo()) {
    return <ClubWorkspaceShell workspace={DEMO_WORKSPACE} workspaces={[DEMO_WORKSPACE]}><FindTeamRoute /></ClubWorkspaceShell>;
  }
  try {
    const app = await masterTacticsApplication(token, { selectedWorkspace: cookieStore.get(ACTIVE_CLUB_COOKIE)?.value });
    return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><FindTeamRoute /></ClubWorkspaceShell>;
  } catch {
    return <main className="gm-message"><h1>Sign in</h1><Link href="/login">Sign in</Link></main>;
  }
}
