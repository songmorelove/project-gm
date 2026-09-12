"use client";
import {boundedFetch as fetch} from '@/application/request';
import { useWorkspaceHeaders } from './club-workspace';
import "./match-centre.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Match, SquadPlayer } from "@/application/contracts";
import { blankFixturePlan, snapshotFixturePlan, type FixturePlan, type SaveFixturePlan } from "@/application/fixture-plans";
import type { MasterTactic } from "@/application/master-tactics";
import { TacticsView, type TacticEditorPersistence } from "./tactics";

export function MatchCentre({match,squad}: {match:Match;squad:readonly SquadPlayer[]}) {
  const workspaceHeaders=useWorkspaceHeaders();
  const [loaded,setLoaded]=useState<{plan:FixturePlan|null;canWrite:boolean}|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    let cancelled=false;
    fetch("/api/match-plan?match="+encodeURIComponent(match.id),{cache:"no-store",headers:workspaceHeaders}).then(async r=>{
      if(!r.ok) throw new Error("Match preparation is unavailable or access is denied.");
      const data=await r.json();
      if(!cancelled)setLoaded(data);
    }).catch(()=>{if(!cancelled)setError("Match preparation is unavailable or access is denied.");});
    return ()=>{cancelled=true;};
  },[match.id,workspaceHeaders]);
  return <main className="match-centre">
    <nav className="gm-page-links" aria-label="Match context"><Link href="/#fixtures">← Fixtures</Link>
    <Link href={'/opponents?match='+encodeURIComponent(match.id)}>Opponent Report →</Link>
    <Link href={'/training?match='+encodeURIComponent(match.id)}>Match-prep training →</Link></nav>
    <header className="tactics-heading"><div><span>MATCH CENTRE · CANONICAL MATCH FACTS</span><h1>{match.homeClubName} vs {match.awayClubName}</h1>
    <p>{match.fixture.competition} · Matchday {match.fixture.matchday} · {match.status}</p>
    <p>{match.fixture.date} · {match.fixture.time} ICT · {match.fixture.venue ?? "Venue unknown"}</p></div></header>
    {error && <p role="alert">{error}</p>}
    {!loaded&&!error&&<p role="status">Loading match preparation…</p>}
    {loaded&&<PlanWorkspace match={match} squad={squad} initial={loaded.plan} canWrite={loaded.canWrite}/>}
  </main>;
}
function PlanWorkspace({match,squad,initial,canWrite}:{match:Match;squad:readonly SquadPlayer[];initial:FixturePlan|null;canWrite:boolean}) {
  const workspaceHeaders=useWorkspaceHeaders();
  const initialDraft:SaveFixturePlan=initial?{...initial,expectedRevision:initial.revision}:blankFixturePlan();
  const draft=useRef(initialDraft);
  const saved=useRef(initialDraft);
  const [selection,setSelection]=useState({xi:initialDraft.plannedXi,bench:initialDraft.plannedBench});
  const [source,setSource]=useState(initialDraft.sourceMasterTacticId);
  const [sourceRevision,setSourceRevision]=useState(initialDraft.sourceMasterTacticRevision);
  const [hasPlan,setHasPlan]=useState(Boolean(initial));
  const [library,setLibrary]=useState<MasterTactic[]>([]);
  const [message,setMessage]=useState("");
  const [generation,setGeneration]=useState(0);
  const [saving,setSaving]=useState(false);
  const persistence=useMemo<TacticEditorPersistence>(()=>({
    load:async()=>({canWrite,tactics:draft.current.id || draft.current.sourceMasterTacticId ? [{...draft.current.tactic,id:draft.current.id??"",revision:draft.current.expectedRevision??0,isActive:true,isDefault:false}]:[]}),
    save:async command=>{
      setSaving(true);
      try {
        const next={...draft.current,tactic:command.tactic};
        const r=await fetch("/api/match-plan?match="+encodeURIComponent(match.id),{method:"POST",headers:{"Content-Type":"application/json",...workspaceHeaders},body:JSON.stringify(next)});
        if(!r.ok)throw new Error(r.status===409?"Plan changed. Reload before saving.":"Save failed. Draft retained.");
        const {plan}=await r.json() as {plan:FixturePlan};
        draft.current={...plan,expectedRevision:plan.revision};saved.current=structuredClone(draft.current);
        setSelection({xi:plan.plannedXi,bench:plan.plannedBench});setSource(plan.sourceMasterTacticId);
        setSourceRevision(plan.sourceMasterTacticRevision);setHasPlan(true);setMessage("Saved match preparation.");
        return {...plan.tactic,id:plan.id,revision:plan.revision,isActive:true,isDefault:false};
      } finally {setSaving(false);}
    },
    cancel:()=>{draft.current=structuredClone(saved.current);setSelection({xi:saved.current.plannedXi,bench:saved.current.plannedBench});}
  }),[canWrite,match.id,workspaceHeaders]);
  async function loadLibrary(){
    try { const r=await fetch("/api/tactics",{cache:"no-store",headers:workspaceHeaders});if(!r.ok)throw new Error();setLibrary((await r.json()).tactics);setMessage("Choose a readable Master Tactic. Planned XI and bench remain empty.");}
    catch{setMessage("Master Tactics unavailable or access denied.");}
  }
  async function importMaster(master:MasterTactic) {
    if(hasPlan||saving)return;
    setSaving(true);
    try {
      const command=snapshotFixturePlan(master);
      const r=await fetch("/api/match-plan?match="+encodeURIComponent(match.id),{method:"POST",headers:{"Content-Type":"application/json",...workspaceHeaders},body:JSON.stringify(command)});
      if(!r.ok)throw new Error();
      const {plan}=await r.json() as {plan:FixturePlan};
      draft.current={...plan,expectedRevision:plan.revision};saved.current=structuredClone(draft.current);
      setSource(plan.sourceMasterTacticId);setSourceRevision(plan.sourceMasterTacticRevision);setSelection({xi:[],bench:[]});setHasPlan(true);setGeneration(n=>n+1);setMessage("Snapshot created. Planned match squad remains unselected.");
    } catch {setMessage("Snapshot was not created. Reload the source and try again.");}
    finally {setSaving(false);}
  }
  function selectPlayer(id:string,value:string){
    const xi=selection.xi.filter(p=>p!==id),bench=selection.bench.filter(p=>p!==id);
    if(value==="XI"){if(xi.length===11){setMessage("Planned Starting XI cannot exceed 11.");return;}xi.push(id);}
    if(value==="BENCH")bench.push(id);
    draft.current={...draft.current,plannedXi:xi,plannedBench:bench};setSelection({xi,bench});setMessage("Unsaved planned squad changes. Save the tactical plan to persist all preparation.");
  }
  return <>
    <section className="match-preparation" aria-label="Match preparation">
      <h2>Internal match preparation</h2><p>Planned selections are not an official lineup or historical participation.</p>
      <p>Source Master Tactic: {source??"Blank plan"}{source&&` · revision ${sourceRevision}`}</p>
      {!hasPlan&&canWrite&&<><button disabled={saving} type="button" onClick={loadLibrary}>Create from Master Tactic</button>
        {library.map(m=><button disabled={saving} key={m.id} type="button" onClick={()=>importMaster(m)}>{m.name} · revision {m.revision}</button>)}</>}
      <details><summary>How tactical assignments differ from the planned squad</summary><p>Copying tactical assignments does not select the planned match squad. Staff select XI and bench below; tactical markers may use any active club-season Squad member.</p></details>
      {message&&<p role="status">{message}</p>}
      <h2>Planned Match Squad</h2><p>Planned Starting XI: {selection.xi.length}/11 · Planned Bench: {selection.bench.length}</p>
      <details><summary>Edit / view planned squad</summary><div className="planned-squad">{squad.map(p=><label key={p.id}><span>{p.name}</span><select aria-label={`Planned selection for ${p.name}`} disabled={!canWrite||saving} value={selection.xi.includes(p.id)?"XI":selection.bench.includes(p.id)?"BENCH":""} onChange={e=>selectPlayer(p.id,e.target.value)}>
        <option value="">Not selected</option><option value="XI">Planned Starting XI</option><option value="BENCH">Planned Bench</option></select></label>)}</div></details>
    </section>
    <div inert={saving}><TacticsView key={generation} squad={squad} fixturePersistence={persistence}/></div>
  </>;
}
