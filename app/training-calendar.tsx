'use client';
import {useEffect,useState} from 'react';
import {plannerItems,type TrainingState} from '@/application/training';
import {useWorkspaceHeaders} from './club-workspace';
export function TrainingCalendarAgenda({enabled=false}:{enabled?:boolean}){
 const headers=useWorkspaceHeaders();const [state,setState]=useState<TrainingState|null>(null);
 useEffect(()=>{if(!enabled)return;let active=true;fetch('/api/training',{headers,cache:'no-store'}).then(async r=>{if(r.ok&&active)setState(await r.json());}).catch(()=>{});return()=>{active=false;};},[headers,enabled]);
 return <section aria-label="Training and operations"><h2>Training & football operations</h2><a href="/training">Open weekly Training Planner</a>{state?plannerItems(state).filter(i=>i.kind!=='match').map(i=><p key={i.key}><a href={i.href}>{i.date} · {i.title}</a> · {i.status} {i.relativeDay}</p>):<p>Open the planner with Training or Football Operations access.</p>}{state&&!state.sessions.length&&!state.operations.length&&<p>No training or football operations recorded.</p>}</section>;
}
