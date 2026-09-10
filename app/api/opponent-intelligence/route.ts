import {NextRequest,NextResponse} from 'next/server';
import {opponentApplication} from '@/application/opponent-application.server';
import {requestWorkspaceOptions} from '@/application/request-workspace.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {AuthenticationRequiredError,AuthorizationDeniedError} from '@/application/authorization';
import {OpponentConflictError,OpponentValidationError} from '@/application/opponent-intelligence';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
async function handle(request:NextRequest,write:boolean){
 if(write&&request.headers.get('origin')!==new URL(request.url).origin)return json({ok:false},403);
 try{
  const app=await opponentApplication(request.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value,request.nextUrl.searchParams.get('opponent'),request.nextUrl.searchParams.get('match'),requestWorkspaceOptions(request));
  if(!write)return json({document:await app.read(),knowledge:await app.knowledge(),overview:app.overview,canWrite:app.canWrite});
  const body=await request.text();if(body.length>100000)return json({ok:false},413);
  return json({document:await app.save(JSON.parse(body))});
 }catch(e){return json({ok:false},e instanceof AuthenticationRequiredError?401:e instanceof AuthorizationDeniedError?403:e instanceof OpponentConflictError?409:e instanceof OpponentValidationError||e instanceof SyntaxError?422:503);}
}
export const GET=(r:NextRequest)=>handle(r,false);
export const POST=(r:NextRequest)=>handle(r,true);
