import assert from 'node:assert/strict';
import test,{after} from 'node:test';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const vite=await createServer({configFile:false,appType:'custom',root,resolve:{alias:{'@':root}},server:{hmr:false,middlewareMode:true}});
after(()=>vite.close());
const {plannerSchema,boardSchema,plannerLineUp,documentCommand}=await vite.ssrLoadModule('/application/coaching-documents.ts');
const plan=()=>({name:'QC plan',formation:'4-3-3',slots:{gk:['PLY_000001','PLY_000002'],lcb:['PLY_000005'],rcb:['PLY_000005']}});
test('planner preserves ordered choices and allows cover in multiple positions',()=>{assert.deepEqual(plannerSchema.parse(plan()),plan());});
test('planner rejects invalid formations, positions, duplicates and player IDs',()=>{
 for(const p of [{...plan(),formation:'9-0-1'},{...plan(),slots:{invalid:[]}},{...plan(),slots:{gk:['PLY_000001','PLY_000001']}},{...plan(),slots:{gk:['outsider']}}])assert.throws(()=>plannerSchema.parse(p));
});
test('copy first choices leaves repeated starters empty and does not mutate depth plan',()=>{const p=plan(),before=structuredClone(p);const copy=plannerLineUp(p);assert.deepEqual(copy.xi,['PLY_000001','PLY_000005']);assert.equal(copy.places.rcb,null);assert.deepEqual(copy.duplicates,['rcb']);assert.deepEqual(p,before);});
test('board round-trip preserves players, lines, annotations, half view and provenance',()=>{
 const b={name:'Early cross',half:true,source:{id:'TAC_example',name:'Line Up',revision:2},items:[{id:'p1',kind:'player',x:300,y:240,label:'CB'},{id:'a1',kind:'pass',x:650,y:40,x2:950,y2:500,label:'Far post'},{id:'t1',kind:'text',x:500,y:320,label:'CAM draws marker'}]};assert.deepEqual(boardSchema.parse(JSON.parse(JSON.stringify(b))),b);
});
test('reject corrupt imports rather than partially restoring them',()=>{
 const base={id:'x',kind:'arrow',x:1,y:1,label:''};
 for(const items of [[{...base,x:Infinity}],[{...base,y:-1}],[{...base,x2:1001,y2:1}],[{...base,x2:2}],[base,base],Array.from({length:201},(_,i)=>({...base,id:String(i)}))])assert.throws(()=>boardSchema.parse({name:'QC',items}));
 assert.throws(()=>boardSchema.parse({name:'',items:[]}));
});
test('commands require stable UUID and explicit nonnegative revision',()=>{const c={id:'00000000-0000-4000-8000-000000000001',kind:'planner',expectedRevision:0,payload:plan()};assert.deepEqual(documentCommand.parse(c),c);assert.throws(()=>documentCommand.parse({...c,expectedRevision:-1}));assert.throws(()=>documentCommand.parse({...c,id:'unsafe'}));});
test('training boards (22 Nov 2026): mode, plain view, drill equipment and bibs round-trip; unknown ones are refused',()=>{
 const b={name:'Rondo 4v2',mode:'training',plain:true,items:[{id:'p1',kind:'player',x:300,y:240,label:'A',bib:'yellow'},{id:'c1',kind:'coach',x:100,y:100,label:'Coach'},
  {id:'d1',kind:'disc',x:200,y:200,label:''},{id:'po',kind:'pole',x:220,y:200,label:''},{id:'m1',kind:'mannequin',x:240,y:200,label:''},
  {id:'g1',kind:'goal',x:900,y:280,x2:900,y2:360,label:''},{id:'l1',kind:'ladder',x:300,y:500,x2:450,y2:500,label:''}]};
 assert.deepEqual(boardSchema.parse(JSON.parse(JSON.stringify(b))),b);
 assert.throws(()=>boardSchema.parse({...b,mode:'scrimmage'}));
 assert.throws(()=>boardSchema.parse({...b,items:[{...b.items[0],bib:'pink'}]}));
 assert.throws(()=>boardSchema.parse({...b,items:[{id:'x',kind:'trampoline',x:1,y:1,label:''}]}));
});
