import { NextResponse } from "next/server";
import { dailySummary } from "@/application/daily-summary.server";

export const dynamic = "force-dynamic";

// The morning summary push and the 24-month account clean-up (application/daily-summary.server.ts).
// Called by the Vercel cron in vercel.json (production only). Safe to leave open: it does its work at most once per
// Bangkok day, whoever calls it.
export async function GET(request: Request) {
  const result = await dailySummary(new URL(request.url).origin).catch(() => null);
  return NextResponse.json(result ?? { sent: false }, { headers: { "Cache-Control": "no-store" } });
}
