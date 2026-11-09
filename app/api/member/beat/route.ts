import { NextResponse } from "next/server";
import { beat, statusOf } from "@/application/membership";
import { sameOrigin, signInReady, statusFor } from "@/application/member-status.server";
import { saveMember } from "@/application/membership-store.server";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store, private" } });

// The trial clock (application/membership.ts): the page sends a beat about once a minute while a members-only view is
// open in a visible tab. Only a trial in progress is counted; everyone else just gets their status back.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false }, 403);
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (status.state !== "trial" || !member) return json(status);
  const next = beat(member, now);
  try { await saveMember(next); } catch { return json(status); }
  // A trial means no free use (vipOf found none).
  return json(statusOf({ member: next, vip: null, now, signIn: signInReady() }));
}
