// Fold levers: the Paperfold Maze's own trick. From floor 4 on, some walls are paper folds. A brass
// lever refolds the whole floor: standing folds lie flat into new shortcuts and flat ones stand up
// to close old loops. The shortcuts are chosen where they save the most steps, and only loop
// passages ever close, so the floor stays solvable in both states.
import { DIRECTIONS, FLOOR, FOLD_OPEN, FOLD_SHUT, WALL, findDeadEnds, tileAt, tileIndex } from './maze-generator.js';
import { searchFrom } from './pathfinding.js';
import { shuffle } from './seeded-random.js';

const LEVERS_PER_FLOOR = [0, 0, 0, 1, 1, 2, 2, 2];

/** Turns a few inner walls into standing folds, a few loop passages into flat folds, and places levers. */
export function placeFolds(floor, random, loopPassages) {
  floor.folds = [];
  floor.levers = [];
  const levers = LEVERS_PER_FLOOR[floor.index] ?? 0;
  if (levers === 0) return;
  const { maze, exit, start, items } = floor;
  const nearExit = (x, y) => Math.abs(x - exit[0]) + Math.abs(y - exit[1]) <= 2;
  const open = (x, y) => tileAt(maze, x, y) === FLOOR;

  // Standing folds: inner walls between two rooms whose opening saves the most steps.
  const shortcuts = [];
  for (let y = 1; y < maze.h - 1; y += 1) {
    for (let x = 1; x < maze.w - 1; x += 1) {
      if (tileAt(maze, x, y) !== WALL || nearExit(x, y)) continue;
      const horizontal = x % 2 === 0 && y % 2 === 1;
      const vertical = x % 2 === 1 && y % 2 === 0;
      if (!horizontal && !vertical) continue;
      const [ax, ay, bx, by] = horizontal ? [x - 1, y, x + 1, y] : [x, y - 1, x, y + 1];
      shortcuts.push({ x, y, ax, ay, bx, by });
    }
  }
  shuffle(random, shortcuts);
  const scored = shortcuts.slice(0, 40).map((c) => {
    const d = searchFrom(maze, c.ax, c.ay, open).dist[tileIndex(maze, c.bx, c.by)];
    return { ...c, gain: d };
  }).sort((a, b) => b.gain - a.gain);
  const shutCount = 3 + Math.floor(floor.index / 2);
  for (const c of scored.slice(0, shutCount)) {
    maze.tiles[tileIndex(maze, c.x, c.y)] = FOLD_SHUT;
    floor.folds.push([c.x, c.y]);
  }
  // Flat folds: loop passages (never part of the maze's spanning tree), which may close safely.
  for (const [x, y] of shuffle(random, loopPassages.slice()).slice(0, shutCount)) {
    if (nearExit(x, y) || tileAt(maze, x, y) !== FLOOR) continue;
    maze.tiles[tileIndex(maze, x, y)] = FOLD_OPEN;
    floor.folds.push([x, y]);
  }
  // Levers stand in rooms with three or more ways out, away from start and exit.
  const rooms = [];
  for (let y = 1; y < maze.h; y += 2) {
    for (let x = 1; x < maze.w; x += 2) {
      if (items.has(tileIndex(maze, x, y)) || (x === start[0] && y === start[1]) || nearExit(x, y)) continue;
      const ways = DIRECTIONS.filter(([dx, dy]) => tileAt(maze, x + dx, y + dy) === FLOOR).length;
      if (ways >= 2 && Math.abs(x - start[0]) + Math.abs(y - start[1]) > 6) rooms.push([x, y]);
    }
  }
  shuffle(random, rooms);
  floor.levers = rooms.slice(0, levers);
  floor.deadEnds = findDeadEnds(maze);
}

/** Refolds the floor: every standing fold lies flat and every flat one stands. The rustle marks each
 * moved fold, and the rooms either side of it, on Quill's map, so the player sees what changed. */
export function refold(run) {
  const { maze } = run.floor;
  for (const [x, y] of run.floor.folds) {
    const at = tileIndex(maze, x, y);
    maze.tiles[at] = maze.tiles[at] === FOLD_SHUT ? FOLD_OPEN : FOLD_SHUT;
    for (const [dx, dy] of [[0, 0], ...DIRECTIONS]) {
      run.seen[tileIndex(maze, x + dx, y + dy)] = 1;
    }
  }
  run.folded = !run.folded;
  run.floor.deadEnds = findDeadEnds(maze);
  run.events.push({ type: 'fold' });
}

/** True when (x, y) holds a lever. */
export function isLever(floor, x, y) {
  return floor.levers.some(([lx, ly]) => lx === x && ly === y);
}
