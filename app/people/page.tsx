import type { Metadata } from "next";
import { freshen } from "@/application/shared-reads.server";
import { networkMeta } from "@/application/players-network-picture";
import { NetworkShell } from "../network-shell";
import { PeopleView } from "../players-network-lists";
import { listNetworkProfiles } from "@/application/players-network-store.server";
import { DEMO_PROFILES } from "@/application/players-network-demo";
import { matchesPeople, readPeopleQuery } from "@/application/players-network-search";
import { cookies } from "next/headers";
import { simActive, simEnabled, simWorld } from "@/application/players-network-sim";

const PAGE = 40;

export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...networkMeta("/people", "หานักเตะ · Project GM"), title: "หานักเตะ · Project GM" };

// หานักเตะ (LinkedIn's people search), owner 20 Dec 2026: app/players-network-lists.tsx.
export default async function PeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams, q = readPeopleQuery(sp);
  const header = (await cookies()).toString(), sim = simActive(header);
  await freshen(header);
  // Dev only: the made-up crowd joins the real profiles (players-network-sim.ts), 40 a page.
  const all = [...(await listNetworkProfiles()), ...(sim ? simWorld().people : [])];
  const found = all.filter(p => matchesPeople(p, q));
  // Samples only on the dev site while nobody matches, marked "ตัวอย่าง"; live shows real people only (21 Dec 2026).
  const demo = found.length === 0 && simEnabled();
  const pageNo = Math.max(1, Math.min(100, Number(typeof sp.n === "string" ? sp.n : 1) || 1));
  const shown = demo ? DEMO_PROFILES : found.slice((pageNo - 1) * PAGE, pageNo * PAGE);
  return <NetworkShell><PeopleView q={q} results={shown} demo={demo} total={demo ? 0 : found.length} page={pageNo} pages={Math.ceil(found.length / PAGE)} /></NetworkShell>;
}
