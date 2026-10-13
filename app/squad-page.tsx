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
import { ArrowUpRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import './access-screen.css';
import { isPublicDemo, DEMO_WORKSPACE } from '@/application/demo-mode';
import { projectGmQueries } from '@/application/static-application';



export default async function SquadPage({planner=false}:{planner?:boolean}) {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  if (!accessToken && isPublicDemo()) {
    const queries = projectGmQueries;
    return (
      <ClubWorkspaceShell workspace={DEMO_WORKSPACE} workspaces={[DEMO_WORKSPACE]}><ProjectGmClient
        publicOnly
        initialSurface="list"
        canWriteSquadDepth={false}
        canReadTraining={false}
        competition={queries.getCompetitions()[0]??null}
        fixtureSource={queries.getFixtureSource()}
        fixtures={queries.getFixtures()}
        squad={queries.getSquad()}
        squadDepth={queries.getSquadDepth()}
        squadSeason={queries.getSquadSeason()}
      /></ClubWorkspaceShell>
    );
  }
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
        <main className="gm-access" aria-labelledby="project-gm-access-denied">
          <header className="gm-access-brand"><span className="gm-access-monogram" aria-hidden="true">GM<span>↗</span></span><div><strong>PROJECT GM</strong><span>FOOTBALL DEPARTMENT</span></div></header>
          <section className="gm-access-card">
            <div className="gm-access-visual" aria-hidden="true"><div className="gm-access-pitch"><i/><b/><em/></div><span className="gm-access-lock"><LockKeyhole size={28} strokeWidth={1.5}/></span><span className="gm-access-visual-label">YOUR CLUB. ONE WORKSPACE.</span></div>
            <div className="gm-access-content"><p className="gm-access-eyebrow">CLUB WORKSPACE</p><h1 id="project-gm-access-denied">Your next move<br/>starts here.</h1><p className="gm-access-description">Sign in to access your football department.<br/>Use an account authorized for your club.</p><a className="gm-access-cta" href="/login">Sign in to your workspace<ArrowUpRight size={20} aria-hidden="true"/></a><div className="gm-access-security"><ShieldCheck size={16} aria-hidden="true"/><span>Club access is protected. Sign-in required.</span></div></div>
          </section>
          <footer className="gm-access-footer"><span>PROJECT GM</span><span>Football decisions. Connected.</span></footer>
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
