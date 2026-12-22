import { alertOwner } from "@/application/players-network-alert.server";
import { randomToken } from "@/application/membership";
import { sameOrigin, statusFor } from "@/application/member-status.server";
import { bump, isBanned, seekStoreKind } from "@/application/seeking-store.server";
import { seekJson } from "@/application/seeking-http.server";
import { MINOR_PRIVACY, cleanUrl } from "@/application/seeking";
import { clipProvider } from "@/application/players-network-seek";
import { actorOf, postTarget } from "@/application/players-network-actor.server";
import { COMMENT_MAX, POST_MAX, addComment, addPost, addReport, cleanText, deletePost, getPost, markNotesRead, notesOf, notify, removeComment, setLike } from "@/application/players-network-social.server";

export const dynamic = "force-dynamic";

// The feed's actions (players network sprint 4, 20 Dec 2026). GET: my notifications. POST { action, … }:
// post, delete, like, comment, uncomment, report, read. Everything needs Google sign-in; writing a post needs a profile.
export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const { status, member } = await statusFor(request);
  if (!status.enabled || !member) return seekJson({ ok: true, notes: [], unread: 0, signedIn: false });
  try { const notes = await notesOf(member.id); return seekJson({ ok: true, notes, unread: notes.filter(n => !n.read).length, signedIn: true }); }
  catch { return seekJson({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const raw = await request.text().catch(() => "");
  if (raw.length > 4000) return seekJson({ ok: false, error: "size" }, 413);
  let b: Record<string, unknown> = {};
  try { const o = JSON.parse(raw); if (o && typeof o === "object") b = o; } catch { /* not JSON */ }
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  const id = typeof b.post === "string" ? b.post : "";
  try {
    if (b.action === "read") { await markNotesRead(member.id); return seekJson({ ok: true }); }
    if (await bump("social", member.id, 60) > 40) return seekJson({ ok: false, error: "busy" }, 429);
    if (b.action === "post") {
      if (await isBanned(member.id)) return seekJson({ ok: false, error: "banned" }, 403);
      if (await bump("post", member.id, 3600) > 10) return seekJson({ ok: false, error: "busy" }, 429);
      const me = await actorOf(member);
      if (!me.handle) return seekJson({ ok: false, error: "profile" }, 403);
      const body = cleanText(b.body, POST_MAX);
      const url = cleanUrl(b.clipUrl);
      const clip = url && clipProvider(url) ? { url, title: cleanText(b.clipTitle, 60) || "คลิป" } : null;
      if (!body && !clip) return seekJson({ ok: false, error: "empty" }, 400);
      const post = { id: "n" + randomToken(9), at: now, owner: member.id, author: { handle: me.handle, name: me.name, sub: me.sub, minor: me.minor }, body, clip };
      await addPost(post);
      return seekJson({ ok: true, id: post.id });
    }
    if (b.action === "delete") {
      const post = await getPost(id);
      if (!post || post.owner !== member.id) return seekJson({ ok: false, error: "gone" }, 404);
      await deletePost(id);
      return seekJson({ ok: true });
    }
    const target = await postTarget(id, now);
    if (!target) return seekJson({ ok: false, error: "gone" }, 404);
    if (b.action === "like") {
      const on = b.on !== false;
      const r = await setLike(id, member.id, on);
      if (on && r.changed && target.owner !== member.id) { const me = await actorOf(member); await notify(target.owner, { id: randomToken(6), at: now, kind: "like", from: me.name, fromHandle: me.handle, post: id }); }
      return seekJson({ ok: true, likes: r.list.length, liked: on });
    }
    if (b.action === "comment") {
      // A child's post takes no comments (owner, 20 Dec 2026: contact with a child goes through the parent).
      if (target.minor && MINOR_PRIVACY) return seekJson({ ok: false, error: "minor" }, 403);
      if (await isBanned(member.id)) return seekJson({ ok: false, error: "banned" }, 403);
      const body = cleanText(b.body, COMMENT_MAX);
      if (!body) return seekJson({ ok: false, error: "empty" }, 400);
      const me = await actorOf(member);
      const list = await addComment(id, { id: randomToken(6), at: now, owner: member.id, name: me.name, handle: me.handle, body });
      if (!list) return seekJson({ ok: false, error: "full" }, 409);
      if (target.owner !== member.id) await notify(target.owner, { id: randomToken(6), at: now, kind: "comment", from: me.name, fromHandle: me.handle, post: id });
      return seekJson({ ok: true, comments: list.map(c => ({ id: c.id, at: c.at, name: c.name, handle: c.handle, body: c.body, mine: c.owner === member.id })) });
    }
    if (b.action === "uncomment") {
      const cid = typeof b.comment === "string" ? b.comment : "";
      // The comment's writer, or the post's owner, may take a comment off.
      const list = await removeComment(id, cid, target.owner === member.id ? null : member.id);
      return seekJson({ ok: true, comments: list.map(c => ({ id: c.id, at: c.at, name: c.name, handle: c.handle, body: c.body, mine: c.owner === member.id })) });
    }
    if (b.action === "report") {
      await addReport({ at: now, by: member.id, post: id, comment: typeof b.comment === "string" ? b.comment.slice(0, 20) : undefined, reason: cleanText(b.reason, 200) });
      await alertOwner("report", id, request.url);
      return seekJson({ ok: true });
    }
    return seekJson({ ok: false, error: "action" }, 400);
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
