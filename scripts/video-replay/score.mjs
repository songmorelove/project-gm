// Accuracy score of a published goal replay against hand-checked ground truth (toolkit v4 benchmark).
//   node scripts/video-replay/score.mjs <truth.json> [<reconstruction file>]      prints the score card (JSON)
// Truth (scripts/video-replay/truth/<match>-<goal>.json), written from the RAW video frames, never from the
// toolkit's overlay, in stored pitch coordinates (scoring side attacks x = 105):
//   { file, goalId, from,               from = first live, full-speed frame after the cut (the score counts from it)
//     frames: { "<video t>": { players: [{ id, side: "attack"|"defend", x, y, gk? }], ball: [x, y, z] | null,
//                              view?: [[x, y]…], cam?: {C, q} } } }   the ground the picture shows: a polygon in stored
//     coordinates, or the frame's camera in actual coordinates (attacks: 'left' mirrors it to stored)
// Replay players outside a frame's view (more than VIEW m) are not counted: the truth only lists who is in shot.
// Every player visible in a truth frame is listed; ids are stable across frames (any string).
// The five numbers, each 0–100, target ≥ 95 each:
//   count     people: F1 of replay players vs truth players per frame (same side, within MATCH m), over all frames
//   position  truth players whose replay counterpart is within TOL m (1.0 inside the penalty area, 1.5 elsewhere)
//   movement  per player and step between truth frames: displacement error ≤ 1.0 m in the penalty area, 1.5 m
//             elsewhere (as position; the truth clicks and the feet points carry ~0.3–0.6 m each at the far side);
//             movementStrict (1.0 m everywhere) is reported beside it
//   ball      truth frames with a ball: replay ball within 1.0 m on the ground and 0.5 m in height
//   start     share of the truth time span the replay covers (a replay that starts late loses the missing part)
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

export {SCORE,replayAt,matchFrame,scoreGoal} from './core.mjs';
import {scoreGoal} from './core.mjs';

if(import.meta.url===`file://${process.argv[1]}`){
 const truth=JSON.parse(readFileSync(process.argv[2],'utf8'));
 const data=JSON.parse(readFileSync(process.argv[3]??resolve('data/video-reconstructions',truth.file),'utf8'));
 const goal=data.goals.find(g=>g.id===truth.goalId);if(!goal)throw new Error('goal not found: '+truth.goalId);
 const {perFrame,...card}=scoreGoal(goal,truth);console.log(JSON.stringify(card));if(process.argv.includes('--frames'))console.log(JSON.stringify(perFrame))}
