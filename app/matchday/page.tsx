import { cookies } from "next/headers";
import Link from "next/link";
import { MatchdayModePage } from "../matchday-mode";
import { isPublicDemo } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";

export const dynamic = "force-dynamic";

// Matchday mode (5 Nov 2026): the next match on one phone page, without the workspace menus. Same access as Home.
export default async function MatchdayPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  if (!token && isPublicDemo()) return <MatchdayModePage />;
  try {
    await masterTacticsApplication(token, { selectedWorkspace: cookieStore.get(ACTIVE_CLUB_COOKIE)?.value });
    return <MatchdayModePage />;
  } catch {
    return <main className="gm-message"><h1>Sign in to view matchday mode</h1><Link href="/login">Sign in</Link></main>;
  }
}
