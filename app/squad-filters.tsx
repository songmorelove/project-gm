"use client";
import {useState} from 'react';
import {SlidersHorizontal} from 'lucide-react';
import {Popover,PopoverTrigger,PopoverContent} from '@/components/ui/popover';
export const emptySquadFilters={group:'All',position:'',nationality:'',foot:'',age:'',contract:''};
export type SquadFilters=typeof emptySquadFilters;
export const positionGroup=(code:string|null)=>code==='GK'?'GK':['CB','RB','LB','RWB','LWB'].includes(code??'')?'DEF':['DM','CM','AM'].includes(code??'')?'MID':['ST','CF','RW','LW'].includes(code??'')?'ATT':'Unknown';
export function SquadFilterMenu({value,onChange,nationalities,positions,count}:{value:SquadFilters;onChange:(value:SquadFilters)=>void;nationalities:string[];positions:string[];count:number}){
 const [open,setOpen]=useState(false);const active=Object.entries(value).filter(([k,v])=>v&&!(k==='group'&&v==='All')).length;
 const field=(key:keyof SquadFilters,label:string,options:string[])=> <label>{label}<select aria-label={label} value={value[key]} onChange={e=>onChange({...value,[key]:e.target.value})}><option value="">Any</option>{options.map(v=><option key={v}>{v}</option>)}</select></label>;
 return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger className="squad-filter-trigger"><SlidersHorizontal size={16}/> Filters{active>0&&<span>{active}</span>}</PopoverTrigger><PopoverContent align="end" className="squad-filter-panel" aria-label="Squad filters"><header><strong>Filter squad</strong><button onClick={()=>onChange({...emptySquadFilters})}>Clear filters</button></header><fieldset><legend>Position group</legend><div className="squad-filter-groups">{['All','GK','DEF','MID','ATT','Unknown'].map(group=><button key={group} aria-pressed={value.group===group} onClick={()=>onChange({...value,group,position:''})}>{group}</button>)}</div></fieldset><div className="squad-filter-fields">{field('position','Exact position',positions)}{field('nationality','Nationality',[...nationalities,'Unknown'])}{field('foot','Preferred foot',['Right','Left','Both','Unknown'])}{field('age','Age',['Under 21','21–25','26–30','Over 30','Unknown'])}{field('contract','Contract expiry',['Recorded','Unknown','2026','2027','2028'])}</div><footer><span role="status">{count} players match</span><button onClick={()=>setOpen(false)}>Show players</button></footer></PopoverContent></Popover>;
}
