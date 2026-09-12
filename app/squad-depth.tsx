"use client";
import {boundedFetch as fetch} from '@/application/request';
import { useWorkspaceHeaders } from './club-workspace';

import { useState } from "react";
import { ChevronDown, ChevronUp, Pencil, RotateCcw, Save, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { SquadDepth, SquadDepthGroup, SquadDepthPlayer } from "@/application/contracts";
import { createDepthDraft, moveDepthPlayer } from "@/application/squad-depth";

type SquadDepthViewProps = {
  canWrite: boolean;
  depth: SquadDepth;
  onOpenPlayer: (playerId: string) => void;
};

function initials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function orderedPlayers(group: SquadDepthGroup, draft: readonly string[] | null) {
  if (!draft) return group.players;
  const byId = new Map(group.players.map((player) => [player.playerId, player]));
  return draft.map((playerId) => byId.get(playerId)).filter((player): player is SquadDepthPlayer => Boolean(player));
}

export function SquadDepthView({ canWrite, depth, onOpenPlayer }: SquadDepthViewProps) {
  const workspaceHeaders=useWorkspaceHeaders();
  const [currentDepth, setCurrentDepth] = useState(depth);
  const [editingPosition, setEditingPosition] = useState<string | null>(null);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  function beginEdit(group: SquadDepthGroup) {
    if (!group.positionCode) return;
    setEditingPosition(group.positionCode);
    setDraft(createDepthDraft(group));
    setFeedback(null);
  }

  function cancelEdit() {
    setEditingPosition(null);
    setDraft(null);
    setFeedback("Changes cancelled. Nothing was saved.");
  }

  async function persistPosition(positionCode: string, playerIds: readonly string[]) {
    setIsSaving(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/squad-depth", {
        method: "POST",
        headers: { "Content-Type": "application/json",...workspaceHeaders },
        body: JSON.stringify({ positionCode, playerIds }),
      });
      const result = await response.json() as { ok?: boolean; depth?: SquadDepth };
      if (!response.ok || !result.ok || !result.depth) throw new Error("Squad Depth could not be saved.");
      setCurrentDepth(result.depth);
      setEditingPosition(null);
      setDraft(null);
      setFeedback(playerIds.length ? "Staff depth order saved." : "Staff depth order cleared. Factual order restored.");
    } catch {
      setFeedback("Squad Depth could not be saved. No local ordering was retained.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="squad-depth-page" aria-labelledby="squad-depth-heading">
      <header className="squad-depth-header">
        <div>
          <span className="squad-depth-kicker">SQUAD / {currentDepth.seasonId.replace("SEA_", "").replaceAll("_", "/")}</span>
          <h1 id="squad-depth-heading">Squad Depth</h1>
          <a href="/scouting">Search Players for a Squad need</a>
          <p>Verified position availability with staff ordering shown separately.</p>
        </div>
        <div className="depth-legend" aria-label="Squad Depth data classification">
          <span><i className="fact-dot" /> FACTUAL POSITION</span>
          <span><i className="internal-dot" /> INTERNAL CLUB DATA</span>
        </div>
      </header>

      <div className="squad-depth-notice">
        <strong>No selection is inferred.</strong>
        <span>Unranked groups follow the canonical Squad list order until authorized staff save an order.</span>
      </div>

      {feedback ? <p className="depth-feedback" role="status">{feedback}</p> : null}

      <div className="depth-groups">
        {currentDepth.groups.map((group) => {
          const isEditing = canWrite && group.positionCode !== null && editingPosition === group.positionCode;
          const players = orderedPlayers(group, isEditing ? draft : null);
          const isUnknown = group.positionCode === null;
          return (
            <article className={isUnknown ? "depth-group unknown" : "depth-group"} key={group.positionCode ?? "UNASSIGNED"}>
              <header className="depth-group-header">
                <div className="depth-position">
                  <span>{group.positionCode ?? "—"}</span>
                  <div><h2>{group.positionName}</h2><small>{group.factualDataCategory.replace("Fact", " FACT").toUpperCase()}</small></div>
                </div>
                <span className={group.orderingStatus === "StaffOrderedDepth" ? "depth-state ordered" : "depth-state"}>
                  {group.orderingStatus === "StaffOrderedDepth" ? "STAFF-ORDERED DEPTH" : "UNRANKED FACTUAL GROUP"}
                </span>
              </header>

              <ol className="depth-player-list" aria-label={`${group.positionName} players`}>
                {players.map((player, index) => (
                  <li className="depth-player" key={player.playerId}>
                    <span className={group.orderingStatus === "StaffOrderedDepth" && !isEditing ? "depth-rank ranked" : "depth-rank"}>
                      {group.orderingStatus === "StaffOrderedDepth" && !isEditing ? player.staffRank : "—"}
                    </span>
                    <span className="depth-avatar" aria-hidden="true">{initials(player.playerName)}</span>
                    <button className="depth-player-identity" onClick={() => onOpenPlayer(player.playerId)} type="button">
                      <strong>{player.playerName}</strong>
                      <span>#{player.shirtNumber ?? "—"} · {player.playerId}</span>
                    </button>
                    {isEditing ? (
                      <span className="depth-move-controls">
                        <button aria-label={`Move ${player.playerName} up`} disabled={index === 0 || isSaving} onClick={() => setDraft((value) => moveDepthPlayer(value ?? [], player.playerId, -1))} type="button"><ChevronUp size={15} /></button>
                        <button aria-label={`Move ${player.playerName} down`} disabled={index === players.length - 1 || isSaving} onClick={() => setDraft((value) => moveDepthPlayer(value ?? [], player.playerId, 1))} type="button"><ChevronDown size={15} /></button>
                      </span>
                    ) : <span className="depth-position-code">{player.positionCode ?? "UNKNOWN"}</span>}
                  </li>
                ))}
              </ol>

              {canWrite && !isUnknown ? (
                <footer className="depth-actions">
                  {isEditing ? <>
                    <button className="depth-action primary" disabled={isSaving || !draft} onClick={() => draft && persistPosition(group.positionCode!, draft)} type="button"><Save size={14} /> Save order</button>
                    <button className="depth-action" disabled={isSaving} onClick={cancelEdit} type="button"><X size={14} /> Cancel</button>
                  </> : <>
                    <button className="depth-action" disabled={editingPosition !== null || isSaving} onClick={() => beginEdit(group)} type="button"><Pencil size={14} /> Edit depth</button>
                    {group.orderingStatus === "StaffOrderedDepth" ? (
                      <AlertDialog>
                        <AlertDialogTrigger asChild><button className="depth-action reset" disabled={editingPosition !== null || isSaving} type="button"><RotateCcw size={14} /> Clear order</button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Clear staff ordering for {group.positionName}?</AlertDialogTitle>
                            <AlertDialogDescription>Players will return to the factual unranked Squad list order. Canonical player positions will not change.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => persistPosition(group.positionCode!, [])}>Clear staff order</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    ) : null}
                  </>}
                </footer>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
