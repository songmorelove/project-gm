import {NextResponse} from 'next/server';
import {passwordSession} from '@/application/login.server';
import {PROJECT_GM_ACCESS_TOKEN_COOKIE} from '@/application/session';
import {ACTIVE_CLUB_COOKIE} from '@/application/club-context';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 const reply=(status:number)=>NextResponse.json({ok:status===200},{status,headers:{'Cache-Control':'no-store'}});
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply(403);
 try{
  const text=await request.text();if(text.length>4096)return reply(400);
  const result=await passwordSession(JSON.parse(text));
  if(result.status!==200||!result.token)return reply(result.status);
  const response=reply(200),options={httpOnly:true,sameSite:'strict' as const,secure:process.env.NODE_ENV==='production',path:'/'};
  response.cookies.set(PROJECT_GM_ACCESS_TOKEN_COOKIE,result.token,{...options,maxAge:result.maxAge});
  response.cookies.set(ACTIVE_CLUB_COOKIE,'',{...options,maxAge:0});
  return response;
 }catch{return reply(400);}
}
