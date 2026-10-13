import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../..',import.meta.url));
const fixture={name:'p1-isolated-preview',configureServer(server){server.middlewares.use(async(req,res,next)=>{
 if(req.url.startsWith('/api/')){res.statusCode=503;return res.end('Synthetic fixture only; no API forwarding.');}
 if(req.url.split('?')[0]!=='/')return next();
 res.setHeader('Content-Type','text/html');
 res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><title>P1 Synthetic QC</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/p1-plans/ui.tsx"></script></body></html>'));
});}};
const server=await createServer({root,configFile:false,envDir:fileURLToPath(new URL('.',import.meta.url)),cacheDir:root+'/work/p1-preview-cache',plugins:[react(),fixture],define:{'process.env':'{}'},resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5217,strictPort:true,hmr:false,watch:{ignored:['**/work/**','**/.next/**','**/dist/**']}}});
await server.listen();server.printUrls();
