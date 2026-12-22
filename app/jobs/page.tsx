import type { Metadata } from "next";
import { freshen } from "@/application/shared-reads.server";
import { networkMeta } from "@/application/players-network-picture";
import { cookies } from "next/headers";
import { NetworkShell } from "../network-shell";
import { JobsView } from "../players-network-lists";
import { DEMO_LISTINGS, listingsIn } from "@/application/players-network-search";
import { listingCard, publicListings, simListingCards } from "@/application/players-network-jobs.server";
import { readArea } from "@/application/thai-provinces";
import { simActive, simEnabled } from "@/application/players-network-sim";
import { viewerOf } from "@/application/players-network-store.server";
import { getListing, getTeams, interestCounts, myInterest } from "@/application/players-network-teams.server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...networkMeta("/jobs", "หาทีม · ประกาศคัดตัว · Project GM"), title: "หาทีม · ประกาศคัดตัว · Project GM", robots: { index: false } };

// หาทีม (LinkedIn Jobs; "หางาน" until 23 Dec 2026), owner 20 Dec 2026: trials and teams looking for players. Teams post their own since sprint 5
// (/o/<team>); while no team has posted, the samples show the page, marked "ตัวอย่าง". ?k= one kind, or "mine".
export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams, area = readArea(sp), raw = sp.k, k = typeof raw === "string" && ["trial", "recruit", "guest", "mine"].includes(raw) ? raw : "";
  if (k === "mine") {
    const jar = await cookies();
    const viewer = await viewerOf(jar.getAll().map(c => `${c.name}=${c.value}`).join("; ")).catch(() => null);
    if (!viewer) return <NetworkShell><JobsView listings={[]} kind={k} /></NetworkShell>;
    const ids = await myInterest(viewer.id).catch(() => [] as string[]);
    const ls = (await Promise.all(ids.slice(0, 50).map(id => getListing(id).catch(() => null)))).filter(l => l && l.status !== "removed");
    const teams = await getTeams(ls.map(l => l!.team)), counts = await interestCounts(ls.map(l => l!.id));
    const cards = ls.filter(l => teams.has(l!.team)).map(l => listingCard(l!, teams.get(l!.team)!, counts.get(l!.id) ?? 0));
    return <NetworkShell><JobsView listings={cards} kind={k} signedIn /></NetworkShell>;
  }
  await freshen((await cookies()).toString());
  const real = await publicListings(k).catch(() => []);
  // Dev only: the made-up crowd's listings after the real ones (players-network-sim.ts).
  const jar = await cookies();
  if (simActive(jar.getAll().map(c => `${c.name}=${c.value}`).join("; "))) return <NetworkShell><JobsView listings={listingsIn([...real, ...simListingCards(k)], area)} kind={k} area={area} sim /></NetworkShell>;
  // Samples only on the dev site; live shows real listings only (owner 21 Dec 2026: "ที่ prd ทำว่างๆไว้ … ยึดตามจริง").
  const listings = real.length || !simEnabled() ? real : DEMO_LISTINGS.filter(l => !k || l.kind === k);
  return <NetworkShell><JobsView listings={listingsIn(listings, area)} kind={k} area={area} /></NetworkShell>;
}
