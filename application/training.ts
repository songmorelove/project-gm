import {z} from 'zod';
import {requireClubAction,type AuthorizationContext,type ClubSeasonScope} from './authorization';
import {phaseCodes} from './master-tactics';

export const sessionTypes=['TRAINING','RECOVERY','MATCH_PREP','SET_PIECE','TACTICAL','TECHNICAL','PHYSICAL','VIDEO_MEETING','OTHER'] as const;
export const operationTypes=['TEAM_MEETING','VIDEO_MEETING','MATCHDAY_MEETING','RECOVERY','TRAVEL','MEDIA','REST','OTHER'] as const;
export const scheduleStatuses=['PLANNED','CONFIRMED','COMPLETED','CANCELLED'] as const;
export const participationStates=['FULL','MODIFIED','RECOVERY','ABSENT','NOT_SELECTED','UNKNOWN'] as const;
export const trainingPhases=Object.values(phaseCodes);
const text=z.string().trim().max(4000);
const title=z.string().trim().min(1).max(120);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===v;});
const time=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const identity=z.string().min(1).max(120);
export const trainingReferenceSchema=z.object({kind:z.enum(['MASTER_TACTIC','FIXTURE_PLAN','OPPONENT_REPORT']),id:identity,revision:z.number().int().positive()}).strict();
export const trainingBlockSchema=z.object({title,type:title,durationMinutes:z.number().int().min(1).max(1440).nullable(),objective:text,notes:text,phase:z.enum(['BASE','IN_POSSESSION','OUT_OF_POSSESSION','POSSESSION_WON','POSSESSION_LOST']).nullable()}).strict();
export const participationSchema=z.object({playerId:identity,planned:z.enum(participationStates),actual:z.enum(participationStates),notes:text}).strict();
const common={title,date,startTime:time,endTime:time.nullable(),location:text,notes:text,status:z.enum(scheduleStatuses),matchId:identity.nullable()};
export const sessionSchema=z.object({...common,type:z.enum(sessionTypes),objective:text,intensity:z.enum(['UNKNOWN','LOW','MODERATE','HIGH']),blocks:z.array(trainingBlockSchema).max(30),participation:z.array(participationSchema).max(100),references:z.array(trainingReferenceSchema).max(3)}).strict().superRefine((v,c)=>{
 if(v.endTime!==null&&v.endTime<=v.startTime)c.addIssue({code:'custom',message:'End time must follow start time.'});
 if(new Set(v.participation.map(p=>p.playerId)).size!==v.participation.length)c.addIssue({code:'custom',message:'Duplicate participation.'});
 if(new Set(v.references.map(r=>r.kind)).size!==v.references.length)c.addIssue({code:'custom',message:'Duplicate reference.'});
 if(v.references.some(r=>r.kind!=='MASTER_TACTIC')&&!v.matchId)c.addIssue({code:'custom',message:'Fixture references require a Match.'});
 const minutes=v.blocks.reduce((n,b)=>n+(b.durationMinutes??0),0);
 if(v.endTime&&minutes>timeMinutes(v.endTime)-timeMinutes(v.startTime))c.addIssue({code:'custom',message:'Blocks exceed scheduled duration.'});
});
export const operationSchema=z.object({...common,type:z.enum(operationTypes)}).strict().refine(v=>v.endTime===null||v.endTime>v.startTime,'End time must follow start time.');
const revision={id:z.string().uuid().nullable(),expectedRevision:z.number().int().min(1).max(1000000).nullable()};
const commandSchema=z.discriminatedUnion('kind',[
 z.object({...revision,kind:z.literal('session'),content:sessionSchema}).strict(),
 z.object({...revision,kind:z.literal('operation'),content:operationSchema}).strict(),
]).refine(v=>(v.id===null)===(v.expectedRevision===null),'ID and revision must be supplied together.');
export type TrainingSession=z.infer<typeof sessionSchema>;
export type FootballOperation=z.infer<typeof operationSchema>;
export type TrainingCommand=z.infer<typeof commandSchema>;
export type TrainingReference=z.infer<typeof trainingReferenceSchema>;
export type ReferenceSnapshot=TrainingReference&{title:string;capturedAt:string};
export type TrainingRecord={id:string;owner_club_id:string;season_id:string;revision:number;data_category:'InternalData';updated_at:string;updated_by:string;content:TrainingSession;reference_snapshots:ReferenceSnapshot[]};
export type OperationRecord=Omit<TrainingRecord,'content'|'reference_snapshots'>&{content:FootballOperation};
export type TrainingMatch={id:string;date:string|null;title:string;time:string|null};
export type TrainingState={clubId:string;seasonId:string;canWriteTraining:boolean;canWriteOperations:boolean;sessions:TrainingRecord[];operations:OperationRecord[];matches:TrainingMatch[];players:{id:string;name:string}[];references:(TrainingReference&{title:string;matchId:string|null})[]};
export interface TrainingRepository{
 load(context:AuthorizationContext,scope:ClubSeasonScope):Promise<TrainingState>;
 save(context:AuthorizationContext,scope:ClubSeasonScope,command:TrainingCommand):Promise<TrainingRecord|OperationRecord>;
}
export class TrainingInvalid extends Error{}
export class TrainingConflict extends Error{}
export function validateTraining(value:unknown):TrainingCommand{const r=commandSchema.safeParse(value);if(!r.success)throw new TrainingInvalid('Invalid training or operations record.');return r.data;}
export class TrainingService{
 constructor(private repository:TrainingRepository){}
 save(context:AuthorizationContext,scope:ClubSeasonScope,value:unknown){const c=validateTraining(value);requireClubAction(context,scope.clubId,c.kind==='session'?'training:write':'football_operations:write');return this.repository.save(context,scope,c);}
}
function timeMinutes(t:string){const [h,m]=t.split(':').map(Number);return h*60+m;}
export function matchDayLabel(sessionDate:string,matchDate:string|null):string|null{
 if(!date.safeParse(sessionDate).success||!matchDate||!date.safeParse(matchDate).success)return null;
 const days=Math.round((Date.parse(sessionDate+'T00:00:00Z')-Date.parse(matchDate+'T00:00:00Z'))/86400000);return days===0?'MD':`MD${days>0?'+':''}${days}`;
}
export type PlannerItem={key:string;kind:'match'|'session'|'operation';date:string;title:string;href:string;status:string;relativeDay:string|null};
export function plannerItems(state:TrainingState):PlannerItem[]{
 const matches=[...new Map(state.matches.map(m=>[m.id,m])).values()];
 return [...matches.filter(m=>m.date).map(m=>({key:'match:'+m.id,kind:'match' as const,date:m.date!,title:m.title,href:'/matches/'+encodeURIComponent(m.id),status:'Canonical Match',relativeDay:null})),
 ...state.sessions.map(s=>({key:'session:'+s.id,kind:'session' as const,date:s.content.date,title:s.content.title,href:'/training?session='+s.id,status:s.content.status,relativeDay:matchDayLabel(s.content.date,matches.find(m=>m.id===s.content.matchId)?.date??null)})),
 ...state.operations.map(o=>({key:'operation:'+o.id,kind:'operation' as const,date:o.content.date,title:o.content.title,href:'/training?operation='+o.id,status:o.content.status,relativeDay:null}))].sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key));
}
export function blankTraining(date:string,matchId:string|null=null):TrainingSession{return {title:'',date,startTime:'09:00',endTime:null,location:'',notes:'',status:'PLANNED',matchId,type:matchId?'MATCH_PREP':'TRAINING',objective:'',intensity:'UNKNOWN',blocks:[],participation:[],references:[]};}
export function blankOperation(date:string):FootballOperation{return {title:'',date,startTime:'09:00',endTime:null,location:'',notes:'',status:'PLANNED',matchId:null,type:'TEAM_MEETING'};}
