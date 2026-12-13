// Carves a paperfold labyrinth: iterative backtracker rooms, controlled strategic braiding,
// dead-end detection, and tile classification including sheared shortcut passages.
import { pickIndex, shuffleInPlace } from './seeded-random.js';

export function carvePaperfoldMaze(cols, rows, rng) {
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
  const startX = 1 + 2 * pickIndex(rng, cols);
  const startY = 1 + 2 * pickIndex(rng, rows);
  const stack = [[startX, startY]];
  tiles[startY * w + startX] = FLOOR;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const dirs = shuffleInPlace(rng, DIRECTIONS.slice()).filter(([dx, dy]) => {
      const nx = x + dx * 2;
      const ny = y + dy * 2;
      return nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && tiles[ny * w + nx] === WALL;
    });
    if (dirs.length === 0) {
      stack.pop();
      continue;
    }
    const [dx, dy] = dirs[0];
    tiles[(y + dy) * w + x + dx] = FLOOR;
    tiles[(y + dy * 2) * w + x + dx * 2] = FLOOR;
    stack.push([x + dx * 2, y + dy * 2]);
  }
  return maze;
}

export function braidStrategicLoops(maze, rng, share, protectedTiles) {
  const candidates = [];
  for (let y = 1; y < maze.h - 1; y += 1) {
    for (let x = 1; x < maze.w - 1; x += 1) {
      if (tileAt(maze, x, y) !== WALL) continue;
      const horizontal = x % 2 === 0 && y % 2 === 1;
      const vertical = x % 2 === 1 && y % 2 === 0;
      if (!horizontal && !vertical) continue;
      const touchesProtected = DIRECTIONS.some(([dx, dy]) => protectedTiles.has(tileIndex(maze, x + dx, y + dy)));
      if (!touchesProtected) candidates.push([x, y]);
    }
  }
  shuffleInPlace(rng, candidates);
  const opened = [];
  const count = Math.floor(candidates.length * share);
  for (let i = 0; i < count; i += 1) {
    const [x, y] = candidates[i];
    maze.tiles[tileIndex(maze, x, y)] = FLOOR;
    opened.push([x, y]);
  }
  return opened;
}

export function findDeadEndTiles(maze) {
  const dead = new Uint8Array(maze.w * maze.h);
  for (let y = 1; y < maze.h - 1; y += 1) {
    for (let x = 1; x < maze.w - 1; x += 1) {
      const t = tileAt(maze, x, y);
      if ((t === FLOOR || t === SHEARED) && countOpenNeighbours(maze, x, y) === 1) {
        dead[tileIndex(maze, x, y)] = 1;
      }
    }
  }
  return dead;
}

export function isPassageTile(tile) {
  return tile === FLOOR || tile === FOLD_OPEN || tile === GATE || tile === SHEARED;
}

export function blocksCandleLight(tile) {
  return tile === WALL || tile === EDGE || tile === FOLD_SHUT;
}

export function countOpenNeighbours(maze, x, y) {
  let count = 0;
  for (const [dx, dy] of DIRECTIONS) {
    if (isPassageTile(tileAt(maze, x + dx, y + dy))) count += 1;
  }
  return count;
}

export function tileIndex(maze, x, y) {
  return y * maze.w + x;
}

export function tileAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.w || y >= maze.h) return EDGE;
  return maze.tiles[y * maze.w + x];
}

export const FLOOR = 0;
export const WALL = 1;
export const EDGE = 2;
export const GATE = 3;
export const FOLD_SHUT = 4;
export const FOLD_OPEN = 5;
export const SHEARED = 6;
export const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
