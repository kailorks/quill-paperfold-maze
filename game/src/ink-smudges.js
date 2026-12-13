// Patrolling ink smudges: living calligraphy blots that drift through deeper chapters, hunt
// toward Quill's candlelight, recoil from Wax Lantern Flares, and smear the map on contact.
import { createSeededRandom } from './seeded-random.js';
import { DIRECTIONS, FLOOR, SHEARED, tileAt, tileIndex } from './maze-generator.js';
import { hasFlareWardNear } from './route-tools.js';

export function spawnInkSmudges(floor, seed) {
  const rng = createSeededRandom(seed * 19 + floor.index * 131 + 7);
  const { maze, start, exit } = floor;
  const count = SMUDGES_BY_CHAPTER[floor.index] ?? 0;
  const spots = [];
  for (let y = 1; y < maze.h; y += 2) {
    for (let x = 1; x < maze.w; x += 2) {
      const dist = Math.abs(x - start[0]) + Math.abs(y - start[1]);
      if (dist > 10 && !(x === exit[0] && y === exit[1]) && tileAt(maze, x, y) === FLOOR) {
        spots.push([x, y]);
      }
    }
  }
  const smudges = [];
  for (let i = 0; i < count && spots.length > 0; i += 1) {
    const [x, y] = spots.splice(Math.floor(rng() * spots.length), 1)[0];
    smudges.push({
      x, y, fromX: x, fromY: y, t: 1, dir: [0, 0], wait: rng() * 0.4,
      gone: 0, wobble: rng() * 6.28, alert: false, warded: 0, rng,
    });
  }
  return smudges;
}

export function updateInkSmudges(run, dt) {
  const stepSec = Math.max(0.32, 0.52 - run.floorIndex * 0.022);
  for (const s of run.smudges) {
    s.wobble += dt * 4.4;
    if (s.warded > 0) s.warded = Math.max(0, s.warded - dt);
    if (s.gone > 0) {
      s.gone -= dt;
      if (s.gone <= 0) respawnSmudgeFar(run, s);
      continue;
    }
    if (s.t < 1) s.t = Math.min(1, s.t + dt / stepSec);
    if (s.t >= 1) {
      s.wait -= dt;
      if (s.wait <= 0) {
        s.wait = 0.04;
        const [dx, dy] = pickNextSmudgeStep(run, s);
        s.dir = [dx, dy];
        s.fromX = s.x;
        s.fromY = s.y;
        s.x += dx;
        s.y += dy;
        s.t = dx || dy ? 0 : 1;
      }
    }
    if (s.x === run.player.x && s.y === run.player.y) touchQuillWithSmudge(run, s);
  }
}

export function touchQuillWithSmudge(run, smudge) {
  const p = run.player;
  run.oil = Math.max(0, run.oil - SMUDGE_OIL_PENALTY);
  run.stun = 0.85;
  run.smudged += 1;
  run.shake = 0.42;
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
  run.events.push({ type: 'smudged', x: smudge.x, y: smudge.y });
  smudge.gone = 3.2;
}

export function smudgePosition(s) {
  return { x: s.fromX + (s.x - s.fromX) * s.t, y: s.fromY + (s.y - s.fromY) * s.t };
}

