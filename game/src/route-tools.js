// Route-changing tools that reshape a run: Paper Shears cut permanent wall shortcuts and record
// steps saved, Ariadne Compass unspools the true route thread, and Wax Lantern Flares permanently
// illuminate junctions while warding off patrolling Ink Smudges.
import { EDGE, FLOOR, GATE, SHEARED, WALL, countOpenNeighbours, isPassageTile, tileAt, tileIndex } from './maze-generator.js';
import { reconstructRoute, searchShortestPaths, shortestDistance } from './pathfinding.js';
import { analyzeDeadEndBranches } from './dead-end-sense.js';

export function shearWallShortcut(run, dx, dy) {
  const { maze } = run.floor;
  const wx = run.player.x + dx;
  const wy = run.player.y + dy;
  if (run.shears <= 0 || tileAt(maze, wx, wy) !== WALL) return false;
  const beyondX = wx + dx;
  const beyondY = wy + dy;
  const beyond = tileAt(maze, beyondX, beyondY);
  if (beyond === EDGE) return false;

  const canWalk = (x, y) => isPassageTile(tileAt(maze, x, y));
  const distBefore = isPassageTile(beyond) ? shortestDistance(maze, run.player.x, run.player.y, beyondX, beyondY, canWalk) : -1;

  maze.tiles[tileIndex(maze, wx, wy)] = SHEARED;
  run.shears -= 1;
  run.shearsArmed = false;

  const savedSteps = distBefore > 2 ? distBefore - 2 : 0;
  run.shortcuts.push({ x: wx, y: wy, dx, dy, savedSteps });

  for (const [cx, cy] of [[wx, wy], [beyondX, beyondY], [run.player.x, run.player.y]]) {
    const t = tileAt(maze, cx, cy);
    if (t === FLOOR || t === SHEARED) {
      run.floor.deadEnds[tileIndex(maze, cx, cy)] = countOpenNeighbours(maze, cx, cy) === 1 ? 1 : 0;
    }
  }
  analyzeDeadEndBranches(run.floor);
  run.shake = 0.32;
  run.events.push({ type: 'shear', x: wx, y: wy, savedSteps });
  return true;
}

export function armPaperShears(run) {
  if (run.state !== 'play' || run.shears <= 0) return false;
  const [dx, dy] = run.player.facing;
  if (shearWallShortcut(run, dx, dy)) return true;
  run.shearsArmed = !run.shearsArmed;
  run.events.push({ type: 'arm' });
  return false;
}

export function castAriadneCompass(run) {
  if (run.state !== 'play' || run.compasses <= 0) return false;
  run.compasses -= 1;
  const { maze } = run.floor;
  const target = !run.hasKey && run.floor.key ? run.floor.key : run.floor.exit;
  const search = searchShortestPaths(maze, run.player.x, run.player.y, (x, y) => isPassageTile(tileAt(maze, x, y)));
  run.compassRoute = reconstructRoute(maze, search, target[0], target[1]).slice(0, 18);
  for (const [x, y] of run.compassRoute) {
    run.seen[tileIndex(maze, x, y)] = 1;
  }
  run.compassTime = 8.5;
  run.events.push({ type: 'compass', x: run.player.x, y: run.player.y });
  return true;
}

export function dropWaxLanternFlare(run) {
  if (run.state !== 'play' || run.flareCharges <= 0) return false;
  const px = run.player.x;
  const py = run.player.y;
  if (run.flares.some((f) => f.x === px && f.y === py)) return false;
  run.flareCharges -= 1;
  run.flares.push({ x: px, y: py, placedAt: run.time });
  run.events.push({ type: 'flare', x: px, y: py });
  return true;
}

export function hasFlareWardNear(run, x, y) {
  for (const f of run.flares) {
    const dist = Math.hypot(x - f.x, y - f.y);
    if (dist <= FLARE_WARD_RADIUS) return true;
  }
  return false;
}

export function canShearWall(run, wx, wy) {
  if (run.shears <= 0) return false;
  const { maze } = run.floor;
  const dx = wx - run.player.x;
  const dy = wy - run.player.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
  if (tileAt(maze, wx, wy) !== WALL) return false;
  return tileAt(maze, wx + dx, wy + dy) !== EDGE;
}

export function targetForCompass(run) {
  return !run.hasKey && run.floor.key ? run.floor.key : run.floor.exit;
}

export function isGateTile(maze, x, y) {
  return tileAt(maze, x, y) === GATE;
}

export const FLARE_LIGHT_RADIUS = 3.2;
export const FLARE_WARD_RADIUS = 2.6;
