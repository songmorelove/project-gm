import { NextResponse } from "next/server";
import { ACTIVE_CLUB_COOKIE } from '@/application/club-context';
import { SupabaseUserAccessAdapter } from "@/application/adapters/supabase-user-access.server";
import {
  PROJECT_GM_ACCESS_TOKEN_COOKIE,
  readBearerAccessToken,
} from "@/application/session";

export const dynamic = "force-dynamic";

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: Request) {
  const accessToken = readBearerAccessToken(request.headers.get("authorization"));
  if (!accessToken) return noStore(NextResponse.json({ ok: false }, { status: 401 }));

  const identity = await new SupabaseUserAccessAdapter(accessToken).verifyAccessToken(accessToken);
  if (!identity) return noStore(NextResponse.json({ ok: false }, { status: 401 }));

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ACTIVE_CLUB_COOKIE,'',{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:0});
  response.cookies.set(PROJECT_GM_ACCESS_TOKEN_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return noStore(response);
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ACTIVE_CLUB_COOKIE,'',{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:0});
  response.cookies.set(PROJECT_GM_ACCESS_TOKEN_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return noStore(response);
}
