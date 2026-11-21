"use client";
/** The Asia file (scripts/asia-sync), loaded once per visit: the Asia page, the home card and the team pages share it
 *  (about 75 KB, 10 KB compressed). */
import type {AsiaData} from '@/application/asia';

let cache:Promise<AsiaData>|null=null;
async function fetchJson<T>(file:string):Promise<T>{
 for(const url of [`/data/${file}`,`/api/public-data?file=${encodeURIComponent(file)}`]){try{const r=await fetch(url,{cache:'no-cache'});if(r.ok)return await r.json() as T}catch{/* next */}}
 throw new Error('load');
}
export function loadAsia():Promise<AsiaData>{
 if(!cache)cache=(async()=>{const index=await fetchJson<{seasons:{file:string}[]}>('asia-index.json');const first=index.seasons?.[0];
  if(!first)throw new Error('none');return fetchJson<AsiaData>(first.file)})().catch(e=>{cache=null;throw e});
 return cache;
}
