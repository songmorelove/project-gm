import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { NetworkShell } from "../../network-shell";
import { ProfileLayout, ProfileView } from "../../players-network-view";
import { followerCounts, profileByHandle } from "@/application/players-network-store.server";
import { isMinor, publicName } from "@/application/players-network";

export const dynamic = "force-dynamic";

// Players network profile (owner 20 Dec 2026): app/players-network-view.tsx.
export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const p = await profileByHandle((await params).handle);
  if (!p) return { title: "Project GM" };
  return { title: `${publicName(p.name, isMinor(p))} · โปรไฟล์นักเตะ · Project GM`, robots: p.demo || isMinor(p) ? { index: false } : undefined };
}
export default async function NetworkProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const p = await profileByHandle((await params).handle);
  if (!p) notFound();
  const followers = p.demo ? 0 : (await followerCounts([p.handle]).catch(() => new Map<string, number>())).get(p.handle) ?? 0;
  return <NetworkShell><ProfileLayout><ProfileView p={p} followers={followers} /></ProfileLayout></NetworkShell>;
}
