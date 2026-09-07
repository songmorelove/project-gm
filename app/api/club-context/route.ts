import {NextRequest,NextResponse} from 'next/server';
import {listClubWorkspaces} from '@/application/server-application';
import {ACTIVE_CLUB_COOKIE,selectClubWorkspace} from '@/application/club-context';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
export const dynamic='force-dynamic';
export async function POST(request:NextRequest){
  const json=(status:number)=>NextResponse.json({ok:status===200},{status,headers:{'Cache-Control':'no-store'}});
  if(request.headers.get('origin')!==new URL(request.url).origin)return json(403);
  try{
    const raw=await request.text();if(raw.length>512)return json(413);
    const {workspace}=JSON.parse(raw);if(typeof workspace!=='string')return json(422);
    const workspaces=await listClubWorkspaces(request.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value);
    selectClubWorkspace(workspaces,workspace);
    const response=json(200);response.cookies.set(ACTIVE_CLUB_COOKIE,workspace,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:60*60*24*30});return response;
  }catch{return json(403);}
}
