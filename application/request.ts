// One bounded request, never an implicit retry (especially for writes).
export async function boundedFetch(input:RequestInfo|URL,init:RequestInit={}):Promise<Response>{
 try{return await globalThis.fetch(input,{...init,signal:init.signal??AbortSignal.timeout(15000)});}
 catch{throw new Error('Request unavailable or timed out. Draft retained; check saved state before retrying.');}
}
