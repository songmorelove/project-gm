"use client";
/** The บอล 7 สี file (scripts/champ7-sync), loaded once per visit: the บอล 7 สี page and the player profile's
 *  alumni badge share it (it is small: about 30 KB compressed). */
import type {Champ7Data} from '@/application/champ7';

let cache:Promise<Champ7Data>|null=null;
async function fetchJson<T>(file:string):Promise<T>{
 for(const url of [`/data/${file}`,`/api/public-data?file=${encodeURIComponent(file)}`]){try{const r=await fetch(url,{cache:'no-cache'});if(r.ok)return await r.json() as T}catch{/* next */}}
 throw new Error('load');
}
export function loadChamp7():Promise<Champ7Data>{
 if(!cache)cache=(async()=>{const index=await fetchJson<{events:{file:string}[]}>('champ7-index.json');const first=index.events?.[0];
  if(!first)throw new Error('none');return fetchJson<Champ7Data>(first.file)})().catch(e=>{cache=null;throw e});
 return cache;
}
