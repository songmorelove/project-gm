import type { Metadata } from "next";
import { NetworkShell } from "../network-shell";
import { FeedView } from "../players-network-view";
import { feedPosts } from "@/application/players-network-store.server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ฟีด · Project GM", robots: { index: false } };

// Players network feed (owner 20 Dec 2026): app/players-network-view.tsx.
export default async function FeedPage() {
  return <NetworkShell><FeedView posts={await feedPosts()} /></NetworkShell>;
}
