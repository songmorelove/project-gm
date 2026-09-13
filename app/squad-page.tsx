import ProjectGmClient from "./project-gm-client";
import { loadProjectGmApplication, listClubWorkspaces } from "@/application/server-application";
import { ACTIVE_CLUB_COOKIE, ClubSelectionRequiredError } from '@/application/club-context';
import { ClubSwitcher, ClubWorkspaceShell } from './club-workspace';
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
} from "@/application/authorization";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";
import { cookies } from "next/headers";



export default async function SquadPage({planner=false}:{planner?:boolean}) {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  let application;
  try {
    application = await loadProjectGmApplication(accessToken,{selectedWorkspace:cookieStore.get(ACTIVE_CLUB_COOKIE)?.value});
  } catch (error) {
    if(error instanceof ClubSelectionRequiredError || error instanceof AuthorizationDeniedError){
      const workspaces=await listClubWorkspaces(accessToken);
      return <main className="gm-message"><h1>{workspaces.length?'Select a club workspace':'No authorized workspace'}</h1><ClubSwitcher workspaces={workspaces}/><a href="/login">Sign in with another account</a></main>;
    }
    if (error instanceof AuthenticationRequiredError) {
      return (
        <main className="gm-message" aria-labelledby="project-gm-access-denied">
          <section>
            <p>PROJECT GM</p>
            <h1 id="project-gm-access-denied">Access denied</h1>
            <p>Sign in with an account that has access to this club.</p><a href="/login">Sign in</a>
          </section>
        </main>
      );
    }
    throw error;
  }
  const { queries } = application;
  const competition = queries.getCompetitions()[0]??null;
  return (
    <ClubWorkspaceShell workspace={application.workspace} workspaces={application.workspaces}><ProjectGmClient
      initialSurface={planner?"depth":"list"}
      canWriteSquadDepth={application.canWriteSquadDepth}
      canReadTraining={application.canReadTraining}
      competition={competition}
      fixtureSource={queries.getFixtureSource()}
      fixtures={queries.getFixtures()}
      squad={queries.getSquad()}
      squadDepth={queries.getSquadDepth()}
      squadSeason={queries.getSquadSeason()}
    /></ClubWorkspaceShell>
  );
}
