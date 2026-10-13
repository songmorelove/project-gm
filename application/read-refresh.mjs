// Refresh an open read when the user returns, not a polling/ingestion scheduler.
// One cooldown joins focus + visibilitychange + online bursts into one request.
export function subscribeReadRefresh(refresh, {
 windowTarget=window, documentTarget=document, now=()=>Date.now(), cooldownMs=30_000,
}={}) {
 let last=now(),active=true;
 const check=()=>{
  if(!active||documentTarget.visibilityState!=='visible')return;
  const time=now();
  if(time-last<cooldownMs)return;
  last=time;
  refresh();
 };
 windowTarget.addEventListener('focus',check);
 windowTarget.addEventListener('online',check);
 documentTarget.addEventListener('visibilitychange',check);
 return ()=>{
  active=false;
  windowTarget.removeEventListener('focus',check);
  windowTarget.removeEventListener('online',check);
  documentTarget.removeEventListener('visibilitychange',check);
 };
}
