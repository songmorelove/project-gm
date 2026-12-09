import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const transpile=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'h',target:ts.ScriptTarget.ES2022}}).outputText;
const shapes={};new Function('exports',transpile(read('../application/tactic-shapes.ts')))(shapes);
const opponentBoard={};new Function('exports',transpile(read('../application/opponent-board.ts')))(opponentBoard);
const source=read('../app/tactical-board.tsx');
const flatten=node=>node&&typeof node==='object'?[node,...(node.children??[]).flat(Infinity).flatMap(flatten)]:[];
const text=node=>typeof node==='string'?node:(node?.children??[]).flat(Infinity).map(text).join('');

function fixture(temporary=true){
 const instances=new Map(),effects=[],dirty=[],confirmations=[],forbidden=[];
 let current=null,cursor=0,libraryCalls=0,accept=true,nextId=0;
 const forbid=label=>()=>{forbidden.push(label);throw Error('Forbidden temporary Board operation: '+label);};
 const storage=new Proxy({},{get:(_target,key)=>forbid('storage.'+String(key))(),set:(_target,key)=>forbid('storage write '+String(key))()});
 const browser={scrollY:0,addEventListener(){},removeEventListener(){},fetch:forbid('window.fetch'),localStorage:storage,sessionStorage:storage};
 const h=(tag,props,...children)=>({tag,props:props??{},children});
 const hooks={
  useState(initial){const slot=cursor++;if(!(slot in current))current[slot]={value:typeof initial==='function'?initial():initial};const cell=current[slot];return [cell.value,next=>{cell.value=typeof next==='function'?next(cell.value):next;}];},
  useRef(initial){const slot=cursor++;if(!(slot in current))current[slot]={current:initial};return current[slot];},
  useEffect(effect,deps){const slot=cursor++,prior=current[slot];if(prior&&deps.every((dep,index)=>Object.is(dep,prior.deps[index])))return;const cell={deps,cleanup:null};current[slot]=cell;effects.push(()=>{prior?.cleanup?.();cell.cleanup=effect();});},
 };
 const require=name=>{
  if(name==='./i18n')return {tr:(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t,teamTr:n=>n,personTr:n=>n,displayLocale:()=>'en-GB',useI18n:()=>({locale:'en',t:(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t,teamName:n=>n,personName:n=>n})};
  if(name==='react')return hooks;
  if(name==='@/application/tactic-shapes')return shapes;
  if(name==='@/application/opponent-board')return opponentBoard;
  if(name==='@/application/matchday-fixture-state.mjs')return {fixtureDateLabel:d=>d};
  if(name==='@/application/club-crests')return {crestSrc:()=>null};
  if(name==='@/application/coaching-documents')return {boardSchema:{parse:value=>value}};
  if(name==='./coaching-confirm')return {useCoachingConfirm:options=>({dialog:null,confirm:async message=>{confirmations.push({message,options});return accept;}})};
  if(name==='./coaching-library')return {useCoachingLibrary:()=>{libraryCalls++;return {blocked:false,loading:false,busy:false,dirty:false,error:'',fresh(){}};},CoachingLibraryControls:()=>h('div',{'aria-label':'board library'},'Plans','Save')};
  if(name==='lucide-react')return new Proxy({},{get:()=>()=>null});
  if(name.endsWith('.css'))return {};
  throw Error(name);
 };
 const exports={};
 new Function('require','exports','h','fetch','localStorage','sessionStorage','window','ResizeObserver','DOMPoint','crypto','React',transpile(source))(
  require,exports,h,forbid('fetch'),storage,storage,browser,class{observe(){}disconnect(){}},class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return {x:this.x,y:this.y};}},{randomUUID:()=>`local-object-${++nextId}`},{Fragment:'fragment'});
 const props={temporary,squad:[{id:'keeper',name:'Avery Keeper'},{id:'forward',name:'Blake Forward'}],places:{gk:'keeper'},formation:'4-3-3',name:'Practice',canLoadXI:true,visible:true,onDirtyChange:value=>dirty.push(value)};
 function expand(node,path='root'){
  if(!node||typeof node!=='object')return node;
  if(typeof node.tag==='function'){
   const key=path+'/'+node.tag.name,previous=current,previousCursor=cursor;
   current=instances.get(key)??[];instances.set(key,current);cursor=0;
   const result=node.tag({...node.props,children:node.children});current=previous;cursor=previousCursor;
   return expand(result,key);
  }
  if(node.props.ref){
   node.props.ref.current={getBoundingClientRect:()=>({top:100,width:1000,height:640}),getScreenCTM:()=>({inverse:()=>({})}),querySelectorAll:()=>[]};
  }
  return {...node,children:node.children.flat(Infinity).map((child,index)=>expand(child,path+'/'+index))};
 }
 const render=changes=>{Object.assign(props,changes);const tree=expand(h(exports.TacticalBoard,props));while(effects.length)effects.shift()();return tree;};
 return {render,dirty,confirmations,allow:value=>{accept=value;},libraryCalls:()=>libraryCalls,assertNoPersistence:()=>{assert.equal(libraryCalls,0);assert.deepEqual(forbidden,[]);}};
}
const labelled=(tree,label)=>flatten(tree).find(node=>node.props['aria-label']===label);
const button=(tree,label)=>flatten(tree).find(node=>node.tag==='button'&&text(node).includes(label));
const objects=tree=>flatten(tree).filter(node=>node.props['data-board-item']);
const xOf=node=>flatten(node).find(child=>child.tag==='circle').props.cx;
const pointer=(x,y)=>({button:0,clientX:x,clientY:y,pointerId:1,target:{closest:()=>null},currentTarget:{setPointerCapture(){}}});

