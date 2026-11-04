import { NextResponse } from "next/server";
import { cleanName, cleanNote, isLinkId, linkUrl } from "@/application/personal-links";
import { createLink, deleteLink, linkStoreKind, listLinks, setRevoked } from "@/application/personal-links-store.server";

export const dynamic = "force-dynamic";

// Back office › Personal links (proxy.ts requires the admin sign-in for /api/admin/*).
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const read = async (request: Request) => (await request.json().catch(() => null)) as Record<string, unknown> | null;
const off = () => json({ ok: false, error: "store" }, 503);

export async function GET() {
  if (!linkStoreKind()) return off();
  try { return json({ ok: true, links: await listLinks() }); } catch { return off(); }
}

/** Makes a link for one person. The full URL is in this reply only: just a hash of its token is stored. */
export async function POST(request: Request) {
  if (!linkStoreKind()) return off();
  const body = await read(request);
  const name = cleanName(body?.name), note = cleanNote(body?.note);
  if (!name) return json({ ok: false, error: "name" }, 400);
  try {
    const { token, link } = await createLink(name, note);
    return json({ ok: true, link, url: linkUrl(new URL(request.url).origin, token) });
  } catch { return off(); }
}

/** Revoke (or restore) a link: { id, revoked }. */
export async function PATCH(request: Request) {
  if (!linkStoreKind()) return off();
  const body = await read(request);
  if (!isLinkId(body?.id) || typeof body?.revoked !== "boolean") return json({ ok: false }, 400);
  try { return (await setRevoked(body.id, body.revoked)) ? json({ ok: true, links: await listLinks() }) : json({ ok: false }, 404); } catch { return off(); }
}

/** Delete a link and its counters: { id }. */
export async function DELETE(request: Request) {
  if (!linkStoreKind()) return off();
  const body = await read(request);
  if (!isLinkId(body?.id)) return json({ ok: false }, 400);
  try { return (await deleteLink(body.id)) ? json({ ok: true, links: await listLinks() }) : json({ ok: false }, 404); } catch { return off(); }
}
