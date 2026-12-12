// Screenshot scenes (?shot=...&seed=N): real runs of the game's own rules, played by a small
// autopilot that explores the way a player would, then frozen at a telling moment.
import { tileAt, tileIndex, WALL, EDGE } from './maze-generator.js';
import { routeTo, searchFrom } from './pathfinding.js';
import { canEnter, createRun, mappedShare, startFloor, tryMove, useCompass, breakWall, relight } from './run-state.js';
import { clearParticles, floatWord, burst } from './particles.js';

const STEP_TIME = 0.36;

function step(run, dx, dy) {
  run.player.t = 1;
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
  const search = searchFrom(maze, run.player.x, run.player.y, (x, y) => tileAt(maze, x, y) !== WALL && tileAt(maze, x, y) !== EDGE && (canEnter(run, x, y) || run.hasKey));
  const route = routeTo(maze, search, tx, ty);
  for (const [x, y] of route.slice(0, Math.max(0, route.length - stopShort))) step(run, x - run.player.x, y - run.player.y);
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
    startFloor(run, 4);
    explore(run, 0.3);
    if (run.floor.key) walkTo(run, run.floor.key[0], run.floor.key[1]);
    walkTo(run, run.floor.exit[0], run.floor.exit[1], 6);
    run.oil = 74;
    relight(run);
    useCompass(run);
    run.compassTime = 6;
  } else if (name === 'deadend') {
    startFloor(run, 6);
    explore(run, 0.3);
    run.oil = 34;
    relight(run);
    const { maze } = run.floor;
    // Walk into the nearest unchalked dead end so the chalk and the thud show.
    const search = searchFrom(maze, run.player.x, run.player.y, (x, y) => canEnter(run, x, y));
    let target = -1;
    for (let i = 0; i < maze.tiles.length; i += 1) {
      if (run.floor.deadEnds[i] && !run.chalk.has(i) && search.dist[i] > 2 && !run.floor.items.has(i) && (target < 0 || search.dist[i] < search.dist[target])) target = i;
    }
    if (target >= 0) {
      const tx = target % maze.w;
      walkTo(run, tx, (target - tx) / maze.w);
    }
    clearParticles();
    floatWord(run.player.x, run.player.y - 1.1, 'Dead end! Candle gutters', '#ff9b7a');
    run.shake = 0;
    // Break through with the pickaxe if a wall allows it.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (breakWall(run, dx, dy)) {
        burst(run.player.x + dx, run.player.y + dy, '#d8c9a8', 26, 3.5);
        floatWord(run.player.x + dx, run.player.y + dy + 1.6, 'Pickaxe: new route', '#f2c14e');
        break;
      }
    }
    run.shake = 0;
  } else if (name === 'cleared') {
    startFloor(run, 2);
    explore(run, 0.35);
    if (run.floor.key) walkTo(run, run.floor.key[0], run.floor.key[1]);
    walkTo(run, run.floor.exit[0], run.floor.exit[1]);
    run.clearedAt = 3;
  } else if (name === 'atlas') {
    startFloor(run, 7);
    explore(run, 0.68);
    run.atlas = true;
  }
  if (name !== 'deadend') clearParticles();
  run.events.length = 0;
  return run;
}
