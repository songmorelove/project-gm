"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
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

import type { SquadPlayer } from "./squad-data";

const STORAGE_KEY = "project-gm-master-tactic-v1";

const tacticalPhases = [
  { id: "formation", label: "Formation", short: "Base" },
  { id: "in-possession", label: "In Possession", short: "With ball" },
  { id: "out-of-possession", label: "Out of Possession", short: "Without ball" },
  { id: "possession-won", label: "Possession Won", short: "Transition +" },
  { id: "possession-lost", label: "Possession Lost", short: "Transition −" },
] as const;

type TacticPhase = (typeof tacticalPhases)[number]["id"];
type FormationName = "4-3-3" | "4-2-3-1" | "4-4-2" | "3-4-3" | "3-5-2" | "4-1-4-1";

type SlotTemplate = {
  id: string;
  role: string;
  x: number;
  y: number;
};

type PhasePlacements = Record<TacticPhase, Record<string, string | null>>;
type PhaseFormations = Record<TacticPhase, FormationName>;

type SavedTactic = {
  version: 1;
  name: string;
  baseFormation: FormationName;
  phaseFormations: PhaseFormations;
  placements: PhasePlacements;
  xiPlayerIds: string[];
  benchPlayerIds: string[];
  lastEdited: string;
};

const formationNames: FormationName[] = ["4-3-3", "4-2-3-1", "4-4-2", "3-4-3", "3-5-2", "4-1-4-1"];

const formations: Record<FormationName, SlotTemplate[]> = {
  "4-3-3": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lb", role: "LB", x: 16, y: 72 },
    { id: "lcb", role: "CB", x: 38, y: 76 },
    { id: "rcb", role: "CB", x: 62, y: 76 },
    { id: "rb", role: "RB", x: 84, y: 72 },
    { id: "lcm", role: "CM", x: 28, y: 51 },
    { id: "dm", role: "DM", x: 50, y: 59 },
    { id: "rcm", role: "CM", x: 72, y: 51 },
    { id: "lw", role: "LW", x: 18, y: 24 },
    { id: "st", role: "ST", x: 50, y: 17 },
    { id: "rw", role: "RW", x: 82, y: 24 },
  ],
  "4-2-3-1": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lb", role: "LB", x: 16, y: 72 },
    { id: "lcb", role: "CB", x: 38, y: 76 },
    { id: "rcb", role: "CB", x: 62, y: 76 },
    { id: "rb", role: "RB", x: 84, y: 72 },
    { id: "ldm", role: "DM", x: 38, y: 57 },
    { id: "rdm", role: "DM", x: 62, y: 57 },
    { id: "lam", role: "AM", x: 22, y: 35 },
    { id: "am", role: "AM", x: 50, y: 39 },
    { id: "ram", role: "AM", x: 78, y: 35 },
    { id: "st", role: "ST", x: 50, y: 16 },
  ],
  "4-4-2": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lb", role: "LB", x: 16, y: 72 },
    { id: "lcb", role: "CB", x: 38, y: 76 },
    { id: "rcb", role: "CB", x: 62, y: 76 },
    { id: "rb", role: "RB", x: 84, y: 72 },
    { id: "lm", role: "LM", x: 16, y: 47 },
    { id: "lcm", role: "CM", x: 39, y: 52 },
    { id: "rcm", role: "CM", x: 61, y: 52 },
    { id: "rm", role: "RM", x: 84, y: 47 },
    { id: "lst", role: "ST", x: 38, y: 20 },
    { id: "rst", role: "ST", x: 62, y: 20 },
  ],
  "3-4-3": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lcb", role: "CB", x: 25, y: 74 },
    { id: "cb", role: "CB", x: 50, y: 78 },
    { id: "rcb", role: "CB", x: 75, y: 74 },
    { id: "lm", role: "LM", x: 13, y: 49 },
    { id: "lcm", role: "CM", x: 39, y: 54 },
    { id: "rcm", role: "CM", x: 61, y: 54 },
    { id: "rm", role: "RM", x: 87, y: 49 },
    { id: "lw", role: "LW", x: 20, y: 23 },
    { id: "st", role: "ST", x: 50, y: 16 },
    { id: "rw", role: "RW", x: 80, y: 23 },
  ],
  "3-5-2": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lcb", role: "CB", x: 25, y: 74 },
    { id: "cb", role: "CB", x: 50, y: 78 },
    { id: "rcb", role: "CB", x: 75, y: 74 },
    { id: "lwb", role: "LWB", x: 12, y: 50 },
    { id: "lcm", role: "CM", x: 35, y: 54 },
    { id: "dm", role: "DM", x: 50, y: 62 },
    { id: "rcm", role: "CM", x: 65, y: 54 },
    { id: "rwb", role: "RWB", x: 88, y: 50 },
    { id: "lst", role: "ST", x: 38, y: 20 },
    { id: "rst", role: "ST", x: 62, y: 20 },
  ],
  "4-1-4-1": [
    { id: "gk", role: "GK", x: 50, y: 90 },
    { id: "lb", role: "LB", x: 16, y: 72 },
    { id: "lcb", role: "CB", x: 38, y: 76 },
    { id: "rcb", role: "CB", x: 62, y: 76 },
    { id: "rb", role: "RB", x: 84, y: 72 },
    { id: "dm", role: "DM", x: 50, y: 61 },
    { id: "lm", role: "LM", x: 15, y: 42 },
    { id: "lcm", role: "CM", x: 39, y: 48 },
    { id: "rcm", role: "CM", x: 61, y: 48 },
    { id: "rm", role: "RM", x: 85, y: 42 },
    { id: "st", role: "ST", x: 50, y: 17 },
  ],
};