test('temporary Board renders interactive tools without the library, files or persistence reads (image download only)',()=>{
 const q=fixture(),tree=q.render(),nodes=flatten(tree);
 assert.equal(objects(tree).length,1);
 assert.equal(labelled(tree,'Board name').props.disabled,false);
 for(const label of ['↖ Move','● Opponent','⚽ Ball','↗ Run','⇢ Pass','〰 Dribble','▧ Zone','T Text'])assert.equal(labelled(tree,label).props.disabled,false,label);
 assert.ok(button(tree,'Load current XI'));assert.ok(button(tree,'Full screen'));
 assert.equal(labelled(tree,'board library'),undefined);
 assert.ok(!nodes.some(node=>node.props.type==='file'||node.props.className==='tb-file'));
 assert.doesNotMatch(text(tree),/Download backup|Import board file|Export PNG|Plans/);
 // No picture or video export on the board (owner, 27 Oct).
 assert.equal(button(tree,'Save image'),undefined);assert.equal(button(tree,'Save video'),undefined);
 for(const label of ['● Our player','⚽ Ball','▲ Cone','〰 Dribble'])assert.ok(labelled(tree,label),label);
 assert.deepEqual(q.dirty,[false]);q.assertNoPersistence();
});

test('Board movement, dirty reporting and undo/redo survive hidden tab changes',()=>{
 const q=fixture();let tree=q.render(),player=objects(tree)[0];const initialX=xOf(player);
 player.props.onKeyDown({key:'ArrowRight',preventDefault(){}});tree=q.render();
 assert.equal(xOf(objects(tree)[0]),initialX+10);assert.equal(q.dirty.at(-1),true);
 tree=q.render({visible:false});assert.equal(tree.props.hidden,true);assert.equal(xOf(objects(tree)[0]),initialX+10);
 tree=q.render({visible:true});assert.equal(xOf(objects(tree)[0]),initialX+10);
 labelled(tree,'↶ Undo').props.onClick();tree=q.render();assert.equal(xOf(objects(tree)[0]),initialX);assert.equal(q.dirty.at(-1),false);
 labelled(tree,'↷ Redo').props.onClick();tree=q.render();assert.equal(xOf(objects(tree)[0]),initialX+10);assert.equal(q.dirty.at(-1),true);
 q.assertNoPersistence();
});

