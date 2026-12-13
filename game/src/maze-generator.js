// Carves the paper maze: a grid of rooms ("cells" at odd tile coordinates) joined by passages.
// A recursive backtracker makes a perfect maze, then braidLoops knocks out a few walls so that
// later floors have more than one route and a wrong turn is a real choice.
import { pickIndex, shuffle } from './seeded-random.js';

export const FLOOR = 0;
export const WALL = 1;
export const EDGE = 2; // the outer wall: the pickaxe cannot break it
export const GATE = 3; // a locked gate before the exit: opens with the brass key
export const FOLD_SHUT = 4; // a paper fold standing up: blocks like a wall until a lever refolds it
export const FOLD_OPEN = 5; // a paper fold lying flat: walkable until a lever refolds it

/** Tiles Quill (and the light) can pass through when unlocked: paper, an open fold, the gate. */
export function isPassage(t) {
  return t === FLOOR || t === FOLD_OPEN || t === GATE;
}

/** Tiles that stop the candle's light. */
export function blocksLight(t) {
  return t === WALL || t === EDGE || t === FOLD_SHUT;
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Tile index of (x, y). */
export function tileIndex(maze, x, y) {
  return y * maze.w + x;
}

/** The tile at (x, y), or EDGE outside the maze. */
export function tileAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.w || y >= maze.h) return EDGE;
  return maze.tiles[y * maze.w + x];
}

/** Carves a perfect maze of cols x rows rooms with an iterative recursive backtracker. */
export function carveMaze(cols, rows, random) {
  const w = cols * 2 + 1;
  const h = rows * 2 + 1;
  const tiles = new Uint8Array(w * h).fill(WALL);
  for (let x = 0; x < w; x += 1) {
    tiles[x] = EDGE;
    tiles[(h - 1) * w + x] = EDGE;
  }
  for (let y = 0; y < h; y += 1) {
    tiles[y * w] = EDGE;
    tiles[y * w + w - 1] = EDGE;
  }
  const maze = { w, h, cols, rows, tiles };
  const startX = 1 + 2 * pickIndex(random, cols);
  const startY = 1 + 2 * pickIndex(random, rows);
  const stack = [[startX, startY]];
  tiles[startY * w + startX] = FLOOR;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = shuffle(random, STEPS.slice()).filter(([dx, dy]) => {
      const nx = x + dx * 2;
      const ny = y + dy * 2;
      return nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && tiles[ny * w + nx] === WALL;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [dx, dy] = options[0];
    tiles[(y + dy) * w + x + dx] = FLOOR;
    tiles[(y + dy * 2) * w + x + dx * 2] = FLOOR;
    stack.push([x + dx * 2, y + dy * 2]);
  }
  return maze;
}

/** Opens a share of the inner walls that sit between two rooms, never next to a protected tile; returns the opened tiles. */
export function braidLoops(maze, random, share, protectedTiles) {
  const candidates = [];
  for (let y = 1; y < maze.h - 1; y += 1) {
    for (let x = 1; x < maze.w - 1; x += 1) {
      if (tileAt(maze, x, y) !== WALL) continue;
      const horizontal = x % 2 === 0 && y % 2 === 1;
      const vertical = x % 2 === 1 && y % 2 === 0;
      if (!horizontal && !vertical) continue;
      const near = STEPS.some(([dx, dy]) => protectedTiles.has(tileIndex(maze, x + dx, y + dy)));
      if (!near) candidates.push([x, y]);
    }
  }
  shuffle(random, candidates);
  const count = Math.floor(candidates.length * share);
  const opened = [];
  for (let i = 0; i < count; i += 1) {
    const [x, y] = candidates[i];
    maze.tiles[tileIndex(maze, x, y)] = FLOOR;
    opened.push([x, y]);
  }
  return opened;
}

/** Number of open neighbours of a floor tile (a dead end has exactly one). */
export function openNeighbours(maze, x, y) {
  let open = 0;
  for (const [dx, dy] of STEPS) {
    if (isPassage(tileAt(maze, x + dx, y + dy))) open += 1;
  }
  return open;
}

/** Marks every dead-end floor tile, the corners the map chalks as soon as they are seen. */
export function findDeadEnds(maze) {
  const dead = new Uint8Array(maze.w * maze.h);
  for (let y = 1; y < maze.h - 1; y += 1) {
    for (let x = 1; x < maze.w - 1; x += 1) {
      if (tileAt(maze, x, y) === FLOOR && openNeighbours(maze, x, y) === 1) dead[tileIndex(maze, x, y)] = 1;
    }
  }
  return dead;
}

export const DIRECTIONS = STEPS;
