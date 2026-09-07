import { NextRequest, NextResponse } from "next/server";
import { requestWorkspaceOptions } from '@/application/request-workspace.server';
import { AuthenticationRequiredError, AuthorizationDeniedError } from "@/application/authorization";
import { fixturePlanApplication } from "@/application/server-application";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";
import { TacticConflictError, TacticValidationError } from "@/application/master-tactics";
export const dynamic = "force-dynamic";
function json(body: unknown,status=200) {return NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});}
async function handle(request: NextRequest,write:boolean) {
  if(write && request.headers.get("origin") !== new URL(request.url).origin) return json({ok:false},403);
  const matchId = request.nextUrl.searchParams.get("match") ?? "";
  if(!/^MCH_[A-Za-z0-9_]+$/.test(matchId)) return json({ok:false},422);
  try {
    const app = await fixturePlanApplication(request.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value,matchId,requestWorkspaceOptions(request));
    if(!write) return json({plan:await app.read(),canWrite:app.canWrite});
    const raw=await request.text();
    if(raw.length>32768) return json({ok:false},413);
    return json({plan:await app.save(JSON.parse(raw))});
  } catch(error) {
    if(error instanceof AuthenticationRequiredError) return json({ok:false},401);
    if(error instanceof AuthorizationDeniedError) return json({ok:false},403);
    if(error instanceof TacticConflictError) return json({ok:false},409);
    if(error instanceof SyntaxError || error instanceof TacticValidationError) return json({ok:false},422);
    return json({ok:false},503);
  }
}
export function GET(request:NextRequest){return handle(request,false);}
export function POST(request:NextRequest){return handle(request,true);}
