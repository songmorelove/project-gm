import type { Metadata } from "next";
import { NetworkShell } from "../network-shell";
import { PeopleView } from "../players-network-lists";
import { listNetworkProfiles } from "@/application/players-network-store.server";
import { DEMO_PROFILES } from "@/application/players-network-demo";
import { matchesPeople, readPeopleQuery } from "@/application/players-network-search";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "หาคน · ค้นหานักเตะ · Project GM" };

// หาคน (LinkedIn's people search), owner 20 Dec 2026: app/players-network-lists.tsx.
export default async function PeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = readPeopleQuery(await searchParams);
  const found = (await listNetworkProfiles()).filter(p => matchesPeople(p, q));
  // Samples only while nobody matches, always marked "ตัวอย่าง".
  const demo = found.length === 0;
  return <NetworkShell><PeopleView q={q} results={demo ? DEMO_PROFILES : found} demo={demo} /></NetworkShell>;
}
