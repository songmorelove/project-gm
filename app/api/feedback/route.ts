import { NextResponse } from "next/server";
import { cleanFeedback } from "@/application/feedback";
import { alertFeedback, feedbackStoreKind, saveFeedback } from "@/application/feedback-store.server";
import { connectionKey } from "@/application/request-limit.server";

export const dynamic = "force-dynamic";

// "แจ้งปัญหา / เสนอแนะ" (16 Nov 2026): a message from a visitor, kept for the owner (Back office › Feedback) with a push
// to his phone. Behind the demo password like every other path. Without a connected store nothing can be kept.
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!feedbackStoreKind()) return json({ ok: false, error: "store" }, 503);
  let body: unknown;
  try { body = JSON.parse((await request.text()).slice(0, 12000)); } catch { return json({ ok: false, error: "invalid" }, 400); }
  const entry = cleanFeedback(body);
  if (!entry) return json({ ok: false, error: "invalid" }, 400);
  try {
    const saved = await saveFeedback(entry, Date.now(), connectionKey(request.headers));
    if (!saved.ok) return json({ ok: false, error: "limited" }, 429);
    await alertFeedback(saved.feedback, new URL(request.url).origin);
    return json({ ok: true });
  } catch { return json({ ok: false, error: "store" }, 503); }
}
