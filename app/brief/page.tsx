import { cookies } from "next/headers";
import Link from "next/link";
import { ClubWorkspaceShell } from "../club-workspace";
import { MatchBriefRoute } from "../match-brief";
import { isPublicDemo, DEMO_WORKSPACE } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";

export const dynamic = "force-dynamic";

// Match brief (5 Nov 2026): one page on an opponent (?opponent=<club>, default the next one) to send as an image or PDF.
export default async function MatchBriefPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  if (!token && isPublicDemo()) {
    return <ClubWorkspaceShell workspace={DEMO_WORKSPACE} workspaces={[DEMO_WORKSPACE]}><MatchBriefRoute /></ClubWorkspaceShell>;
  }
  try {
    const app = await masterTacticsApplication(token, { selectedWorkspace: cookieStore.get(ACTIVE_CLUB_COOKIE)?.value });
    return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><MatchBriefRoute /></ClubWorkspaceShell>;
  } catch {
    return <main className="gm-message"><h1>Sign in to view the match brief</h1><Link href="/login">Sign in</Link></main>;
  }
}
