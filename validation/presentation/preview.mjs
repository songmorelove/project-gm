// Isolated visual fixture: local public files only; never forwards app APIs.
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../..',import.meta.url));
const fixtures=fileURLToPath(new URL('./fixture-readers.tsx',import.meta.url));
const substitutes=new Set(['./use-fixture-catalog','./published-match-report','./player-match-history']);
const fixture={
 name:'opposition-isolated-visual-fixture',
 enforce:'pre',
 resolveId(id,importer){if(importer?.replaceAll('\\','/').includes('/app/')&&substitutes.has(id))return fixtures;},
 configureServer(server){server.middlewares.use(async(req,res,next)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.url.startsWith('/api/')){res.statusCode=403;return res.end('UI fixture only. App APIs are disabled.');}
  if(req.url.split('?')[0]!=='/')return next();
  res.setHeader('Content-Type','text/html');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'");
  res.end(await server.transformIndexHtml(req.url,'<!doctype html><html lang="en" data-theme="light"><head><title>Opposition UI fixture — not live</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/presentation/ui.tsx"></script></body></html>'));
 });},
};
const server=await createServer({root,configFile:false,envDir:false,cacheDir:root+'/node_modules/.vite-opposition-fixture',
 plugins:[fixture,react()],define:{'process.env':'{}'},resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},
 server:{host:'127.0.0.1',port:4301,strictPort:true,hmr:false,watch:{ignored:['**/node_modules/**','**/.next/**','**/dist/**','**/work/**']}}});
await server.listen();
console.log('Opposition UI fixture — not live: http://127.0.0.1:4301/#opposition');
console.log('Tactics UI fixture — not live: http://127.0.0.1:4301/#tactics');
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await server.close();process.exit(0);});
