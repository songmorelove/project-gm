import {cookies} from "next/headers";
import Link from "next/link";
import {fixturePlanApplication} from "@/application/server-application";
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from "@/application/session";
import {AuthenticationRequiredError,AuthorizationDeniedError} from "@/application/authorization";
import {MatchCentre} from "../../match-centre";
export const dynamic="force-dynamic";
export default async function MatchCentrePage({params}:{params:Promise<{matchId:string}>}) {
  let snapshot;
  try {
    const {matchId}=await params;
    const token=(await cookies()).get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
    const app=await fixturePlanApplication(token,matchId);
    snapshot=await app.snapshot();
  } catch(error) {
    if(error instanceof AuthenticationRequiredError||error instanceof AuthorizationDeniedError)return <main><h1>Access denied</h1><p>Sign in with an account that has access to this club.</p></main>;
    return <main><h1>Match unavailable</h1><p>Reload or return to Fixtures.</p><Link href="/#fixtures">Fixtures</Link></main>;
  }
  return <MatchCentre {...snapshot}/>;
}
