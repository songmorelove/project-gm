import {cookies} from 'next/headers';
import Link from 'next/link';
import {trainingApplication} from '@/application/training-application.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {ACTIVE_CLUB_COOKIE} from '@/application/club-context';
import {ClubWorkspaceShell} from '../club-workspace';
import {TrainingWorkspace} from '../training-workspace';
export const dynamic='force-dynamic';
export default async function TrainingPage({searchParams}:{searchParams:Promise<{session?:string;operation?:string;match?:string;player?:string}>}){
 const query=await searchParams;let app,state;
 try{const jar=await cookies();app=await trainingApplication(jar.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value,{selectedWorkspace:jar.get(ACTIVE_CLUB_COOKIE)?.value});state=await app.load();}
 catch{return <main className="gm-message"><h1>Training unavailable</h1><p>Sign in and select an authorized training or football operations workspace.</p><Link href="/#calendar">Return to Calendar</Link></main>;}
 return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><TrainingWorkspace key={app.workspace.clubId+':'+app.workspace.seasonId} initial={state} selection={query}/></ClubWorkspaceShell>;
}
