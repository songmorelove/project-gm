import {cookies} from "next/headers";
import Link from "next/link";
import {fixturePlanApplication} from "@/application/server-application";
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from "@/application/session";
import {AuthenticationRequiredError,AuthorizationDeniedError} from "@/application/authorization";
import {MatchCentre} from "../../match-centre";
import { ACTIVE_CLUB_COOKIE, ClubSelectionRequiredError } from '@/application/club-context';
import { ClubWorkspaceShell } from '../../club-workspace';
export const dynamic="force-dynamic";
export default async function MatchCentrePage({params}:{params:Promise<{matchId:string}>}) {
  let snapshot;
  let app;
  try {
    const {matchId}=await params;
    const cookieStore=await cookies();
    const token=cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
    app=await fixturePlanApplication(token,matchId,{selectedWorkspace:cookieStore.get(ACTIVE_CLUB_COOKIE)?.value});
    snapshot=await app.snapshot();
  } catch(error) {
    if(error instanceof ClubSelectionRequiredError)return <main className="gm-message"><h1>Select a club workspace</h1><Link href="/">Choose authorized club</Link></main>;
    if(error instanceof AuthenticationRequiredError||error instanceof AuthorizationDeniedError)return <main className="gm-message"><h1>Access denied</h1><p>Sign in with an account that has access to this club.</p><Link href="/login">Sign in</Link> <Link href="/">Choose authorized club</Link></main>;
    return <main className="gm-message"><h1>Match unavailable</h1><p>Reload or return to Fixtures.</p><Link href="/#fixtures">Fixtures</Link></main>;
  }
  return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><MatchCentre {...snapshot}/></ClubWorkspaceShell>;
}
