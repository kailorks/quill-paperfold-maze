// Core maze run state: chapter progression, timers, moves, wrong turns, candle oil, tool
// inventory, input-buffered stepping, click-to-walk routing, and par/rank floor grading.
import { FLOOR_CHAPTERS, buildChapterFloor } from './floor-plans.js';
import { computeVisibilityField } from './candle-lighting.js';
import { FLOOR, FOLD_OPEN, GATE, SHEARED, isPassageTile, tileAt, tileIndex } from './maze-generator.js';
import { isFoldLever, triggerPaperRefold } from './fold-mechanics.js';
import { evaluateCorridorDraft, triggerDeadEndPenalty } from './dead-end-sense.js';
import { shearWallShortcut } from './route-tools.js';
import { reconstructRoute, searchShortestPaths } from './pathfinding.js';
import { spawnInkSmudges, touchQuillWithSmudge, updateInkSmudges } from './ink-smudges.js';

export function createMazeRun(seed) {
  return {
    seed,
    state: 'title',
    floorIndex: 0,
    runTime: 0,
    runMoves: 0,
    runWrong: 0,
    runShortcuts: 0,
    results: [],
    events: [],
    best: readSavedBests(),
  };
}

export function startChapterFloor(run, index) {
  const floor = buildChapterFloor(index, run.seed);
  const n = floor.maze.w * floor.maze.h;
  run.floorIndex = index;
  run.floor = floor;
  run.player = {
    x: floor.start[0],
    y: floor.start[1],
    fromX: floor.start[0],
    fromY: floor.start[1],
    t: 1,
    facing: [1, 0],
    bump: 0,
    queued: null,
  };
  run.seen = new Uint8Array(n);
  run.trail = new Uint16Array(n);
  run.pathHistory = [[floor.start[0], floor.start[1]]];
  run.chalk = new Set();
  run.lit = new Set();
  run.oil = 100;
  run.shears = floor.plan.shears;
  run.compasses = floor.plan.compasses;
  run.flareCharges = floor.plan.flares;
  run.flares = [];
  run.shortcuts = [];
  run.hasKey = !floor.gate;
  run.time = 0;
  run.moves = 0;
  run.wrong = 0;
  run.compassTime = 0;
  run.compassRoute = [];
  run.shearsArmed = false;
  run.shake = 0;
  run.draftTension = 0;
  run.draftTip = -1;
  run.draftFlash = 0;
  run.foldPulse = 0;
  run.refoldCount = 0;
  run.walkRoute = [];
  run.hoverTile = null;
  run.hoverRoute = [];
  run.smudges = spawnInkSmudges(floor, run.seed);
  run.smudged = 0;
  run.folded = false;
  run.gateOpened = false;
  run.stun = 0;
  run.state = 'play';
  run.trail[tileIndex(floor.maze, run.player.x, run.player.y)] = 1;
  relightMaze(run);
  evaluateCorridorDraft(run);
  run.events.push({ type: 'floor', index });
}

export function currentLightRadius(run) {
  const base = run.floor.plan.light;
  return Math.max(1.75, base * (0.44 + 0.56 * (run.oil / 100)));
}

export function relightMaze(run) {
  const { maze } = run.floor;
  run.lit = computeVisibilityField(maze, run.player.x, run.player.y, currentLightRadius(run), run.flares);
  for (const at of run.lit) run.seen[at] = 1;
}

export function canStepOnto(run, x, y) {
  const t = tileAt(run.floor.maze, x, y);
  return t === FLOOR || t === FOLD_OPEN || t === SHEARED || (t === GATE && run.hasKey);
}

