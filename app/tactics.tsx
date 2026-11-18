"use client";
import {boundedFetch as fetch} from '@/application/request';
import {planLoadFailure,planSaveFailure} from '@/application/plan-feedback';
import { useWorkspaceHeaders, useClubWorkspace } from './club-workspace';
import {TacticSelectionBoard,PREVIEW_BENCH_LIMIT} from './tactic-selection-board';
import {linkedSlots} from '@/application/linked-shapes';
import {TacticalBoard} from './tactical-board';
import {initialTactic,tacticSelectionUrl} from '@/application/tactic-selection';
import {fingerprint,useUnsavedChanges} from './coaching-library';
import {PlanLibraryMenu} from './plan-library-menu';
import {useCoachingConfirm} from './coaching-confirm';
import {plannerLineUp,plannerSchema,type CoachingDocument} from '@/application/coaching-documents';

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  Check,
  ChevronDown,
  CircleDot,
  GripVertical,
  Save,
  ShieldCheck,
  UserMinus,
  UsersRound,
} from "lucide-react";

import type {
  FormationName,
  SquadPlayer,
  Tactic,
  TacticPhase,
  TacticPhaseFormations,
  TacticPlacements,
} from "@/application/contracts";

import { emptyTactic, type MasterTactic } from "@/application/master-tactics";

import { tacticalPhases, formations, formationNames, defaultPhaseFormations, createEmptyPlacements } from "@/application/tactic-shapes";
import {displayLocale} from '../application/display-locale.mjs';

