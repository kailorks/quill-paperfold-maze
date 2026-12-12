// Breadth-first search over the tile grid: shortest routes for par moves, the compass,
// click-to-walk, and the screenshot autopilot.
import { DIRECTIONS, tileIndex } from './maze-generator.js';

/** Distances (and back-links) from (sx, sy) to every tile `canEnter` allows. */
export function searchFrom(maze, sx, sy, canEnter) {
  const n = maze.w * maze.h;
  const dist = new Int32Array(n).fill(-1);
  const prev = new Int32Array(n).fill(-1);
  const start = tileIndex(maze, sx, sy);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const at = queue[head++];
    const x = at % maze.w;
    const y = (at - x) / maze.w;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
      const next = tileIndex(maze, nx, ny);
      if (dist[next] !== -1 || !canEnter(nx, ny, next)) continue;
      dist[next] = dist[at] + 1;
      prev[next] = at;
      queue[tail++] = next;
    }
  }
  return { dist, prev, start };
}

/** The route from the search's start to (tx, ty) as [x, y] steps, start excluded; [] if unreachable. */
export function routeTo(maze, search, tx, ty) {
  let at = tileIndex(maze, tx, ty);
  if (search.dist[at] < 0) return [];
  const route = [];
  while (at !== search.start) {
    const x = at % maze.w;
    route.push([x, (at - x) / maze.w]);
    at = search.prev[at];
  }
  return route.reverse();
}
