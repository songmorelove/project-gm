import { NextResponse } from "next/server";
import { SIM_COOKIE, simEnabled } from "@/application/players-network-sim";

// Dev site only: switch the made-up crowd of 1,000 people on or off for this browser (players-network-sim.ts).
export async function GET(request: Request) {
  const url = new URL(request.url);
  const res = NextResponse.redirect(new URL("/feed", request.url), 303);
  if (!simEnabled()) return res;
  res.cookies.set(SIM_COOKIE, url.searchParams.get("on") === "0" ? "0" : "1", { path: "/", maxAge: 60 * 60 * 24 * 90, sameSite: "lax" });
  return res;
}
