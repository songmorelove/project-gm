import ProjectGmClient from "./project-gm-client";
import { loadProjectGmQueries } from "@/application/server-application";

export const dynamic = "force-dynamic";

export default async function Home() {
  const queries = await loadProjectGmQueries();
  return (
    <ProjectGmClient
      fixtureSource={queries.getFixtureSource()}
      fixtures={queries.getFixtures()}
      squad={queries.getSquad()}
      squadSeason={queries.getSquadSeason()}
    />
  );
}
