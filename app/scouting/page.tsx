import {cookies} from 'next/headers';
import Link from 'next/link';
import {scoutingApplication} from '@/application/scouting-application.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {ACTIVE_CLUB_COOKIE} from '@/application/club-context';
import {ClubWorkspaceShell} from '../club-workspace';
import {ScoutingWorkspace} from '../scouting-workspace';
export const dynamic='force-dynamic';
export default async function ScoutingPage({searchParams}:{searchParams:Promise<{player?:string;position?:string;view?:string}>}){
 let app,state;const query=await searchParams;
 try{const jar=await cookies();app=await scoutingApplication(jar.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value,{selectedWorkspace:jar.get(ACTIVE_CLUB_COOKIE)?.value});state=await app.load();}
 catch{return <main className="gm-message"><h1>Scouting unavailable</h1><p>Sign in and select an authorized scouting or recruitment workspace.</p><Link href="/">Return to Squad</Link></main>;}
 return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><ScoutingWorkspace key={app.workspace.clubId+':'+app.workspace.seasonId+':'+query.view} initial={state} initialView={query.view} playerId={query.player} position={query.position}/></ClubWorkspaceShell>;
}
