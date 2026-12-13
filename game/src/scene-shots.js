// Screenshot scenes (?shot=...&seed=N): real runs of the game's own rules, played by a small
// autopilot that explores the way a player would, then frozen at a telling moment.
import { tileAt, tileIndex, WALL, EDGE, GATE } from './maze-generator.js';
import { routeTo, searchFrom } from './pathfinding.js';
import { canEnter, createRun, mappedShare, startFloor, tryMove, useCompass, breakWall, relight } from './run-state.js';
import { clearParticles, floatWord, burst } from './particles.js';
import { buildFloor } from './floor-plans.js';
import { litTiles } from './line-of-sight.js';


const STEP_TIME = 0.26;

function step(run, dx, dy) {
  run.player.t = 1;
  run.stun = 0;
  if (run.state !== 'play') return false;
  run.time += STEP_TIME;
  run.runTime += STEP_TIME;
  const moved = tryMove(run, dx, dy);
  run.player.t = 1;
  return moved;
}

/** Walks to the nearest seen tile that borders the unmapped dark, once. */
function exploreOnce(run, avoidExit) {
  const { maze } = run.floor;
  const search = searchFrom(maze, run.player.x, run.player.y, (x, y) => canEnter(run, x, y) && !(avoidExit && x === run.floor.exit[0] && y === run.floor.exit[1]));
  let best = -1;
  for (let i = 0; i < maze.tiles.length; i += 1) {
    if (search.dist[i] <= 0) continue;
    const x = i % maze.w;
    const y = (i - x) / maze.w;
    const frontier = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const t = tileAt(maze, x + dx, y + dy);
      return t !== WALL && t !== EDGE && !run.seen[tileIndex(maze, x + dx, y + dy)];
    });
    if (frontier && (best < 0 || search.dist[i] < search.dist[best])) best = i;
  }
  if (best < 0) return false;
  const bx = best % maze.w;
  for (const [x, y] of routeTo(maze, search, bx, (best - bx) / maze.w)) step(run, x - run.player.x, y - run.player.y);
  return true;
}

function explore(run, share) {
  for (let guard = 0; guard < 400 && mappedShare(run) < share; guard += 1) if (!exploreOnce(run, true)) break;
}

function walkTo(run, tx, ty, stopShort = 0) {
  const { maze } = run.floor;
  const search = searchFrom(maze, run.player.x, run.player.y, (x, y) => canEnter(run, x, y) || (tileAt(maze, x, y) === GATE && run.hasKey));
  const route = routeTo(maze, search, tx, ty);
  for (const [x, y] of route.slice(0, Math.max(0, route.length - stopShort))) step(run, x - run.player.x, y - run.player.y);
}

/** Moves a smudge onto a lit corridor tile about `dist` steps from Quill, facing toward Quill. */
function placeSmudgeNear(run, smudge, dist) {
  const { maze } = run.floor;
  const search = searchFrom(maze, run.player.x, run.player.y, (x, y) => tileAt(maze, x, y) === 0);
  let pick = -1;
  for (const at of run.lit) {
    if (search.dist[at] < 2) continue;
    if (pick < 0 || Math.abs(search.dist[at] - dist) < Math.abs(search.dist[pick] - dist)) pick = at;
  }
  if (pick < 0) return;
  const x = pick % maze.w;
  const y = (pick - x) / maze.w;
  const route = routeTo(maze, search, x, y);
  const prev = route.length > 1 ? route[route.length - 2] : [run.player.x, run.player.y];
  Object.assign(smudge, { x, y, fromX: x + (x - prev[0]) * 0.4, fromY: y + (y - prev[1]) * 0.4, t: 0.6, gone: 0, dir: [prev[0] - x, prev[1] - y] });
}

/** Plays a floor from its start through the key and gate to the exit, for the run's ledger. */
function clearWholeFloor(run, index, explored) {
  startFloor(run, index);
  run.smudges = [];
  explore(run, explored);
  if (run.floor.key) walkTo(run, run.floor.key[0], run.floor.key[1]);
  walkTo(run, run.floor.exit[0], run.floor.exit[1]);
}

/** Builds the run for a named scene; returns it with what the frame should show. */
export function buildShot(name, seed) {
  const run = createRun(seed);
  run.best = {};
  if (name === 'title') {
    run.state = 'title';
    return run;
  }
  if (name === 'play') {
    startFloor(run, 5);
    const smudges = run.smudges;
    run.smudges = [];
    explore(run, 0.14);
    if (run.floor.key) walkTo(run, run.floor.key[0], run.floor.key[1]);
    walkTo(run, run.floor.exit[0], run.floor.exit[1], 5);
    run.oil = 88;
    relight(run);
    useCompass(run);
    run.compassTime = 6;
    run.smudges = smudges;
    if (smudges[0]) placeSmudgeNear(run, smudges[0], 3);
    for (const s of smudges.slice(1)) s.gone = 1;
  } else if (name === 'refold') {
    // Of the deeper floors' levers, frame the one whose room the candle lights widest, with folds near.
    let best = null;
    for (const index of [6, 5, 4]) {
      const probe = buildFloor(index, seed);
      for (const [lx, ly] of probe.levers) {
        const folds = probe.folds.filter(([fx, fy]) => Math.abs(fx - lx) <= 9 && Math.abs(fy - ly) <= 7).length;
        const score = litTiles(probe.maze, lx, ly, probe.plan.light).size + folds * 6;
        if (!best || score > best.score) best = { index, lx, ly, score };
      }
    }
    startFloor(run, best.index);
    const smudges = run.smudges;
    run.smudges = [];
    explore(run, 0.5);
    walkTo(run, best.lx, best.ly, 1);
    run.oil = 100;
    walkTo(run, best.lx, best.ly);
    if (!run.folded) walkTo(run, best.lx, best.ly);
    run.player.facing = [0, 1];
    run.smudges = smudges;
    if (smudges[0]) placeSmudgeNear(run, smudges[0], 4);
    for (const sm of smudges.slice(1)) sm.gone = 1;
    clearParticles();
    burst(run.player.x, run.player.y, '#e3a447', 30, 3);
    floatWord(run.player.x, run.player.y - 0.6, 'Lever: the maze refolds!', '#ffd08a');
  } else if (name === 'cleared') {
    for (let i = 0; i < 4; i += 1) clearWholeFloor(run, i, 0);
    run.clearedAt = 3;
  } else if (name === 'atlas') {
    startFloor(run, 7);
    run.smudges = [];
    explore(run, 0.7);
    run.atlas = true;
  }
  if (name !== 'refold') clearParticles();
  run.stun = 0;
  run.shake = 0;
  run.events.length = 0;
  return run;
}
