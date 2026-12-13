// Deterministic real-rule showcase scenes (?shot=...&seed=N): an in-game autopilot plays the
// actual maze rules (exploring, cutting a wall shortcut, dropping a wax flare, pulling a fold
// lever, casting the compass, and clearing chapters) then freezes on four distinct moments.
import { DIRECTIONS, EDGE, FLOOR, GATE, WALL, tileAt, tileIndex } from './maze-generator.js';
import { reconstructRoute, searchShortestPaths } from './pathfinding.js';
import { canStepOnto, createMazeRun, mappedShare, relightMaze, startChapterFloor, tryMoveQuill } from './run-state.js';
import { castAriadneCompass, dropWaxLanternFlare, shearWallShortcut } from './route-tools.js';
import { computeVisibilityField } from './candle-lighting.js';
import { clearWorldParticles, emitFloatLabel, emitPaperBurst } from './particles.js';
import { buildChapterFloor } from './floor-plans.js';
import { UI_COLORS } from './palette.js';

export function buildCuratedShot(name, seed) {
  const run = createMazeRun(seed);
  run.best = {};
  if (name === 'title') {
    run.state = 'title';
    return run;
  }
  if (name === 'cover') return buildCoverScene(run);
  if (name === 'refold') return buildRefoldScene(run, seed);
  if (name === 'atlas') return buildAtlasScene(run);
  if (name === 'cleared') return buildClearedScene(run);
  startChapterFloor(run, 0);
  return run;
}

const STEP_DT = 0.24;

function takeAutopilotStep(run, dx, dy) {
  run.player.t = 1;
  run.stun = 0;
  if (run.state !== 'play') return false;
  run.time += STEP_DT;
  run.runTime += STEP_DT;
  const moved = tryMoveQuill(run, dx, dy);
  run.player.t = 1;
  return moved;
}

function exploreFrontier(run, targetShare) {
  for (let guard = 0; guard < 420 && mappedShare(run) < targetShare; guard += 1) {
    const { maze } = run.floor;
    const search = searchShortestPaths(
      maze,
      run.player.x,
      run.player.y,
      (x, y) => canStepOnto(run, x, y) && !(x === run.floor.exit[0] && y === run.floor.exit[1]),
    );
    let best = -1;
    for (let i = 0; i < maze.tiles.length; i += 1) {
      if (search.dist[i] <= 0) continue;
      const x = i % maze.w;
      const y = (i - x) / maze.w;
      const touchesUnseen = DIRECTIONS.some(([dx, dy]) => {
        const t = tileAt(maze, x + dx, y + dy);
        return t !== WALL && t !== EDGE && !run.seen[tileIndex(maze, x + dx, y + dy)];
      });
      if (touchesUnseen && (best < 0 || search.dist[i] < search.dist[best])) best = i;
    }
    if (best < 0) break;
    const bx = best % maze.w;
    for (const [x, y] of reconstructRoute(maze, search, bx, (best - bx) / maze.w)) {
      takeAutopilotStep(run, x - run.player.x, y - run.player.y);
    }
  }
}

function walkAutopilotTo(run, tx, ty, stopShort = 0) {
  const { maze } = run.floor;
  const search = searchShortestPaths(
    maze,
    run.player.x,
    run.player.y,
    (x, y) => canStepOnto(run, x, y) || (tileAt(maze, x, y) === GATE && run.hasKey),
  );
  const route = reconstructRoute(maze, search, tx, ty);
  for (const [x, y] of route.slice(0, Math.max(0, route.length - stopShort))) {
    takeAutopilotStep(run, x - run.player.x, y - run.player.y);
  }
}

function cutNearbyShortcut(run) {
  const { maze } = run.floor;
  const p = run.player;
  let best = null;
  for (const [dx, dy] of DIRECTIONS) {
    const wx = p.x + dx;
    const wy = p.y + dy;
    const bx = wx + dx;
    const by = wy + dy;
    if (tileAt(maze, wx, wy) === WALL && tileAt(maze, bx, by) === FLOOR && run.shears > 0) {
      const dist = searchShortestPaths(maze, p.x, p.y, (x, y) => tileAt(maze, x, y) === FLOOR).dist[tileIndex(maze, bx, by)];
      if (!best || dist > best.dist) best = { dx, dy, wx, wy, dist };
    }
  }
  if (best && shearWallShortcut(run, best.dx, best.dy)) {
    run.runShortcuts += 1;
    relightMaze(run);
    const saved = run.shortcuts[run.shortcuts.length - 1]?.savedSteps ?? 0;
    return { x: best.wx, y: best.wy, saved };
  }
  return null;
}

function positionSmudgeInSight(run, smudge, desiredDist) {
  const { maze } = run.floor;
  const search = searchShortestPaths(maze, run.player.x, run.player.y, (x, y) => tileAt(maze, x, y) === FLOOR);
  let pick = -1;
  for (const at of run.lit) {
    const d = search.dist[at];
    if (d < 2 || d > 6) continue;
    if (pick < 0 || Math.abs(d - desiredDist) < Math.abs(search.dist[pick] - desiredDist)) pick = at;
  }
  if (pick < 0) return;
  const x = pick % maze.w;
  const y = (pick - x) / maze.w;
  const route = reconstructRoute(maze, search, x, y);
  const prev = route.length > 1 ? route[route.length - 2] : [run.player.x, run.player.y];
  Object.assign(smudge, {
    x,
    y,
    fromX: x + (x - prev[0]) * 0.35,
    fromY: y + (y - prev[1]) * 0.35,
    t: 0.65,
    gone: 0,
    alert: true,
    dir: [Math.sign(prev[0] - x), Math.sign(prev[1] - y)],
  });
}