function playerInitials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function formatLastEdited(value: string | null) {
  if (!value) return "Not saved";
  return new Intl.DateTimeFormat(displayLocale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function SquadPlayerCard({ player, selected, onSelect, onPointerDown, readOnly = false }: {
  readOnly?: boolean;
  player: SquadPlayer;
  selected: boolean;
  onSelect: () => void;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      aria-pressed={selected}
      className={`tactic-squad-player${selected ? " selected" : ""}`}
      data-tactic-player-id={player.id}
      onClick={(event) => { event.stopPropagation(); onSelect(); }}
      onPointerDown={onPointerDown}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      role={readOnly ? undefined : "button"}
      tabIndex={readOnly ? undefined : 0}
    >
      {!readOnly && <GripVertical aria-hidden="true" size={14} />}
      <span className="tactic-player-number">{player.shirtNumber ?? "—"}</span>
      <span className="tactic-player-avatar">{playerInitials(player.name)}</span>
      <span className="tactic-player-copy"><strong>{player.name}</strong><small>{player.positionCode ?? "UNMAPPED"} · {player.nationality}</small></span>
      <ChevronDown aria-hidden="true" size={13} />
    </div>
  );
}

export type TacticEditorRecord = Tactic & {id: string; revision: number; isActive: boolean; isDefault: boolean};
export type TacticEditorPersistence = {
  load: () => Promise<{tactics: TacticEditorRecord[]; canWrite: boolean}>;
  save: (value: {id:string|null; expectedRevision:number|null; isActive:boolean; isDefault:boolean; tactic:Tactic}) => Promise<TacticEditorRecord>;
  cancel: () => void;
};
export function TacticsView({ squad, fixturePersistence }: { squad: readonly SquadPlayer[]; fixturePersistence?: TacticEditorPersistence }) {
  const workspaceHeaders=useWorkspaceHeaders();
  const workspace=useClubWorkspace();
  const [activePhase, setActivePhase] = useState<TacticPhase>(fixturePersistence ? "formation" : "in-possession");
  const [tacticName, setTacticName] = useState("Untitled Master Tactic");
  const [baseFormation, setBaseFormation] = useState<FormationName>("4-3-3");
  const [phaseFormations, setPhaseFormations] = useState<TacticPhaseFormations>(defaultPhaseFormations);
  const [placements, setPlacements] = useState<TacticPlacements>(() => createEmptyPlacements(defaultPhaseFormations));
  const [xiPlayerIds, setXiPlayerIds] = useState<string[]>([]);
  const [editorView,setEditorView]=useState<'tactics'|'board'>('tactics');
  const [boardOpened,setBoardOpened]=useState(false);
  const [benchPlayerIds, setBenchPlayerIds] = useState<string[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [lastEdited, setLastEdited] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<"idle" | "saved">("idle");
  const [isHydrated, setIsHydrated] = useState(false);
  const [tactics, setTactics] = useState<TacticEditorRecord[]>([]);
  const [selectedTactic, setSelectedTactic] = useState<TacticEditorRecord | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [libraryLoadError,setLibraryLoadError]=useState('');
  const [libraryLoaded,setLibraryLoaded]=useState(false);
  const [error, setError] = useState("");
  const [depthPlans,setDepthPlans]=useState<CoachingDocument[]>([]);
  const confirmation=useCoachingConfirm();
  const [importMessage,setImportMessage]=useState('');
  const draft={version:1 as const,name:tacticName,baseFormation,phaseFormations,placements,xiPlayerIds,benchPlayerIds,lastEdited:''};
  const comparable=(t:Tactic)=>({name:t.name,baseFormation:t.baseFormation,phaseFormations:t.phaseFormations,placements:t.placements,xiPlayerIds:t.xiPlayerIds,benchPlayerIds:t.benchPlayerIds});
  const lineUpDirty=isHydrated&&fingerprint(comparable(draft))!==fingerprint(comparable(selectedTactic??emptyTactic()));
  useUnsavedChanges(lineUpDirty);
  const [pointerDraggingId, setPointerDraggingId] = useState<string | null>(null);
  const [pointerDropTarget, setPointerDropTarget] = useState<string | null>(null);
  const pointerDragRef = useRef<{ playerId: string; startX: number; startY: number; moved: boolean } | null>(null);
  const suppressPointerClickRef = useRef(false);
  const pointerDropHandlerRef = useRef<(playerId: string, x: number, y: number) => void>(() => undefined);

  const playerMap = useMemo(() => new Map(squad.map((player) => [player.id, player])), [squad]);
  const activeFormation = phaseFormations[activePhase];
  const activeSlots = formations[activeFormation];
  const activePlacements = placements[activePhase];
  const benchPlayers = benchPlayerIds.map((id) => playerMap.get(id)).filter((player): player is SquadPlayer => Boolean(player));
  const remainingPlayers = squad.filter((player) => !xiPlayerIds.includes(player.id) && !benchPlayerIds.includes(player.id));
  const selectedPlayer = selectedPlayerId ? playerMap.get(selectedPlayerId) ?? null : null;

  const restore = useCallback((tactic: TacticEditorRecord | null) => {
    if (!fixturePersistence && typeof window !== 'undefined') {
      window.history.replaceState(window.history.state, '', tacticSelectionUrl(window.location.href, tactic?.id ?? null));
    }
    const saved = tactic ?? (fixturePersistence ? {...emptyTactic(),name:"Fixture tactical plan"} : emptyTactic());
    setSelectedTactic(tactic);
    setTacticName(saved.name);
    setBaseFormation(saved.baseFormation);
    setPhaseFormations(structuredClone(saved.phaseFormations));
    setPlacements(structuredClone(saved.placements));
    setXiPlayerIds([...saved.xiPlayerIds]);
    setBenchPlayerIds([...saved.benchPlayerIds]);
    setLastEdited(saved.lastEdited || null);
    setIsActive(tactic?.isActive ?? true);
    setIsDefault(tactic?.isDefault ?? false);
    setSelectedPlayerId(null);
    setSaveFeedback(tactic ? "saved" : "idle");
  }, [fixturePersistence]);

  async function reloadLibrary(){
    if(busy)return;setBusy(true);setRefreshing(true);setLibraryLoadError('');
    try{const r=await fetch('/api/tactics',{cache:'no-store',headers:workspaceHeaders});if(!r.ok)throw Error(planLoadFailure(r.status));const data=await r.json();setTactics(data.tactics);setCanWrite(data.canWrite);setLibraryLoaded(true);}
    catch(e){setLibraryLoadError(e instanceof Error?e.message:'Could not refresh plans.');}finally{setBusy(false);setRefreshing(false);}
  }
  async function openTactic(t:TacticEditorRecord|null){if(lineUpDirty&&!await confirmation.confirm('Replace unsaved Line Up changes?'))return;restore(t);setError('');setImportMessage('');}
  async function loadDepthPlans(){setError('');try{const r=await fetch('/api/coaching-documents?kind=planner',{headers:workspaceHeaders,cache:'no-store'});const data=await r.json();if(!r.ok)throw Error(data.error);setDepthPlans(data.documents);if(!data.documents.length)setImportMessage('Save a plan in Squad Planner first.');}catch(e){setError(e instanceof Error?e.message:'Could not load depth plans.');}}
  async function importDepth(id:string){
    const record=depthPlans.find(p=>p.id===id);if(!record||!canWrite||busy)return;
    if(lineUpDirty&&!await confirmation.confirm('Replace unsaved Line Up changes with a new Planner copy?'))return;
    const plan=plannerSchema.parse(record.payload),copy=plannerLineUp(plan);
    const valid=new Set(squad.map(p=>p.id));
    const places=Object.fromEntries(Object.entries(copy.places).map(([slot,id])=>[slot,id&&valid.has(id)?id:null]));
    restore(null);setTacticName((plan.name+' · Line Up').slice(0,120));setBaseFormation(plan.formation);
    setPhaseFormations(Object.fromEntries(tacticalPhases.map(p=>[p.id,plan.formation])) as TacticPhaseFormations);
    setPlacements(Object.fromEntries(tacticalPhases.map(p=>[p.id,{...places}])) as TacticPlacements);
    setXiPlayerIds(Object.values(places).filter((id):id is string=>id!==null));setBenchPlayerIds([]);
    setImportMessage(`Copied ${plan.name} · r${record.revision}. Choose substitutes, then Save. ${copy.duplicates.length?'Repeated first choices left empty: '+copy.duplicates.join(', ').toUpperCase():''} Planner is unchanged.`);
  }

  useEffect(() => {
    let cancelled = false;
    const load = fixturePersistence ? fixturePersistence.load() : fetch("/api/tactics", { cache: "no-store",headers:workspaceHeaders }).then(async response => {
      if (!response.ok) throw new Error(planLoadFailure(response.status));
      return await response.json() as { tactics: MasterTactic[]; canWrite: boolean };
    });
    void load.then(data => {
      if (cancelled) return;
      setTactics(data.tactics);
      setCanWrite(data.canWrite);
      setLibraryLoaded(true);
      setLibraryLoadError('');
      restore(fixturePersistence ? data.tactics.find(t => t.isDefault) ?? data.tactics[0] ?? null : initialTactic(data.tactics, window.location.href));
      setIsHydrated(true);
    }).catch(cause => { if (!cancelled) { setLibraryLoadError(cause.message); setIsHydrated(true); } });
    return () => { cancelled = true; };
  }, [fixturePersistence, restore, workspaceHeaders]);


  useEffect(() => {
    function getDropTarget(x: number, y: number) {
      const element = document.elementFromPoint(x, y);
      const slot = element?.closest<HTMLElement>("[data-tactic-slot-id]");
      if (slot?.dataset.tacticSlotId) return `slot:${slot.dataset.tacticSlotId}`;
      const zone = element?.closest<HTMLElement>("[data-drop-zone]");
      return zone?.dataset.dropZone ? `zone:${zone.dataset.dropZone}` : null;
    }

    function handlePointerMove(event: PointerEvent) {
      const drag = pointerDragRef.current;
      if (!drag) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 8) {
        drag.moved = true;
        setPointerDraggingId(drag.playerId);
      }
      if (drag.moved) setPointerDropTarget(getDropTarget(event.clientX, event.clientY));
    }

    function finishPointerDrag(event: PointerEvent) {
      const drag = pointerDragRef.current;
      pointerDragRef.current = null;
      setPointerDraggingId(null);
      setPointerDropTarget(null);
      if (!drag?.moved) return;
      suppressPointerClickRef.current = true;
      pointerDropHandlerRef.current(drag.playerId, event.clientX, event.clientY);
      window.setTimeout(() => { suppressPointerClickRef.current = false; }, 0);
    }

    function cancelPointerDrag() {
      pointerDragRef.current = null;
      setPointerDraggingId(null);
      setPointerDropTarget(null);
    }

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", finishPointerDrag);
    document.addEventListener("pointercancel", cancelPointerDrag);
    return () => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", finishPointerDrag);
      document.removeEventListener("pointercancel", cancelPointerDrag);
    };
  }, []);

  function beginPointerDrag(event: ReactPointerEvent<HTMLElement>, playerId: string) {
    if (!canWrite || busy) return;
    if (event.button !== 0) return;
    pointerDragRef.current = { playerId, startX: event.clientX, startY: event.clientY, moved: false };
  }

  function selectPlayer(playerId: string) {
    if (!canWrite || busy) return;
    if (suppressPointerClickRef.current) return;
    setSelectedPlayerId((current) => current === playerId ? null : playerId);
  }

  function getDroppedPlayer(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    return event.dataTransfer.getData("text/plain");
  }

  function replaceAcrossPhases(oldPlayerId: string, newPlayerId: string) {
    setPlacements((current) => Object.fromEntries(
      tacticalPhases.map((phase) => [phase.id, Object.fromEntries(Object.entries(current[phase.id]).map(([slotId, playerId]) => [slotId, playerId === oldPlayerId ? newPlayerId : playerId]))]),
    ) as TacticPlacements);
  }

  function addToOtherPhase(playerId: string, targetSlotId: string) {
    setPlacements((current) => Object.fromEntries(tacticalPhases.map((phase) => {
      if (phase.id === activePhase) return [phase.id, current[phase.id]];
      const phaseSlots = formations[phaseFormations[phase.id]];
      const linked=linkedSlots(activeFormation,phaseFormations[phase.id])[targetSlotId];
      const preferred=phaseSlots.find(slot=>slot.id===linked);
      const firstEmpty = fixturePersistence ? phaseSlots.find(slot=>!current[phase.id][slot.id]) : preferred&&!current[phase.id][preferred.id]?preferred:phaseSlots.filter(slot=>!current[phase.id][slot.id]).sort((a,b)=>{
        if(!preferred)return 0;
        return ((a.x-preferred.x)**2+(a.y-preferred.y)**2)-((b.x-preferred.x)**2+(b.y-preferred.y)**2);
      })[0];
      return [phase.id, firstEmpty ? { ...current[phase.id], [firstEmpty.id]: playerId } : current[phase.id]];
    })) as TacticPlacements);
  }

  function placePlayer(playerId: string, targetSlotId: string) {
    if (!canWrite || busy) return;
    if (!activeSlots.some(slot=>slot.id===targetSlotId)) return;
    setSaveFeedback("idle");
    if (!playerMap.has(playerId)) return;
    const currentPhase = placements[activePhase];
    const sourceSlotId = Object.entries(currentPhase).find(([, value]) => value === playerId)?.[0] ?? null;
    const targetPlayerId = currentPhase[targetSlotId] ?? null;
    if (targetPlayerId === playerId) {
      setSelectedPlayerId(null);
      return;
    }

    if (xiPlayerIds.includes(playerId)) {
      setPlacements((current) => ({
        ...current,
        [activePhase]: {
          ...current[activePhase],
          ...(sourceSlotId ? { [sourceSlotId]: targetPlayerId } : {}),
          [targetSlotId]: playerId,
        },
      }));
      setSelectedPlayerId(null);
      return;
    }

    if (targetPlayerId) {
      setXiPlayerIds((current) => current.map((id) => id === targetPlayerId ? playerId : id));
      replaceAcrossPhases(targetPlayerId, playerId);
      setPlacements((current) => ({ ...current, [activePhase]: { ...current[activePhase], [targetSlotId]: playerId } }));
      setBenchPlayerIds((current) => current.includes(playerId)
        ? current.map((id) => id === playerId ? targetPlayerId : id)
        : current.filter((id) => id !== playerId));
      setSelectedPlayerId(null);
      return;
    }

    if (xiPlayerIds.length >= 11) return;
    setXiPlayerIds((current) => [...current, playerId]);
    setBenchPlayerIds((current) => current.filter((id) => id !== playerId));
    setPlacements((current) => ({ ...current, [activePhase]: { ...current[activePhase], [targetSlotId]: playerId } }));
    addToOtherPhase(playerId, targetSlotId);
    setSelectedPlayerId(null);
  }

  function moveToBench(playerId: string) {
    if (!canWrite || busy) return;
    if (!fixturePersistence && !benchPlayerIds.includes(playerId) && benchPlayerIds.length >= PREVIEW_BENCH_LIMIT) { setError('The provisional bench has 9 players. Remove a substitute first.'); return; }
    setSaveFeedback("idle");
    if (!playerMap.has(playerId)) return;
    setXiPlayerIds((current) => current.filter((id) => id !== playerId));
    setPlacements((current) => Object.fromEntries(tacticalPhases.map((phase) => [phase.id, Object.fromEntries(Object.entries(current[phase.id]).map(([slotId, id]) => [slotId, id === playerId ? null : id]))])) as TacticPlacements);
    setBenchPlayerIds((current) => current.includes(playerId) ? current : [...current, playerId]);
    setSelectedPlayerId(null);
  }

  function moveToRemaining(playerId: string) {
    if (!canWrite || busy) return;
    setSaveFeedback("idle");
    setXiPlayerIds((current) => current.filter((id) => id !== playerId));
    setBenchPlayerIds((current) => current.filter((id) => id !== playerId));
    setPlacements((current) => Object.fromEntries(tacticalPhases.map((phase) => [phase.id, Object.fromEntries(Object.entries(current[phase.id]).map(([slotId, id]) => [slotId, id === playerId ? null : id]))])) as TacticPlacements);
    setSelectedPlayerId(null);
  }

  useEffect(() => {
    pointerDropHandlerRef.current = (playerId, x, y) => {
      const element = document.elementFromPoint(x, y);
      const slot = element?.closest<HTMLElement>("[data-tactic-slot-id]");
      if (slot?.dataset.tacticSlotId) {
        placePlayer(playerId, slot.dataset.tacticSlotId);
        return;
      }
      const zone = element?.closest<HTMLElement>("[data-drop-zone]");
      if (zone?.dataset.dropZone === "bench") moveToBench(playerId);
      if (zone?.dataset.dropZone === "remaining") moveToRemaining(playerId);
    };
  });

  function changeFormation(nextFormation: FormationName) {
    if (!canWrite || busy) return;
    setSaveFeedback("idle");
    const currentOrderedPlayers = activeSlots.map((slot) => activePlacements[slot.id]).filter((id): id is string => Boolean(id));
    const missingSelectedPlayers = xiPlayerIds.filter((id) => !currentOrderedPlayers.includes(id));
    const orderedPlayers = [...currentOrderedPlayers, ...missingSelectedPlayers].slice(0, 11);
    const nextSlots = formations[nextFormation];

    setPhaseFormations((current) => ({ ...current, [activePhase]: nextFormation }));
    if (activePhase === "formation") setBaseFormation(nextFormation);
    setPlacements((current) => ({
      ...current,
      [activePhase]: fixturePersistence ? Object.fromEntries(nextSlots.map((slot, index) => [slot.id, orderedPlayers[index] ?? null])) : (()=>{
        const linked=linkedSlots(activeFormation,nextFormation);
        const next:Record<string,string|null>=Object.fromEntries(nextSlots.map(slot=>[slot.id,null]));
        for(const slot of activeSlots)next[linked[slot.id]]=current[activePhase][slot.id]??null;
        return next;
      })(),
    }));
  }

  function switchPhase(nextPhase: TacticPhase) {
    setActivePhase(nextPhase);
    setSelectedPlayerId(null);
  }

  async function saveTactic(copy=false) {
    if (!canWrite || busy) return;
    setBusy(true);
    setError("");
    const payload: Tactic = { version: 1, name: tacticName.trim() || "Untitled Master Tactic", baseFormation, phaseFormations, placements, xiPlayerIds, benchPlayerIds, lastEdited: "" };
    try {
      const command = { id: copy?null:selectedTactic?.id ?? null, expectedRevision: copy?null:selectedTactic?.revision ?? null, isActive, isDefault:copy?false:isDefault, tactic: payload };
      let tactic: TacticEditorRecord;
      if (fixturePersistence) tactic = await fixturePersistence.save(command);
      else {
        const response = await fetch("/api/tactics", { method: "POST", headers: { "Content-Type": "application/json",...workspaceHeaders }, body: JSON.stringify(command) });
        if (!response.ok) throw new Error(planSaveFailure(response.status));
        tactic = (await response.json() as { tactic: MasterTactic }).tactic;
      }
      setTactics(current => [...current.filter(t => t.id !== tactic.id).map(t => tactic.isDefault && t.isDefault ? { ...t, isDefault: false, revision: t.revision + 1 } : t), tactic]);
      restore(tactic);
      setSaveFeedback("saved");
      setImportMessage('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Save failed."); }
    finally { setBusy(false); }
  }

  if (!fixturePersistence) return <>
    {confirmation.dialog}
    <nav className="tactic-view-tabs" aria-label="Tactics views">
      <button aria-current={editorView==='tactics'?'page':undefined} onClick={()=>setEditorView('tactics')}>Line Up</button>
      <button aria-current={editorView==='board'?'page':undefined} onClick={()=>{setBoardOpened(true);setEditorView('board');}}>Tactical Board</button>
    </nav>
    {isHydrated&&boardOpened&&<TacticalBoard teamName={workspace?.clubName??null} squad={squad} places={activePlacements} formation={activeFormation} name={tacticName} source={selectedTactic?{id:selectedTactic.id,name:tacticName,revision:lineUpDirty?null:selectedTactic.revision}:null} canLoadXI={libraryLoaded&&!busy} visible={editorView==='board'}/>}
    {editorView==='tactics'&&<TacticSelectionBoard
      squad={squad} name={tacticName} phase={activePhase} formation={activeFormation} places={activePlacements}
      xi={xiPlayerIds} bench={benchPlayerIds} selected={selectedPlayerId} disabled={!canWrite||busy||!isHydrated}
      status={!isHydrated?'Loading…':refreshing?'Refreshing…':!libraryLoaded?'Plans unavailable':!canWrite?'Read only':busy?'Saving…':!lineUpDirty&&selectedTactic?`Saved · r${selectedTactic.revision}`:selectedTactic?'Unsaved changes':'New · not saved'}
      error={error||libraryLoadError||importMessage}
      onName={value=>{setTacticName(value);setSaveFeedback('idle');}} onPhase={switchPhase} onFormation={changeFormation}
      onSelect={selectPlayer} onPlace={placePlayer} onBench={moveToBench} onRemove={moveToRemaining} onSave={()=>void saveTactic()}
      library={<PlanLibraryMenu label="Line Up" records={tactics} currentId={selectedTactic?.id} currentRevision={selectedTactic?.revision}
        loading={!isHydrated} busy={busy} writable={canWrite} loadError={libraryLoadError}
        onOpen={id=>{const plan=tactics.find(t=>t.id===id);if(plan)return openTactic(plan);}}
        onNew={()=>openTactic(null)} onCopy={()=>saveTactic(true)} onRefresh={reloadLibrary}
        onReopen={selectedTactic&&tactics.some(t=>t.id===selectedTactic.id)?()=>openTactic(tactics.find(t=>t.id===selectedTactic.id)!):undefined}>
        <button disabled={!canWrite||busy||!isHydrated} onClick={()=>void loadDepthPlans()}>Load Planner choices</button>
        {depthPlans.length>0&&<select disabled={!canWrite||busy} aria-label="Copy first choices from Planner" value="" onChange={e=>importDepth(e.target.value)}>
          <option value="" disabled>Select depth plan</option>
          {depthPlans.map(p=><option key={p.id} value={p.id}>{p.payload.name} · r{p.revision}</option>)}
        </select>}
        <small>A Planner copy does not change its source.</small>
      </PlanLibraryMenu>}
    />}
  </>;
  return (
    <section className="tactics-page" data-readonly={!canWrite} aria-label={fixturePersistence ? "Fixture tactical plan workspace" : "Master tactics workspace"}>
      {(error||libraryLoadError) && <p role="alert">{error||libraryLoadError}</p>}
      {!isHydrated && <p role="status">Loading tactics…</p>}
      {isHydrated && !error && tactics.length === 0 && <p role="status">{fixturePersistence ? "No fixture plan created yet. Unsaved internal preparation." : "No saved Master Tactics. This empty draft is not a club tactic until saved."}</p>}
      <div className="tactics-command-bar tactics-library-bar">
        {!fixturePersistence && <><label>Master Tactic <select aria-label="Select tactic" disabled={busy || !isHydrated} value={selectedTactic?.id ?? ""} onChange={event => restore(tactics.find(t => t.id === event.target.value) ?? null)}><option value="">Unsaved draft</option>{tactics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        {canWrite && <button type="button" disabled={busy} onClick={() => restore(null)}>New tactic</button>}</>}
        {canWrite && <button type="button" disabled={busy} onClick={() => { restore(selectedTactic); fixturePersistence?.cancel(); setError(""); }}>Cancel changes</button>}
        {!fixturePersistence && canWrite && <><label><input type="checkbox" disabled={busy} checked={isActive} onChange={e => { setSaveFeedback("idle"); setIsActive(e.target.checked); if (!e.target.checked) setIsDefault(false); }} />Active</label>
        <label><input type="checkbox" disabled={!canWrite || busy || !isActive} checked={isDefault} onChange={e => { setIsDefault(e.target.checked); setSaveFeedback("idle"); }} />Default</label></>}
        {fixturePersistence && <span>Internal fixture preparation · Revision {selectedTactic?.revision || "unsaved"} · Not an official lineup</span>}
      </div>
      <header className="tactics-heading">
        <div><span>COACHING</span>{fixturePersistence ? <h2 className="gm-embedded-tactics-heading">FIXTURE TACTICAL PLAN</h2> : <h1>TACTICS</h1>}<p>{workspace ? `${workspace.clubName} · ${workspace.seasonLabel}` : 'Internal coaching workspace'}</p></div>
        <div className="master-tactic-meta">
          <label><span>TACTIC NAME</span><input disabled={!canWrite || busy} aria-label="Tactic name" onChange={(event) => { setTacticName(event.target.value); setSaveFeedback("idle"); }} value={tacticName} /></label>
          <div><span>BASE FORMATION</span><strong>{baseFormation}</strong></div>
          <div><span>LAST EDITED</span><strong>{isHydrated ? formatLastEdited(lastEdited) : "Loading…"}</strong></div>
          {canWrite && <button disabled={busy} className="save-tactic-button" onClick={()=>void saveTactic()} type="button">{saveFeedback === "saved" ? <Check size={15} /> : <Save size={15} />}{saveFeedback === "saved" ? "SAVED" : "SAVE TACTIC"}</button>}
        </div>
      </header>

      <nav className="tactical-phase-selector" aria-label="Tactical phase">
        {tacticalPhases.map((phase, index) => <button aria-pressed={activePhase === phase.id} className={activePhase === phase.id ? "active" : ""} key={phase.id} onClick={() => switchPhase(phase.id)} type="button"><small>0{index + 1}</small><span><strong>{phase.label}</strong><i>{phase.short}</i></span></button>)}
      </nav>

      <div className="tactics-command-bar">
        <div><span>{activePhase === "formation" ? "BASE FORMATION" : "PHASE SHAPE"}</span><label><select disabled={!canWrite || busy} aria-label="Formation" onChange={(event) => changeFormation(event.target.value as FormationName)} value={activeFormation}>{formationNames.map((formation) => <option key={formation} value={formation}>{formation}</option>)}</select><ChevronDown aria-hidden="true" size={14} /></label></div>
        <p><CircleDot size={14} /><span>{!canWrite ? 'Read only. Browse tactical phases and saved player placements.' : selectedPlayer ? <><strong>{selectedPlayer.name}</strong> selected — choose a pitch slot, Bench or Remaining Squad.</> : "Drag a player or select one, then choose a destination."}</span></p>
        <strong className="xi-counter">{fixturePersistence ? "TACTICAL PLAYERS" : "STARTING XI"} <span>{xiPlayerIds.length}</span> / 11</strong>
      </div>

      <div className="tactics-workspace">
        <aside className="available-squad-panel">
          <header><div><span>AVAILABLE SQUAD</span><strong>Whole squad visible</strong></div><UsersRound size={19} /></header>

          <section
            className={`tactic-squad-section bench-zone${selectedPlayerId || pointerDraggingId ? " ready" : ""}${pointerDropTarget === "zone:bench" ? " drag-over" : ""}`}
            data-drop-zone="bench"
            onClick={() => selectedPlayerId && moveToBench(selectedPlayerId)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => moveToBench(getDroppedPlayer(event))}
          >
            <div className="tactic-section-title"><span>{fixturePersistence ? "TACTICAL RESERVES (NOT PLANNED BENCH)" : "BENCH"}</span><strong>{benchPlayers.length}</strong></div>
            <div className="tactic-player-list">
              {benchPlayers.length ? benchPlayers.map((player) => <SquadPlayerCard readOnly={!canWrite} key={player.id} onPointerDown={(event) => beginPointerDrag(event, player.id)} onSelect={() => selectPlayer(player.id)} player={player} selected={selectedPlayerId === player.id || pointerDraggingId === player.id} />) : <p className="tactic-empty-copy">{canWrite ? 'Drop players here or select a player and tap Bench.' : 'No players assigned.'}</p>}
            </div>
          </section>

          <section
            className={`tactic-squad-section remaining-zone${selectedPlayerId || pointerDraggingId ? " ready" : ""}${pointerDropTarget === "zone:remaining" ? " drag-over" : ""}`}
            data-drop-zone="remaining"
            onClick={() => selectedPlayerId && moveToRemaining(selectedPlayerId)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => moveToRemaining(getDroppedPlayer(event))}
          >
            <div className="tactic-section-title"><span>REMAINING SQUAD</span><strong>{remainingPlayers.length}</strong></div>
            <div className="tactic-player-list remaining-list">
              {remainingPlayers.map((player) => <SquadPlayerCard readOnly={!canWrite} key={player.id} onPointerDown={(event) => beginPointerDrag(event, player.id)} onSelect={() => selectPlayer(player.id)} player={player} selected={selectedPlayerId === player.id || pointerDraggingId === player.id} />)}
            </div>
          </section>
        </aside>

        <main className="coaching-pitch-panel">
          <header><div><span>{tacticalPhases.find((phase) => phase.id === activePhase)?.label.toUpperCase()}</span><strong>{activeFormation} SHAPE</strong></div><p><ShieldCheck size={14} /> {fixturePersistence ? "Fixture plan" : "Master tactic"} · Internal coaching workspace</p></header>
          <div className="coaching-pitch" data-active-phase={activePhase}>
            <div className="pitch-halfway" /><div className="pitch-centre-circle" /><div className="pitch-box pitch-box-top" /><div className="pitch-box pitch-box-bottom" />
            {activeSlots.map((slot) => {
              const playerId = activePlacements[slot.id];
              const player = playerId ? playerMap.get(playerId) ?? null : null;
              const selected = Boolean(player && (player.id === selectedPlayerId || player.id === pointerDraggingId));
              return <div
                className={`tactic-pitch-slot${player ? " occupied" : ""}${selected ? " selected" : ""}${selectedPlayerId || pointerDraggingId ? " drop-ready" : ""}${pointerDropTarget === `slot:${slot.id}` ? " drag-over" : ""}`}
                data-tactic-slot-id={slot.id}
                key={slot.id}
                onClick={() => selectedPlayerId && placePlayer(selectedPlayerId, slot.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => placePlayer(getDroppedPlayer(event), slot.id)}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
              >
                {player ? <div
                  aria-pressed={selected}
                  className="pitch-player-token"
                  onClick={(event) => {
                    event.stopPropagation();
                    if (selectedPlayerId && selectedPlayerId !== player.id) {
                      placePlayer(selectedPlayerId, slot.id);
                      return;
                    }
                    selectPlayer(player.id);
                  }}
                  onPointerDown={(event) => beginPointerDrag(event, player.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      if (selectedPlayerId && selectedPlayerId !== player.id) {
                        placePlayer(selectedPlayerId, slot.id);
                        return;
                      }
                      selectPlayer(player.id);
                    }
                  }}
                  role={canWrite ? "button" : undefined}
                  tabIndex={canWrite ? 0 : undefined}
                >
                  <span>{player.shirtNumber ?? "—"}</span><strong>{player.name.split(" ").at(-1)}</strong><small>{slot.role}</small>
                  {canWrite && <button aria-label={`Move ${player.name} to bench`} onClick={(event) => { event.stopPropagation(); moveToBench(player.id); }} type="button"><UserMinus size={11} /></button>}
                </div> : <button disabled={!canWrite} aria-label={`Place player at ${slot.role}`} className="empty-pitch-slot" onClick={(event) => { event.stopPropagation(); if (selectedPlayerId) placePlayer(selectedPlayerId, slot.id); }} type="button"><span>{slot.role}</span><small>EMPTY</small></button>}
              </div>;
            })}
          </div>
          <footer><span>ATTACKING DIRECTION</span><strong>↑</strong><p>Player availability remains neutral until verified club status data exists.</p></footer>
        </main>
      </div>
    </section>
  );
}
