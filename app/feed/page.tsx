import type { Metadata } from "next";
import { networkMeta } from "@/application/players-network-picture";
import { cookies } from "next/headers";
import { NetworkShell } from "../network-shell";
import { FeedView } from "../players-network-view";
import { feedPosts, followingOf, viewerOf } from "@/application/players-network-store.server";
import { profileOf } from "@/application/seeking-store.server";
import { simActive, simWorld } from "@/application/players-network-sim";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...networkMeta("/feed"), title: "ฟีด · Project GM", robots: { index: false } };

// Players network feed (owner 20 Dec 2026): app/players-network-view.tsx. ?f=following: only people I follow (sprint 3).
// Sprint 4: posts people write, likes and comments, so the page reads who is looking (session cookie).
export default async function FeedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const tab = (await searchParams).f === "following" ? "following" : "all";
  const jar = await cookies();
  const header = jar.getAll().map(c => `${c.name}=${c.value}`).join("; ");
  const viewer = await viewerOf(header);
  const [found, mine] = await Promise.all([feedPosts(process.env, viewer?.id ?? null), viewer ? profileOf(viewer.id).catch(() => null) : null]);
  // Dev only: the made-up crowd of 1,000 people (players-network-sim.ts) after the real posts.
  const posts = simActive(header) ? [...found.filter(p => !p.demo), ...simWorld().feed] : found;
  const hasProfile = viewer ? !!mine && mine.status !== "removed" : null;
  if (tab === "all") return <NetworkShell><FeedView posts={posts} tab="all" signedIn={!!viewer} hasProfile={hasProfile} /></NetworkShell>;
  const following = viewer ? await followingOf(viewer.id).catch(() => []) : [];
  const shown = posts.filter(p => !p.demo && p.author.handle && following.includes(p.author.handle));
  return <NetworkShell><FeedView posts={shown} side={posts} tab="following" signedIn={!!viewer} hasProfile={hasProfile} /></NetworkShell>;
}
