// Breadth-first shortest paths across the maze grid for par computation, Ariadne Compass,
// click-to-walk navigation, shortcut savings measurement, and dead-end reach checks.
import { DIRECTIONS, tileIndex } from './maze-generator.js';

export function searchShortestPaths(maze, sx, sy, canWalk) {
  const total = maze.w * maze.h;
  const dist = new Int32Array(total).fill(-1);
  const parent = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  const origin = tileIndex(maze, sx, sy);
  let head = 0;
  let tail = 0;
  dist[origin] = 0;
  queue[tail] = origin;
  tail += 1;
  while (head < tail) {
    const curr = queue[head];
    head += 1;
    const cx = curr % maze.w;
    const cy = (curr - cx) / maze.w;
    const nextDist = dist[curr] + 1;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
      const next = ny * maze.w + nx;
      if (dist[next] !== -1 || !canWalk(nx, ny, next)) continue;
      dist[next] = nextDist;
      parent[next] = curr;
      queue[tail] = next;
      tail += 1;
    }
  }
  return { dist, parent };
}

export function reconstructRoute(maze, search, tx, ty) {
  const dest = tileIndex(maze, tx, ty);
  if (dest < 0 || dest >= search.dist.length || search.dist[dest] <= 0) return [];
  const path = [];
  let cursor = dest;
  while (cursor !== -1 && search.parent[cursor] !== -1) {
    const px = cursor % maze.w;
    path.push([px, (cursor - px) / maze.w]);
    cursor = search.parent[cursor];
  }
  path.reverse();
  return path;
}

export function shortestDistance(maze, ax, ay, bx, by, canWalk) {
  const res = searchShortestPaths(maze, ax, ay, canWalk);
  return res.dist[tileIndex(maze, bx, by)];
}
