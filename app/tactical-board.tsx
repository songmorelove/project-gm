"use client";
import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react';
import type {FormationName,SquadPlayer} from '@/application/contracts';
import {formations} from '@/application/tactic-shapes';
import {useCoachingLibrary,CoachingLibraryControls} from './coaching-library';
import {boardSchema,type CoachingBoard} from '@/application/coaching-documents';
import {useCoachingConfirm} from './coaching-confirm';
import {Undo2,Redo2,Trash2,Copy,Maximize2,FolderOpen,RefreshCw,Play,Pause,Plus,Minus,Repeat,Eraser,Search,ChevronLeft,ChevronRight} from 'lucide-react';
import {crestSrc} from '@/application/club-crests';
import {tr,teamTr,personTr} from './i18n';
import {clearSpot,opponentPlacement,overlaps,type BoardPiece,type OpponentXI} from '@/application/opponent-board';
import {fixtureDateLabel} from '@/application/matchday-fixture-state.mjs';
import {Users,Swords,Dumbbell,Sparkles,SlidersHorizontal} from 'lucide-react';

/*
 * Tactical Board v7 (owner, 18 Nov 2026, from a board he liked: "ผมชอบอันนี้ ออกแบบของเราให้ที"): a light pitch with one
 * long toolbar above it (lines, arrows, curves, dribbles, shapes, areas, text, ball, cone, eraser; colour, weight,
 * opacity and line style), our team in a panel on the left and the opponent on the right (each player in or out with
 * +/–), and a bar below for the pitch view, names / shirt numbers and the moves (frames). Board edits never change
 * Line Up. Earlier: v6 (27 Oct, WingZab chose design A) had a dark green pitch, a tool rail and one tabbed panel.
 * Two modes (owner, 22 Nov 2026: "ขอเพิ่ม 2 โหมด — โหมดแค่ทีมเรา ไว้โค้ชอาจไว้ทำแบบฝึกซ้อม และก็โหมดนี้"): Match (this board,
 * both teams) and Training (our team only): the opponent panel and opponents step aside (kept, not deleted), drill
 * equipment joins the toolbar (flat markers, poles, mannequins, mini goals, agility ladders, the coach), players can wear
 * training bibs to split into groups, and the pitch can be shown without markings. The mode is saved with the board.
 */
type Kind='player'|'opponent'|'ball'|'cone'|'arrow'|'pass'|'dribble'|'zone'|'text'|'line'|'curve'|'circle'|'rect'|'ellipse'|'coach'|'disc'|'pole'|'mannequin'|'goal'|'ladder';
type Bib='yellow'|'orange'|'green'|'blue'|'white'|'black';
// 'white' is the colour boards saved before v7 used for lines on the green pitch; on the light pitch it draws as ink.
type Colour='black'|'red'|'blue'|'yellow'|'green'|'white';
type Dash='solid'|'dashed'|'dotted';
type Item={id:string;kind:Kind;x:number;y:number;x2?:number;y2?:number;label:string;number?:number;color?:Colour;w?:number;o?:number;dash?:Dash;bib?:Bib};
type Board=CoachingBoard;
type Tool='select'|'home'|'opponent'|'ball'|'cone'|'arrow'|'pass'|'dribble'|'zone'|'text'|'line'|'curve'|'circle'|'rect'|'ellipse'|'eraser'|'coach'|'disc'|'pole'|'mannequin'|'goal'|'ladder'|'bib';
type Place='home'|'opponent'|'ball'|'cone'|'coach'|'disc'|'pole'|'mannequin';
type DrawTool=Exclude<Tool,Place|'select'|'eraser'|'text'|'bib'>;
const PLACES:Place[]=['home','opponent','ball','cone','coach','disc','pole','mannequin'];
// aria-labels keep their symbols (stable names for tests and screen readers); visible text is translated.
const tools:[Exclude<Tool,Place>,string,string,string][]=[['select','↖ Move','Move','V'],['line','／ Line','Straight line','L'],['arrow','↗ Run','Run','R'],['pass','⇢ Pass','Pass','P'],['curve','⤴ Curve','Curve','U'],['dribble','〰 Dribble','Dribble','D'],['circle','○ Circle','Circle','O'],['rect','□ Box','Box','X'],['zone','▧ Zone','Zone','Z'],['ellipse','⬭ Area','Area','A'],['text','T Text','Text','T']];
/** The toolbar's own small pictures, drawn like the lines they make. */
function ToolIcon({tool}:{tool:Tool}){
 const p={width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round' as const,strokeLinejoin:'round' as const,'aria-hidden':true};
 switch(tool){
  case 'select':return <svg {...p}><path d="M5 3l14 8-6 1.5L10 19z" fill="currentColor"/></svg>;
  case 'line':return <svg {...p}><path d="M5 19L19 5"/></svg>;
  case 'arrow':return <svg {...p}><path d="M4 12h15M14 7l5 5-5 5"/></svg>;
  case 'pass':return <svg {...p}><path d="M4 12h2.5M9 12h2.5M14 12h5M15 8l4 4-4 4"/></svg>;
  case 'curve':return <svg {...p}><path d="M4 18C6 8 13 6 19 9"/><path d="M15 6l4 3-3 4"/></svg>;
  case 'dribble':return <svg {...p}><path d="M3 12c2-4 4-4 6 0s4 4 6 0 3-3 5-1"/></svg>;
  case 'circle':return <svg {...p}><circle cx="12" cy="12" r="7.5"/></svg>;
  case 'rect':return <svg {...p}><rect x="4.5" y="6" width="15" height="12" rx="1"/></svg>;
  case 'zone':return <svg {...p}><rect x="4.5" y="6" width="15" height="12" rx="1" fill="currentColor" fillOpacity=".25"/><path d="M8 18l7-12M12 18l7-12M4.5 14l5-8" strokeWidth="1.4"/></svg>;
  case 'ellipse':return <svg {...p}><ellipse cx="12" cy="12" rx="8.5" ry="6" fill="currentColor" fillOpacity=".3"/></svg>;
  case 'text':return <svg {...p}><path d="M6 6h12M12 6v13"/></svg>;
  case 'eraser':return <svg {...p}><path d="M7 20h11M5.5 14.5l7-7a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L12 18H8.5z"/><path d="M9 11l5 5"/></svg>;
  case 'goal':return <svg {...p}><path d="M4 17V8h16v9"/><path d="M4 8l3 4h10l3-4M7 12v5M12 12v5M17 12v5" strokeWidth="1.3"/></svg>;
  case 'ladder':return <svg {...p}><path d="M8 3v18M16 3v18M8 7h8M8 11h8M8 15h8M8 19h8" strokeWidth="1.7"/></svg>;
  default:return null;
 }
}
const COLOURS:Record<Colour,string>={black:'#1f2937',red:'#dc2626',blue:'#2563eb',yellow:'#ca8a04',green:'#15803d',white:'#1f2937'};
const PICK:Colour[]=['black','red','blue','yellow','green'];
const colourNames:Record<Colour,string>={black:'Black',red:'Red',blue:'Blue',yellow:'Yellow',green:'Green',white:'Black'};
const LINES:Kind[]=['arrow','pass','dribble','line','curve'];
const AREAS:Kind[]=['zone','ellipse'];
const EQUIPMENT_LINES:Kind[]=['goal','ladder'];
const DRAWN:Kind[]=[...LINES,'circle','rect',...AREAS,...EQUIPMENT_LINES];
/** Pieces that move between animation frames; lines, zones and notes stay as drawn. */
const MOVABLE:Kind[]=['player','opponent','ball','cone','coach'];
/** Training bibs: the shirt colour and the number colour on it. */
const BIBS:Record<Bib,{fill:string;text:string;name:string}>={yellow:{fill:'#facc15',text:'#1f2937',name:'Yellow bib'},orange:{fill:'#f97316',text:'#fff',name:'Orange bib'},green:{fill:'#16a34a',text:'#fff',name:'Green bib'},blue:{fill:'#2563eb',text:'#fff',name:'Blue bib'},white:{fill:'#ffffff',text:'#1f2937',name:'White bib'},black:{fill:'#1f2937',text:'#fff',name:'Black bib'}};
const BIB_ORDER:Bib[]=['yellow','orange','green','blue','white','black'];
/** A training board opened from a link (/tactics?view=board&mode=training). */
const linkMode=()=>{try{return typeof window!=='undefined'&&new URLSearchParams(window.location?.search??'').get('mode')==='training'?'training' as const:undefined;}catch{return undefined;}};
/** Mini goal: the mouth between the two ends, the net behind it (to the left of the direction drawn). */
function goalShape(x1:number,y1:number,x2:number,y2:number){const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,nx=dy/len*16,ny=-dx/len*16;
 return {net:`M${x1} ${y1}L${x1+nx} ${y1+ny}L${x2+nx} ${y2+ny}L${x2} ${y2}`,mouth:`M${x1} ${y1}L${x2} ${y2}`,mesh:Array.from({length:Math.max(1,Math.floor(len/12))},(_,k)=>{const t=(k+1)/(Math.floor(len/12)+1),px=x1+dx*t,py=y1+dy*t;return `M${px.toFixed(1)} ${py.toFixed(1)}l${nx.toFixed(1)} ${ny.toFixed(1)}`;}).join('')};}
/** Agility ladder along the line drawn: two rails and a rung every 18 units. */
function ladderShape(x1:number,y1:number,x2:number,y2:number){const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,nx=-dy/len*13,ny=dx/len*13;
 const rails=`M${x1+nx} ${y1+ny}L${x2+nx} ${y2+ny}M${x1-nx} ${y1-ny}L${x2-nx} ${y2-ny}`;const n=Math.max(1,Math.floor(len/18));
 return {rails,rungs:Array.from({length:n+1},(_,k)=>{const t=k/n,px=x1+dx*t,py=y1+dy*t;return `M${(px+nx).toFixed(1)} ${(py+ny).toFixed(1)}L${(px-nx).toFixed(1)} ${(py-ny).toFixed(1)}`;}).join('')};}
type Frame=Record<string,[number,number]>;
const WEIGHTS=[2,3,4,6,8],OPACITIES=[1,.75,.5,.25];
/** Where "+" puts a player who is not on the pitch yet: the first free spot of a plain 4-3-3, ours left, theirs right. */
const HOME_SPOTS:[number,number][]=[[70,320],[210,110],[190,250],[190,390],[210,530],[340,180],[320,320],[340,460],[450,130],[440,320],[450,510]];
const AWAY_SPOTS=HOME_SPOTS.map(([x,y])=>[1000-x,y] as [number,number]);
/** Our XI starts in our own half, the mirror of how the opponent's XI is laid out (owner 18 Nov 2026: "อีกทีมเป็น full
    สนาม แต่อีกทีมเป็น half" — ours spread over the whole pitch while theirs stood in their half, so our forwards landed
    among their defenders). Line Up depth y (90 = keeper, about 15 = striker) maps to x 70–440, as theirs runs 930–560. */
const ownHalfX=(y:number)=>Math.round(Math.max(40,Math.min(470,70+(90-y)*370/75)));
type OpponentPlayer={number:number;name:string;nameTh:string|null;position:string|null};
const ease=(u:number)=>u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;
const HOME='#c8102e',AWAY='#1d4ed8';
const clamp=(n:number,max:number)=>Math.max(25,Math.min(max-25,n));
const firstFree=(used:number[])=>{let n=1;while(used.includes(n))n++;return n;};
const shortName=(name:string)=>{const w=name.trim().split(/\s+/);const s=w[0]&&w[0].length>2?w[0]:w.slice(0,2).join(' ');return s.length>13?s.slice(0,12)+'…':s;};
/** A wavy dribble path that ends straight so the arrowhead lines up. */
function wave(x1:number,y1:number,x2:number,y2:number){
 const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);if(len<30)return `M${x1} ${y1}L${x2} ${y2}`;
 const ux=dx/len,uy=dy/len,nx=-uy,ny=ux,body=len-22,waves=Math.max(2,Math.round(body/34));let d=`M${x1} ${y1}`;
 for(let s=4;s<=body;s+=4){const a=Math.sin(s/body*waves*Math.PI*2)*7;d+=`L${(x1+ux*s+nx*a).toFixed(1)} ${(y1+uy*s+ny*a).toFixed(1)}`;}
 return d+`L${x2} ${y2}`;
}