test('Line Up prop changes leave Board alone until explicit confirmed Load current XI; replacement is undoable',async()=>{
 const q=fixture();q.render();let tree=q.render({places:{st:'forward'}});
 assert.equal(objects(tree)[0].props['data-board-item'],'keeper');
 q.allow(false);await button(tree,'Load current XI').props.onClick();tree=q.render();
 assert.equal(objects(tree)[0].props['data-board-item'],'keeper');assert.equal(q.confirmations[0].options.temporary,true);
 q.allow(true);await button(tree,'Load current XI').props.onClick();tree=q.render();
 assert.equal(objects(tree)[0].props['data-board-item'],'forward');assert.equal(q.dirty.at(-1),true);
 labelled(tree,'↶ Undo').props.onClick();tree=q.render();assert.equal(objects(tree)[0].props['data-board-item'],'keeper');
 assert.equal(q.dirty.at(-1),false);q.assertNoPersistence();
});

test('drawing and placement remain available in temporary mode and participate in undo/redo',()=>{
 const q=fixture();let tree=q.render();labelled(tree,'⇢ Pass').props.onClick();tree=q.render();
 labelled(tree,'Interactive tactical pitch').props.onPointerDown(pointer(250,200));tree=q.render();
 labelled(tree,'Interactive tactical pitch').props.onPointerMove(pointer(450,350));tree=q.render();
 labelled(tree,'Interactive tactical pitch').props.onPointerUp();tree=q.render();
 const pass=labelled(tree,'pass: pass');assert.ok(pass);assert.ok(flatten(pass).some(node=>node.tag==='line'&&node.props.strokeDasharray==='10 8'));
 labelled(tree,'↶ Undo').props.onClick();tree=q.render();assert.equal(objects(tree).length,1);
 labelled(tree,'↷ Redo').props.onClick();tree=q.render();assert.equal(objects(tree).length,2);
 labelled(tree,'● Opponent').props.onClick();tree=q.render();labelled(tree,'Interactive tactical pitch').props.onPointerDown(pointer(500,400));tree=q.render();
 assert.equal(objects(tree).length,3);assert.ok(labelled(tree,'opponent: 1'));q.assertNoPersistence();
});

test('a fresh mount starts from the passed XI and historical mode retains its library and file controls',()=>{
 const fresh=fixture();assert.equal(objects(fresh.render()).length,1);fresh.assertNoPersistence();
 const legacy=fixture(false),tree=legacy.render();assert.equal(legacy.libraryCalls(),1);
 assert.ok(labelled(tree,'board library'));assert.ok(labelled(tree,'Open board file'));
 assert.match(text(tree),/Download backup/);assert.match(text(tree),/Export PNG/);
});

test('pitch-first tools: dribble draws a wavy arrow, a tap draws nothing, chips number themselves, colours apply',()=>{
 const q=fixture();let tree=q.render();const pitch=()=>labelled(tree,'Interactive tactical pitch');
 labelled(tree,'〰 Dribble').props.onClick();tree=q.render();
 pitch().props.onPointerDown(pointer(300,300));tree=q.render();pitch().props.onPointerUp();tree=q.render();
 assert.equal(objects(tree).length,1,'a tap with a line tool leaves no zero-length line');
 labelled(tree,'Yellow').props.onClick();tree=q.render();
 pitch().props.onPointerDown(pointer(300,300));tree=q.render();pitch().props.onPointerMove(pointer(520,360));tree=q.render();pitch().props.onPointerUp();tree=q.render();
 const dribble=labelled(tree,'dribble: dribble');assert.ok(dribble);
 const path=flatten(dribble).find(node=>node.tag==='path');assert.ok(path.props.d.split('L').length>20,'wavy path');assert.equal(path.props.stroke,'#ca8a04');
 assert.equal(path.props.markerEnd,'url(#tb-arrow-yellow)');
 labelled(tree,'● Our player').props.onClick();tree=q.render();
 pitch().props.onPointerDown(pointer(600,200));tree=q.render();pitch().props.onPointerDown(pointer(650,250));tree=q.render();
 const numbers=objects(tree).filter(node=>node.props['aria-label']==='player: player').map(node=>flatten(node).find(n=>n.tag==='text').children.flat(Infinity).join(''));
 assert.deepEqual(numbers,['1','2']);
 labelled(tree,'● Opponent').props.onClick();tree=q.render();pitch().props.onPointerDown(pointer(700,300));tree=q.render();pitch().props.onPointerDown(pointer(720,320));tree=q.render();
 assert.ok(labelled(tree,'opponent: 1'));assert.ok(labelled(tree,'opponent: 2'));
 labelled(tree,'▲ Cone').props.onClick();tree=q.render();pitch().props.onPointerDown(pointer(400,500));tree=q.render();assert.ok(labelled(tree,'cone: cone'));
 q.assertNoPersistence();
});