const defaultPhaseFormations: PhaseFormations = {
  formation: "4-3-3",
  "in-possession": "4-3-3",
  "out-of-possession": "4-3-3",
  "possession-won": "4-3-3",
  "possession-lost": "4-3-3",
};

function createEmptyPlacements(phaseFormations: PhaseFormations): PhasePlacements {
  return Object.fromEntries(
    tacticalPhases.map((phase) => [phase.id, Object.fromEntries(formations[phaseFormations[phase.id]].map((slot) => [slot.id, null]))]),
  ) as PhasePlacements;
}

function playerInitials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function formatLastEdited(value: string | null) {
  if (!value) return "Not saved";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function isSavedTactic(value: unknown): value is SavedTactic {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SavedTactic>;
  return candidate.version === 1 && typeof candidate.name === "string" && Array.isArray(candidate.xiPlayerIds) && Array.isArray(candidate.benchPlayerIds);
}

function SquadPlayerCard({ player, selected, onSelect, onPointerDown }: {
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
      role="button"
      tabIndex={0}
    >
      <GripVertical aria-hidden="true" size={14} />
      <span className="tactic-player-number">{player.shirtNumber ?? "—"}</span>
      <span className="tactic-player-avatar">{playerInitials(player.name)}</span>
      <span className="tactic-player-copy"><strong>{player.name}</strong><small>{player.positionCode ?? "UNMAPPED"} · {player.nationality}</small></span>
      <ChevronDown aria-hidden="true" size={13} />
    </div>
  );
}

export function TacticsView({ squad }: { squad: SquadPlayer[] }) {
  const [activePhase, setActivePhase] = useState<TacticPhase>("formation");
  const [tacticName, setTacticName] = useState("Untitled Master Tactic");
  const [baseFormation, setBaseFormation] = useState<FormationName>("4-3-3");
  const [phaseFormations, setPhaseFormations] = useState<PhaseFormations>(defaultPhaseFormations);
  const [placements, setPlacements] = useState<PhasePlacements>(() => createEmptyPlacements(defaultPhaseFormations));
  const [xiPlayerIds, setXiPlayerIds] = useState<string[]>([]);
  const [benchPlayerIds, setBenchPlayerIds] = useState<string[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [lastEdited, setLastEdited] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<"idle" | "saved">("idle");
  const [isHydrated, setIsHydrated] = useState(false);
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

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        try {
          const saved = JSON.parse(raw) as unknown;
          if (isSavedTactic(saved)) {
            const validPlayerIds = new Set(squad.map((player) => player.id));
            setTacticName(saved.name);
            setBaseFormation(saved.baseFormation);
            setPhaseFormations(saved.phaseFormations);
            setPlacements(saved.placements);
            setXiPlayerIds(saved.xiPlayerIds.filter((id) => validPlayerIds.has(id)).slice(0, 11));
            setBenchPlayerIds(saved.benchPlayerIds.filter((id) => validPlayerIds.has(id) && !saved.xiPlayerIds.includes(id)));
            setLastEdited(saved.lastEdited);
          }
        } catch {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
      setIsHydrated(true);
    });
    return () => { cancelled = true; };
  }, [squad]);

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
    if (event.button !== 0) return;
    pointerDragRef.current = { playerId, startX: event.clientX, startY: event.clientY, moved: false };
  }

  function selectPlayer(playerId: string) {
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
    ) as PhasePlacements);
  }

  function addToOtherPhase(playerId: string) {
    setPlacements((current) => Object.fromEntries(tacticalPhases.map((phase) => {
      if (phase.id === activePhase) return [phase.id, current[phase.id]];
      const phaseSlots = formations[phaseFormations[phase.id]];
      const firstEmpty = phaseSlots.find((slot) => !current[phase.id][slot.id]);
      return [phase.id, firstEmpty ? { ...current[phase.id], [firstEmpty.id]: playerId } : current[phase.id]];
    })) as PhasePlacements);
  }

  function placePlayer(playerId: string, targetSlotId: string) {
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
    addToOtherPhase(playerId);
    setSelectedPlayerId(null);
  }

  function moveToBench(playerId: string) {
    if (!playerMap.has(playerId)) return;
    setXiPlayerIds((current) => current.filter((id) => id !== playerId));
    setPlacements((current) => Object.fromEntries(tacticalPhases.map((phase) => [phase.id, Object.fromEntries(Object.entries(current[phase.id]).map(([slotId, id]) => [slotId, id === playerId ? null : id]))])) as PhasePlacements);
    setBenchPlayerIds((current) => current.includes(playerId) ? current : [...current, playerId]);
    setSelectedPlayerId(null);
  }

  function moveToRemaining(playerId: string) {
    setXiPlayerIds((current) => current.filter((id) => id !== playerId));
    setBenchPlayerIds((current) => current.filter((id) => id !== playerId));
    setPlacements((current) => Object.fromEntries(tacticalPhases.map((phase) => [phase.id, Object.fromEntries(Object.entries(current[phase.id]).map(([slotId, id]) => [slotId, id === playerId ? null : id]))])) as PhasePlacements);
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
    const currentOrderedPlayers = activeSlots.map((slot) => activePlacements[slot.id]).filter((id): id is string => Boolean(id));
    const missingSelectedPlayers = xiPlayerIds.filter((id) => !currentOrderedPlayers.includes(id));
    const orderedPlayers = [...currentOrderedPlayers, ...missingSelectedPlayers].slice(0, 11);
    const nextSlots = formations[nextFormation];

    setPhaseFormations((current) => ({ ...current, [activePhase]: nextFormation }));
    if (activePhase === "formation") setBaseFormation(nextFormation);
    setPlacements((current) => ({
      ...current,
      [activePhase]: Object.fromEntries(nextSlots.map((slot, index) => [slot.id, orderedPlayers[index] ?? null])),
    }));
  }

  function switchPhase(nextPhase: TacticPhase) {
    setActivePhase(nextPhase);
    setSelectedPlayerId(null);
  }

  function saveTactic() {
    const editedAt = new Date().toISOString();
    const payload: SavedTactic = {
      version: 1,
      name: tacticName.trim() || "Untitled Master Tactic",
      baseFormation,
      phaseFormations,
      placements,
      xiPlayerIds,
      benchPlayerIds,
      lastEdited: editedAt,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    setTacticName(payload.name);
    setLastEdited(editedAt);
    setSaveFeedback("saved");
    window.setTimeout(() => setSaveFeedback("idle"), 1800);
  }

  return (
    <section className="tactics-page" aria-label="Master tactics workspace">
      <header className="tactics-heading">
        <div><span>COACHING</span><h1>TACTICS</h1><p>Police Tero FC · 2026/27</p></div>
        <div className="master-tactic-meta">
          <label><span>TACTIC NAME</span><input aria-label="Tactic name" onChange={(event) => setTacticName(event.target.value)} value={tacticName} /></label>
          <div><span>BASE FORMATION</span><strong>{baseFormation}</strong></div>
          <div><span>LAST EDITED</span><strong>{isHydrated ? formatLastEdited(lastEdited) : "Loading…"}</strong></div>
          <button className="save-tactic-button" onClick={saveTactic} type="button">{saveFeedback === "saved" ? <Check size={15} /> : <Save size={15} />}{saveFeedback === "saved" ? "SAVED" : "SAVE TACTIC"}</button>
        </div>
      </header>

      <nav className="tactical-phase-selector" aria-label="Tactical phase">
        {tacticalPhases.map((phase, index) => <button aria-pressed={activePhase === phase.id} className={activePhase === phase.id ? "active" : ""} key={phase.id} onClick={() => switchPhase(phase.id)} type="button"><small>0{index + 1}</small><span><strong>{phase.label}</strong><i>{phase.short}</i></span></button>)}
      </nav>

      <div className="tactics-command-bar">
        <div><span>{activePhase === "formation" ? "BASE FORMATION" : "PHASE SHAPE"}</span><label><select aria-label="Formation" onChange={(event) => changeFormation(event.target.value as FormationName)} value={activeFormation}>{formationNames.map((formation) => <option key={formation} value={formation}>{formation}</option>)}</select><ChevronDown aria-hidden="true" size={14} /></label></div>
        <p><CircleDot size={14} /><span>{selectedPlayer ? <><strong>{selectedPlayer.name}</strong> selected — choose a pitch slot, Bench or Remaining Squad.</> : "Drag a player or select one, then choose a destination."}</span></p>
        <strong className="xi-counter">STARTING XI <span>{xiPlayerIds.length}</span> / 11</strong>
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
            <div className="tactic-section-title"><span>BENCH</span><strong>{benchPlayers.length}</strong></div>
            <div className="tactic-player-list">
              {benchPlayers.length ? benchPlayers.map((player) => <SquadPlayerCard key={player.id} onPointerDown={(event) => beginPointerDrag(event, player.id)} onSelect={() => selectPlayer(player.id)} player={player} selected={selectedPlayerId === player.id || pointerDraggingId === player.id} />) : <p className="tactic-empty-copy">Drop players here or select a player and tap Bench.</p>}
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
              {remainingPlayers.map((player) => <SquadPlayerCard key={player.id} onPointerDown={(event) => beginPointerDrag(event, player.id)} onSelect={() => selectPlayer(player.id)} player={player} selected={selectedPlayerId === player.id || pointerDraggingId === player.id} />)}
            </div>
          </section>
        </aside>

        <main className="coaching-pitch-panel">
          <header><div><span>{tacticalPhases.find((phase) => phase.id === activePhase)?.label.toUpperCase()}</span><strong>{activeFormation} SHAPE</strong></div><p><ShieldCheck size={14} /> Master tactic · Internal coaching workspace</p></header>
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
                    setSelectedPlayerId((current) => current === player.id ? null : player.id);
                  }}
                  onPointerDown={(event) => beginPointerDrag(event, player.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      if (selectedPlayerId && selectedPlayerId !== player.id) {
                        placePlayer(selectedPlayerId, slot.id);
                        return;
                      }
                      setSelectedPlayerId((current) => current === player.id ? null : player.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <span>{player.shirtNumber ?? "—"}</span><strong>{player.name.split(" ").at(-1)}</strong><small>{slot.role}</small>
                  <button aria-label={`Move ${player.name} to bench`} onClick={(event) => { event.stopPropagation(); moveToBench(player.id); }} type="button"><UserMinus size={11} /></button>
                </div> : <button aria-label={`Place player at ${slot.role}`} className="empty-pitch-slot" onClick={(event) => { event.stopPropagation(); if (selectedPlayerId) placePlayer(selectedPlayerId, slot.id); }} type="button"><span>{slot.role}</span><small>EMPTY</small></button>}
              </div>;
            })}
          </div>
          <footer><span>ATTACKING DIRECTION</span><strong>↑</strong><p>Player availability remains neutral until verified club status data exists.</p></footer>
        </main>
      </div>
    </section>
  );
}
