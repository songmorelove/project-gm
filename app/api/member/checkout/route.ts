import { NextResponse } from "next/server";
import { addPass, mockPayments, planOf, randomToken, statusOf } from "@/application/membership";
import { sameOrigin, signInReady, statusFor } from "@/application/member-status.server";
import { savePayment } from "@/application/membership-store.server";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store, private" } });

// Buying a pass, phase 1: a pretend payment that gives the pass at once (no money moves). Never on a production host
// (mockPayments). Phase 2 replaces this with Stripe's PromptPay checkout in test mode.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false, error: "origin" }, 403);
  if (!mockPayments()) return json({ ok: false, error: "payments" }, 503);
  const body = (await request.json().catch(() => null)) as { plan?: unknown } | null;
  const plan = planOf(body?.plan);
  if (!plan) return json({ ok: false, error: "plan" }, 400);
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return json({ ok: false, error: "off" }, 409);
  if (!member) return json({ ok: false, error: "signin" }, 401);
  const { member: next, payment } = addPass(member, plan.id, now, "mock", randomToken(9));
  try { await savePayment(next, payment); } catch { return json({ ok: false, error: "store" }, 503); }
  return json({ ok: true, payment, status: statusOf({ member: next, vip: status.vip, now, signIn: signInReady() }) });
}
