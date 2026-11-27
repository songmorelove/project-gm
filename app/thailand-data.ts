"use client";
/** The national-team file (scripts/thailand-sync), loaded once per visit: the Thailand page and the dream team's
 *  Thailand mode share it (about 55 KB, 8 KB compressed). */
import type {NtData} from '@/application/thailand';

let cache:Promise<NtData>|null=null;
export function loadThailand():Promise<NtData>{
 if(!cache)cache=(async()=>{
  for(const url of ['/data/thailand.json','/api/public-data?file=thailand.json']){try{const r=await fetch(url,{cache:'no-cache'});if(r.ok)return await r.json() as NtData}catch{/* next */}}
  throw new Error('load');
 })().catch(e=>{cache=null;throw e});
 return cache;
}
