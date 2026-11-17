import { cookies } from "next/headers";
import { ClubWorkspaceShell } from "../club-workspace";
import { LegalPage } from "../legal-page";
import { DEMO_WORKSPACE } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";

export const dynamic = "force-dynamic";

// Privacy page for the public launch (1 Dec 2026). Open to everyone, like About.
async function workspaceFor(token: string | undefined, selected: string | undefined) {
  if (!token) return null;
  try { return await masterTacticsApplication(token, { selectedWorkspace: selected }); } catch { return null; }
}

export default async function Privacy() {
  const cookieStore = await cookies();
  const app = await workspaceFor(cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value, cookieStore.get(ACTIVE_CLUB_COOKIE)?.value);
  return <ClubWorkspaceShell workspace={app?.workspace ?? DEMO_WORKSPACE} workspaces={app?.workspaces ?? [DEMO_WORKSPACE]}><LegalPage kind="privacy" /></ClubWorkspaceShell>;
}
