import type { Metadata } from "next";
import { networkMeta } from "@/application/players-network-picture";
import { NetworkShell } from "../../network-shell";
import { TeamCreate } from "../../network-teams";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...networkMeta("/o/new", "สร้างหน้าทีม · Project GM"), title: "สร้างหน้าทีม · Project GM", robots: { index: false } };

// Make a team page (players network sprint 5): any kind of team, by anyone signed in. app/network-teams.tsx.
export default function NewTeamPage() {
  return <NetworkShell><TeamCreate /></NetworkShell>;
}
