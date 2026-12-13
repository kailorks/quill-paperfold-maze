// Quill's map: a parchment chart that inks itself in as the candle reveals corridors. The exit is
// stamped on it from the start (the door is known, the way to it is not); seen pickups, chalked
// dead ends, the gate and the trail Quill walked all show on it.
import { EDGE, FOLD_OPEN, FOLD_SHUT, GATE, WALL, tileAt, tileIndex } from './maze-generator.js';
import { smudgePosition } from './ink-smudges.js';
import { playerPosition, drawStar } from './maze-renderer.js';
import { BRASS, COMPASS, EXIT } from './palette.js';

/** Draws the map fitted inside rect; `full` draws the large atlas view (M). */
export function drawMinimap(ctx, run, rect, now) {
  const { maze, items, exit } = run.floor;
  const cell = Math.min((rect.w - 16) / maze.w, (rect.h - 16) / maze.h);
  const mw = cell * maze.w;
  const mh = cell * maze.h;
  const ox = rect.x + (rect.w - mw) / 2;
  const oy = rect.y + (rect.h - mh) / 2;

  // Parchment sheet with a darker rim.
  ctx.fillStyle = '#c9b48a';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.fillStyle = '#e9d9b4';
  roundRect(ctx, rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, 8);
  ctx.fill();
  // Unmapped parchment is hatched.
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, mw, mh);
  ctx.clip();
  ctx.strokeStyle = 'rgba(120, 90, 50, 0.16)';
  ctx.lineWidth = 1;
  for (let d = -mh; d < mw; d += 7) {
    ctx.beginPath();
    ctx.moveTo(ox + d, oy + mh);
    ctx.lineTo(ox + d + mh, oy);
    ctx.stroke();
  }
  ctx.restore();

  for (let y = 0; y < maze.h; y += 1) {
    for (let x = 0; x < maze.w; x += 1) {
      const at = tileIndex(maze, x, y);
      if (!run.seen[at]) continue;
      const t = tileAt(maze, x, y);
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (t === WALL || t === EDGE) {
        ctx.fillStyle = '#24305e';
      } else if (t === FOLD_SHUT) {
        ctx.fillStyle = '#c47f2a';
      } else if (t === FOLD_OPEN) {
        ctx.fillStyle = '#f1cf95';
      } else if (run.trail[at]) {
        ctx.fillStyle = '#fbf3df';
      } else {
        ctx.fillStyle = '#f3e7c8';
      }
      ctx.fillRect(px, py, cell + 0.4, cell + 0.4);
      if (run.trail[at] && t !== WALL && t !== FOLD_SHUT) {
        ctx.fillStyle = 'rgba(61, 100, 210, 0.55)';
        ctx.fillRect(px + cell * 0.3, py + cell * 0.3, cell * 0.4, cell * 0.4);
      }
      if (run.floor.deadEnds[at] && t !== WALL) {
        ctx.strokeStyle = run.chalk.has(at) ? '#c23a2b' : 'rgba(160, 70, 50, 0.55)';
        ctx.lineWidth = Math.max(1, cell * 0.18);
        ctx.beginPath();
        ctx.moveTo(px + cell * 0.2, py + cell * 0.2);
        ctx.lineTo(px + cell * 0.8, py + cell * 0.8);
        ctx.moveTo(px + cell * 0.8, py + cell * 0.2);
        ctx.lineTo(px + cell * 0.2, py + cell * 0.8);
        ctx.stroke();
      }
      if (t === GATE) {
        ctx.fillStyle = BRASS;
        ctx.fillRect(px, py, cell, cell);
      }
      const item = items.get(at);
      if (item) {
        ctx.fillStyle = item === 'key' ? BRASS : item === 'ink' ? '#3d6bff' : item === 'compass' ? COMPASS : '#8a5a2b';
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, Math.max(2.2, cell * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (run.compassTime > 0) {
    ctx.strokeStyle = COMPASS;
    ctx.lineWidth = Math.max(1.5, cell * 0.35);
    ctx.beginPath();
    ctx.moveTo(ox + (run.player.x + 0.5) * cell, oy + (run.player.y + 0.5) * cell);
    for (const [x, y] of run.compassRoute) ctx.lineTo(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell);
    ctx.stroke();
  }

  // Levers (once seen) and any smudge the candle shows right now.
  for (const [lx, ly] of run.floor.levers) {
    if (!run.seen[tileIndex(maze, lx, ly)]) continue;
    ctx.fillStyle = '#ff7a3d';
    ctx.fillRect(ox + (lx + 0.15) * cell, oy + (ly + 0.15) * cell, cell * 0.7, cell * 0.7);
  }
  for (const s of run.smudges ?? []) {
    if (s.gone > 0 || !run.lit.has(tileIndex(maze, s.x, s.y))) continue;
    const pos = smudgePosition(s);
    ctx.fillStyle = '#120c2e';
    ctx.beginPath();
    ctx.arc(ox + (pos.x + 0.5) * cell, oy + (pos.y + 0.5) * cell, Math.max(3, cell * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }

  // The exit's wax stamp, always on the map.
  const sx = ox + (exit[0] + 0.5) * cell;
  const sy = oy + (exit[1] + 0.5) * cell;
  const pulse = 1 + Math.sin(now * 3) * 0.12;
  ctx.fillStyle = 'rgba(255, 90, 54, 0.25)';
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(7, cell * 1.6) * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = EXIT;
  drawStar(ctx, sx, sy, Math.max(6, cell * 1.2), Math.max(2.6, cell * 0.5));

  // Quill, a blue blot with a ring.
  const pos = playerPosition(run);
  const qx = ox + (pos.x + 0.5) * cell;
  const qy = oy + (pos.y + 0.5) * cell;
  ctx.fillStyle = '#1a2350';
  ctx.beginPath();
  ctx.arc(qx, qy, Math.max(3.5, cell * 0.75), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8483a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(qx, qy, Math.max(6, cell * 1.2) + Math.sin(now * 5) * 1.2, 0, Math.PI * 2);
  ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
