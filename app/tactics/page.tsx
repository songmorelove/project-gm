import { cookies } from "next/headers";
import { TacticsView } from "../tactics";
import { loadMasterTacticsSquad } from "@/application/server-application";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";
import { AuthenticationRequiredError, AuthorizationDeniedError } from "@/application/authorization";

export const dynamic = "force-dynamic";
export default async function MasterTacticsPage() {
  let squad;
  try {
    const token = (await cookies()).get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
    squad = await loadMasterTacticsSquad(token);
  } catch (error) {
    if (error instanceof AuthenticationRequiredError || error instanceof AuthorizationDeniedError) {
      return <main><h1>Access denied</h1><p>Sign in with an account that has access to this club.</p></main>;
    }
    throw error;
  }
  return <TacticsView squad={squad} />;
}