type TacticalBoardProps={teamName?:string|null;opponentSquad?:readonly OpponentPlayer[]|null;opponentXI?:OpponentXI|null;squad:readonly SquadPlayer[];places:Record<string,string|null>;positions?:Record<string,{x:number;y:number}>;formation:FormationName;name:string;canLoadXI:boolean;visible:boolean;source?:CoachingBoard['source'];temporary?:boolean;onDirtyChange?:(dirty:boolean)=>void;opponentOptions?:readonly {name:string;league:boolean}[];nextOpponent?:string|null;opponentChoice?:string|null;onOpponentChange?:(name:string)=>void};
function useBoardState({squad,places,positions,formation,name,source=null}:TacticalBoardProps){
 const seed=():Board=>({name:(name+' · Board').slice(0,120),source,...(linkMode()?{mode:'training' as const}:{}),items:formations[formation].map(slot=>({...slot,...positions?.[slot.id]})).flatMap(slot=>{const player=squad.find(p=>p.id===places[slot.id]);const n=player?.shirtNumber;return player?[{id:player.id,kind:'player' as const,x:ownHalfX(slot.y),y:slot.x*6.4,label:player.name,...(typeof n==='number'&&n>=0&&n<=99?{number:n}:{})}]:[]})});
 const [board,setBoard]=useState<Board>(seed),[past,setPast]=useState<Board[]>([]),[future,setFuture]=useState<Board[]>([]),[tool,setTool]=useState<Tool>('select'),[selected,setSelected]=useState<string|null>(null),[half,setHalf]=useState(false),[colour,setColour]=useState<Colour>('black'),[message,setMessage]=useState(''),[frame,setFrame]=useState(0);
 const [initial]=useState(()=>JSON.stringify({...board,half}));
 return {seed,board,setBoard,past,setPast,future,setFuture,tool,setTool,selected,setSelected,half,setHalf,colour,setColour,message,setMessage,frame,setFrame,initial};
}
/** A classic football (white panels, black centre pentagon and five edge patches), drawn at any size. */
function Football({cx,cy,r}:{cx:number;cy:number;r:number}){
 const pt=(deg:number,d:number)=>`${(cx+Math.cos(deg*Math.PI/180)*d).toFixed(2)} ${(cy+Math.sin(deg*Math.PI/180)*d).toFixed(2)}`;
 const ks=[0,1,2,3,4],a=(k:number,off=0)=>-90+k*72+off;
 const centre='M'+ks.map(k=>pt(a(k),r*.4)).join('L')+'Z';
 const patches=ks.map(k=>'M'+[pt(a(k,36-15),r*.8),pt(a(k,36),r*.68),pt(a(k,36+15),r*.8),pt(a(k,36+11),r*.97),pt(a(k,36-11),r*.97)].join('L')+'Z').join('');
 const seams=ks.map(k=>'M'+pt(a(k),r*.4)+'L'+pt(a(k,0),r*.62)+'M'+pt(a(k,36),r*.68)+'L'+pt(a(k,36),r*.5)).join('');
 return <g aria-hidden="true"><circle cx={cx} cy={cy} r={r} fill="#fff" stroke="#1b2b23" strokeWidth={Math.max(1.2,r*.12)}/><path d={seams} stroke="#1b2b23" strokeWidth={Math.max(.8,r*.07)} fill="none"/><path d={centre+patches} fill="#1b2b23"/></g>;
}
export function TacticalBoard(props:TacticalBoardProps){
 return props.temporary?<TemporaryTacticalBoard {...props}/>:<PersistentTacticalBoard {...props}/>;
}
function TemporaryTacticalBoard(props:TacticalBoardProps){
 const state=useBoardState(props);
 return <TacticalBoardEditor {...props} state={state}/>;
}
function PersistentTacticalBoard(props:TacticalBoardProps){
 const state=useBoardState(props);
 const library=useCoachingLibrary<Board>('board',{...state.board,half:state.half},p=>{state.setBoard(p);state.setHalf(p.half??false);state.setPast([]);state.setFuture([]);state.setSelected(null);state.setMessage('');state.setFrame(0);});
 return <TacticalBoardEditor {...props} state={state} library={library}/>;
}
function TacticalBoardEditor({teamName=null,opponentSquad=null,canLoadXI,visible,temporary=false,onDirtyChange,state,library,opponentXI,squad,opponentOptions,nextOpponent:nextMatchOpponent=null,opponentChoice=null,onOpponentChange}:TacticalBoardProps&{state:ReturnType<typeof useBoardState>;library?:ReturnType<typeof useCoachingLibrary<Board>>}){
 const {seed,board,setBoard,past,setPast,future,setFuture,tool,setTool,selected,setSelected,half,setHalf,colour,setColour,message,setMessage,frame:rawFrame,setFrame,initial}=state;
 const frames=(board.frames??[]) as Frame[],frameCount=frames.length+1,frame=Math.min(rawFrame,frames.length);
 const [playT,setPlayT]=useState<number|null>(null),[loop,setLoop]=useState(false),[speed,setSpeed]=useState(1),[recording,setRecording]=useState(false);
 const play=useRef<{raf:number;start:number;recorder?:MediaRecorder;canvas?:HTMLCanvasElement;chunks?:Blob[];drawing?:boolean}|null>(null);
 // Board access is governed by its own authorized library response, not a Line Up read failure.
 const disabled=library?.blocked??false;
 const confirmation=useCoachingConfirm({temporary});
 // v7 style and view settings (not saved with the board).
 const [weight,setWeight]=useState(4),[opacity,setOpacity]=useState(1),[dash,setDash]=useState<Dash|'auto'>('auto'),[showNames,setShowNames]=useState(true),[showNumbers,setShowNumbers]=useState(true),[oursQuery,setOursQuery]=useState(''),[oppQuery,setOppQuery]=useState(''),[bib,setBib]=useState<Bib>('yellow');
 const dirty=library?.dirty??JSON.stringify({...board,half})!==initial;
 useEffect(()=>{onDirtyChange?.(dirty);},[dirty,onDirtyChange]);
 const svg=useRef<SVGSVGElement>(null),root=useRef<HTMLElement>(null),drag=useRef<{before:Board;id:string;start:{x:number;y:number};drawing:boolean;endpoint?:'start'|'end'}|null>(null);
 const dockDrag=useRef<{kind:Place;player?:string;x:number;y:number;moved:boolean;suppressClick:boolean}|null>(null);
 const [ghost,setGhost]=useState<{kind:Place;player?:string;x:number;y:number}|null>(null);
 const height=640,width=half?500:1000;
 const [portrait,setPortrait]=useState(false),[top,setTop]=useState(100),[svgPx,setSvgPx]=useState(0);
 // Phones (9 Dec 2026, phase 4 of the mobile pass): the line settings fold under one button, one team list at a time,
 // and the hints speak of taps when the screen is touched rather than clicked.
 const [lineSet,setLineSet]=useState(false),[phoneSide,setPhoneSide]=useState<'ours'|'opp'>('ours'),[touch,setTouch]=useState(false);
 useEffect(()=>{if(typeof window.matchMedia!=='function')return;const m=window.matchMedia('(pointer: coarse)');const u=()=>setTouch(m.matches);u();m.addEventListener?.('change',u);return()=>m.removeEventListener?.('change',u);},[]);
 const stage=useRef<HTMLDivElement>(null),edit=useRef<HTMLInputElement>(null);
 const current=board.items.find(i=>i.id===selected) as Item|undefined;
 // Training mode (22 Nov 2026): our team only; opponents step aside (kept for match mode, never deleted).
 const training=board.mode==='training',plain=!!board.plain;
 useEffect(()=>{if(!visible)return;const update=()=>{if(root.current)setTop(Math.max(0,root.current.getBoundingClientRect().top+window.scrollY));
  // v7: the svg fills the pitch box between the team panels and keeps its shape (viewBox, meet).
  const box=svg.current??stage.current;if(box){const r=box.getBoundingClientRect();setSvgPx(Math.round(r.width));setPortrait(half||(typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 760px)').matches)||r.height>r.width*1.15);}};update();const observer=new ResizeObserver(update);if(stage.current)observer.observe(stage.current);window.addEventListener('resize',update);return()=>{observer.disconnect();window.removeEventListener('resize',update);};},[visible,half]);

 const displayWidth=portrait?height:width,displayHeight=portrait?width:height;
 /** Pieces grow when the pitch is drawn small (a phone): numbers and names stay readable and players easy to tap. */
 const k=svgPx>0&&svgPx<520?1.4:1;
 const items=board.items as Item[];
 /** Where a piece stands in frame k: the last frame up to k that moved it, else its base position. */
 const at=(i:Item,k:number,list:Frame[]=frames):Item=>{if(!MOVABLE.includes(i.kind)||k<=0)return i;let x=i.x,y=i.y;for(let f=0;f<k&&f<list.length;f++){const p=list[f][i.id];if(p){x=p[0];y=p[1];}}return {...i,x,y};};
 const posAt=(i:Item,t:number)=>{const s=Math.min(Math.floor(t),frameCount-1),u=ease(Math.min(1,t-s)),a=at(i,s),b=at(i,Math.min(s+1,frameCount-1));return {...i,x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};};
 const shown=items.map(i=>playT!==null&&MOVABLE.includes(i.kind)?posAt(i,playT):at(i,frame));
 const trails=playT===null&&frame>0?items.filter(i=>MOVABLE.includes(i.kind)&&!(training&&i.kind==='opponent')).map(i=>({id:i.id,from:at(i,frame-1),to:at(i,frame)})).filter(t=>Math.hypot(t.to.x-t.from.x,t.to.y-t.from.y)>2):[];
 const rot=(i:{x:number;y:number;x2?:number;y2?:number})=>portrait?{...i,x:i.y,y:width-i.x,x2:i.y2,y2:i.x2===undefined?undefined:width-i.x2}:i;
 const renderItems=shown.filter(i=>!(training&&i.kind==='opponent')).map(i=>rot(i) as Item);
 function commit(next:Board){if(disabled)return;setPast(p=>[...p.slice(-49),board]);setFuture([]);setBoard(next);setMessage('');}
 function undo(){if(disabled||!past.length)return;setFuture(f=>[board,...f]);setBoard(past[past.length-1]);setPast(p=>p.slice(0,-1));setSelected(null);}
 function redo(){if(disabled||!future.length)return;setPast(p=>[...p,board]);setBoard(future[0]);setFuture(f=>f.slice(1));}
 const without=(b:Board,id:string):Board=>({...b,items:b.items.filter(i=>i.id!==id),...(b.frames?{frames:b.frames.map(f=>{const n={...f};delete n[id];return n;})}:{})});
 function remove(){if(disabled||!selected)return;commit(without(board,selected));setSelected(null);}
 /** Move a piece in the frame being edited (frame 0 moves its base position). */
 function placeAt(b:Board,id:string,x:number,y:number,k=frame):Board{const item=b.items.find(i=>i.id===id) as Item|undefined;if(!item||k<=0||!MOVABLE.includes(item.kind))return {...b,items:b.items.map(i=>i.id===id?{...i,x,y}:i)};const list=[...(b.frames??[])];list[k-1]={...list[k-1],[id]:[x,y]};return {...b,frames:list};}
 function toBoard(clientX:number,clientY:number){const matrix=svg.current?.getScreenCTM();if(!matrix)return{x:0,y:0};const p=new DOMPoint(clientX,clientY).matrixTransform(matrix.inverse());return portrait?{x:clamp(width-p.y,width),y:clamp(p.x,height)}:{x:clamp(p.x,width),y:clamp(p.y,height)};}
 function placed(kind:Place,p:{x:number;y:number},player?:string):Item{
  const id=crypto.randomUUID();
  const squadPlayer=player?squad.find(s=>s.id===player):undefined;
  if(squadPlayer){const n=squadPlayer.shirtNumber;return {id:squadPlayer.id,kind:'player',...p,label:squadPlayer.name,...(typeof n==='number'&&n>=0&&n<=99?{number:n}:{})};}
  // A named opponent from their latest XI (right panel): number and short name, like ours.
  const opp=player?.startsWith('opp:')?(opponentXI?.players.find(x=>`opp:${x.number}`===player)??opponentSquad?.find(x=>`opp:${x.number}`===player)):undefined;
  if(kind==='opponent'&&opp)return {id,kind:'opponent',...p,label:personTr(opp.name,opp.nameTh).slice(0,80),...(opp.number>=0&&opp.number<=99?{number:opp.number}:{})};
  if(kind==='opponent')return {id,kind:'opponent',...p,label:String(firstFree(items.filter(i=>i.kind==='opponent').map(i=>i.number??Number(i.label)).filter(Number.isFinite)))};
  if(kind==='home')return {id,kind:'player',...p,label:'',number:firstFree(items.filter(i=>i.kind==='player'&&typeof i.number==='number').map(i=>i.number!))};
  return {id,kind,...p,label:''};
 }
 function add(item:Item){if(board.items.some(i=>i.id===item.id))return false;if(board.items.length>=200){setMessage(tr('This board has reached 200 objects. Remove an object before adding another.'));return false;}commit({...board,items:[...board.items,item]});setSelected(item.id);return true;}
 function down(e:ReactPointerEvent<SVGSVGElement>){if(disabled||e.button!==0||playT!==null)return;const p=toBoard(e.clientX,e.clientY),id=(e.target as Element).closest('[data-board-item]')?.getAttribute('data-board-item');
  if(tool==='eraser'){if(id){commit(without(board,id));setSelected(null);}return;}
  if(tool==='select'){setSelected(id??null);if(id){const endpoint=(e.target as Element).getAttribute('data-endpoint');drag.current={before:board,id,start:p,drawing:false,endpoint:endpoint==='start'||endpoint==='end'?endpoint:undefined};e.currentTarget.setPointerCapture(e.pointerId);}return;}
  // Bibs (training): tap a player to put on the chosen colour, tap again to take it off.
  if(tool==='bib'){const it=id?board.items.find(i=>i.id===id) as Item|undefined:undefined;if(it?.kind==='player')commit({...board,items:board.items.map(i=>{if(i.id!==it.id)return i;const n={...i} as Item;if(n.bib===bib)delete n.bib;else n.bib=bib;return n;})});return;}
  if(PLACES.includes(tool as Place)){add(placed(tool as Place,p));return;}
  if(board.items.length>=200){setMessage(tr('This board has reached 200 objects. Remove an object before adding another.'));return;}
  if(tool==='text'){const item:Item={id:crypto.randomUUID(),kind:'text',...p,label:tr('Note'),color:colour};commit({...board,items:[...board.items,item]});setSelected(item.id);setTool('select');requestAnimationFrame(()=>{edit.current?.focus();edit.current?.select();});return;}
  const item:Item={id:crypto.randomUUID(),kind:tool as DrawTool,...p,label:'',x2:p.x,y2:p.y,color:AREAS.includes(tool as Kind)&&colour==='black'?'yellow':colour,...styleFields()};
  setSelected(item.id);drag.current={before:board,id:item.id,start:p,drawing:true};setBoard({...board,items:[...board.items,item]});e.currentTarget.setPointerCapture(e.pointerId);
 }
 function move(e:ReactPointerEvent<SVGSVGElement>){const d=drag.current;if(!d)return;if(frameMove(e))return;const p=toBoard(e.clientX,e.clientY);setBoard(current=>({...current,items:current.items.map(i=>{if(i.id!==d.id)return i;if(d.drawing||d.endpoint==='end')return{...i,x2:p.x,y2:p.y};if(d.endpoint==='start')return{...i,x:p.x,y:p.y};const old=at(d.before.items.find(v=>v.id===i.id)! as Item,frame,(d.before.frames??[]) as Frame[]);const dx=Math.max(-Math.min(old.x,old.x2??old.x),Math.min(width-Math.max(old.x,old.x2??old.x),p.x-d.start.x)),dy=Math.max(-Math.min(old.y,old.y2??old.y),Math.min(height-Math.max(old.y,old.y2??old.y),p.y-d.start.y));const x=old.x+dx,y=old.y+dy;return{...i,x,y,x2:old.x2===undefined?undefined:old.x2+x-old.x,y2:old.y2===undefined?undefined:old.y2+y-old.y};})}));}
 // In frames after the first, a dragged piece's new spot is stored in that frame, not in its base position.
 function frameMove(e:ReactPointerEvent<SVGSVGElement>){const d=drag.current;if(!d||d.drawing||d.endpoint||frame<=0)return false;const base=d.before.items.find(v=>v.id===d.id) as Item|undefined;if(!base||!MOVABLE.includes(base.kind))return false;const p=toBoard(e.clientX,e.clientY),old=at(base,frame,(d.before.frames??[]) as Frame[]);setBoard(placeAt(d.before,d.id,clamp(old.x+p.x-d.start.x,width),clamp(old.y+p.y-d.start.y,height)));return true;}
 function finish(cancel=false){const d=drag.current;if(!d)return;drag.current=null;if(cancel){setBoard(d.before);return;}
  // A tap with a line tool leaves no zero-length line behind.
  if(d.drawing){const drawn=board.items.find(i=>i.id===d.id);if(drawn&&Math.hypot((drawn.x2??drawn.x)-drawn.x,(drawn.y2??drawn.y)-drawn.y)<12){setBoard(d.before);setSelected(null);return;}}
  if(JSON.stringify(board)!==JSON.stringify(d.before)){setPast(p=>[...p.slice(-49),d.before]);setFuture([]);}}
 // Dock: press and drag a chip onto the pitch; a plain click picks it as a tool instead.
 function dockDown(kind:Place,e:ReactPointerEvent<HTMLButtonElement>,player?:string){
  if(disabled||e.button!==0)return;dockDrag.current={kind,player,x:e.clientX,y:e.clientY,moved:false,suppressClick:false};
  const onMove=(ev:PointerEvent)=>{const d=dockDrag.current;if(!d)return;if(!d.moved&&Math.hypot(ev.clientX-d.x,ev.clientY-d.y)>6)d.moved=true;if(d.moved)setGhost({kind:d.kind,player:d.player,x:ev.clientX,y:ev.clientY});};
  const onUp=(ev:PointerEvent)=>{window.removeEventListener('pointermove',onMove);window.removeEventListener('pointerup',onUp);const d=dockDrag.current;setGhost(null);if(!d)return;
   // Read the latest board through a ref: this listener was created when the drag started.
   if(d.moved){d.suppressClick=true;const r=svg.current?.getBoundingClientRect();if(r&&ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom)latest.current.drop(d.kind,ev.clientX,ev.clientY,d.player);}};
  window.addEventListener('pointermove',onMove);window.addEventListener('pointerup',onUp);
 }
 async function loadOpponent(){
  if(disabled||!opponentXI)return;
  if(items.some(i=>i.kind==='opponent')&&!await confirmation.confirm(tr('Replace the opponents on the board with their latest XI? You can undo this.')))return;
  // Their players keep clear of ours, names included, stepping goal-side where they would touch (owner 18 Nov).
  const taken:BoardPiece[]=board.items.filter(i=>i.kind!=='opponent'&&MOVABLE.includes(i.kind)).map(i=>pieceAt(i as Item,0));
  const placed=opponentPlacement(opponentXI.players).map(p=>{const label=shortName(personTr(p.name,p.nameTh));const spot=clearSpot({x:p.x,y:p.y,label},taken,1);taken.push({...spot,label});return {...p,...spot};}).map(p=>({id:crypto.randomUUID(),kind:'opponent' as const,x:p.x,y:p.y,label:personTr(p.name,p.nameTh).slice(0,80),...(p.number>=0&&p.number<=99?{number:p.number}:{})}));
  const kept=board.items.filter(i=>i.kind!=='opponent');
  if(kept.length+placed.length>200){setMessage(tr('This board has reached 200 objects. Remove an object before adding another.'));return;}
  commit({...board,items:[...kept,...placed],...(board.frames?{frames:board.frames.map(f=>Object.fromEntries(Object.entries(f).filter(([id])=>kept.some(i=>i.id===id))))}:{})});setHalf(false);setSelected(null);
  setMessage(tr('{team} XI from {date}, arranged by listed position (GK/DF/MF/FW), not their actual shape.',{team:teamTr(opponentXI.opponent),date:fixtureDateLabel(opponentXI.date,{day:'numeric',month:'short'})}));
 }
 // 27 Oct (WingZab): clear every opponent off the board in one go (undo brings them back).
 function clearOpponents(){if(disabled||!items.some(i=>i.kind==='opponent'))return;const kept=board.items.filter(i=>i.kind!=='opponent');commit({...board,items:kept,...(board.frames?{frames:board.frames.map(f=>Object.fromEntries(Object.entries(f).filter(([id])=>kept.some(i=>i.id===id))))}:{})});setSelected(null);setMessage(tr('Opponents cleared. Undo brings them back.'));}
 function addFrame(){if(disabled||frames.length>=30)return;stopPlay();commit({...board,frames:[...frames.slice(0,frame),{},...frames.slice(frame)]});setFrame(frame+1);setSelected(null);setTool('select');setMessage(tr('Frame {n}: drag players to where they move.',{n:frame+2}));}
 function deleteFrame(){if(disabled||frame<=0)return;stopPlay();commit({...board,frames:frames.filter((_,k)=>k!==frame-1)});setFrame(frame-1);}
 function stopPlay(){const st=play.current;play.current=null;if(st){cancelAnimationFrame(st.raf);if(st.recorder&&st.recorder.state!=='inactive')st.recorder.stop();}setPlayT(null);}
 function startPlay(record=false){
  if(frameCount<2){setMessage(tr('Add a second frame first: press + and move players.'));return;}
  if(play.current)stopPlay();
  setSelected(null);const step=1.4/speed,total=frameCount-1,st:NonNullable<typeof play.current>={raf:0,start:performance.now()};
  if(record){try{const canvas=document.createElement('canvas'),scale=1280/displayWidth;canvas.width=1280;canvas.height=Math.round(displayHeight*scale);
    const type=['video/webm;codecs=vp9','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)throw Error();
    const recorder=new MediaRecorder(canvas.captureStream(30),{mimeType:type}),chunks:Blob[]=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onstop=()=>{setRecording(false);if(chunks.length){download(new Blob(chunks,{type}),fileName()+(type.includes('mp4')?'.mp4':'.webm'));setMessage(tr('Video saved.'));}};
    Object.assign(st,{recorder,canvas,chunks});recorder.start();setRecording(true);}catch{setMessage(tr('Video recording is not supported in this browser.'));return;}}
  play.current=st;setPlayT(0);
  const tick=(now:number)=>{if(play.current!==st)return;let t=(now-st.start)/1000/step;
   if(t>=total+(record?.4:0)){if(loop&&!record){st.start=now;t=0;}else{play.current=null;if(st.recorder&&st.recorder.state!=='inactive')st.recorder.stop();setPlayT(null);setFrame(total);return;}}
   setPlayT(Math.min(t,total));st.raf=requestAnimationFrame(tick);};
  st.raf=requestAnimationFrame(tick);
 }
 // While recording, paint each played moment of the pitch onto the video canvas.
 useEffect(()=>{const st=play.current;if(!recording||!st?.canvas||!svg.current||st.drawing)return;st.drawing=true;const copy=svg.current.cloneNode(true) as SVGSVGElement;copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width',String(st.canvas.width));copy.setAttribute('height',String(st.canvas.height));copy.querySelectorAll('[data-selection]').forEach(e=>e.remove());const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));const img=new Image();img.onload=()=>{st.canvas?.getContext('2d')?.drawImage(img,0,0);URL.revokeObjectURL(url);st.drawing=false;};img.onerror=()=>{URL.revokeObjectURL(url);st.drawing=false;};img.src=url;},[playT,recording]);
 // Phones (finger QC, 10 Nov 2026): with the move tool the empty grass lets the page scroll (CSS: touch-action pan-y),
 // so the board no longer traps the page. A finger that lands on a player, an arrow or its handles still drags it:
 // cancelling the move of that touch keeps the page still (Safari and Chrome ignore touch-action on SVG shapes); taps
 // and double taps are untouched.
 useEffect(()=>{const el=svg.current;if(!el||typeof el.addEventListener!=='function')return;const hold=(e:TouchEvent)=>{if(e.cancelable&&(e.target as Element|null)?.closest?.('[data-board-item],[data-endpoint],[data-selection]'))e.preventDefault();};
  el.addEventListener('touchmove',hold,{passive:false});return()=>el.removeEventListener('touchmove',hold);},[]);
 useEffect(()=>()=>{const st=play.current;if(st){cancelAnimationFrame(st.raf);if(st.recorder&&st.recorder.state!=='inactive')st.recorder.stop();}},[]);
 const fileName=()=>(board.name||'tactical-board').replace(/[^\w฀-๿ -]+/g,'').trim().replace(/\s+/g,'-')||'tactical-board';
 const latest=useRef({drop:(_kind:Place,_x:number,_y:number,_player?:string)=>{}});
 latest.current.drop=(kind,x,y,player)=>{if(add(placed(kind,toBoard(x,y),player)))setTool('select');};
 // A colour or style change restyles a selection only while it shows (Move tool); with a drawing tool it sets the next line,
 // so the line just drawn keeps its colour (v7 fix: it used to take the colour picked for the next one).
 function pickColour(c:Colour){setColour(c);if(tool==='select'&&current&&(DRAWN.includes(current.kind)||current.kind==='text'))commit({...board,items:board.items.map(i=>i.id===current.id?{...i,color:c}:i)});}
 /** The toolbar's weight, opacity and line style for a new drawing (defaults are left out of the saved board). */
 function styleFields():Pick<Item,'w'|'o'|'dash'>{return {...(weight!==4?{w:weight}:{}),...(opacity!==1?{o:opacity}:{}),...(dash!=='auto'?{dash}:{})};}
 /** A toolbar style change also restyles the selected drawing, like the colours do. */
 function restyle(change:Partial<Pick<Item,'w'|'o'|'dash'>>){if(tool!=='select'||!current||!DRAWN.includes(current.kind))return;commit({...board,items:board.items.map(i=>{if(i.id!==current.id)return i;const next={...i,...change} as Item;if(next.w===4)delete next.w;if(next.o===1)delete next.o;return next;})});}
 /** The first free spot for a new player of this side in the frame being edited. */
 /** Where + puts a player: the first formation spot where he and his name touch nobody, else the clearest spot nearby. */
 function freeSpot(kind:'home'|'opponent',name=''){const spots=kind==='opponent'?AWAY_SPOTS:HOME_SPOTS;const taken=items.filter(i=>MOVABLE.includes(i.kind)).map(i=>pieceAt(i,frame));const label=shortName(name);
  for(const [x,y] of spots)if(!taken.some(t=>overlaps({x,y,label},t)))return {x,y};
  const [x,y]=spots.find(([x,y])=>!taken.some(t=>Math.hypot(t.x-x,t.y-y)<40))??spots[0];return clearSpot({x,y,label},taken,kind==='opponent'?1:-1);}
 /** A piece where it stands in a frame, with the name the board writes under it. */
 function pieceAt(i:Item,f:number):BoardPiece{const p=at(i,f);return {x:p.x,y:p.y,label:(i.kind==='player'||i.number!==undefined)&&i.label?shortName(i.label):''};}
 function takeOff(ids:string[],note?:string){if(disabled||!ids.length)return;let next=board;for(const id of ids)next=without(next,id);commit(next);if(selected&&ids.includes(selected))setSelected(null);if(note)setMessage(note);}

 function download(blob:Blob,file:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function exportImage(){try{const copy=svg.current!.cloneNode(true) as SVGSVGElement;copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width',String(displayWidth*2));copy.setAttribute('height',String(displayHeight*2));copy.querySelectorAll('[data-selection]').forEach(e=>e.remove());const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));const img=new Image();try{await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=reject;img.src=url;});const canvas=document.createElement('canvas');canvas.width=displayWidth*2;canvas.height=displayHeight*2;canvas.getContext('2d')!.drawImage(img,0,0);const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve));if(!blob)throw Error();download(blob,fileName()+'.png');setMessage(tr('Image exported.'));}finally{URL.revokeObjectURL(url);}}catch{setMessage(tr('Image export failed. Please try again.'));}}
 function keys(e:React.KeyboardEvent){
  const typing=(e.target as HTMLElement).closest?.('input,select,textarea');
  if(e.key==='Escape'){setTool('select');setSelected(null);root.current?.querySelectorAll('details[open]').forEach(d=>d.removeAttribute('open'));return;}
  if(typing||disabled)return;
  const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();if(e.shiftKey)redo();else undo();return;}
  if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();redo();return;}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if((e.key==='Delete'||e.key==='Backspace')&&selected&&!(e.target as Element).closest?.('[data-board-item]')){e.preventDefault();remove();return;}
  const map:Record<string,Tool>={v:'select',m:'select',r:'arrow',p:'pass',d:'dribble',z:'zone',t:'text',o:'opponent',b:'ball',c:'cone',h:'home',l:'line',u:'curve',x:'rect',a:'ellipse',e:'eraser'};
  if(map[k]){if(training&&map[k]==='opponent')return;setTool(map[k]);setSelected(null);}
 }
 const nextOpponent=firstFree(items.filter(i=>i.kind==='opponent').map(i=>i.number??Number(i.label)).filter(Number.isFinite));
 const nextHome=firstFree(items.filter(i=>i.kind==='player'&&typeof i.number==='number').map(i=>i.number!));
 const chip=(kind:Place,size=34)=>{const box={width:size,height:size,viewBox:'0 0 40 40','aria-hidden':true};
  if(kind==='ball')return <svg {...box}><Football cx={20} cy={20} r={14}/></svg>;
  if(kind==='cone')return <svg {...box}><path d="M20 8l11 22H9z" fill="#f97316" stroke="#fff" strokeWidth="2" strokeLinejoin="round"/></svg>;
  if(kind==='disc')return <svg {...box}><ellipse cx="20" cy="22" rx="13" ry="7" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5"/><ellipse cx="20" cy="21" rx="4.5" ry="2.4" fill="#fff"/></svg>;
  if(kind==='pole')return <svg {...box}><rect x="17" y="5" width="6" height="30" rx="2" fill="#facc15" stroke="#1f2937"/><path d="M17 13h6M17 21h6M17 29h6" stroke="#1f2937" strokeWidth="3"/></svg>;
  if(kind==='mannequin')return <svg {...box}><circle cx="20" cy="10" r="5" fill="#0ea5e9" stroke="#0c4a6e"/><path d="M12 34L14 18Q20 13 26 18L28 34Z" fill="#0ea5e9" stroke="#0c4a6e" strokeLinejoin="round"/></svg>;
  if(kind==='coach')return <svg {...box}><circle cx="20" cy="20" r="15" fill="#111827" stroke="#facc15" strokeWidth="2.5"/><text x="20" y="25.5" textAnchor="middle" fill="#facc15" fontSize="15" fontWeight="700" fontFamily="Arial">C</text></svg>;
  return <svg {...box}><circle cx="20" cy="20" r="15" fill={kind==='home'?HOME:AWAY} stroke="#fff" strokeWidth="2.5"/><text x="20" y="25.5" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700" fontFamily="Arial">{kind==='home'?nextHome:nextOpponent}</text></svg>;};
 const onBoard=new Set(items.filter(i=>i.kind==='player').map(i=>i.id));
 const badge=(n:number|null|undefined,fill:string,on:boolean)=><b className="tb-badge" data-on={on||undefined} style={{'--tb-c':fill} as CSSProperties}>{n??''}</b>;
 const loadXI=async()=>{if(board.items.length&&!await confirmation.confirm(tr('Replace the board with the current Line Up XI? You can undo this.')))return;const next=seed();delete next.mode;commit({...next,...(training?{mode:'training' as const}:{}),...(plain?{plain:true}:{})});setHalf(false);setSelected(null);setFrame(0);};
 /** Match (both teams) or Training (our team only); undoable, and the address remembers it (?mode=training). */
 function switchMode(m:'match'|'training'){if(disabled||m===(training?'training':'match'))return;stopPlay();const next={...board};if(m==='training')next.mode='training';else delete next.mode;commit(next);setTool('select');setSelected(null);
  setMessage(m==='training'?tr('Training mode: our team only. Opponents are set aside, not deleted.'):tr('Match mode: both teams.'));
  try{const u=new URL(window.location.href);if(m==='training')u.searchParams.set('mode','training');else u.searchParams.delete('mode');window.history.replaceState(window.history.state,'',u);}catch{/* no address bar */}}
 /** A clean pitch for the next drill (training), keeping the board's name and view; undo brings the last one back. */
 async function newDrill(){if(disabled)return;if(board.items.length&&!await confirmation.confirm(tr('Start a new drill? The pitch is cleared; you can undo this.')))return;stopPlay();const next={...board,items:[]};delete next.frames;commit(next);setFrame(0);setSelected(null);setTool('select');}
 const fullScreen=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await root.current?.requestFullscreen();}catch{setMessage(tr('Full screen is not supported in this browser.'));}};
 const dockButton=(kind:Place,label:string,text:string,className='tb-chip')=><button key={kind} className={className} disabled={disabled} aria-label={label} aria-pressed={tool===kind} title={`${tr(text)} · ${tr('drag onto the pitch, or click then click the pitch')}`} onPointerDown={e=>dockDown(kind,e)} onClick={()=>{if(dockDrag.current?.suppressClick){dockDrag.current=null;return;}dockDrag.current=null;setTool(kind);setSelected(null);}}>{chip(kind,className==='tb-tool'?20:26)}<span className={className==='tb-tool'?'tb-tool-label':undefined}>{tr(text)}</span></button>;
 const hint=tool==='bib'&&playT===null?tr('Tap a player to put on the {colour}; tap again to take it off',{colour:tr(BIBS[bib].name).toLowerCase()}):playT!==null?(recording?tr('Recording video…'):tr('Playing')+` · ${tr('Frame')} ${Math.min(frameCount,Math.floor(playT)+1)}/${frameCount}`):frame>0&&tool==='select'?tr('Frame {n}: drag players to where they move.',{n:frame+1}):tool==='select'?tr(touch?'Tap to select · drag to move · the bin removes':'Drag to move · double-click to edit · Delete removes'):tool==='eraser'?tr(touch?'Tap an object to remove it':'Click an object to remove it'):DRAWN.includes(tool as Kind)?tr('Drag on the pitch to draw'):tool==='text'?tr(touch?'Tap the pitch to add a note':'Click the pitch to add a note'):tr(touch?'Tap the pitch to place':'Click the pitch to place');
 const q=(s:string)=>s.toLowerCase().replace(/\s+/g,'');
 // Our team: everyone in the squad, those on the pitch first; + puts a player on, – takes him off.
 const ours=[...squad].sort((a,b)=>Number(onBoard.has(b.id))-Number(onBoard.has(a.id))||(a.shirtNumber??999)-(b.shirtNumber??999)).filter(p=>!oursQuery||q(p.name).includes(q(oursQuery))||String(p.shirtNumber??'')===oursQuery.trim());
 const extraOurs=items.filter(i=>i.kind==='player'&&!squad.some(p=>p.id===i.id));
 const oursOn=items.filter(i=>i.kind==='player').length;
 // The opponent: their squad when the site has it (their latest starters first), else their latest XI.
 const xiNumbers=new Set((opponentXI?.players??[]).map(p=>p.number));
 const oppPeople:OpponentPlayer[]=opponentSquad?.length?[...opponentSquad].sort((a,b)=>Number(xiNumbers.has(b.number))-Number(xiNumbers.has(a.number))||a.number-b.number):[...(opponentXI?.players??[])];
 const oppItem=(n:number)=>items.find(i=>i.kind==='opponent'&&i.number===n);
 const theirs=[...oppPeople].sort((a,b)=>Number(!!oppItem(b.number))-Number(!!oppItem(a.number))).filter(p=>!oppQuery||q(personTr(p.name,p.nameTh)).includes(q(oppQuery))||q(p.name).includes(q(oppQuery))||String(p.number)===oppQuery.trim());
 const oppOn=items.filter(i=>i.kind==='opponent').length;
 const oppName=opponentChoice??opponentXI?.opponent??null;
 const crest=(name:string|null)=>{const src=name?crestSrc(name):null;
  // eslint-disable-next-line @next/next/no-img-element
  return src?<img className="tb-crest" src={src} alt="" width={30} height={30}/>:<span className="tb-crest tb-crest-none" aria-hidden="true"/>;};
 const lineDash=(i:Item)=>{const w=i.w??4,d=i.dash??(i.kind==='pass'?undefined:'solid');if(i.dash===undefined&&i.kind==='pass')return '10 8';return d==='dashed'?`${w*2.6} ${w*2}`:d==='dotted'?`0.1 ${w*2.4}`:undefined;};
 const curvePath=(i:Item)=>{const x2=i.x2??i.x,y2=i.y2??i.y,mx=(i.x+x2)/2,my=(i.y+y2)/2,dx=x2-i.x,dy=y2-i.y,len=Math.hypot(dx,dy)||1;return `M${i.x} ${i.y}Q${(mx-dy/len*len*.28).toFixed(1)} ${(my+dx/len*len*.28).toFixed(1)} ${x2} ${y2}`;};
 return <section ref={root} hidden={!visible} className="gm-tactical-board tb-v7" data-mode={training?'training':'match'} data-side={training?'ours':phoneSide} style={{'--tb-top':`${top}px` } as CSSProperties} onKeyDown={keys} data-board-version="v7-light" aria-label="Tactical Board">
{confirmation.dialog}
 {library&&<header className="tb-libbar">
  <input className="tb-name" aria-label="Board name" maxLength={120} disabled={disabled} value={board.name} onChange={e=>commit({...board,name:e.target.value})}/>
  <details className="tb-file"><summary><FolderOpen size={16}/> {tr('File')}</summary><div className="tb-file-menu"><button disabled={disabled} onClick={()=>{download(new Blob([JSON.stringify({version:1,...board,half})],{type:'application/json'}),'tactical-board.json');setMessage(tr('Backup downloaded. Use Save for club storage.'));}}>{tr('Download backup')}</button><label className="tb-open">{tr('Import board file')}<input disabled={disabled} type="file" accept=".json,application/json" aria-label="Open board file" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{if(file.size>200000)throw Error();const value=JSON.parse(await file.text());const {version,...payload}=value;if(version!==1)throw Error();const parsed=boardSchema.parse(payload);if(library.dirty&&!await confirmation.confirm(tr('Replace this unsaved board?')))return;commit(parsed);setHalf(parsed.half??false);setSelected(null);setFrame(0);setMessage(tr('Board file opened. Save to keep it.'));}catch{setMessage(tr('That file is not a valid board backup.'));}}}/></label><button disabled={disabled} onClick={exportImage}>{tr('Export PNG')}</button></div></details>
  <CoachingLibraryControls compact library={library} label="board" onNew={()=>library.fresh({name:"New tactical board",items:[],half:false})}/>
  {library.error&&<p className="tb-library-error" role="alert">{library.error}</p>}
 </header>}
 {!library&&<input className="tb-name tb-sr" aria-label="Board name" maxLength={120} disabled={disabled} value={board.name} onChange={e=>commit({...board,name:e.target.value})}/>}
 <div className="tb-modes" role="group" aria-label={tr('Board mode')}>
  <button type="button" aria-pressed={!training} disabled={disabled} onClick={()=>switchMode('match')}><Swords size={15} aria-hidden="true"/><span>{tr('Match board')}</span><small>{tr('both teams')}</small></button>
  <button type="button" aria-pressed={training} disabled={disabled} onClick={()=>switchMode('training')}><Dumbbell size={15} aria-hidden="true"/><span>{tr('Training board')}</span><small>{tr('our team only')}</small></button>
  {training&&<button type="button" className="tb-new-drill" disabled={disabled} onClick={()=>void newDrill()}><Sparkles size={14} aria-hidden="true"/>{tr('New drill')}</button>}
 </div>
 <div className="tb-toolbar" role="toolbar" aria-label="Board tools">
  <div className="tb-group">{tools.map(([id,label,text,key])=><button key={id} className="tb-tool" disabled={disabled} aria-label={label} title={`${tr(text)} (${key})`} aria-pressed={tool===id} onClick={()=>{setTool(id);setSelected(null);}}><ToolIcon tool={id}/><span className="tb-tool-label">{tr(text)}</span></button>)}
   {dockButton('ball','⚽ Ball','Ball','tb-tool')}{dockButton('cone','▲ Cone','Cone','tb-tool')}
   <button className="tb-tool" disabled={disabled} aria-label="⌫ Eraser" title={`${tr('Eraser')} (E)`} aria-pressed={tool==='eraser'} onClick={()=>{setTool('eraser');setSelected(null);}}><ToolIcon tool="eraser"/><span className="tb-tool-label">{tr('Eraser')}</span></button></div>
  {training&&<div className="tb-group tb-group-drill" role="group" aria-label={tr('Training equipment')}>
   {dockButton('disc','◍ Marker','Marker','tb-tool')}{dockButton('pole','| Pole','Pole','tb-tool')}{dockButton('mannequin','♟ Mannequin','Mannequin','tb-tool')}
   {(['goal','ladder'] as const).map(id=><button key={id} className="tb-tool" disabled={disabled} aria-label={id==='goal'?'⊓ Mini goal':'☰ Ladder'} title={`${tr(id==='goal'?'Mini goal':'Agility ladder')} · ${tr('drag on the pitch to draw')}`} aria-pressed={tool===id} onClick={()=>{setTool(id);setSelected(null);}}><ToolIcon tool={id}/><span className="tb-tool-label">{tr(id==='goal'?'Mini goal':'Ladder')}</span></button>)}
   {dockButton('coach','C Coach','Coach','tb-tool')}
  </div>}
  {training&&<div className="tb-group tb-bibs" role="radiogroup" aria-label={tr('Training bibs')}><span className="tb-style-label">{tr('Bibs')}</span>
   {BIB_ORDER.map(b=><button key={b} type="button" role="radio" aria-checked={tool==='bib'&&bib===b} aria-label={tr(BIBS[b].name)} title={`${tr(BIBS[b].name)} · ${tr('tap players to put it on')}`} disabled={disabled} onClick={()=>{setBib(b);setTool('bib');setSelected(null);}}><i style={{background:BIBS[b].fill}}/></button>)}</div>}
  <div className="tb-group tb-group-edit">
   <button className="tb-tool" disabled={disabled||!past.length} onClick={undo} aria-label={tr('↶ Undo')} title={tr('Undo')+' (Ctrl+Z)'}><Undo2 size={17} aria-hidden="true"/></button>
   <button className="tb-tool" disabled={disabled||!future.length} onClick={redo} aria-label={tr('↷ Redo')} title={tr('Redo')+' (Ctrl+Y)'}><Redo2 size={17} aria-hidden="true"/></button>
   <button className="tb-tool" disabled={disabled||!selected} onClick={remove} aria-label={tr('Delete selected')} title={tr('Delete selected')+' (Delete)'}><Trash2 size={16} aria-hidden="true"/></button>
   <button type="button" className="tb-tool tb-line-toggle" aria-expanded={lineSet} aria-controls="tb-line-set" aria-label={tr('Line settings')} title={tr('Line settings')} onClick={()=>setLineSet(!lineSet)}><SlidersHorizontal size={16} aria-hidden="true"/></button>
  </div>
  <div className="tb-group tb-style">
   <span className="tb-style-label">{tr('Colour')}</span>
   <div className="tb-colours" role="radiogroup" aria-label={tr('Line colour')}>{PICK.map(c=><button key={c} role="radio" aria-checked={(tool==='select'&&current&&(DRAWN.includes(current.kind)||current.kind==='text')?(current.color??(AREAS.includes(current.kind)?'yellow':'black')):colour)===c||(c==='black'&&colour==='white')} aria-label={tr(colourNames[c])} title={tr(colourNames[c])} disabled={disabled} onClick={()=>pickColour(c)}><i style={{background:COLOURS[c]}}/></button>)}</div>
   <div className="tb-line-set" id="tb-line-set" data-open={lineSet||undefined}>
   <label className="tb-select"><span className="tb-sr">{tr('Line weight')}</span><select aria-label={tr('Line weight')} disabled={disabled} value={tool==='select'&&current&&DRAWN.includes(current.kind)?current.w??4:weight} onChange={e=>{const v=Number(e.target.value);setWeight(v);restyle({w:v});}}>{WEIGHTS.map(w=><option key={w} value={w}>{tr('Weight {n}',{n:w})}</option>)}</select></label>
   <label className="tb-select"><span className="tb-sr">{tr('Opacity')}</span><select aria-label={tr('Opacity')} disabled={disabled} value={tool==='select'&&current&&DRAWN.includes(current.kind)?current.o??1:opacity} onChange={e=>{const v=Number(e.target.value);setOpacity(v);restyle({o:v});}}>{OPACITIES.map(o=><option key={o} value={o}>{tr('Opacity {n}%',{n:Math.round(o*100)})}</option>)}</select></label>
   <label className="tb-select"><span className="tb-sr">{tr('Line style')}</span><select aria-label={tr('Line style')} disabled={disabled} value={tool==='select'&&current&&DRAWN.includes(current.kind)?current.dash??'auto':dash} onChange={e=>{const v=e.target.value as Dash|'auto';setDash(v);restyle({dash:v==='auto'?undefined:v});}}><option value="auto">{tr('Style as the tool')}</option><option value="solid">{tr('Solid')}</option><option value="dashed">{tr('Dashed')}</option><option value="dotted">{tr('Dotted')}</option></select></label>
   </div>
  </div>
  <button className="tb-tool tb-full" onClick={fullScreen} title={tr('Full screen')} aria-label={tr('Full screen')}><Maximize2 size={17} aria-hidden="true"/><span className="tb-sr">{tr('Full screen')}</span></button>
 </div>
 {!training&&<div className="tb-phone-sides" role="group" aria-label={tr('Team list')}>
  <button type="button" aria-pressed={phoneSide==='ours'} onClick={()=>setPhoneSide('ours')}><span>{teamName?teamTr(teamName):tr('Our team')}</span><small>{tr('{n} on the pitch',{n:oursOn})}</small></button>
  <button type="button" aria-pressed={phoneSide==='opp'} onClick={()=>setPhoneSide('opp')}><span>{oppName?teamTr(oppName):tr('Opponent')}</span><small>{tr('{n} on the pitch',{n:oppOn})}</small></button>
 </div>}
 <div className="tb-body">
  <aside className="tb-side tb-side-ours" aria-label={tr('Our team')}>
   <header className="tb-side-head">{crest(teamName)}<div><strong>{teamName?teamTr(teamName):tr('Our team')}</strong><small>{tr('{n} on the pitch',{n:oursOn})}</small></div></header>
   <button className="tb-load" disabled={disabled||!canLoadXI} title={canLoadXI?tr('Put the Line Up XI on the board'):temporary?tr('Choose a Line Up first'):tr('Load Line Up plans first')} onClick={loadXI}><RefreshCw size={14}/><span>{tr('Load current XI')}</span></button>
   <label className="tb-search"><Search size={14} aria-hidden="true"/><input aria-label={tr('Search players')} placeholder={tr('Search players')} value={oursQuery} onChange={e=>setOursQuery(e.target.value)}/></label>
   <ul className="tb-roster" aria-label={tr('Squad')}>
    {extraOurs.map(i=><li key={i.id} data-on="true"><button className="tb-row" onClick={()=>{setTool('select');setSelected(i.id);}} aria-pressed={selected===i.id}>{badge(i.number,HOME,true)}<span>{i.label||tr('Our player')}</span></button><button className="tb-row-act" disabled={disabled} aria-label={tr('Take {name} off the pitch',{name:i.label||`#${i.number??''}`})} onClick={()=>takeOff([i.id])}><Minus size={14}/></button></li>)}
    {ours.map(p=>{const on=onBoard.has(p.id);return <li key={p.id} data-on={on||undefined}>
     <button className="tb-row" disabled={disabled&&!on} aria-pressed={on&&selected===p.id} title={on?p.name:`${p.name} · ${tr('drag onto the pitch, or click then click the pitch')}`}
      onPointerDown={on?undefined:e=>dockDown('home',e,p.id)}
      onClick={()=>{if(on){setTool('select');setSelected(p.id);return;}if(dockDrag.current?.suppressClick){dockDrag.current=null;return;}dockDrag.current=null;if(add(placed('home',freeSpot('home',p.name),p.id)))setTool('select');}}>
      {badge(p.shirtNumber,HOME,on)}<span>{shortName(p.name)}</span><small>{p.positionCode??''}</small></button>
     <button className="tb-row-act" disabled={disabled} aria-label={on?tr('Take {name} off the pitch',{name:p.name}):tr('Put {name} on the pitch',{name:p.name})} onClick={()=>on?takeOff([p.id]):(add(placed('home',freeSpot('home',p.name),p.id))&&setTool('select'))}>{on?<Minus size={14}/>:<Plus size={14}/>}</button></li>;})}
   </ul>
   <div className="tb-side-foot">{dockButton('home','● Our player','Our player')}
    {oursOn>0&&<button className="tb-load tb-clear" disabled={disabled} onClick={()=>takeOff(items.filter(i=>i.kind==='player').map(i=>i.id),tr('Our players cleared. Undo brings them back.'))}><Eraser size={14}/><span>{tr('Clear our team')}</span></button>}</div>
  </aside>
  <div ref={stage} className="tb-stage" data-tool={tool} data-portrait={portrait||undefined}>
   <svg ref={svg} viewBox={`0 0 ${displayWidth} ${displayHeight}`} aria-label="Interactive tactical pitch" onPointerDown={down} onPointerMove={move} onPointerUp={()=>finish()} onPointerCancel={()=>finish(true)}>
   <defs>{(Object.keys(COLOURS) as Colour[]).map(c=><marker key={c} id={`tb-arrow-${c}`} markerWidth="10" markerHeight="10" refX="7" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,6 L8,3 z" fill={COLOURS[c]}/></marker>)}</defs>
   <g transform={portrait?`translate(0 ${width}) rotate(-90)`:undefined}><rect width="1000" height="640" fill="#f6f5f0"/>
   {plain?<rect x="24" y="24" width="952" height="592" fill="none" stroke="#dfe2e6" strokeWidth="2" strokeDasharray="6 8"/>:<>
   <g fill="none" stroke="#c3c7cc" strokeWidth="2"><rect x="24" y="24" width="952" height="592"/><path d="M500 24V616 M24 168H186V472H24 M976 168H814V472H976 M24 254H78V386H24 M976 254H922V386H976"/><circle cx="500" cy="320" r="76"/><path d="M186 262A76 76 0 0 1 186 378 M814 262A76 76 0 0 0 814 378"/><path d="M24 34A10 10 0 0 0 34 24 M966 24A10 10 0 0 0 976 34 M24 606A10 10 0 0 1 34 616 M976 606A10 10 0 0 0 966 616"/></g>
   <g fill="#b3b8be"><circle cx="500" cy="320" r="4"/><circle cx="132" cy="320" r="4"/><circle cx="868" cy="320" r="4"/></g>
   <g fill="none" stroke="#c3c7cc" strokeWidth="2"><rect x="10" y="284" width="14" height="72"/><rect x="976" y="284" width="14" height="72"/></g></>}
   </g>
   {trails.map(t=>{const a=rot(t.from),b=rot(t.to);return <g key={'trail-'+t.id} className="tb-trail" pointerEvents="none"><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#94a3b8" strokeWidth="2.5" strokeDasharray="4 6" strokeLinecap="round"/><circle cx={a.x} cy={a.y} r="15" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="3 4"/></g>;})}
   {renderItems.map(i=>{const key=i.color??(AREAS.includes(i.kind)?'yellow':'black'),c=COLOURS[key],w=i.w??4,x2=i.x2??i.x,y2=i.y2??i.y;return <g key={i.id} data-board-item={i.id} role="button" aria-label={`${i.kind}: ${i.label||i.kind}`} tabIndex={disabled?-1:0} opacity={i.o} onFocus={()=>setSelected(i.id)} onDoubleClick={()=>{setTool('select');setSelected(i.id);requestAnimationFrame(()=>edit.current?.focus());}} onKeyDown={e=>{if(disabled)return;const offsets:Record<string,[number,number]>={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();commit(without(board,i.id));setSelected(null);return;}const delta=offsets[e.key];if(!delta)return;e.preventDefault();const base=board.items.find(v=>v.id===i.id)! as Item,original=at(base,frame);const x=clamp(original.x+(portrait?-delta[1]:delta[0]),1000),y=clamp(original.y+(portrait?delta[0]:delta[1]),640);if(frame>0&&MOVABLE.includes(base.kind)){commit(placeAt(board,i.id,x,y));return;}const dx=x-original.x,dy=y-original.y;commit({...board,items:board.items.map(v=>v.id===i.id?{...v,x,y,...(v.x2!==undefined?{x2:clamp(v.x2+dx,1000),y2:clamp((v.y2??v.y)+dy,640)}:{})}:v)});}}>
{LINES.includes(i.kind)?<><line x1={i.x} y1={i.y} x2={x2} y2={y2} stroke="transparent" strokeWidth="22"/>{i.kind==='dribble'?<path d={wave(i.x,i.y,x2,y2)} fill="none" stroke={c} strokeWidth={w} strokeLinejoin="round" strokeDasharray={i.dash?lineDash(i):undefined} markerEnd={`url(#tb-arrow-${key})`}/>
  :i.kind==='curve'?<path d={curvePath(i)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={lineDash(i)} markerEnd={`url(#tb-arrow-${key})`}/>
  :<line x1={i.x} y1={i.y} x2={x2} y2={y2} stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={lineDash(i)} markerEnd={i.kind==='line'?undefined:`url(#tb-arrow-${key})`}/>}</>
:i.kind==='zone'?<rect x={Math.min(i.x,x2)} y={Math.min(i.y,y2)} width={Math.abs(x2-i.x)} height={Math.abs(y2-i.y)} rx="6" fill={c} fillOpacity=".18" stroke={c} strokeOpacity=".45" strokeWidth="1.5" strokeDasharray={i.dash?lineDash(i):undefined}/>
:i.kind==='ellipse'?<ellipse cx={(i.x+x2)/2} cy={(i.y+y2)/2} rx={Math.abs(x2-i.x)/2} ry={Math.abs(y2-i.y)/2} fill={c} fillOpacity=".2" stroke={c} strokeOpacity=".4" strokeWidth="1.5" strokeDasharray={i.dash?lineDash(i):undefined}/>
:i.kind==='rect'?<><rect x={Math.min(i.x,x2)} y={Math.min(i.y,y2)} width={Math.abs(x2-i.x)} height={Math.abs(y2-i.y)} fill="none" stroke="transparent" strokeWidth="18"/><rect x={Math.min(i.x,x2)} y={Math.min(i.y,y2)} width={Math.abs(x2-i.x)} height={Math.abs(y2-i.y)} rx="4" fill="none" stroke={c} strokeWidth={w} strokeDasharray={lineDash(i)}/></>
:i.kind==='circle'?<><circle cx={i.x} cy={i.y} r={Math.hypot(x2-i.x,y2-i.y)} fill="none" stroke="transparent" strokeWidth="18"/><circle cx={i.x} cy={i.y} r={Math.hypot(x2-i.x,y2-i.y)} fill="none" stroke={c} strokeWidth={w} strokeDasharray={lineDash(i)}/></>
:i.kind==='text'?<text className="tb-note" textAnchor={portrait&&i.x>displayWidth/2?'end':'start'} x={i.x} y={i.y} fill={c} fontSize="24" fontWeight="700">{i.label}</text>
:i.kind==='ball'?<><circle cx={i.x} cy={i.y} r={16*k} fill="transparent"/><Football cx={i.x} cy={i.y} r={11*k}/></>
:i.kind==='cone'?<><circle cx={i.x} cy={i.y} r={16*k} fill="transparent"/><path d={`M${i.x} ${i.y-13*k}L${i.x+11*k} ${i.y+9*k}H${i.x-11*k}Z`} fill="#f97316" stroke="#fff" strokeWidth="2" strokeLinejoin="round"/></>
:i.kind==='goal'?(()=>{const g=goalShape(i.x,i.y,x2,y2);return <><path d={g.mouth} stroke="transparent" strokeWidth="22"/><path d={g.net} fill="#e2e8f0" fillOpacity=".8" stroke="#64748b" strokeWidth="2" strokeLinejoin="round"/><path d={g.mesh} stroke="#94a3b8" strokeWidth="1"/><path d={g.mouth} stroke="#1f2937" strokeWidth="4" strokeLinecap="round"/></>;})()
:i.kind==='ladder'?(()=>{const l=ladderShape(i.x,i.y,x2,y2);return <><path d={`M${i.x} ${i.y}L${x2} ${y2}`} stroke="transparent" strokeWidth="30"/><path d={l.rails} stroke="#ca8a04" strokeWidth="3" strokeLinecap="round"/><path d={l.rungs} stroke="#eab308" strokeWidth="3" strokeLinecap="round"/></>;})()
:i.kind==='disc'?<><circle cx={i.x} cy={i.y} r={14*k} fill="transparent"/><ellipse cx={i.x} cy={i.y} rx={10*k} ry={6*k} fill="#fbbf24" stroke="#b45309" strokeWidth="1.5"/><ellipse cx={i.x} cy={i.y-k} rx={3.5*k} ry={2*k} fill="#f6f5f0"/></>
:i.kind==='pole'?<><circle cx={i.x} cy={i.y} r={16*k} fill="transparent"/><ellipse cx={i.x} cy={i.y+13*k} rx={6*k} ry={2.5*k} fill="rgba(0,0,0,.2)"/><rect x={i.x-2.5*k} y={i.y-17*k} width={5*k} height={30*k} rx={2*k} fill="#facc15" stroke="#1f2937" strokeWidth="1"/><path d={`M${i.x-2.5*k} ${i.y-9*k}h${5*k}M${i.x-2.5*k} ${i.y-k}h${5*k}M${i.x-2.5*k} ${i.y+7*k}h${5*k}`} stroke="#1f2937" strokeWidth={3*k}/></>
:i.kind==='mannequin'?<><circle cx={i.x} cy={i.y} r={18*k} fill="transparent"/><ellipse cx={i.x} cy={i.y+16*k} rx={9*k} ry={3*k} fill="rgba(0,0,0,.2)"/><circle cx={i.x} cy={i.y-12*k} r={5*k} fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="1.2"/><path d={`M${i.x-8*k} ${i.y+15*k}L${i.x-6*k} ${i.y-5*k}Q${i.x} ${i.y-8*k} ${i.x+6*k} ${i.y-5*k}L${i.x+8*k} ${i.y+15*k}Z`} fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="1.2" strokeLinejoin="round"/></>
:i.kind==='coach'?<><circle cx={i.x} cy={i.y} r={16*k} fill="#111827" stroke="#facc15" strokeWidth="2.5"/><text x={i.x} y={i.y+6*k} textAnchor="middle" fill="#facc15" fontSize={16*k} fontWeight="700">C</text>{showNames&&<text className="tb-label" x={i.x} y={i.y+36*k} textAnchor="middle" fill="#111827" fontSize={14*k} fontWeight="700">{i.label||tr('Coach')}</text>}</>
:<><circle cx={i.x} cy={i.y} r={17*k} fill={i.kind==='opponent'?AWAY:i.bib?BIBS[i.bib].fill:HOME} stroke={i.bib==='white'||i.bib==='yellow'?'#1f2937':'#fff'} strokeWidth="2.5"/>{showNumbers&&<text className="tb-num" x={i.x} y={i.y+6*k} textAnchor="middle" fill={i.kind!=='opponent'&&i.bib?BIBS[i.bib].text:'#fff'} fontSize={(i.kind==='player'&&i.number===undefined?13:16)*k} fontWeight="700">{i.kind==='player'?(i.number??i.label.split(' ').map(w=>w[0]).slice(0,2).join('')):(i.number??i.label)}</text>}{showNames&&(i.kind==='player'||i.number!==undefined)&&i.label&&<><text className="tb-label" x={i.x} y={i.y+38*k} textAnchor="middle" fill="#111827" fontSize={16*k} fontWeight="700">{shortName(i.label)}</text><title>{i.label}</title></>}</>}
 {selected===i.id&&tool==='select'&&(DRAWN.includes(i.kind)?<g data-selection="true"><circle data-endpoint="start" cx={i.x} cy={i.y} r="9" fill="#fff" stroke="#b45309" strokeWidth="3" style={{cursor:'crosshair'}}/><circle data-endpoint="end" cx={x2} cy={y2} r="9" fill="#fde68a" stroke="#b45309" strokeWidth="3" style={{cursor:'crosshair'}}/></g>:<circle data-selection="true" cx={i.x} cy={i.y} r={24*k} fill="none" stroke="#f59e0b" strokeWidth="3" pointerEvents="none"/>)}</g>;})}
   </svg>
   {!library?.loading&&!board.items.some(i=>i.kind==='player'||(!training&&i.kind==='opponent')||(training&&i.kind!=='opponent'))&&<div className="tb-empty">{disabled?tr('No XI on this board.'):training?tr('Training: put our players on from the left panel, add markers, poles and mini goals from the toolbar, then add moves to show the drill.'):tr('Put players on with + in the team panels, drag them in, or use “Load current XI”.')}</div>}
   {current&&tool==='select'&&<div className="tb-inspector"><strong>{current.kind==='player'?(current.label||`#${current.number??''}`):tr(({arrow:'Run',pass:'Pass',dribble:'Dribble',zone:'Zone',text:'Text',opponent:'Opponent',cone:'Cone',ball:'Ball',line:'Straight line',curve:'Curve',circle:'Circle',rect:'Box',ellipse:'Area',coach:'Coach',disc:'Marker',pole:'Pole',mannequin:'Mannequin',goal:'Mini goal',ladder:'Agility ladder'} as Record<string,string>)[current.kind]??current.kind)}</strong>
    {(current.kind==='player')&&<label>{tr('No.')}<input aria-label={tr('Shirt number')} type="number" min="0" max="99" value={current.number??''} disabled={disabled} onChange={e=>{const v=e.target.value===''?undefined:Math.max(0,Math.min(99,Math.round(Number(e.target.value))));commit({...board,items:board.items.map(i=>i.id===current.id?{...i,number:v}:i)});}}/></label>}
    {current.kind==='player'&&training&&<span className="tb-bib-pick" role="radiogroup" aria-label={tr('Bib')}>{([undefined,...BIB_ORDER] as (Bib|undefined)[]).map(b=><button key={b??'none'} type="button" role="radio" aria-checked={current.bib===b} aria-label={b?tr(BIBS[b].name):tr('No bib')} title={b?tr(BIBS[b].name):tr('No bib')} disabled={disabled} onClick={()=>commit({...board,items:board.items.map(i=>{if(i.id!==current.id)return i;const n={...i} as Item;if(b)n.bib=b;else delete n.bib;return n;})})}><i style={{background:b?BIBS[b].fill:HOME}}/></button>)}</span>}
    {(['text','opponent','coach'].includes(current.kind)||(current.kind==='player'&&!current.label))&&<input ref={edit} aria-label="Edit selected text" maxLength={80} value={current.label} placeholder={tr('Name')} disabled={disabled} onChange={e=>commit({...board,items:board.items.map(i=>i.id===current.id?{...i,label:e.target.value}:i)})}/>}
    {current.kind!=='player'&&<button disabled={disabled} title={tr('Duplicate selected')} aria-label={tr('Duplicate selected')} onClick={()=>{const copy={...current,id:crypto.randomUUID(),x:clamp(current.x+30,1000),y:clamp(current.y+30,640),...(current.x2!==undefined?{x2:clamp(current.x2+30,1000),y2:clamp((current.y2??current.y)+30,640)}:{})};commit({...board,items:[...board.items,copy]});setSelected(copy.id);}}><Copy size={15}/></button>}
    <button disabled={disabled} onClick={remove} aria-label={tr('Delete')} title={tr('Delete')}><Trash2 size={15}/></button>
    <button onClick={()=>setSelected(null)}>{tr('Done')}</button></div>}
  </div>
  {!training&&<aside className="tb-side tb-side-opp" aria-label={tr('Opponent')}>
   <header className="tb-side-head">{crest(oppName)}<div><strong>{oppName?teamTr(oppName):tr('Opponent')}</strong><small>{tr('{n} on the pitch',{n:oppOn})}</small></div></header>
   {!!opponentOptions?.length&&<label className="tb-opp-pick"><span className="tb-sr">{tr('Opponent team')}</span><select aria-label={tr('Opponent team')} disabled={disabled} value={opponentChoice??''} onChange={e=>onOpponentChange?.(e.target.value)}>{!opponentChoice&&<option value="">{tr('Choose a team')}</option>}{[true,false].map(league=>{const list=opponentOptions.filter(o=>o.league===league);return list.length?<optgroup key={String(league)} label={league?tr('Our league'):tr('Cup draw · other leagues')}>{list.map(({name:n})=><option key={n} value={n}>{teamTr(n)}{n===nextMatchOpponent?` · ${tr('next match')}`:''}</option>)}</optgroup>:null;})}</select></label>}
   {opponentXI&&<button className="tb-load" disabled={disabled} onClick={loadOpponent} title={tr('{team}: starting XI from their latest match ({date})',{team:teamTr(opponentXI.opponent),date:fixtureDateLabel(opponentXI.date,{day:'numeric',month:'short'})})}><Users size={14}/><span>{tr('Load opponent XI')}</span></button>}
   {oppPeople.length>0&&<label className="tb-search"><Search size={14} aria-hidden="true"/><input aria-label={tr('Search opponent players')} placeholder={tr('Search players')} value={oppQuery} onChange={e=>setOppQuery(e.target.value)}/></label>}
   {oppPeople.length>0?<ul className="tb-roster" aria-label={tr('Opponent squad')}>{theirs.map(p=>{const on=oppItem(p.number),name=personTr(p.name,p.nameTh);return <li key={p.number} data-on={on?'true':undefined}>
     <button className="tb-row" disabled={disabled&&!on} aria-pressed={!!on&&selected===on.id} title={on?name:`${name} · ${tr('drag onto the pitch, or click then click the pitch')}`}
      onPointerDown={on?undefined:e=>dockDown('opponent',e,`opp:${p.number}`)}
      onClick={()=>{if(on){setTool('select');setSelected(on.id);return;}if(dockDrag.current?.suppressClick){dockDrag.current=null;return;}dockDrag.current=null;if(add(placed('opponent',freeSpot('opponent',name),`opp:${p.number}`)))setTool('select');}}>
      {badge(p.number,AWAY,!!on)}<span>{shortName(name)}</span><small>{xiNumbers.has(p.number)&&opponentSquad?.length?<i className="tb-xi" title={tr('Started their latest match')}>XI</i>:null}{p.position??''}</small></button>
     <button className="tb-row-act" disabled={disabled} aria-label={on?tr('Take {name} off the pitch',{name}):tr('Put {name} on the pitch',{name})} onClick={()=>on?takeOff([on.id]):(add(placed('opponent',freeSpot('opponent',name),`opp:${p.number}`))&&setTool('select'))}>{on?<Minus size={14}/>:<Plus size={14}/>}</button></li>;})}</ul>
    :<p className="tb-opp-note">{opponentChoice?tr('No official squad for this team yet.'):tr('Choose a team, or place opponents by hand.')}</p>}
   {opponentXI&&<p className="tb-opp-note">{tr('Starting XI from {date} · {score}',{date:fixtureDateLabel(opponentXI.date,{day:'numeric',month:'short'}),score:`${teamTr(opponentXI.home)} ${opponentXI.homeScore}–${opponentXI.awayScore} ${teamTr(opponentXI.away)}`})}</p>}
   <div className="tb-side-foot">{dockButton('opponent','● Opponent','Opponent')}
    {items.some(i=>i.kind==='opponent')&&<button className="tb-load tb-clear" disabled={disabled} onClick={clearOpponents}><Eraser size={14}/><span>{tr('Clear opponents')}</span></button>}</div>
  </aside>}
 </div>
 <div className="tb-bottom" role="group" aria-label={tr('Animation')}>
  <label className="tb-select"><span className="tb-sr">{tr('Pitch view')}</span><select aria-label={tr('Pitch view')} disabled={disabled} value={plain?'plain':half?'half':'full'} onChange={e=>{const v=e.target.value;setHalf(v==='half');if((v==='plain')!==plain){const next={...board};if(v==='plain')next.plain=true;else delete next.plain;commit(next);}}}><option value="full">{tr('Full pitch')}</option><option value="half">{tr('Left half pitch')}</option><option value="plain">{tr('No pitch markings')}</option></select></label>
  <label className="tb-check"><input type="checkbox" checked={showNames} onChange={e=>setShowNames(e.target.checked)}/>{tr('Names')}</label>
  <label className="tb-check"><input type="checkbox" checked={showNumbers} onChange={e=>setShowNumbers(e.target.checked)}/>{tr('Shirt numbers')}</label>
  <span className="tb-bottom-gap" aria-hidden="true"/>
  <div className="tb-timeline">
   <button className="tb-play" aria-label={playT!==null?tr('Pause'):tr('Play')} title={frameCount<2?tr('Add a second frame first: press + and move players.'):undefined} disabled={frameCount<2||recording} onClick={()=>playT!==null?stopPlay():startPlay()}>{playT!==null?<Pause size={15}/>:<Play size={15}/>}</button>
   <span className="tb-timeline-label">{tr('Moves')}</span>
   <button className="tb-icon" aria-label={tr('Previous move')} disabled={frame<=0||recording||playT!==null} onClick={()=>{setFrame(frame-1);setSelected(null);}}><ChevronLeft size={15}/></button>
   <div className="tb-frames">{Array.from({length:frameCount},(_,k)=><button key={k} aria-label={`${tr('Frame')} ${k+1}`} aria-pressed={playT===null?frame===k:Math.min(frameCount-1,Math.floor(playT))===k} disabled={recording} onClick={()=>{stopPlay();setFrame(k);setSelected(null);}}>{k+1}</button>)}</div>
   <button className="tb-icon" aria-label={tr('Next move')} disabled={frame>=frameCount-1||recording||playT!==null} onClick={()=>{setFrame(frame+1);setSelected(null);}}><ChevronRight size={15}/></button>
   <button className="tb-add-frame" aria-label={tr('Add frame')} title={tr('Add frame: copy this moment, then move players')} disabled={disabled||frames.length>=30||recording} onClick={addFrame}><Plus size={14} aria-hidden="true"/><span aria-hidden="true">{tr('Add move')}</span></button>
   {frame>0&&<button className="tb-icon" aria-label={tr('Delete frame')} title={tr('Delete frame')} disabled={disabled||recording} onClick={deleteFrame}><Trash2 size={14}/></button>}
   <label className="tb-select"><span className="tb-sr">{tr('Speed')}</span><select aria-label={tr('Speed')} value={speed} disabled={recording} onChange={e=>setSpeed(Number(e.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option></select></label>
   <button className="tb-icon" aria-label={tr('Loop')} title={tr('Loop')} aria-pressed={loop} disabled={recording} onClick={()=>setLoop(!loop)}><Repeat size={14}/></button>
  </div>
  <p className="tb-status" aria-live="polite">{library?.loading?tr('Loading board…'):library?.busy?tr('Working…'):disabled?tr('Read only'):message||hint}{half?' · '+tr('Right half hidden, not deleted'):''}</p>
 </div>
 {ghost&&<div className="tb-ghost" style={{left:ghost.x,top:ghost.y}} aria-hidden="true">{(()=>{const sp=ghost.player?squad.find(s=>s.id===ghost.player):undefined;return sp?<svg width={46} height={46} viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill={HOME} stroke="#fff" strokeWidth="2.5"/><text x="20" y="25.5" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700" fontFamily="Arial">{sp.shirtNumber??''}</text></svg>:chip(ghost.kind,44);})()}</div>}
 </section>;
}
