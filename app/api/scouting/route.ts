import {NextRequest,NextResponse} from 'next/server';
import {scoutingApplication} from '@/application/scouting-application.server';
import {requestWorkspaceOptions} from '@/application/request-workspace.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {AuthenticationRequiredError,AuthorizationDeniedError} from '@/application/authorization';
import {ScoutingConflict,ScoutingInvalid} from '@/application/scouting';
export const dynamic='force-dynamic';
const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{'Cache-Control':'no-store'}});
async function handle(r:NextRequest,write:boolean){
 if(write&&r.headers.get('origin')!==new URL(r.url).origin)return json({ok:false},403);
 try{const app=await scoutingApplication(r.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value,requestWorkspaceOptions(r));
  if(!write)return json(await app.load());const text=await r.text();if(text.length>40000)return json({ok:false},413);return json({record:await app.save(JSON.parse(text))});
 }catch(e){return json({ok:false},e instanceof AuthenticationRequiredError?401:e instanceof AuthorizationDeniedError?403:e instanceof ScoutingConflict?409:e instanceof ScoutingInvalid||e instanceof SyntaxError?422:503);}
}
export const GET=(r:NextRequest)=>handle(r,false);
export const POST=(r:NextRequest)=>handle(r,true);
