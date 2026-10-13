import {NextRequest,NextResponse} from 'next/server';
import {authorizeProjectGmAccess} from '@/application/server-application';
import {requestWorkspaceOptions} from '@/application/request-workspace.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {authenticatedProviderHeaders} from '@/application/adapters/database-data-adapter.server';
import {AuthenticationRequiredError,AuthorizationDeniedError,requireClubAction} from '@/application/authorization';
import {boundedFetch} from '@/application/request';
import {parseReportReference} from '@/application/match-report-read.mjs';
import {readPublishedMatchReport} from '@/application/published-match-report.server.mjs';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:NextRequest){
 try{
  const token=request.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  const {context,scope}=await authorizeProjectGmAccess(token,requestWorkspaceOptions(request));
  requireClubAction(context,scope.clubId,'fixtures:read');
  const reference=request.nextUrl.searchParams.get('reference');
  if(request.nextUrl.searchParams.getAll('reference').length!==1||!parseReportReference(reference))return json({ok:false},400);
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)throw Error('Unavailable');
  const query=new URLSearchParams({select:'source_reference,revision,report,report_hash,reader_club_id,published',
   source_reference:'eq.'+reference,reader_club_id:'eq.'+scope.clubId,published:'eq.true',limit:'2'});
  const result=await boundedFetch(url+'/rest/v1/project_gm_public_match_revisions?'+query,{headers:{...authenticatedProviderHeaders(key,token!),Prefer:'count=exact'},cache:'no-store'});
  if(!result.ok)throw Error('Unavailable');
  return json(readPublishedMatchReport(await result.json(),result.headers.get('content-range'),{sourceReference:reference,readerClubId:scope.clubId}));
 }catch(e){return json({ok:false},e instanceof AuthenticationRequiredError?401:e instanceof AuthorizationDeniedError?403:503);}
}
