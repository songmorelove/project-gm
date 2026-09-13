import {cookies} from 'next/headers';
import Link from 'next/link';
import {authorizeProjectGmAccess} from '@/application/server-application';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {ACTIVE_CLUB_COOKIE} from '@/application/club-context';
import {ClubWorkspaceShell} from './club-workspace';
import {futureModules} from './product-navigation';
import {FutureModulePlaceholder} from './future-module-placeholder';
export default async function FutureModulePage({module}:{module:keyof typeof futureModules}){
 let app;try{const jar=await cookies();app=await authorizeProjectGmAccess(jar.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value,{selectedWorkspace:jar.get(ACTIVE_CLUB_COOKIE)?.value});}
 catch{return <main className="gm-message"><h1>Workspace unavailable</h1><p>Sign in and select an authorized club workspace.</p><Link href="/">Select workspace</Link> · <Link href="/login">Sign in</Link></main>;}
 return <ClubWorkspaceShell workspace={app.workspace} workspaces={app.workspaces}><FutureModulePlaceholder module={module}/></ClubWorkspaceShell>;
}
