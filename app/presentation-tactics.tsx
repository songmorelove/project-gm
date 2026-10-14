"use client";
import type {SquadPlayer} from '../application/contracts';
import {useClubWorkspace} from './club-workspace';
import {usePublicFootballContext,PublicContextUnavailable} from './public-football-context';
import {TacticsView} from './tactics';
import {TemporaryTacticsWorkspace} from './temporary-tactics';
import {seasonData} from '../application/football-store';

// The public presentation uses only a temporary report-derived experiment.
// Private saved plans remain in the legacy component, never reached from this context.
export function PresentationTactics({squad}:{squad:readonly SquadPlayer[]}){
 const context=usePublicFootballContext(),workspace=useClubWorkspace();
 if(context&&!context.ready)return <p role="status">Loading club…</p>;
 if(context?.selection.error)return <PublicContextUnavailable title="Tactics"/>;
 if(context){
  if(!workspace||!context.selection.club||context.selection.season!==seasonData().seasonLabel)return <PublicContextUnavailable title="Tactics"/>;
  return <TemporaryTacticsWorkspace key={context.selection.key+':'+workspace.clubId+':'+workspace.seasonId} club={context.selection.club.name} season={context.selection.season}/>;
 }
 return <TacticsView squad={squad}/>;
}
