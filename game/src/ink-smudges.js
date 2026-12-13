// Ink smudges: living blots that drift through the corridors of the deeper floors. They keep to
// the dark, lean toward Quill once they see the candle, and a touch costs dearly: the candle
// gutters, Quill is knocked back and stunned, and the map near the hit is smeared blank again.
import { createRandom } from './seeded-random.js';
import { DIRECTIONS, FLOOR, tileAt, tileIndex } from './maze-generator.js';

const SMUDGES_PER_FLOOR = [0, 0, 1, 1, 2, 2, 3, 4];
export const SMUDGE_OIL_COST = 18;
const SMEAR_RADIUS = 6;

/** Places the floor's smudges in rooms far from the start; returns their list. */
export function spawnSmudges(floor, seed) {
  const random = createRandom(seed * 13 + floor.index * 101 + 3);
  const { maze, start, exit } = floor;
  const count = SMUDGES_PER_FLOOR[floor.index] ?? 0;
  const spots = [];
  for (let y = 1; y < maze.h; y += 2) {
    for (let x = 1; x < maze.w; x += 2) {
      const far = Math.abs(x - start[0]) + Math.abs(y - start[1]);
      if (far > 12 && !(x === exit[0] && y === exit[1]) && tileAt(maze, x, y) === FLOOR) spots.push([x, y]);
    }
  }
  const smudges = [];
  for (let i = 0; i < count && spots.length > 0; i += 1) {
    const [x, y] = spots.splice(Math.floor(random() * spots.length), 1)[0];
    smudges.push({ x, y, fromX: x, fromY: y, t: 1, dir: [0, 0], wait: random() * 0.5, gone: 0, wobble: random() * 6, random });
  }
  return smudges;
}

function walkable(run, x, y) {
  const { maze, exit, start } = run.floor;
  if (tileAt(maze, x, y) !== FLOOR) return false;
  if (x === exit[0] && y === exit[1]) return false;
  return !(x === start[0] && y === start[1]);
}

/** Picks a smudge's next tile: onward along the corridor, turning toward Quill when it is lit. */
function chooseStep(run, s) {
  const options = DIRECTIONS.filter(([dx, dy]) => walkable(run, s.x + dx, s.y + dy));
  if (options.length === 0) return [0, 0];
  const onward = options.filter(([dx, dy]) => !(dx === -s.dir[0] && dy === -s.dir[1]));
  const pool = onward.length > 0 ? onward : options;
  const seesQuill = run.lit.has(tileIndex(run.floor.maze, s.x, s.y));
  if (seesQuill && s.random() < 0.7) {
    const p = run.player;
    pool.sort((a, b) => Math.abs(s.x + a[0] - p.x) + Math.abs(s.y + a[1] - p.y) - (Math.abs(s.x + b[0] - p.x) + Math.abs(s.y + b[1] - p.y)));
    return pool[0];
  }
  return pool[Math.floor(s.random() * pool.length)];
}

/** Moves every smudge and resolves a touch with Quill. */
export function updateSmudges(run, dt) {
  const stepTime = 0.5 - run.floorIndex * 0.02;
  for (const s of run.smudges) {
    s.wobble += dt * 4;
    if (s.gone > 0) {
      s.gone -= dt;
      if (s.gone <= 0) respawnFar(run, s);
      continue;
    }
    if (s.t < 1) s.t = Math.min(1, s.t + dt / stepTime);
    if (s.t >= 1) {
      s.wait -= dt;
      if (s.wait <= 0) {
        s.wait = 0.05;
        const [dx, dy] = chooseStep(run, s);
        s.dir = [dx, dy];
        s.fromX = s.x;
        s.fromY = s.y;
        s.x += dx;
        s.y += dy;
        s.t = dx || dy ? 0 : 1;
      }
    }
    if (s.x === run.player.x && s.y === run.player.y) touchQuill(run, s);
  }
}

/** A touch: the candle is splashed dark, Quill is stunned, and the map around the hit is smeared blank. */
export function touchQuill(run, s) {
  const p = run.player;
  run.oil = Math.max(0, run.oil - SMUDGE_OIL_COST);
  run.stun = 0.9;
  run.smudged += 1;
  run.shake = 0.4;
  const { maze } = run.floor;
  for (let y = p.y - SMEAR_RADIUS; y <= p.y + SMEAR_RADIUS; y += 1) {
    for (let x = p.x - SMEAR_RADIUS; x <= p.x + SMEAR_RADIUS; x += 1) {
      if (x < 0 || y < 0 || x >= maze.w || y >= maze.h) continue;
      if (Math.abs(x - p.x) + Math.abs(y - p.y) > SMEAR_RADIUS) continue;
      run.seen[tileIndex(maze, x, y)] = 0;
    }
  }
  run.lit = new Set([tileIndex(maze, p.x, p.y)]);
  run.seen[tileIndex(maze, p.x, p.y)] = 1;
  run.events.push({ type: 'smudged', x: s.x, y: s.y });
  s.gone = 3;
}

function respawnFar(run, s) {
  const { maze } = run.floor;
  let best = null;
  for (let i = 0; i < 40; i += 1) {
    const x = 1 + 2 * Math.floor(s.random() * maze.cols);
    const y = 1 + 2 * Math.floor(s.random() * maze.rows);
    const d = Math.abs(x - run.player.x) + Math.abs(y - run.player.y);
    if (walkable(run, x, y) && (!best || d > best.d)) best = { x, y, d };
  }
  if (best) Object.assign(s, { x: best.x, y: best.y, fromX: best.x, fromY: best.y, t: 1 });
}

/** Where a smudge is drawn, in tiles. */
export function smudgePosition(s) {
  return { x: s.fromX + (s.x - s.fromX) * s.t, y: s.fromY + (s.y - s.fromY) * s.t };
}

/** Draws the lit smudges: a quivering ink blot with two pale eyes. Context is in maze pixels. */
export function drawSmudges(ctx, run, tile, now) {
  for (const s of run.smudges) {
    if (s.gone > 0) continue;
    if (!run.lit.has(tileIndex(run.floor.maze, s.x, s.y)) && !run.lit.has(tileIndex(run.floor.maze, s.fromX, s.fromY))) continue;
    const pos = smudgePosition(s);
    const cx = (pos.x + 0.5) * tile;
    const cy = (pos.y + 0.5) * tile;
    const r = tile * 0.42;
    ctx.fillStyle = 'rgba(10, 8, 30, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.85, r * 0.95, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120c2e';
    ctx.beginPath();
    for (let i = 0; i <= 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const wob = 1 + 0.13 * Math.sin(a * 3 + s.wobble + now * 3) + 0.08 * Math.sin(a * 5 - now * 4);
      ctx.lineTo(cx + Math.cos(a) * r * wob, cy + Math.sin(a) * r * wob * 0.92);
    }
    ctx.closePath();
    ctx.fill();
    // drips
    ctx.beginPath();
    ctx.arc(cx - r * 0.55, cy + r * 0.9, r * 0.16, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.4, cy + r * 1.0, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5cff';
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.35, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    const look = Math.sign(run.player.x - s.x) * r * 0.12;
    ctx.fillStyle = '#e8e2ff';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.3 + look, cy - r * 0.1, r * 0.17, r * 0.24, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.3 + look, cy - r * 0.1, r * 0.17, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff3d6e';
    ctx.beginPath();
    ctx.arc(cx - r * 0.3 + look * 1.6, cy - r * 0.05, r * 0.08, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.3 + look * 1.6, cy - r * 0.05, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
}