test('animation frames: a move in frame 2 leaves frame 1 alone, shows a trail, and undo removes the frame',()=>{
 const q=fixture();let tree=q.render();const start=xOf(objects(tree)[0]);
 assert.equal(labelled(tree,'Play').props.disabled,true,'one frame cannot play');
 labelled(tree,'Add frame').props.onClick();tree=q.render();
 assert.equal(labelled(tree,'Frame 2').props['aria-pressed'],true);
 objects(tree)[0].props.onKeyDown({key:'ArrowRight',preventDefault(){},stopPropagation(){}});tree=q.render();
 assert.equal(xOf(objects(tree)[0]),start+10,'moved in frame 2');
 assert.equal(flatten(tree).filter(n=>n.props.className==='tb-trail').length,1,'movement trail from frame 1');
 assert.equal(labelled(tree,'Play').props.disabled,false);
 labelled(tree,'Frame 1').props.onClick();tree=q.render();
 assert.equal(xOf(objects(tree)[0]),start,'frame 1 keeps the starting position');
 labelled(tree,'↶ Undo').props.onClick();tree=q.render();labelled(tree,'↶ Undo').props.onClick();tree=q.render();
 assert.equal(labelled(tree,'Frame 2'),undefined);q.assertNoPersistence();
});

test('Load opponent XI places their latest starters with numbers and names, replacing earlier opponents (undoable)',async()=>{
 const q=fixture();let tree=q.render();
 assert.equal(button(tree,'Load opponent XI'),undefined,'hidden without an opponent XI');
 const players=['GK','DF','DF','DF','DF','MF','MF','MF','FW','FW','FW'].map((position,i)=>({number:i+2,name:`Rival Player ${i+1}`,position,nameTh:null}));
 tree=q.render({opponentXI:{opponent:'RIVAL FC',date:'2026-10-11',home:'RIVAL FC',away:'X',homeScore:1,awayScore:4,players}});
 labelled(tree,'● Opponent').props.onClick();tree=q.render();labelled(tree,'Interactive tactical pitch').props.onPointerDown(pointer(700,300));tree=q.render();
 await button(tree,'Load opponent XI').props.onClick();tree=q.render();
 const opponents=objects(tree).filter(n=>n.props['aria-label'].startsWith('opponent:'));
 assert.equal(opponents.length,11);assert.ok(labelled(tree,'opponent: Rival Player 1'));
 assert.match(text(tree),/arranged by listed position/);assert.equal(q.confirmations.at(-1).options.temporary,true);
 labelled(tree,'↶ Undo').props.onClick();tree=q.render();
 assert.equal(objects(tree).filter(n=>n.props['aria-label'].startsWith('opponent:')).length,1);
 // Clear opponents (27 Oct): one press takes every opponent off; undo brings them back.
 button(tree,'Clear opponents').props.onClick();tree=q.render();
 assert.equal(objects(tree).filter(n=>n.props['aria-label'].startsWith('opponent:')).length,0);assert.equal(button(tree,'Clear opponents'),undefined);
 labelled(tree,'↶ Undo').props.onClick();tree=q.render();
 assert.equal(objects(tree).filter(n=>n.props['aria-label'].startsWith('opponent:')).length,1);q.assertNoPersistence();
});

