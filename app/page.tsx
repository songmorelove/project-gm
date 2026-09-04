import ProjectGmClient from "./project-gm-client";
import { loadProjectGmQueries } from "@/application/server-application";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
} from "@/application/authorization";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export default async function Home() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  let queries;
  try {
    queries = await loadProjectGmQueries(accessToken);
  } catch (error) {
    if (error instanceof AuthenticationRequiredError || error instanceof AuthorizationDeniedError) {
      return (
        <main aria-labelledby="project-gm-access-denied">
          <section>
            <p>PROJECT GM</p>
            <h1 id="project-gm-access-denied">Access denied</h1>
            <p>Sign in with an account that has access to this club.</p>
          </section>
        </main>
      );
    }
    throw error;
  }
  const competition = queries.getCompetition(
    process.env.PROJECT_GM_COMPETITION_ID ?? "CMP_ENG008_001",
    process.env.PROJECT_GM_COMPETITION_SEASON_ID ?? "CPS_ENG008_001",
  );
  if (!competition) throw new Error("Canonical competition context is unavailable.");
  return (
    <ProjectGmClient
      competition={competition}
      fixtureSource={queries.getFixtureSource()}
      fixtures={queries.getFixtures()}
      squad={queries.getSquad()}
      squadSeason={queries.getSquadSeason()}
    />
  );
}
