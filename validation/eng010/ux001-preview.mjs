import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../..',import.meta.url));
const fixture={name:'ux001-preview',configureServer(server){server.middlewares.use(async(req,res,next)=>{
 if(req.url.split('?')[0]!=='/')return next();
 res.setHeader('Content-Type','text/html');res.end(await server.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body><div id="root"></div><script type="module" src="/validation/eng010/ux001-ui.tsx"></script></body></html>'));
});}};
const server=await createServer({root,configFile:false,optimizeDeps:{include:['react','react/jsx-runtime','react-dom/client','lucide-react','radix-ui','class-variance-authority','clsx','tailwind-merge','zod']},cacheDir:root+'/work/ux001-cache',define:{'process.env':'{}'},plugins:[react(),fixture],resolve:{alias:{'@':root,'next/image':root+'/validation/eng010/image.tsx'}},server:{host:'127.0.0.1',port:5201,strictPort:true,hmr:false,watch:{ignored:['**/.next/**','**/dist/**']}}});
await server.listen();server.printUrls();
