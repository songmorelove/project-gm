import { NextResponse } from "next/server";
import { statusFor } from "@/application/member-status.server";
import { touchMember } from "@/application/membership-store.server";

export const dynamic = "force-dynamic";

// Membership status of this browser (application/membership.ts). "off" when MEMBERSHIP is not on for this host.
export async function GET(request: Request) {
  const { status, member } = await statusFor(request);
  if (member) await touchMember(member);
  return NextResponse.json(status, { headers: { "Cache-Control": "no-store, private" } });
}
