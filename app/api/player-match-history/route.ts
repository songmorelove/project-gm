import {NextRequest,NextResponse} from 'next/server';
import {authorizeProjectGmAccess} from '@/application/server-application';
import {requestWorkspaceOptions} from '@/application/request-workspace.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {authenticatedProviderHeaders} from '@/application/adapters/database-data-adapter.server';
import {AuthenticationRequiredError,AuthorizationDeniedError,requireClubAction} from '@/application/authorization';
import {boundedFetch} from '@/application/request';
import {HISTORY_PAGE_SIZE,HistoryPageChangedError,parseHistoryPage,readHistoryPage} from '@/application/player-match-history-page.mjs';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:NextRequest){
 try{
  const token=request.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  const {context,scope}=await authorizeProjectGmAccess(token,requestWorkspaceOptions(request));
  requireClubAction(context,scope.clubId,'fixtures:read');
  const player=request.nextUrl.searchParams.get('player');
  const page=parseHistoryPage(request.nextUrl.searchParams.get('page'));
  if(!player||!/^PLY_\d{6}$/.test(player)||page===null||request.nextUrl.searchParams.getAll('player').length!==1||request.nextUrl.searchParams.getAll('page').length>1)return json({ok:false},400);
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)throw Error('Unavailable');
  const query=new URLSearchParams({select:'source_reference,revision,report,reader_club_id,published,project_gm_public_match_performances!inner(player_id,performance)',
   reader_club_id:'eq.'+scope.clubId,published:'eq.true','project_gm_public_match_performances.player_id':'eq.'+player,
   order:'report->>date.desc,source_reference.asc,revision.desc',limit:String(HISTORY_PAGE_SIZE),offset:String(page*HISTORY_PAGE_SIZE)});
  const result=await boundedFetch(url+'/rest/v1/project_gm_public_match_revisions?'+query,{headers:{...authenticatedProviderHeaders(key,token!),Prefer:'count=exact'},cache:'no-store'});
  if(result.status===416)throw new HistoryPageChangedError('History changed');
  if(!result.ok)throw Error('Unavailable');
  return json(readHistoryPage(await result.json(),result.headers.get('content-range'),{playerId:player,readerClubId:scope.clubId,page}));
 }catch(e){return json({ok:false},e instanceof AuthenticationRequiredError?401:e instanceof AuthorizationDeniedError?403:e instanceof HistoryPageChangedError?409:503);}
}
