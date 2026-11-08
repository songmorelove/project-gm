import { NextResponse } from "next/server";
import { statusFor } from "@/application/member-status.server";

export const dynamic = "force-dynamic";

// Membership status of this browser (application/membership.ts). "off" when MEMBERSHIP is not on for this host.
export async function GET(request: Request) {
  const { status } = await statusFor(request);
  return NextResponse.json(status, { headers: { "Cache-Control": "no-store, private" } });
}