test('v7 board: + and – put squad players on and off, the eraser removes, new shapes keep weight, opacity and line style',()=>{
 const q=fixture();let tree=q.render();const pitch=()=>labelled(tree,'Interactive tactical pitch');
 assert.equal(tree.props['data-board-version'],'v7-light');
 labelled(tree,'Put Blake Forward on the pitch').props.onClick();tree=q.render();
 assert.equal(objects(tree).filter(n=>n.props['aria-label'].startsWith('player:')).length,2,'+ adds the bench player');
 assert.ok(labelled(tree,'Take Blake Forward off the pitch'),'his row now offers –');
 labelled(tree,'Take Blake Forward off the pitch').props.onClick();tree=q.render();
 assert.equal(objects(tree).filter(n=>n.props['aria-label'].startsWith('player:')).length,1,'– takes him off');
 labelled(tree,'Line weight').props.onChange({target:{value:'8'}});labelled(tree,'Opacity').props.onChange({target:{value:'0.5'}});
 labelled(tree,'Line style').props.onChange({target:{value:'dashed'}});tree=q.render();
 labelled(tree,'○ Circle').props.onClick();tree=q.render();
 pitch().props.onPointerDown(pointer(500,320));tree=q.render();pitch().props.onPointerMove(pointer(560,320));tree=q.render();pitch().props.onPointerUp();tree=q.render();
 const ring=labelled(tree,'circle: circle');assert.ok(ring);assert.equal(ring.props.opacity,.5);
 const drawn=flatten(ring).filter(n=>n.tag==='circle'&&n.props.stroke!=='transparent')[0];
 assert.equal(drawn.props.r,60);assert.equal(drawn.props.strokeWidth,8);assert.equal(drawn.props.strokeDasharray,'20.8 16');
 labelled(tree,'／ Line').props.onClick();tree=q.render();
 pitch().props.onPointerDown(pointer(200,200));tree=q.render();pitch().props.onPointerMove(pointer(320,260));tree=q.render();pitch().props.onPointerUp();tree=q.render();
 const line=flatten(labelled(tree,'line: line')).filter(n=>n.tag==='line'&&n.props.stroke!=='transparent')[0];assert.equal(line.props.markerEnd,undefined,'a plain line has no arrowhead');
 labelled(tree,'⌫ Eraser').props.onClick();tree=q.render();
 const target=labelled(tree,'circle: circle');pitch().props.onPointerDown({...pointer(560,320),target:{closest:()=>({getAttribute:()=>target.props['data-board-item']})}});tree=q.render();
 assert.equal(labelled(tree,'circle: circle'),undefined,'the eraser removed the circle');
 q.assertNoPersistence();
});

test('v7 board: picking the next colour with a drawing tool leaves the line just drawn alone; with Move it recolours the selection',()=>{
 const q=fixture();let tree=q.render();const pitch=()=>labelled(tree,'Interactive tactical pitch');
 const stroke=()=>flatten(labelled(tree,'arrow: arrow')).filter(n=>n.tag==='line'&&n.props.stroke!=='transparent')[0].props.stroke;
 labelled(tree,'Red').props.onClick();labelled(tree,'↗ Run').props.onClick();tree=q.render();
 pitch().props.onPointerDown(pointer(200,200));tree=q.render();pitch().props.onPointerMove(pointer(360,260));tree=q.render();pitch().props.onPointerUp();tree=q.render();
 assert.equal(stroke(),'#dc2626');
 labelled(tree,'Blue').props.onClick();tree=q.render();
 assert.equal(stroke(),'#dc2626','the run keeps its red');
 labelled(tree,'↖ Move').props.onClick();tree=q.render();labelled(tree,'arrow: arrow').props.onFocus();tree=q.render();
 labelled(tree,'Green').props.onClick();tree=q.render();
 assert.equal(stroke(),'#15803d','a selected run takes the new colour');
});

