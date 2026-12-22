import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { NetworkShell } from "../../network-shell";
import { ProfileLayout, ProfileView } from "../../players-network-view";
import { cookies } from "next/headers";
import { followerCounts, profileByHandle, viewerOf } from "@/application/players-network-store.server";
import { getProfile } from "@/application/seeking-store.server";
import { freshen, sharedReads } from "@/application/shared-reads.server";
import { getMember } from "@/application/membership-store.server";
import { actorOf } from "@/application/players-network-actor.server";
import { markSeen, recordView, seenToday } from "@/application/players-network-social.server";
import { pictureMeta, playerPicture } from "@/application/players-network-picture";
import { isMinor, publicName } from "@/application/players-network";

export const dynamic = "force-dynamic";

// Players network profile (owner 20 Dec 2026): app/players-network-view.tsx.
export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const p = await profileByHandle((await params).handle);
  if (!p) return { title: "Project GM" };
  const title = `${publicName(p.name, isMinor(p))} · โปรไฟล์นักเตะ · Project GM`, pic = playerPicture(p);
  return { title, ...pictureMeta(`/p/${p.handle}`, `/p/${p.handle}/og`, pic, title, [...pic.lines, p.seeking ? "กำลังหาทีม" : ""].filter(Boolean).join(" · ")), robots: p.demo ? { index: false } : undefined };
}
export default async function NetworkProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const header = (await cookies()).getAll().map(c => `${c.name}=${c.value}`).join("; ");
  await freshen(header);
  const p = await profileByHandle((await params).handle);
  if (!p) notFound();
  // Who viewed this profile (LinkedIn's "who viewed your profile", sprint 4): a signed-in visitor who is not its owner,
  // once a day. Nothing is kept for guests.
  if (!p.demo) {
    const viewer = await viewerOf(header);
    if (viewer) {
      const seen = seenToday(p.handle, viewer.id);
      const owner = seen ? null : (await getProfile(p.handle, sharedReads).catch(() => null))?.owner;
      const m = owner && owner !== viewer.id ? await getMember(viewer.id).catch(() => null) : null;
      if (m) { const me = await actorOf(m); await recordView(p.handle, { at: Date.now(), by: m.id, name: me.name, handle: me.handle }).then(() => markSeen(p.handle, viewer.id)).catch(() => false); }
    }
  }
  const followers = p.demo ? 0 : (await followerCounts([p.handle]).catch(() => new Map<string, number>())).get(p.handle) ?? 0;
  return <NetworkShell><ProfileLayout><ProfileView p={p} followers={followers} /></ProfileLayout></NetworkShell>;
}
