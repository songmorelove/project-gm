import type { Metadata } from "next";
import { freshen } from "@/application/shared-reads.server";
import { cookies } from "next/headers";
import { NetworkShell } from "../network-shell";
import { NetworkView } from "../players-network-lists";
import { followerCounts, followingOf, listNetworkProfiles, viewerOf } from "@/application/players-network-store.server";
import { profileOf } from "@/application/seeking-store.server";
import { suggestPeople } from "@/application/players-network-search";
import { simActive, simWorld } from "@/application/players-network-sim";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "คนที่ติดตาม · Project GM", robots: { index: false } };

// เครือข่ายของฉัน (LinkedIn's My Network), players network sprint 3: whom I follow and people I may know.
export default async function NetworkPage() {
  const jar = await cookies();
  const header = jar.getAll().map(c => `${c.name}=${c.value}`).join("; ");
  await freshen(header);
  const viewer = await viewerOf(header);
  // Dev only: people from the made-up crowd can be suggested too (players-network-sim.ts).
  const all = [...await listNetworkProfiles(), ...(simActive(header) ? simWorld().people : [])];
  const following = viewer ? await followingOf(viewer.id).catch(() => []) : [];
  const mine = viewer ? await profileOf(viewer.id).catch(() => null) : null;
  const me = mine ? all.find(p => p.handle === mine.id) ?? null : null;
  const followed = following.map(h => all.find(p => p.handle === h)).filter((p): p is NonNullable<typeof p> => !!p);
  const suggestions = suggestPeople(all, me, following);
  const counts = await followerCounts([...followed, ...suggestions.map(s => s.p)].map(p => p.handle)).catch(() => new Map<string, number>());
  return <NetworkShell><NetworkView signedIn={!!viewer} hasProfile={!!me} followed={followed} suggestions={suggestions} counts={counts} /></NetworkShell>;
}
