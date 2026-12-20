/**
 * Who is acting in the players network (sprint 4): the signed-in member, with their profile when they have one, and
 * whose post a post id is (for notifications). A minor's name is always the public short form.
 */
import { publicView, isListed, isSeekId } from "./seeking";
import { getProfile, profileOf } from "./seeking-store.server";
import { getPost } from "./players-network-social.server";
import type { Member } from "./membership";

const bangkokDay = (now = Date.now()) => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);

export type Actor = { member: string; name: string; handle: string | null; sub: string; minor: boolean; age: number | null };
export async function actorOf(m: Member): Promise<Actor> {
  const p = await profileOf(m.id).catch(() => null);
  if (p && (p.status === "active" || p.status === "found")) {
    const v = publicView(p, bangkokDay());
    return { member: m.id, name: v.name, handle: p.id, minor: v.minor, age: v.age,
      sub: [v.official ? `${v.official.club} · ${v.official.league}` : "", v.minor ? "ผู้ปกครองดูแล" : "นักเตะ"].filter(Boolean).join(" · ") };
  }
  // No profile: the first name only, like a member who has not filled in LinkedIn yet.
  return { member: m.id, name: (m.name || m.email).split(/[\s@]/)[0] || "สมาชิก", handle: null, sub: "สมาชิก", minor: false, age: null };
}

/** The post behind an id, with whose it is and whether it takes comments. Null: no such post (or not up). */
export async function postTarget(id: string, now = Date.now()): Promise<{ owner: string; handle: string | null; minor: boolean } | null> {
  if (id.startsWith("seek-")) {
    const sid = id.slice(5);
    if (!isSeekId(sid)) return null;
    const p = await getProfile(sid);
    if (!p || !isListed(p, now)) return null;
    return { owner: p.owner, handle: p.id, minor: publicView(p, bangkokDay(now)).minor };
  }
  if (!/^n[A-Za-z0-9_-]{6,30}$/.test(id)) return null;
  const post = await getPost(id);
  return post ? { owner: post.owner, handle: post.author.handle, minor: post.author.minor } : null;
}
