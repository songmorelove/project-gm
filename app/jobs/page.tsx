import type { Metadata } from "next";
import { NetworkShell } from "../network-shell";
import { JobsView } from "../players-network-lists";
import { DEMO_LISTINGS } from "@/application/players-network-search";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "หางาน · ประกาศคัดตัว · Project GM", robots: { index: false } };

// หางาน (LinkedIn Jobs), owner 20 Dec 2026: trials and teams looking for players. Teams post their own from sprint 5;
// until then the samples show the page, marked "ตัวอย่าง".
export default function JobsPage() {
  return <NetworkShell><JobsView listings={DEMO_LISTINGS} /></NetworkShell>;
}
