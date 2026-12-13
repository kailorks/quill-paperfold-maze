// Origami paperfold mechanics: from Chapter 4 on, pleated golden paper walls toggle when Quill
// pulls a brass fold lever. Standing folds lie flat into shortcuts and loop folds stand upright,
// preserving solvability in both states while revealing shifted chambers on Quill's map.
import { DIRECTIONS, FLOOR, FOLD_OPEN, FOLD_SHUT, WALL, findDeadEndTiles, tileAt, tileIndex } from './maze-generator.js';
import { searchShortestPaths } from './pathfinding.js';
import { shuffleInPlace } from './seeded-random.js';

export function placePaperFolds(floor, rng, loopPassages) {
  floor.folds = [];
  floor.levers = [];
  const leverCount = LEVERS_BY_CHAPTER[floor.index] ?? 0;
  if (leverCount === 0) return;
  const { maze, exit, start, items } = floor;
  const nearExit = (x, y) => Math.abs(x - exit[0]) + Math.abs(y - exit[1]) <= 2;
  const openFloor = (x, y) => tileAt(maze, x, y) === FLOOR;

  const candidates = [];
  for (let y = 1; y < maze.h - 1; y += 1) {
    for (let x = 1; x < maze.w - 1; x += 1) {
      if (tileAt(maze, x, y) !== WALL || nearExit(x, y)) continue;
      const horiz = x % 2 === 0 && y % 2 === 1;
      const vert = x % 2 === 1 && y % 2 === 0;
      if (!horiz && !vert) continue;
      const [ax, ay, bx, by] = horiz ? [x - 1, y, x + 1, y] : [x, y - 1, x, y + 1];
      candidates.push({ x, y, ax, ay, bx, by });
    }
  }
  shuffleInPlace(rng, candidates);
  const ranked = candidates.slice(0, 44).map((c) => {
    const gain = searchShortestPaths(maze, c.ax, c.ay, openFloor).dist[tileIndex(maze, c.bx, c.by)];
    return { ...c, gain };
  }).sort((a, b) => b.gain - a.gain);

  const shutCount = 3 + Math.floor(floor.index / 2);
  for (const c of ranked.slice(0, shutCount)) {
    maze.tiles[tileIndex(maze, c.x, c.y)] = FOLD_SHUT;
    floor.folds.push([c.x, c.y]);
  }
  for (const [x, y] of shuffleInPlace(rng, loopPassages.slice()).slice(0, shutCount)) {
    if (nearExit(x, y) || tileAt(maze, x, y) !== FLOOR) continue;
    maze.tiles[tileIndex(maze, x, y)] = FOLD_OPEN;
    floor.folds.push([x, y]);
  }

  const rooms = [];
  for (let y = 1; y < maze.h; y += 2) {
    for (let x = 1; x < maze.w; x += 2) {
      if (items.has(tileIndex(maze, x, y)) || (x === start[0] && y === start[1]) || nearExit(x, y)) continue;
      const exits = DIRECTIONS.filter(([dx, dy]) => tileAt(maze, x + dx, y + dy) === FLOOR).length;
      if (exits >= 2 && Math.abs(x - start[0]) + Math.abs(y - start[1]) > 5) rooms.push([x, y]);
    }
  }
  shuffleInPlace(rng, rooms);
  floor.levers = rooms.slice(0, leverCount);
  floor.deadEnds = findDeadEndTiles(maze);
}

export function triggerPaperRefold(run) {
  const { maze } = run.floor;
  let shifted = 0;
  for (const [x, y] of run.floor.folds) {
    const at = tileIndex(maze, x, y);
    if (maze.tiles[at] !== FOLD_SHUT && maze.tiles[at] !== FOLD_OPEN) continue;
    maze.tiles[at] = maze.tiles[at] === FOLD_SHUT ? FOLD_OPEN : FOLD_SHUT;
    shifted += 1;
    for (const [dx, dy] of [[0, 0], ...DIRECTIONS]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < maze.w && ny < maze.h) {
        run.seen[tileIndex(maze, nx, ny)] = 1;
      }
    }
  }
  run.folded = !run.folded;
  run.foldPulse = 1;
  run.refoldCount += 1;
  run.floor.deadEnds = findDeadEndTiles(maze);
  run.events.push({ type: 'fold', shifted, x: run.player.x, y: run.player.y });
}

export function isFoldLever(floor, x, y) {
  return floor.levers.some(([lx, ly]) => lx === x && ly === y);
}

const LEVERS_BY_CHAPTER = [0, 0, 0, 1, 1, 2, 2, 3];