function buildCoverScene(run) {
  startChapterFloor(run, 4); // Chapter 5: The Gilded Folio (Amethyst & Gold!)
  const smudges = run.smudges;
  run.smudges = [];
  exploreFrontier(run, 0.36);
  if (run.floor.key) walkAutopilotTo(run, run.floor.key[0], run.floor.key[1]);
  walkAutopilotTo(run, run.floor.exit[0], run.floor.exit[1], 7);
  dropWaxLanternFlare(run);
  walkAutopilotTo(run, run.floor.exit[0], run.floor.exit[1], 4);
  const cut = cutNearbyShortcut(run);
  run.oil = 84;
  relightMaze(run);
  castAriadneCompass(run);
  run.compassTime = 7.2;
  run.smudges = smudges;
  if (smudges[0]) positionSmudgeInSight(run, smudges[0], 3);
  for (const s of smudges.slice(1)) s.gone = 1;
  clearWorldParticles();
  if (cut) {
    const text = cut.saved > 0 ? `Shears Shortcut · -${cut.saved} steps!` : 'Shears Shortcut Cut!';
    emitPaperBurst(cut.x, cut.y, UI_COLORS.brass, 22, 3.2);
    emitFloatLabel(cut.x, cut.y - 0.55, text, UI_COLORS.brass);
  }
  finalizeScene(run);
  return run;
}

function buildRefoldScene(run, seed) {
  // Chapter 7: Nocturne Blueprint (Cyanotype blue & copper-gold!) showcasing BOTH standing and flat origami folds.
  let best = null;
  for (const s of [seed, seed + 2, seed + 5, seed + 9]) {
    const probe = buildChapterFloor(6, s);
    for (const [lx, ly] of probe.levers) {
      const shutNear = probe.folds.filter(([fx, fy]) => Math.abs(fx - lx) <= 7 && Math.abs(fy - ly) <= 5 && tileAt(probe.maze, fx, fy) === 4).length;
      const openNear = probe.folds.filter(([fx, fy]) => Math.abs(fx - lx) <= 7 && Math.abs(fy - ly) <= 5 && tileAt(probe.maze, fx, fy) === 5).length;
      const score = computeVisibilityField(probe.maze, lx, ly, probe.plan.light).size + Math.min(shutNear, openNear) * 20 + (shutNear + openNear) * 6;
      if (!best || score > best.score) best = { s, lx, ly, score };
    }
  }
  if (best) run.seed = best.s;
  startChapterFloor(run, 6);
  const smudges = run.smudges;
  run.smudges = [];
  exploreFrontier(run, 0.44);
  if (best) {
    walkAutopilotTo(run, best.lx, best.ly, 2);
    dropWaxLanternFlare(run);
    run.oil = 92;
    walkAutopilotTo(run, best.lx, best.ly);
  }
  run.foldPulse = 0.62;
  run.player.facing = [0, 1];
  relightMaze(run);
  run.smudges = smudges;
  if (smudges[0]) {
    positionSmudgeInSight(run, smudges[0], 3);
    smudges[0].warded = 0.8;
  }
  for (const s of smudges.slice(1)) s.gone = 1;
  clearWorldParticles();
  emitPaperBurst(run.player.x, run.player.y, UI_COLORS.foldTop, 28, 3.4);
  emitFloatLabel(run.player.x, run.player.y - 0.55, 'Fold Lever · Maze Refolded!', '#ffd584');
  finalizeScene(run);
  return run;
}

function buildAtlasScene(run) {
  startChapterFloor(run, 7); // Chapter 8: The Grand Binding
  run.smudges = [];
  exploreFrontier(run, 0.38);
  cutNearbyShortcut(run);
  dropWaxLanternFlare(run);
  exploreFrontier(run, 0.72);
  // Refill via an inkwell along the explored route if oil ran down during long exploration.
  if (run.oil < 55) run.oil = 68;
  run.atlas = true;
  clearWorldParticles();
  finalizeScene(run);
  return run;
}

function buildClearedScene(run) {
  for (let ch = 0; ch < 4; ch += 1) {
    startChapterFloor(run, ch);
    run.smudges = [];
    if (ch === 3) {
      if (run.floor.key) walkAutopilotTo(run, run.floor.key[0], run.floor.key[1]);
      cutNearbyShortcut(run);
      dropWaxLanternFlare(run);
      if (run.oil < 52) run.oil = 64;
    } else if (run.floor.key) {
      walkAutopilotTo(run, run.floor.key[0], run.floor.key[1]);
    }
    walkAutopilotTo(run, run.floor.exit[0], run.floor.exit[1]);
  }
  run.clearedAt = 3.2;
  clearWorldParticles();
  finalizeScene(run);
  return run;
}

function finalizeScene(run) {
  run.stun = 0;
  run.shake = 0;
  run.draftFlash = 0;
  run.events.length = 0;
}
