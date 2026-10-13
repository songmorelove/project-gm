import {NextRequest,NextResponse} from 'next/server';
import {authorizeProjectGmAccess} from '@/application/server-application';
import {requestWorkspaceOptions} from '@/application/request-workspace.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {authenticatedProviderHeaders} from '@/application/adapters/database-data-adapter.server';
import {AuthenticationRequiredError,AuthorizationDeniedError,requireClubAction} from '@/application/authorization';
import {boundedFetch} from '@/application/request';
import {resolveEventCatalogScope} from '@/application/event-catalog-scope.server.mjs';
import {fetchEventCatalog} from '@/application/event-catalog-transport.server.mjs';

export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store',Vary:'Cookie, X-Project-GM-Workspace'}});
export async function GET(request:NextRequest){
 try{
  const token=request.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  const {context,scope:workspace}=await authorizeProjectGmAccess(token,requestWorkspaceOptions(request));
  requireClubAction(context,workspace.clubId,'fixtures:read');
  // No caller-controlled scope, pagination or filters in this bounded reader.
  if(request.nextUrl.searchParams.size)return json({ok:false},400);
  const providerUrl=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!providerUrl||!key)throw Error('Unavailable');
  const scope=resolveEventCatalogScope(workspace,providerUrl);
  if(!scope)return json({status:'unavailable',editionId:null,readerClubId:workspace.clubId,readableEventCount:0,events:[]});
  return json(await fetchEventCatalog({providerUrl,headers:authenticatedProviderHeaders(key,token!),scope,request:boundedFetch}));
 }catch(e){
  return json({ok:false},e instanceof AuthenticationRequiredError?401:e instanceof AuthorizationDeniedError?403:503);
 }
}
