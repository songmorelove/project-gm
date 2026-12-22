import type { Metadata } from "next";
import { freshen, sharedReads } from "@/application/shared-reads.server";
import { networkMeta } from "@/application/players-network-picture";
import { cookies } from "next/headers";
import { NetworkShell } from "../network-shell";
import { FeedView } from "../players-network-view";
import { feedPosts, followingOf, viewerOf } from "@/application/players-network-store.server";
import { profileOf } from "@/application/seeking-store.server";
import { simActive, simWorld } from "@/application/players-network-sim";

/** Posts a page: the whole feed at once was over 60,000 px long on a phone (UX refresh, 22 Dec 2026). */
const PAGE = 15;

export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...networkMeta("/feed"), title: "นักเตะหาทีม ทีมหานักเตะ · Project GM", robots: { index: false } };

// Players network feed (owner 20 Dec 2026): app/players-network-view.tsx. ?f=following: only people I follow (sprint 3).
// Sprint 4: posts people write, likes and comments, so the page reads who is looking (session cookie).
export default async function FeedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams, tab = sp.f === "following" ? "following" : "all";
  const upTo = PAGE * Math.max(1, Math.min(50, Number(typeof sp.n === "string" ? sp.n : 1) || 1));
  const more = (all: number) => all > upTo ? `/feed?${tab === "following" ? "f=following&" : ""}n=${upTo / PAGE + 1}` : null;
  const jar = await cookies();
  const header = jar.getAll().map(c => `${c.name}=${c.value}`).join("; ");
  await freshen(header);
  const viewer = await viewerOf(header);
  const [found, mine] = await Promise.all([feedPosts(process.env, viewer?.id ?? null), viewer ? profileOf(viewer.id, sharedReads).catch(() => null) : null]);
  // Dev only: the made-up crowd of 1,000 people (players-network-sim.ts) after the real posts.
  const posts = simActive(header) ? [...found.filter(p => !p.demo), ...simWorld().feed] : found;
  const hasProfile = viewer ? !!mine && mine.status !== "removed" : null;
  if (tab === "all") return <NetworkShell><FeedView posts={posts.slice(0, upTo)} side={posts} more={more(posts.length)} tab="all" signedIn={!!viewer} hasProfile={hasProfile} /></NetworkShell>;
  const following = viewer ? await followingOf(viewer.id).catch(() => []) : [];
  const shown = posts.filter(p => !p.demo && p.author.handle && following.includes(p.author.handle));
  return <NetworkShell><FeedView posts={shown.slice(0, upTo)} more={more(shown.length)} side={posts} tab="following" signedIn={!!viewer} hasProfile={hasProfile} /></NetworkShell>;
}
