import {NextRequest,NextResponse} from 'next/server';
import {loginOriginStatus} from '@/application/login-origin.server';
import {ZodError} from 'zod';
import {authorizeProjectGmAccess} from '@/application/server-application';
import {requestWorkspaceOptions} from '@/application/request-workspace.server';
import {requireRenderedScope} from '@/application/club-context';
import {AuthenticationRequiredError,AuthorizationDeniedError,requireClubAction} from '@/application/authorization';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {authenticatedProviderHeaders} from '@/application/adapters/database-data-adapter.server';
import {documentCommand,parseDocument,type DocumentKind} from '@/application/coaching-documents';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
async function handle(request:NextRequest,write:boolean){
 if(write){const status=loginOriginStatus(request);if(status!==200)return json({error:'Origin rejected or not configured.'},status);}
 try{
  const token=request.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  const options=requestWorkspaceOptions(request);
  const {context,scope}=await authorizeProjectGmAccess(token,options);
  const kind=request.nextUrl.searchParams.get('kind');
  if(kind!=='planner'&&kind!=='board')return json({error:'Unknown document kind.'},422);
  const permission=kind==='planner'?'squad_depth':'tactics';
  requireClubAction(context,scope.clubId,permission==='tactics'?'tactics:read':'squad_depth:read');
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)throw Error('Provider unavailable');
  const headers={...authenticatedProviderHeaders(key,token!),'Content-Type':'application/json',Prefer:'return=representation'};
  const base=`${url}/rest/v1/project_gm_coaching_documents`;
  const query=`club_id=eq.${encodeURIComponent(scope.clubId)}&season_id=eq.${encodeURIComponent(scope.seasonId)}&kind=eq.${kind}`;
  if(!write){
   const r=await fetch(`${base}?${query}&order=updated_at.desc,id.asc`,{headers,cache:'no-store'});
   if(!r.ok)throw Error('Provider unavailable');
   return json({documents:await r.json(),canWrite:context.grantedActions.includes(permission==='tactics'?'tactics:write':'squad_depth:write')});
  }
  requireClubAction(context,scope.clubId,permission==='tactics'?'tactics:write':'squad_depth:write');
  requireRenderedScope(scope,options.renderedWorkspace??null);
  const raw=await request.text();if(raw.length>200000)return json({error:'Document too large.'},413);
  const command=documentCommand.parse(JSON.parse(raw));if(command.kind!==kind)return json({error:'Document kind mismatch.'},422);
  const payload=parseDocument(kind as DocumentKind,command.payload);
  const insert=command.expectedRevision===0;
  const r=await fetch(insert?base:`${base}?${query}&id=eq.${command.id}&revision=eq.${command.expectedRevision}`,{method:insert?'POST':'PATCH',headers,body:JSON.stringify(insert?{id:command.id,kind,club_id:scope.clubId,season_id:scope.seasonId,payload}:{payload}),cache:'no-store'});
  if(r.status===409)return json({error:'This plan changed elsewhere. Your draft is kept. Open the latest saved version or save a copy.'},409);
  if(r.status===400||r.status===422)return json({error:'Invalid plan. Check its players and contents.'},422);
  if(!r.ok)throw Error('Provider unavailable');
  const rows=await r.json();if(rows.length!==1)return json({error:'This plan changed elsewhere. Your draft is kept. Open the latest saved version or save a copy.'},409);
  return json({document:rows[0]});
 }catch(e){
  if(e instanceof AuthenticationRequiredError)return json({error:'Please sign in again. Your draft is kept.'},401);
  if(e instanceof AuthorizationDeniedError)return json({error:'You cannot access this club plan.'},403);
  if(e instanceof ZodError||e instanceof SyntaxError)return json({error:'Invalid plan contents.'},422);
  return json({error:'Club storage is unavailable. Your draft is kept; try again.'},503);
 }
}
export function GET(r:NextRequest){return handle(r,false);}
export function POST(r:NextRequest){return handle(r,true);}
