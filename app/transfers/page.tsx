import { cookies } from "next/headers";
import Link from "next/link";
import { ClubWorkspaceShell } from "../club-workspace";
import { TransfersPage } from "../transfers-page";
import { isPublicDemo, DEMO_WORKSPACE } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";

export const dynamic = "force-dynamic";

// Transfers (26 Oct): the official registration moves of Thai League 1–3 this season.
export default async function Transfers() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  if (!token && isPublicDemo()) {
    return <ClubWorkspaceShell workspace={DEMO_WORKSPACE} workspaces={[DEMO_WORKSPACE]}><TransfersPage /></ClubWorkspaceShell>;
  }
  try {
    const app = await masterTacticsApplication(token, { selectedWorkspace: cookieStore.get(ACTIVE_CLUB_COOKIE)?.value });
    return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><TransfersPage /></ClubWorkspaceShell>;
  } catch {
    return <main className="gm-message"><h1>Sign in to view transfers</h1><Link href="/login">Sign in</Link></main>;
  }
}
