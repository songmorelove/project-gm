import { NextResponse } from "next/server";
import { cleanEvent, countsUsage } from "@/application/usage";
import { saveUsageEvents, usageStore } from "@/application/usage-store.server";
import { alertNewVisits } from "@/application/visit-alert.server";

export const dynamic = "force-dynamic";

// Usage events from the site's pages (anonymous; see application/usage.ts). Behind the demo password like every
// other path. Without a connected store the events are dropped quietly.
export async function POST(request: Request) {
  // Dev / preview links are for checking changes: their visits are not counted.
  if (!usageStore() || !countsUsage(process.env)) return new NextResponse(null, { status: 204 });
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
  // A push to the owner's phone for a new visit (only when NTFY_TOPIC is set on the host).
  await alertNewVisits(events, new URL(request.url).origin);
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
