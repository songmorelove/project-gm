import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

function fixture(){
 const calls=[],exports={};
 const source=readFileSync(new URL('../worker/index.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const require=name=>{
  if(name==='vinext/server/app-router-entry')return {fetch:async(...args)=>{calls.push(args);return new Response('app');}};
  if(name==='vinext/server/image-optimization')return {DEFAULT_DEVICE_SIZES:[640],DEFAULT_IMAGE_SIZES:[32],handleImageOptimization:async(request,adapters,widths)=>{calls.push({request,adapters,widths});return adapters.fetchAsset('/logo.png');}};
  throw Error('Unexpected runtime dependency: '+name);
 };
 new Function('require','exports',code)(require,exports);
 return {worker:exports.default,calls};
}
test('worker delegates normal requests with the unchanged environment and context',async()=>{
 const {worker,calls}=fixture(),request=new Request('https://example.test/squad'),env={},ctx={};
 assert.equal(await (await worker.fetch(request,env,ctx)).text(),'app');
 assert.deepEqual(calls,[[request,env,ctx]]);
});
test('image asset adapter accepts both synchronous and asynchronous framework fetchers',async()=>{
 for(const asynchronous of [false,true]){
  const {worker,calls}=fixture(),requests=[];
  const env={ASSETS:{fetch:request=>{requests.push(request);const response=new Response('asset');return asynchronous?Promise.resolve(response):response;}}};
  const response=await worker.fetch(new Request('https://example.test/_vinext/image'),env,{});
  assert.equal(await response.text(),'asset');assert.equal(requests[0].url,'https://example.test/logo.png');
  assert.deepEqual(calls[0].widths,[640,32]);
 }
});
test('generated D1 types are isolated from browser globals and env keeps DB optional',()=>{
 const types=readFileSync(new URL('../worker/d1.generated.d.ts',import.meta.url),'utf8');
 assert.match(types,/export type \{D1Meta/);
 assert.doesNotMatch(types,/interface (Response|Element)|namespace Cloudflare/);
 const bindings=readFileSync(new URL('../worker/bindings.d.ts',import.meta.url),'utf8');
 assert.match(bindings,/DB\?:/);
});