test('v7 board: a loaded opponent XI keeps clear of our players, names included, on the computer and on a phone',async()=>{
 const q=fixture();let tree=q.render();const pitch=()=>labelled(tree,'Interactive tactical pitch');
 const players=['GK','DF','DF','DF','DF','MF','MF','MF','FW','FW','FW'].map((position,i)=>({number:i+2,name:`Rival Player ${i+1}`,position,nameTh:null}));
 tree=q.render({opponentXI:{opponent:'RIVAL FC',date:'2026-10-11',home:'RIVAL FC',away:'X',homeScore:1,awayScore:4,players}});
 // our player exactly where their second defender is listed (x 800, y 640*2/5 = 256), and another just in front of the third
 labelled(tree,'● Our player').props.onClick();tree=q.render();pitch().props.onPointerDown(pointer(800,256));tree=q.render();
 labelled(tree,'● Our player').props.onClick();tree=q.render();pitch().props.onPointerDown(pointer(760,384));tree=q.render();
 await button(tree,'Load opponent XI').props.onClick();tree=q.render();
 const piece=n=>{const c=flatten(n).find(x=>x.tag==='circle');const name=flatten(n).find(x=>x.props?.className==='tb-label');return {x:c.props.cx,y:c.props.cy,label:name?text(name):''};};
 const ours=objects(tree).filter(n=>n.props['aria-label'].startsWith('player:')).map(piece);
 const theirs=objects(tree).filter(n=>n.props['aria-label'].startsWith('opponent:')).map(piece);
 assert.equal(theirs.length,11);assert.equal(ours.length,3);
 for(const t of theirs)for(const o of ours)assert.ok(!opponentBoard.overlaps(t,o),`${t.label} at ${t.x},${t.y} touches ours at ${o.x},${o.y}`);
 const moved=piece(labelled(tree,'opponent: Rival Player 3'));assert.notDeepEqual([moved.x,moved.y],[800,256],'the clashing defender moved');
});

test('v7 board: our XI starts in our own half, the mirror of how the opponent XI is laid out',async()=>{
 const q=fixture();let tree=q.render();
 const players=['GK','DF','DF','DF','DF','MF','MF','MF','FW','FW','FW'].map((position,i)=>({number:i+2,name:`Rival Player ${i+1}`,position,nameTh:null}));
 tree=q.render({opponentXI:{opponent:'RIVAL FC',date:'2026-10-11',home:'RIVAL FC',away:'X',homeScore:1,awayScore:4,players}});
 await button(tree,'Load opponent XI').props.onClick();tree=q.render();
 const xs=kind=>objects(tree).filter(n=>n.props['aria-label'].startsWith(kind+':')).map(n=>flatten(n).find(x=>x.tag==='circle').props.cx);
 const ours=xs('player'),theirs=xs('opponent');
 assert.ok(ours.length>0&&ours.every(x=>x<=470),`ours ${ours}`);
 assert.ok(theirs.every(x=>x>=530),`theirs ${theirs}`);
 assert.equal(Math.min(...ours),1000-Math.max(...theirs),'our keeper mirrors theirs');
});

