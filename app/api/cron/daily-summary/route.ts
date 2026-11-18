import { NextResponse } from "next/server";
import { dailySummary } from "@/application/daily-summary.server";

export const dynamic = "force-dynamic";

// The morning summary push and the 24-month account clean-up (application/daily-summary.server.ts).
// Called by the Vercel cron in vercel.json (production only). It does its work at most once per Bangkok day, whoever
// calls it. QC 18 Nov 2026: when the CRON_SECRET setting exists in Vercel, Vercel's cron sends it as a Bearer token
// and anyone else is turned away, so a stranger can't claim the day's summary first; without the setting it stays open.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ sent: false }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const result = await dailySummary(new URL(request.url).origin).catch(() => null);
  return NextResponse.json(result ?? { sent: false }, { headers: { "Cache-Control": "no-store" } });
}
