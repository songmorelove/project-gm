// Actual application components with public static reference props. No auth bypass:
// this separate loopback fixture has no database credentials or mutation routes.
import {createRoot} from 'react-dom/client';
import ProjectGmClient from '../../app/project-gm-client';
import {ClubWorkspaceShell} from '../../app/club-workspace';
import {StaticDataAdapter} from '../../application/adapters/static-data-adapter';
import '../../app/globals.css';
const data=new StaticDataAdapter();
const workspace={clubId:'CLB_POLICE_TERO',seasonId:'SEA_2026_27',clubName:'Police Tero FC',seasonLabel:'2026/27',badgeUrl:'/assets/clubs/police-tero.png',membershipIds:[]};
createRoot(document.getElementById('root')!).render(
 <ClubWorkspaceShell workspace={workspace} workspaces={[workspace]}>
  <ProjectGmClient canWriteSquadDepth={false} squad={data.readSquad()} squadDepth={data.readSquadDepth()}
   squadSeason={data.readSquadSeason()} fixtures={data.readFixtures()} fixtureSource={data.readFixtureSource()}
   competition={data.readCompetitions()[0]}/>
 </ClubWorkspaceShell>,
);
