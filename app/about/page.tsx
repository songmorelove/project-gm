import { cookies } from "next/headers";
import { ClubWorkspaceShell } from "../club-workspace";
import { AboutPage } from "../about-page";
import { DEMO_WORKSPACE } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";

export const dynamic = "force-dynamic";

// About (26 Oct): who made Project GM, what it is for and how to get in touch. Open to everyone — a signed-in user
// sees it inside their own workspace, anyone else inside the public demo.
async function workspaceFor(token: string | undefined, selected: string | undefined) {
  if (!token) return null;
  try { return await masterTacticsApplication(token, { selectedWorkspace: selected }); } catch { return null; }
}

export default async function About() {
  const cookieStore = await cookies();
  const app = await workspaceFor(cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value, cookieStore.get(ACTIVE_CLUB_COOKIE)?.value);
  const workspace = app?.workspace ?? DEMO_WORKSPACE;
  return <ClubWorkspaceShell workspace={workspace} workspaces={app?.workspaces ?? [DEMO_WORKSPACE]}><AboutPage /></ClubWorkspaceShell>;
}
