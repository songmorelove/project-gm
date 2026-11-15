import { NextResponse } from "next/server";
import { feedbackStoreKind, listFeedback, markFeedback } from "@/application/feedback-store.server";

export const dynamic = "force-dynamic";

// Back office › Feedback (proxy.ts requires the admin sign-in for /api/admin/*): the messages, and marking one handled.
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  if (!feedbackStoreKind()) return json({ ok: false, error: "store" }, 503);
  try { return json({ ok: true, rows: await listFeedback() }); } catch { return json({ ok: false, error: "store" }, 503); }
}

/** { id, done: boolean } */
export async function POST(request: Request) {
  if (!feedbackStoreKind()) return json({ ok: false, error: "store" }, 503);
  const body = (await request.json().catch(() => null)) as { id?: unknown; done?: unknown } | null;
  if (typeof body?.id !== "string" || !/^[0-9a-f-]{36}$/.test(body.id) || typeof body.done !== "boolean") return json({ ok: false }, 400);
  try { await markFeedback(body.id, body.done); return json({ ok: true, rows: await listFeedback() }); } catch { return json({ ok: false, error: "store" }, 503); }
}
