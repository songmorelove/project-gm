// Server-only password exchange. No refresh token is persisted or returned.
export async function passwordSession(value: unknown, fetcher: typeof fetch = fetch) {
  const body=value as {email?:unknown;password?:unknown};
  if(!body||typeof body.email!=='string'||typeof body.password!=='string'||!body.email.includes('@')||body.email.length>254||!body.password||body.password.length>1024)return {status:400 as const};
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)return {status:503 as const};
  try{
    const response=await fetcher(url.replace(/\/$/,'')+'/auth/v1/token?grant_type=password',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email:body.email.trim(),password:body.password})});
    if(!response.ok)return {status:response.status===429?429:response.status>=500?503:401};
    const result=await response.json();
    if(typeof result.access_token!=='string'||typeof result.expires_in!=='number'||result.expires_in<=0)return {status:503};
    return {status:200,token:result.access_token,maxAge:Math.min(result.expires_in,3600)};
  }catch{return {status:503};}
}
