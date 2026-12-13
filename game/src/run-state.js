// The run: floors cleared, the clock, moves, wrong turns, candle oil and tools, and every rule
// of moving through the maze. It knows nothing of drawing; it reports what happened as events.
import { buildFloor, FLOOR_PLANS } from './floor-plans.js';
import { litTiles } from './line-of-sight.js';
import { EDGE, FLOOR, FOLD_OPEN, GATE, WALL, isPassage, openNeighbours, tileAt, tileIndex } from './maze-generator.js';
import { isLever, refold } from './fold-levers.js';
import { routeTo, searchFrom } from './pathfinding.js';
import { spawnSmudges, touchQuill, updateSmudges } from './ink-smudges.js';

export const STEP_SECONDS = 0.11;
/** Walking into a dead end gutters the candle: the cost of a wrong turn, on top of the moves and time. */
export const DEAD_END_OIL = 8;
const BEST_KEY = 'quill-paperfold-best-v1';

export function createRun(seed) {
  return { seed, state: 'title', floorIndex: 0, runTime: 0, runMoves: 0, runWrong: 0, results: [], events: [], best: loadBest() };
}

function loadBest() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY)) ?? {};
  } catch {
    return {};
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // private mode: bests live for this visit only
  }
}

/** Lays out floor `index` and puts Quill at its start with a full candle. */
export function startFloor(run, index) {
  const floor = buildFloor(index, run.seed);
  const n = floor.maze.w * floor.maze.h;
  run.floorIndex = index;
  run.floor = floor;
  run.player = { x: floor.start[0], y: floor.start[1], fromX: floor.start[0], fromY: floor.start[1], t: 1, facing: [1, 0], bump: 0 };
  run.seen = new Uint8Array(n);
  run.trail = new Uint16Array(n);
  run.chalk = new Set();
  run.lit = new Set();
  run.oil = 100;
  run.picks = floor.plan.picks;
  run.compasses = floor.plan.compasses;
  run.hasKey = !floor.gate;
  run.time = 0;
  run.moves = 0;
  run.wrong = 0;
  run.compassTime = 0;
  run.compassRoute = [];
  run.pickArmed = false;
  run.shake = 0;
  run.walkRoute = [];
  run.smudges = spawnSmudges(floor, run.seed);
  run.smudged = 0;
  run.folded = false;
  run.gateOpened = false;
  run.stun = 0;
  run.state = 'play';
  run.trail[tileIndex(floor.maze, run.player.x, run.player.y)] = 1;
  relight(run);
  run.events.push({ type: 'floor', index });
}

/** Candle reach now: shrinks as oil runs low, never below a small glow. */
export function lightRadius(run) {
  const full = run.floor.plan.light;
  return Math.max(1.6, full * (0.42 + 0.58 * (run.oil / 100)));
}

export function relight(run) {
  const { maze } = run.floor;
  run.lit = litTiles(maze, run.player.x, run.player.y, lightRadius(run));
  for (const at of run.lit) run.seen[at] = 1;
}

/** Can Quill step onto (x, y) right now? */
export function canEnter(run, x, y) {
  const t = tileAt(run.floor.maze, x, y);
  return t === FLOOR || t === FOLD_OPEN || (t === GATE && run.hasKey);
}