export function drawInkSmudges(ctx, run, tile, now) {
  const { maze } = run.floor;
  for (const s of run.smudges) {
    if (s.gone > 0) continue;
    const litHere = run.lit.has(tileIndex(maze, s.x, s.y)) || run.lit.has(tileIndex(maze, s.fromX, s.fromY));
    if (!litHere) continue;
    const pos = smudgePosition(s);
    const cx = (pos.x + 0.5) * tile;
    const cy = (pos.y + 0.5) * tile;
    const r = tile * 0.42;
    const pulse = 0.5 + 0.5 * Math.sin(now * 6 + s.wobble);

    // Subtle danger aura + patrol intent chevron on the paper floor.
    ctx.save();
    ctx.strokeStyle = s.warded > 0 ? 'rgba(255, 180, 74, 0.72)' : `rgba(235, 58, 92, ${0.32 + pulse * 0.3})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy + 2, r * (1.28 + pulse * 0.14), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (s.dir[0] || s.dir[1]) {
      const ang = Math.atan2(s.dir[1], s.dir[0]);
      ctx.translate(cx + Math.cos(ang) * (r * 1.48), cy + Math.sin(ang) * (r * 1.48));
      ctx.rotate(ang);
      ctx.fillStyle = s.warded > 0 ? '#ffd078' : 'rgba(255, 74, 110, 0.85)';
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Ground ink puddle shadow.
    ctx.fillStyle = 'rgba(14, 8, 34, 0.38)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.85, r * 1.02, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Organic undulating ink-blot silhouette with glossy rim.
    ctx.fillStyle = '#120b2e';
    ctx.beginPath();
    for (let i = 0; i <= 20; i += 1) {
      const a = (i / 20) * Math.PI * 2;
      const wob = 1 + 0.14 * Math.sin(a * 3 + s.wobble + now * 3.4) + 0.08 * Math.sin(a * 5 - now * 4.5);
      ctx.lineTo(cx + Math.cos(a) * r * wob, cy + Math.sin(a) * r * wob * 0.92);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 92, 255, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Ink tendrils / droplets.
    ctx.fillStyle = '#1a1140';
    ctx.beginPath();
    ctx.arc(cx - r * 0.62, cy + r * 0.82, r * 0.17, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.52, cy + r * 0.9, r * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Gloss sheen.
    ctx.fillStyle = 'rgba(148, 114, 255, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.28, cy - r * 0.36, r * 0.34, r * 0.22, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Glowing menacing eyes tracking Quill.
    const dx = run.player.x - s.x;
    const dy = run.player.y - s.y;
    const len = Math.hypot(dx, dy) || 1;
    const lx = (dx / len) * r * 0.14;
    const ly = (dy / len) * r * 0.08;
    ctx.fillStyle = '#fff0f7';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.29 + lx, cy - r * 0.08 + ly, r * 0.19, r * 0.24, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.29 + lx, cy - r * 0.08 + ly, r * 0.19, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff2f68';
    ctx.beginPath();
    ctx.arc(cx - r * 0.29 + lx * 1.45, cy - r * 0.05 + ly * 1.4, r * 0.095, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.29 + lx * 1.45, cy - r * 0.05 + ly * 1.4, r * 0.095, 0, Math.PI * 2);
    ctx.fill();
  }
}

const SMUDGES_BY_CHAPTER = [0, 0, 1, 1, 2, 2, 3, 4];
const SMEAR_RADIUS = 5;

function canSmudgeWalk(run, x, y) {
  const { maze, start, exit } = run.floor;
  const t = tileAt(maze, x, y);
  if (t !== FLOOR && t !== SHEARED) return false;
  if ((x === exit[0] && y === exit[1]) || (x === start[0] && y === start[1])) return false;
  return true;
}

function pickNextSmudgeStep(run, s) {
  const options = DIRECTIONS.filter(([dx, dy]) => canSmudgeWalk(run, s.x + dx, s.y + dy));
  if (options.length === 0) return [0, 0];
  const safe = options.filter(([dx, dy]) => !hasFlareWardNear(run, s.x + dx, s.y + dy));
  if (safe.length > 0 && safe.length < options.length) {
    s.warded = 0.9;
    return safe[Math.floor(s.rng() * safe.length)];
  }
  const onward = options.filter(([dx, dy]) => !(dx === -s.dir[0] && dy === -s.dir[1]));
  const pool = onward.length > 0 ? onward : options;
  const seesQuill = run.lit.has(tileIndex(run.floor.maze, s.x, s.y));
  s.alert = seesQuill;
  if (seesQuill && s.rng() < 0.72) {
    const p = run.player;
    pool.sort((a, b) => (
      (Math.abs(s.x + a[0] - p.x) + Math.abs(s.y + a[1] - p.y))
      - (Math.abs(s.x + b[0] - p.x) + Math.abs(s.y + b[1] - p.y))
    ));
    return pool[0];
  }
  return pool[Math.floor(s.rng() * pool.length)];
}

function respawnSmudgeFar(run, s) {
  const { maze } = run.floor;
  let best = null;
  for (let i = 0; i < 40; i += 1) {
    const x = 1 + 2 * Math.floor(s.rng() * maze.cols);
    const y = 1 + 2 * Math.floor(s.rng() * maze.rows);
    const d = Math.abs(x - run.player.x) + Math.abs(y - run.player.y);
    if (canSmudgeWalk(run, x, y) && !hasFlareWardNear(run, x, y) && (!best || d > best.d)) {
      best = { x, y, d };
    }
  }
  if (best) Object.assign(s, { x: best.x, y: best.y, fromX: best.x, fromY: best.y, t: 1, alert: false });
}

export const SMUDGE_OIL_PENALTY = 18;
