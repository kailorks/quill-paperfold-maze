// What Quill's candle reaches: every tile within the light's radius that a straight line from
// Quill can reach without passing through a wall first.
import { EDGE, WALL, tileAt, tileIndex } from './maze-generator.js';

const opaque = (t) => t === WALL || t === EDGE;

/** Tile indices lit from (px, py) with the given radius in tiles. */
export function litTiles(maze, px, py, radius) {
  const lit = new Set();
  const r = Math.ceil(radius);
  for (let ty = py - r; ty <= py + r; ty += 1) {
    for (let tx = px - r; tx <= px + r; tx += 1) {
      if (tx < 0 || ty < 0 || tx >= maze.w || ty >= maze.h) continue;
      const dx = tx - px;
      const dy = ty - py;
      if (dx * dx + dy * dy > radius * radius) continue;
      if (lineIsClear(maze, px, py, tx, ty)) lit.add(tileIndex(maze, tx, ty));
    }
  }
  return lit;
}

/** True when the segment between tile centres crosses no wall except the target itself. */
function lineIsClear(maze, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 4;
  for (let i = 1; i < steps; i += 1) {
    const x = Math.floor(x0 + 0.5 + ((x1 - x0) * i) / steps);
    const y = Math.floor(y0 + 0.5 + ((y1 - y0) * i) / steps);
    if (x === x1 && y === y1) return true;
    if (opaque(tileAt(maze, x, y))) return false;
  }
  return true;
}
