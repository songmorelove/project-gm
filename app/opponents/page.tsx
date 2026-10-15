import {cookies} from 'next/headers';
import Link from 'next/link';
import {opponentApplication} from '@/application/opponent-application.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {ACTIVE_CLUB_COOKIE} from '@/application/club-context';
import {ClubWorkspaceShell} from '../club-workspace';
import {OpponentWorkspace} from '../opponent-workspace';
import {redirect} from 'next/navigation';
import {isPublicDemo} from '@/application/demo-mode';
export const dynamic='force-dynamic';
export default async function OpponentsPage({searchParams}:{searchParams:Promise<{opponent?:string;match?:string}>}){
 let app;let initial;let knowledge;const query=await searchParams;
 // The public demo has one opponent page: the Opposition Report.
 if(isPublicDemo()&&!(await cookies()).get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value)redirect(query.opponent?`/?opponent=${encodeURIComponent(query.opponent)}#opposition`:'/#opposition');
 try{
  const jar=await cookies();
  app=await opponentApplication(jar.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value,query.opponent??null,query.match??null,{selectedWorkspace:jar.get(ACTIVE_CLUB_COOKIE)?.value});
  initial=await app.read();knowledge=await app.knowledge();
 }catch{return <main className="gm-message"><h1>Opponent intelligence unavailable</h1><p>Sign in and select an authorized analyzing club. Opponent workspace access is not granted.</p><Link href="/#fixtures">Return to Fixtures</Link></main>;}
 return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><OpponentWorkspace key={app.workspace.clubId+':'+app.workspace.seasonId+':'+(query.match??app.overview.opponentId)} overview={app.overview} initial={initial} knowledge={knowledge} matchId={query.match??null} canWrite={app.canWrite}/></ClubWorkspaceShell>;
}