test('two modes (22 Nov 2026): Training shows our team only with drill equipment and bibs; Match brings the opponents back',async()=>{
 const q=fixture();let tree=q.render();const pitch=()=>labelled(tree,'Interactive tactical pitch');
 labelled(tree,'● Opponent').props.onClick();tree=q.render();pitch().props.onPointerDown(pointer(800,300));tree=q.render();
 assert.ok(labelled(tree,'opponent: 1'));assert.ok(flatten(tree).some(n=>n.tag==='aside'&&n.props['aria-label']==='Opponent'));
 const mode=label=>flatten(tree).find(n=>n.tag==='button'&&text(n).includes(label)&&'aria-pressed' in n.props);
 assert.equal(mode('Match board').props['aria-pressed'],true,'a board starts in match mode');
 mode('Training board').props.onClick();tree=q.render();
 assert.equal(tree.props['data-mode'],'training');assert.equal(mode('Training board').props['aria-pressed'],true);
 assert.equal(labelled(tree,'opponent: 1'),undefined,'opponents step aside in training');
 assert.ok(!flatten(tree).some(n=>n.tag==='aside'&&n.props['aria-label']==='Opponent'),'no opponent panel');
 // Equipment: a marker by click, a mini goal by dragging.
 labelled(tree,'◍ Marker').props.onClick();tree=q.render();pitch().props.onPointerDown(pointer(300,300));tree=q.render();
 assert.ok(labelled(tree,'disc: disc'));
 labelled(tree,'⊓ Mini goal').props.onClick();tree=q.render();
 pitch().props.onPointerDown(pointer(900,280));tree=q.render();pitch().props.onPointerMove(pointer(900,360));tree=q.render();pitch().props.onPointerUp();tree=q.render();
 assert.ok(labelled(tree,'goal: goal'),'a mini goal is drawn between the two points');
 // Bibs: pick yellow, tap our player; tap again takes it off.
 const player=objects(tree).find(n=>n.props['aria-label'].startsWith('player:'));const id=player.props['data-board-item'];
 const tap=()=>{pitch().props.onPointerDown({...pointer(100,100),target:{closest:()=>({getAttribute:()=>id})}});tree=q.render();};
 labelled(tree,'Yellow bib').props.onClick();tree=q.render();tap();
 const fill=()=>flatten(objects(tree).find(n=>n.props['data-board-item']===id)).find(n=>n.tag==='circle'&&n.props.stroke!=='transparent'&&n.props.fill!=='transparent').props.fill;
 assert.equal(fill(),'#facc15','the player wears the yellow bib');
 tap();assert.equal(fill(),'#c8102e','tapping again takes it off');
 // The pitch can drop its markings.
 labelled(tree,'Pitch view').props.onChange({target:{value:'plain'}});tree=q.render();
 assert.equal(labelled(tree,'Pitch view').props.value,'plain');
 // New drill clears the pitch (undoable); Match brings the opponent back.
 q.allow(true);await button(tree,'New drill').props.onClick();tree=q.render();
 assert.equal(objects(tree).length,0,'a clean pitch for the next drill');
 labelled(tree,'↶ Undo').props.onClick();tree=q.render();assert.ok(labelled(tree,'disc: disc'),'undo brings the drill back');
 mode('Match board').props.onClick();tree=q.render();
 assert.ok(labelled(tree,'opponent: 1'),'match mode shows the opponents again');assert.equal(tree.props['data-mode'],'match');
 q.assertNoPersistence();
});

// Phones (9 Dec 2026, phase 4): the line settings fold under one button and one team list shows at a time; the
// switch is left out in training (our team only). CSS shows these only at phone width.
test('phone Board: line settings toggle and the one-team-at-a-time switch',()=>{
 const q=fixture();let tree=q.render();
 const section=t=>flatten(t).find(node=>node.tag==='section'&&String(node.props.className).includes('gm-tactical-board'));
 const lineSet=t=>flatten(t).find(node=>node.props.id==='tb-line-set');
 assert.equal(section(tree).props['data-side'],'ours');
 assert.equal(lineSet(tree).props['data-open'],undefined);
 for(const label of ['Line weight','Opacity','Line style'])assert.ok(flatten(lineSet(tree)).some(node=>node.props['aria-label']===label),label);
 const toggle=labelled(tree,'Line settings');assert.equal(toggle.props['aria-expanded'],false);
 toggle.props.onClick();tree=q.render();
 assert.equal(lineSet(tree).props['data-open'],true);assert.equal(labelled(tree,'Line settings').props['aria-expanded'],true);
 const sides=labelled(tree,'Team list');assert.ok(sides);
 const [ours,theirs]=flatten(sides).filter(node=>node.tag==='button');
 assert.equal(ours.props['aria-pressed'],true);assert.equal(theirs.props['aria-pressed'],false);
 theirs.props.onClick();tree=q.render();
 assert.equal(section(tree).props['data-side'],'opp');
 button(tree,'Training board').props.onClick();tree=q.render();
 assert.equal(labelled(tree,'Team list'),undefined);assert.equal(section(tree).props['data-side'],'ours');
 q.assertNoPersistence();
});