export function tryMoveQuill(run, dx, dy) {
  if (run.state !== 'play') return false;
  const p = run.player;
  if (run.stun > 0) return false;
  if (p.t < 1) {
    p.queued = [dx, dy];
    return false;
  }
  p.facing = [dx, dy];
  if (run.shearsArmed) {
    run.shearsArmed = false;
    if (shearWallShortcut(run, dx, dy)) {
      run.runShortcuts += 1;
      relightMaze(run);
      evaluateCorridorDraft(run);
      return false;
    }
  }
  const nx = p.x + dx;
  const ny = p.y + dy;
  const { maze } = run.floor;
  if (!canStepOnto(run, nx, ny)) {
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
  const hitSmudge = run.smudges.find((s) => s.gone <= 0 && s.x === nx && s.y === ny);
  if (hitSmudge) {
    touchQuillWithSmudge(run, hitSmudge);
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
  run.pathHistory.push([nx, ny]);
  run.events.push({ type: 'step', x: nx, y: ny });

  collectFloorItem(run, at, nx, ny);
  if (isFoldLever(run.floor, nx, ny)) triggerPaperRefold(run);

  const isEmptyDeadEnd = run.floor.deadEnds[at]
    && !run.chalk.has(at)
    && !run.floor.items.has(at)
    && !(nx === run.floor.exit[0] && ny === run.floor.exit[1]);
  if (isEmptyDeadEnd) triggerDeadEndPenalty(run, at, nx, ny);

  relightMaze(run);
  evaluateCorridorDraft(run);
  if (nx === run.floor.exit[0] && ny === run.floor.exit[1]) finishChapterFloor(run);
  return true;
}

export function planClickWalk(run, tx, ty) {
  if (run.state !== 'play') return;
  const { maze } = run.floor;
  if (tx < 0 || ty < 0 || tx >= maze.w || ty >= maze.h) return;
  const at = tileIndex(maze, tx, ty);
  if (!run.seen[at]) return;
  const search = searchShortestPaths(
    maze,
    run.player.x,
    run.player.y,
    (x, y, i) => (run.seen[i] && canStepOnto(run, x, y)) || (i === at && tileAt(maze, x, y) === GATE),
  );
  run.walkRoute = reconstructRoute(maze, search, tx, ty);
}

export function previewHoverWalk(run, tx, ty) {
  if (run.state !== 'play' || !run.floor) {
    run.hoverRoute = [];
    return;
  }
  const { maze } = run.floor;
  if (tx < 0 || ty < 0 || tx >= maze.w || ty >= maze.h) {
    run.hoverRoute = [];
    return;
  }
  const at = tileIndex(maze, tx, ty);
  if (!run.seen[at] || !canStepOnto(run, tx, ty)) {
    run.hoverRoute = [];
    return;
  }
  const search = searchShortestPaths(maze, run.player.x, run.player.y, (x, y, i) => run.seen[i] && canStepOnto(run, x, y));
  run.hoverRoute = reconstructRoute(maze, search, tx, ty);
}

export function mappedShare(run) {
  const { maze } = run.floor;
  let open = 0;
  let seen = 0;
  for (let i = 0; i < maze.tiles.length; i += 1) {
    if (!isPassageTile(maze.tiles[i])) continue;
    open += 1;
    if (run.seen[i]) seen += 1;
  }
  return open ? seen / open : 0;
}

export function updateMazeRun(run, dt) {
  if (run.state === 'play') {
    run.time += dt;
    run.runTime += dt;
    if (run.compassTime > 0) run.compassTime = Math.max(0, run.compassTime - dt);
    if (run.foldPulse > 0) run.foldPulse = Math.max(0, run.foldPulse - dt * 2.1);
    if (run.draftFlash > 0) run.draftFlash = Math.max(0, run.draftFlash - dt * 1.4);
    if (run.stun > 0) {
      run.stun = Math.max(0, run.stun - dt);
      if (run.stun === 0) relightMaze(run);
    }
    updateInkSmudges(run, dt);
    const p = run.player;
    if (p.t < 1) p.t = Math.min(1, p.t + dt / STEP_SECONDS);
    if (p.t >= 1 && p.queued) {
      const [qx, qy] = p.queued;
      p.queued = null;
      tryMoveQuill(run, qx, qy);
    } else if (p.t >= 1 && run.walkRoute.length > 0) {
      const [nx, ny] = run.walkRoute.shift();
      tryMoveQuill(run, nx - p.x, ny - p.y);
    }
  } else if (run.state === 'cleared' || run.state === 'complete') {
    run.clearedAt += dt;
    const p = run.player;
    if (p.t < 1) p.t = Math.min(1, p.t + dt / STEP_SECONDS);
  }
  if (run.player) run.player.bump = Math.max(0, run.player.bump - dt * 6.5);
  run.shake = Math.max(0, run.shake - dt);
}

const BEST_STORAGE_KEY = 'quill-paperfold-best-v2';

function readSavedBests() {
  try {
    return JSON.parse(localStorage.getItem(BEST_STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function writeSavedBests(best) {
  try {
    localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(best));
  } catch {
    // ignore private browsing quota limits
  }
}

function collectFloorItem(run, at, x, y) {
  const item = run.floor.items.get(at);
  if (!item) return;
  run.floor.items.delete(at);
  if (item === 'key') run.hasKey = true;
  if (item === 'ink') run.oil = Math.min(100, run.oil + 46);
  if (item === 'shears') run.shears += 1;
  if (item === 'compass') run.compasses += 1;
  if (item === 'flare') run.flareCharges += 1;
  run.events.push({ type: 'pickup', item, x, y });
}

function finishChapterFloor(run) {
  const floor = run.floor;
  const parTime = floor.par * 0.34 + 4.5;
  let stars = 1;
  if (run.moves <= Math.ceil(floor.par * 1.3)) stars += 1;
  if (run.time <= parTime && run.wrong <= 1 && run.smudged === 0) stars += 1;
  const rank = stars === 3 && run.wrong === 0 && run.moves <= floor.par ? 'S' : stars === 3 ? 'A' : stars === 2 ? 'B' : 'C';
  const mapped = mappedShare(run);
  const result = {
    floor: floor.index,
    name: floor.plan.name,
    time: run.time,
    moves: run.moves,
    par: floor.par,
    wrong: run.wrong,
    smudged: run.smudged,
    shortcuts: run.shortcuts.length,
    oilLeft: Math.round(run.oil),
    stars,
    rank,
    mapped,
  };
  const key = `f${floor.index}`;
  const prior = run.best[key];
  result.newBest = !prior || run.time < prior;
  if (result.newBest) run.best[key] = run.time;
  run.results[floor.index] = result;
  run.lastResult = result;
  run.state = floor.index === FLOOR_CHAPTERS.length - 1 ? 'complete' : 'cleared';
  if (run.state === 'complete') {
    const prevRun = run.best.run;
    run.lastResult.newRunBest = !prevRun || run.runTime < prevRun;
    if (run.lastResult.newRunBest) run.best.run = run.runTime;
  }
  writeSavedBests(run.best);
  run.clearedAt = 0;
  run.events.push({ type: 'exit', stars, rank });
}

export const STEP_SECONDS = 0.105;
