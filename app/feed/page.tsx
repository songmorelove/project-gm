import type { Metadata } from "next";
import { cookies } from "next/headers";
import { NetworkShell } from "../network-shell";
import { FeedView } from "../players-network-view";
import { feedPosts, followingOf, viewerOf } from "@/application/players-network-store.server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ฟีด · Project GM", robots: { index: false } };

// Players network feed (owner 20 Dec 2026): app/players-network-view.tsx. ?f=following: only people I follow (sprint 3).
export default async function FeedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const tab = (await searchParams).f === "following" ? "following" : "all";
  const posts = await feedPosts();
  if (tab === "all") return <NetworkShell><FeedView posts={posts} tab="all" /></NetworkShell>;
  const jar = await cookies();
  const viewer = await viewerOf(jar.getAll().map(c => `${c.name}=${c.value}`).join("; "));
  const following = viewer ? await followingOf(viewer.id).catch(() => []) : [];
  const mine = posts.filter(p => !p.demo && p.author.handle && following.includes(p.author.handle));
  return <NetworkShell><FeedView posts={mine} side={posts} tab="following" signedIn={!!viewer} /></NetworkShell>;
}
