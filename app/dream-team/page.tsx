import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ClubWorkspaceShell } from "../club-workspace";
import { DreamTeamRoute } from "../dream-team-page";
import { isPublicDemo, DEMO_WORKSPACE } from "@/application/demo-mode";
import { masterTacticsApplication } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE } from "@/application/club-context";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";
import { decodeTeam, encodeTeam } from "@/application/dream-team";

export const dynamic = "force-dynamic";

type Search = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * A shared team's link shows that team (22 Nov 2026, owner: the share button should bring people to the site): the
 * preview Facebook, LINE and X draw is the team's own picture (/dream-team/og), titled with its name and its maker.
 */
export async function generateMetadata({ searchParams }: Search): Promise<Metadata> {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string") q.set(k, v);
  const team = decodeTeam(q.toString());
  const players = [...team.picks, ...team.bench].filter(Boolean).length;
  const en = q.get("lang") === "en";
  const image = `/dream-team/og?${encodeTeam(team)}${en ? "&lang=en" : ""}`;
  // Thailand mode (28 Nov 2026): the national team's words.
  const th = team.mode === "th";
  const title = players
    ? (en ? `${team.name || (th ? "Thailand dream team" : "Dream team")} (${team.formation})${team.by ? ` by ${team.by}` : ""} · Project GM`
      : `${team.name || (th ? "ทีมชาติไทยในฝัน" : "ทีมในฝัน")} (${team.formation})${team.by ? ` โดย ${team.by}` : ""} · Project GM`)
    : th ? (en ? "Build your Thailand dream team · Project GM" : "สร้างทีมชาติไทยในฝัน · Project GM")
    : (en ? "Build your Thai League dream team · Project GM" : "สร้างทีมในฝันไทยลีก · Project GM");
  const description = th
    ? (en ? "Pick a squad of 23 Thai players, from Thai League 1–3 and abroad, and share your Thailand team as a picture. Free."
      : "จัดทีมชาติไทยเต็มชุด 23 คนจากนักเตะไทยทุกคน ทั้งในไทยลีกและต่างแดน แล้วแชร์เป็นรูป ฟรี")
    : players
    ? (en ? "See this Thai League dream team, then build your own from Thai League 1–3 players. Free."
      : "ดูทีมในฝันไทยลีกทีมนี้ แล้วจัดทีมของคุณเองจากนักเตะไทยลีก 1–3 ฟรี")
    : (en ? "Pick eleven Thai League 1–3 players, choose a formation, name your team and share it as a picture. Free."
      : "เลือก 11 คนจากนักเตะไทยลีก 1–3 จัดแผน ตั้งชื่อทีม แล้วแชร์เป็นรูปให้เพื่อน ฟรี");
  return {
    title, description,
    openGraph: { type: "website", siteName: "Project GM", locale: en ? "en_GB" : "th_TH", title, description, url: `/dream-team${q.size ? `?${q}` : ""}`,
      images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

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