/** One step in a direction; returns true if Quill moved. */
export function tryMove(run, dx, dy) {
  if (run.state !== 'play') return false;
  const p = run.player;
  if (run.stun > 0) return false;
  if (p.t < 1) {
    // Mid-step: remember the press and take it the moment this step lands, so no key is lost.
    p.queued = [dx, dy];
    return false;
  }
  p.facing = [dx, dy];
  if (run.pickArmed) {
    run.pickArmed = false;
    if (breakWall(run, dx, dy)) return false;
  }
  const nx = p.x + dx;
  const ny = p.y + dy;
  const { maze } = run.floor;
  if (!canEnter(run, nx, ny)) {
    p.bump = 1;
    const locked = tileAt(maze, nx, ny) === GATE;
    run.events.push({ type: locked ? 'locked' : 'bump', x: nx, y: ny });
    run.walkRoute = [];
    return false;
  }
  if (tileAt(maze, nx, ny) === GATE) {
    maze.tiles[tileIndex(maze, nx, ny)] = FLOOR;
    run.gateOpened = true;
    run.events.push({ type: 'unlock', x: nx, y: ny });
  }
  const blot = run.smudges.find((s) => s.gone <= 0 && s.x === nx && s.y === ny);
  if (blot) {
    touchQuill(run, blot);
    run.walkRoute = [];
    return false;
  }
  p.fromX = p.x;
  p.fromY = p.y;
  p.x = nx;
  p.y = ny;
  p.t = 0;
  run.moves += 1;
  run.runMoves += 1;
  run.oil = Math.max(0, run.oil - run.floor.plan.oilCost);
  const at = tileIndex(maze, nx, ny);
  run.trail[at] = Math.min(65535, run.trail[at] + 1);
  run.events.push({ type: 'step', x: nx, y: ny });
  collect(run, at, nx, ny);
  if (isLever(run.floor, nx, ny)) refold(run);
  if (run.floor.deadEnds[at] && !run.chalk.has(at) && !run.floor.items.has(at) && !(nx === run.floor.exit[0] && ny === run.floor.exit[1])) {
    run.chalk.add(at);
    run.wrong += 1;
    run.runWrong += 1;
    run.shake = 0.25;
    run.oil = Math.max(0, run.oil - DEAD_END_OIL);
    run.events.push({ type: 'deadend', x: nx, y: ny });
  }
  relight(run);
  if (nx === run.floor.exit[0] && ny === run.floor.exit[1]) clearFloor(run);
  return true;
}

function collect(run, at, x, y) {
  const item = run.floor.items.get(at);
  if (!item) return;
  run.floor.items.delete(at);
  if (item === 'key') run.hasKey = true;
  if (item === 'ink') run.oil = Math.min(100, run.oil + 45);
  if (item === 'pick') run.picks += 1;
  if (item === 'compass') run.compasses += 1;
  run.events.push({ type: 'pickup', item, x, y });
}

/** The pickaxe: breaks the inner wall next to Quill in a direction, opening a new route. */
export function breakWall(run, dx, dy) {
  const { maze } = run.floor;
  const wx = run.player.x + dx;
  const wy = run.player.y + dy;
  if (run.picks <= 0 || tileAt(maze, wx, wy) !== WALL) return false;
  const beyond = tileAt(maze, wx + dx, wy + dy);
  if (beyond === EDGE) return false;
  maze.tiles[tileIndex(maze, wx, wy)] = FLOOR;
  run.picks -= 1;
  run.floor.deadEnds[tileIndex(maze, run.player.x, run.player.y)] = 0;
  for (const [x, y] of [[wx, wy], [wx + dx, wy + dy], [run.player.x, run.player.y]]) {
    if (tileAt(maze, x, y) === FLOOR) run.floor.deadEnds[tileIndex(maze, x, y)] = openNeighbours(maze, x, y) === 1 ? 1 : 0;
  }
  run.shake = 0.35;
  run.events.push({ type: 'break', x: wx, y: wy });
  relight(run);
  return true;
}

/** Arms the pickaxe: the next direction breaks that wall. Space/E on a facing wall breaks it at once. */
export function swingPick(run) {
  if (run.state !== 'play' || run.picks <= 0) return;
  const [dx, dy] = run.player.facing;
  if (!breakWall(run, dx, dy)) {
    run.pickArmed = !run.pickArmed;
    run.events.push({ type: 'arm' });
  }
}

