import { NextResponse } from "next/server";
import { currentSpace, deleteFeedback, feedbackSpaces, feedbackStoreKind, listFeedback, markFeedback } from "@/application/feedback-store.server";

export const dynamic = "force-dynamic";

// Back office › Feedback (proxy.ts requires the admin sign-in for /api/admin/*): the messages of the live site or of the
// dev link (?space=), and marking one handled.
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const spaceOf = (value: unknown) => typeof value === "string" && feedbackSpaces().includes(value) ? value : currentSpace();

export async function GET(request: Request) {
  if (!feedbackStoreKind()) return json({ ok: false, error: "store" }, 503);
  const space = spaceOf(new URL(request.url).searchParams.get("space"));
  try { return json({ ok: true, space, rows: await listFeedback(space) }); } catch { return json({ ok: false, error: "store" }, 503); }
}

/** { id, done: boolean, space? } marks a message handled (or not); { id, delete: true, space? } deletes it. */
export async function POST(request: Request) {
  if (!feedbackStoreKind()) return json({ ok: false, error: "store" }, 503);
  const body = (await request.json().catch(() => null)) as { id?: unknown; done?: unknown; delete?: unknown; space?: unknown } | null;
  if (typeof body?.id !== "string" || !/^[0-9a-f-]{36}$/.test(body.id) || (typeof body.done !== "boolean" && body.delete !== true)) return json({ ok: false }, 400);
  const space = spaceOf(body.space);
  try {
    if (body.delete === true) await deleteFeedback(body.id, space); else await markFeedback(body.id, body.done as boolean, space);
    return json({ ok: true, space, rows: await listFeedback(space) });
  } catch { return json({ ok: false, error: "store" }, 503); }
}
