import {z} from 'zod';
import {formations} from './tactic-shapes';
import type {FormationName} from './contracts';

const playerId=z.string().regex(/^PLY_\d{6}$/);
const name=z.string().trim().min(1).max(120);
const source=z.object({id:z.string().max(80),name,revision:z.number().int().positive().nullable()}).strict().nullable().optional();
// Board v7 (owner, 18 Nov 2026: "ผมชอบอันนี้ ออกแบบของเราให้ที"): more drawing tools (plain line, curved arrow, circle,
// box, area) and per-object style (colour incl. black and green, weight, opacity, line style). All optional, so boards
// saved before keep their meaning.
// Training mode (owner, 22 Nov 2026: "โหมดแค่ทีมเรา ไว้โค้ชอาจไว้ทำแบบฝึกซ้อม"): drill equipment (flat markers, poles,
// mannequins, mini goals, agility ladders), the coach, and training bibs on our players.
export const BOARD_KINDS=['player','opponent','ball','cone','arrow','pass','dribble','zone','text','line','curve','circle','rect','ellipse',
 'coach','disc','pole','mannequin','goal','ladder'] as const;
export const BIBS=['yellow','orange','green','blue','white','black'] as const;
export const boardItemSchema=z.object({
 id:z.string().min(1).max(80),kind:z.enum(BOARD_KINDS),
 x:z.number().finite().min(0).max(1000),y:z.number().finite().min(0).max(640),
 x2:z.number().finite().min(0).max(1000).optional(),y2:z.number().finite().min(0).max(640).optional(),label:z.string().max(160),
 number:z.number().int().min(0).max(99).optional(),color:z.enum(['white','yellow','red','blue','black','green']).optional(),
 w:z.number().int().min(1).max(10).optional(),o:z.number().min(.1).max(1).optional(),dash:z.enum(['solid','dashed','dotted']).optional(),
 bib:z.enum(BIBS).optional(),
}).strict().refine(i=>(i.x2===undefined)===(i.y2===undefined),'Both endpoints are required');
// Animation frames after the first: where each moved piece stands in that frame (unlisted pieces stay put).
const boardFrame=z.record(z.string().min(1).max(80),z.tuple([z.number().finite().min(0).max(1000),z.number().finite().min(0).max(640)]));
// mode: 'training' shows our team only with the drill tools (no mode = a match board, both teams); plain: no pitch markings.
export const boardSchema=z.object({name,items:z.array(boardItemSchema).max(200),half:z.boolean().optional(),frames:z.array(boardFrame).max(30).optional(),source,
 mode:z.enum(['match','training']).optional(),plain:z.boolean().optional()}).strict().refine(b=>new Set(b.items.map(i=>i.id)).size===b.items.length,'Duplicate board object');
export const plannerSchema=z.object({name,formation:z.custom<FormationName>(v=>typeof v==='string'&&Object.hasOwn(formations,v)),slots:z.record(z.array(playerId).max(100).refine(ids=>new Set(ids).size===ids.length,'Duplicate player in position'))}).strict().refine(p=>Object.keys(p.slots).every(k=>formations[p.formation]?.some(s=>s.id===k)),'Unknown formation position');
export type CoachingBoard=z.infer<typeof boardSchema>;
export type PlannerDocument=z.infer<typeof plannerSchema>;
export type DocumentKind='planner'|'board';
export type CoachingDocument={id:string;kind:DocumentKind;revision:number;payload:PlannerDocument|CoachingBoard;updated_at:string;data_category:'InternalData'};
export function parseDocument(kind:DocumentKind,value:unknown){return kind==='planner'?plannerSchema.parse(value):boardSchema.parse(value);}
export const documentCommand=z.object({id:z.string().uuid(),expectedRevision:z.number().int().nonnegative(),kind:z.enum(['planner','board']),payload:z.unknown()}).strict();

// Depth choices may repeat across positions, but a Line Up must never repeat a player.
// Ambiguous first choices are left empty for the coach to resolve explicitly.
export function plannerLineUp(plan:PlannerDocument){
 const used=new Set<string>(),duplicates:string[]=[];
 const places=Object.fromEntries(formations[plan.formation].map(s=>{const id=plan.slots[s.id]?.[0]??null;if(id&&used.has(id)){duplicates.push(s.id);return[s.id,null];}if(id)used.add(id);return[s.id,id];}));
 return{places,duplicates,xi:[...used]};
}