/** The compass: inks the true route ahead (the key first, if the gate is still locked) for a while. */
export function useCompass(run) {
  if (run.state !== 'play' || run.compasses <= 0) return;
  run.compasses -= 1;
  const { maze } = run.floor;
  const target = !run.hasKey && run.floor.key ? run.floor.key : run.floor.exit;
  const search = searchFrom(maze, run.player.x, run.player.y, (x, y) => isPassage(tileAt(maze, x, y)));
  run.compassRoute = routeTo(maze, search, target[0], target[1]).slice(0, 14);
  for (const [x, y] of run.compassRoute) run.seen[tileIndex(maze, x, y)] = 1;
  run.compassTime = 7;
  run.events.push({ type: 'compass' });
}

/** Click-to-walk: a route over tiles Quill has already seen. */
export function planWalk(run, tx, ty) {
  if (run.state !== 'play') return;
  const { maze } = run.floor;
  const at = tileIndex(maze, tx, ty);
  if (!run.seen[at]) return;
  const search = searchFrom(maze, run.player.x, run.player.y, (x, y, i) => run.seen[i] && canEnter(run, x, y) || (i === at && tileAt(maze, x, y) === GATE));
  run.walkRoute = routeTo(maze, search, tx, ty);
}

function clearFloor(run) {
  const floor = run.floor;
  const parTime = floor.par * 0.32 + 4;
  let stars = 1;
  if (run.moves <= Math.ceil(floor.par * 1.35)) stars += 1;
  if (run.time <= parTime && run.wrong <= 1 && run.smudged === 0) stars += 1;
  const mapped = mappedShare(run);
  const result = { floor: floor.index, name: floor.plan.name, time: run.time, moves: run.moves, par: floor.par, wrong: run.wrong, smudged: run.smudged, stars, mapped };
  const key = `f${floor.index}`;
  const prior = run.best[key];
  result.newBest = !prior || run.time < prior;
  if (result.newBest) run.best[key] = run.time;
  run.results[floor.index] = result;
  run.lastResult = result;
  run.state = floor.index === FLOOR_PLANS.length - 1 ? 'complete' : 'cleared';
  if (run.state === 'complete') {
    const prev = run.best.run;
    run.lastResult.newRunBest = !prev || run.runTime < prev;
    if (run.lastResult.newRunBest) run.best.run = run.runTime;
  }
  saveBest(run.best);
  run.clearedAt = 0;
  run.events.push({ type: 'exit', stars });
}

/** Share of the floor's open tiles that the map has inked so far. */
export function mappedShare(run) {
  const { maze } = run.floor;
  let open = 0;
  let seen = 0;
  for (let i = 0; i < maze.tiles.length; i += 1) {
    if (!isPassage(maze.tiles[i])) continue;
    open += 1;
    if (run.seen[i]) seen += 1;
  }
  return open ? seen / open : 0;
}

/** Advances clocks and the step tween; follows a click-to-walk route. */
export function updateRun(run, dt) {
  if (run.state === 'play') {
    run.time += dt;
    run.runTime += dt;
    if (run.compassTime > 0) run.compassTime = Math.max(0, run.compassTime - dt);
    if (run.stun > 0) {
      run.stun = Math.max(0, run.stun - dt);
      if (run.stun === 0) relight(run);
    }
    updateSmudges(run, dt);
    const p = run.player;
    if (p.t < 1) p.t = Math.min(1, p.t + dt / STEP_SECONDS);
    if (p.t >= 1 && p.queued) {
      const [qx, qy] = p.queued;
      p.queued = null;
      tryMove(run, qx, qy);
    } else if (p.t >= 1 && run.walkRoute.length > 0) {
      const [nx, ny] = run.walkRoute.shift();
      tryMove(run, nx - p.x, ny - p.y);
    }
  } else if (run.state === 'cleared' || run.state === 'complete') {
    run.clearedAt += dt;
    const p = run.player;
    if (p.t < 1) p.t = Math.min(1, p.t + dt / STEP_SECONDS);
  }
  run.player && (run.player.bump = Math.max(0, run.player.bump - dt * 6));
  run.shake = Math.max(0, run.shake - dt);
}
