import { NextResponse } from "next/server";
import { cleanEvent, countsUsage } from "@/application/usage";
import { saveUsageEvents, usageReady } from "@/application/usage-store.server";
import { labelFromLinkCookie } from "@/application/personal-links-store.server";
import { alertNewVisits } from "@/application/visit-alert.server";

export const dynamic = "force-dynamic";

// Usage events from the site's pages (anonymous; see application/usage.ts). Behind the demo password like every
// other path. Without a connected store the events are dropped quietly (on a laptop they go to the in-memory stand-in).
export async function POST(request: Request) {
  // Dev / preview links are for checking changes: their visits are not counted.
  if (!usageReady() || !countsUsage(process.env)) return new NextResponse(null, { status: 204 });
  let body: unknown;
  try { body = JSON.parse((await request.text()).slice(0, 64000)); } catch { return new NextResponse(null, { status: 400 }); }
  const list = Array.isArray((body as { events?: unknown })?.events) ? (body as { events: unknown[] }).events.slice(0, 60) : [];
  const now = Date.now();
  const city = request.headers.get("x-vercel-ip-city"), country = request.headers.get("x-vercel-ip-country");
  const clean = list.map(e => cleanEvent(e, now)).filter(e => e !== null);
  // Server time for each event, keeping the order and gaps the browser saw (its clock may be off).
  const skew = now - Math.max(...clean.map(e => e.t));
  const events = clean.map(e => ({ ...e, at: e.t + skew, city: city ? decodeURIComponent(city).slice(0, 60) : null, country: country?.slice(0, 4) ?? null }));
  if (!events.length) return new NextResponse(null, { status: 204 });
  try { await saveUsageEvents(events); } catch { return new NextResponse(null, { status: 503 }); }
  // Personal links (5 Nov 2026): a visitor who came in through someone's link is named after it in Usage (unless the
  // owner already named them), before the push below reads the name: "มีคนเปิด Project GM: คุณกัน".
  await labelFromLinkCookie(request.headers.get("cookie"), events);
  // A push to the owner's phone for a new visit (only when NTFY_TOPIC is set on the host).
  // Only a batch that starts a visit can bring a new-visit push (fewer store calls once the site is public).
  if ((body as { fresh?: unknown }).fresh === true) await alertNewVisits(events, new URL(request.url).origin);
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
