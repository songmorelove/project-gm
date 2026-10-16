import { NextRequest, NextResponse } from "next/server";
import { DEMO_ACCESS_PATH, DEMO_COOKIE, demoToken, safeNext, sameText } from "@/application/demo-gate";

export const dynamic = "force-dynamic";

// Sign in to the private demo: compares the form password with DEMO_PASSWORD and sets the gate cookie.
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const given = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? ""));
  const password = process.env.DEMO_PASSWORD;
  const back = new URL(DEMO_ACCESS_PATH, request.url);
  back.searchParams.set("next", next);
  if (!password || !given || !sameText(await demoToken(given), await demoToken(password))) {
    back.searchParams.set("error", "1");
    return NextResponse.redirect(back, 303);
  }
  const response = NextResponse.redirect(new URL(next, request.url), 303);
  response.cookies.set(DEMO_COOKIE, await demoToken(password), {
    httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
