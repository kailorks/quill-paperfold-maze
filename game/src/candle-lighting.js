// Candlelight visibility, feathered blueprint folded-vellum fog, wax flare light pools,
// dust motes, and the vermilion exit beacon with off-screen brass directional pointer.
import { WALL, EDGE, FOLD_SHUT, blocksCandleLight, tileAt, tileIndex } from './maze-generator.js';
import { FLARE_LIGHT_RADIUS } from './route-tools.js';
import { UI_COLORS, chapterThemeFor } from './palette.js';
import { blueprintFogPattern } from './paper-texture.js';

export function computeVisibilityField(maze, px, py, radius, flares = []) {
  const lit = new Set();
  castSourceLight(maze, px, py, radius, lit);
  for (const f of flares) {
    castSourceLight(maze, f.x, f.y, FLARE_LIGHT_RADIUS, lit);
  }
  return lit;
}

export function drawCandleAtmosphere(ctx, run, pos, tile, lightR, now) {
  const { maze } = run.floor;
  const theme = chapterThemeFor(run.floorIndex);
  const fogPat = blueprintFogPattern(ctx, theme);
  const lift = 14;
  const isSolid = (t) => t === WALL || t === EDGE || t === FOLD_SHUT;

  // 1) Crisp non-overlapping blueprint fog on unseen tiles + soft distance-feathered
  //    moonlit tint on mapped corridors (eliminates any row-overlap banding).
  for (let y = 0; y < maze.h; y += 1) {
    for (let x = 0; x < maze.w; x += 1) {
      const at = tileIndex(maze, x, y);
      const px = x * tile;
      const py = y * tile;
      if (!run.seen[at]) {
        ctx.fillStyle = fogPat;
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        // Cover the overhanging wall-crown strip ONLY if the tile directly north is also unseen or edge.
        if (y === 0 || !run.seen[tileIndex(maze, x, y - 1)]) {
          ctx.fillRect(px, py - lift, tile + 0.5, lift + 0.5);
        }
        continue;
      }

      // Smoothly feather light falloff by Euclidean distance to Quill and any active Wax Flares.
      const litHere = run.lit.has(at);
      let illum = 0;
      if (litHere) {
        const dPlayer = Math.hypot(x - pos.x, y - pos.y);
        illum = Math.max(0, 1 - Math.max(0, dPlayer - lightR * 0.45) / (lightR * 0.65));
        for (const f of run.flares) {
          const dFlare = Math.hypot(x - f.x, y - f.y);
          const fIllum = Math.max(0, 1 - Math.max(0, dFlare - FLARE_LIGHT_RADIUS * 0.4) / (FLARE_LIGHT_RADIUS * 0.7));
          if (fIllum > illum) illum = fIllum;
        }
      }
      const shadeAlpha = 0.34 * (1 - illum);
      if (shadeAlpha > 0.015) {
        ctx.fillStyle = `rgba(16, 22, 48, ${shadeAlpha.toFixed(3)})`;
        const topY = isSolid(tileAt(maze, x, y)) && (y === 0 || !isSolid(tileAt(maze, x, y - 1))) ? py - lift : py;
        const h = topY < py ? tile + lift : tile;
        ctx.fillRect(px, topY, tile + 0.4, h + 0.4);
      }

      // Soft inner shadow cast by adjacent unmapped blueprint flaps onto the mapped edge.
      if (x > 0 && !run.seen[tileIndex(maze, x - 1, y)]) {
        const g = ctx.createLinearGradient(px, 0, px + 14, 0);
        g.addColorStop(0, 'rgba(8, 12, 26, 0.55)');
        g.addColorStop(1, 'rgba(8, 12, 26, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(px, py, 14, tile);
      }
      if (x < maze.w - 1 && !run.seen[tileIndex(maze, x + 1, y)]) {
        const g = ctx.createLinearGradient(px + tile, 0, px + tile - 14, 0);
        g.addColorStop(0, 'rgba(8, 12, 26, 0.55)');
        g.addColorStop(1, 'rgba(8, 12, 26, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(px + tile - 14, py, 14, tile);
      }
      if (y > 0 && !run.seen[tileIndex(maze, x, y - 1)]) {
        const g = ctx.createLinearGradient(0, py, 0, py + 14);
        g.addColorStop(0, 'rgba(8, 12, 26, 0.55)');
        g.addColorStop(1, 'rgba(8, 12, 26, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(px, py, tile, 14);
      }
      if (y < maze.h - 1 && !run.seen[tileIndex(maze, x, y + 1)]) {
        const g = ctx.createLinearGradient(0, py + tile, 0, py + tile - 14);
        g.addColorStop(0, 'rgba(8, 12, 26, 0.55)');
        g.addColorStop(1, 'rgba(8, 12, 26, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(px, py + tile - 14, tile, 14);
      }
    }
  }

  // 2) Balanced warm amber candlelight bloom (rich golden hue, never blowing cream paper to flat white).
  const cx = (pos.x + 0.5) * tile;
  const cy = (pos.y + 0.5) * tile;
  const flicker = 1 + Math.sin(now * 10.5) * 0.018 + Math.sin(now * 17.3) * 0.01;
  const r = lightR * tile * flicker;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(cx, cy, tile * 0.12, cx, cy, r * 1.15);
  warm.addColorStop(0, 'rgba(255, 184, 78, 0.19)');
  warm.addColorStop(0.5, 'rgba(255, 146, 56, 0.09)');
  warm.addColorStop(1, 'rgba(255, 126, 44, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(cx - r * 1.2, cy - r * 1.2, r * 2.4, r * 2.4);

  for (const f of run.flares) {
    const fx = (f.x + 0.5) * tile;
    const fy = (f.y + 0.5) * tile;
    const fr = FLARE_LIGHT_RADIUS * tile * (0.96 + Math.sin(now * 7 + f.x) * 0.04);
    const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, fr);
    fg.addColorStop(0, 'rgba(255, 174, 74, 0.24)');
    fg.addColorStop(0.55, 'rgba(255, 126, 52, 0.09)');
    fg.addColorStop(1, 'rgba(255, 108, 44, 0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
  }
  ctx.restore();

  // 3) Subtle floating golden dust motes around Quill's candle.
  ctx.fillStyle = 'rgba(255, 234, 172, 0.52)';
  for (let i = 0; i < 14; i += 1) {
    const a = i * 2.39996 + now * (0.32 + (i % 3) * 0.12);
    const dist = tile * (0.7 + ((i * 37) % 100) / 100 * (lightR * 0.68));
    const mx = cx + Math.cos(a) * dist;
    const my = cy + Math.sin(a * 0.9) * dist * 0.85 - Math.sin(now * 1.8 + i) * 5;
    const sz = 1.1 + (i % 3) * 0.5;
    ctx.beginPath();
    ctx.arc(mx, my, sz, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4) Gentle atmospheric falloff vignette.
  const dim = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r * 1.75);
  dim.addColorStop(0, 'rgba(10, 14, 28, 0)');
  dim.addColorStop(1, 'rgba(10, 14, 28, 0.24)');
  ctx.fillStyle = dim;
  ctx.fillRect(cx - r * 4, cy - r * 4, r * 8, r * 8);
}

export function drawExitBeaconAndPointer(ctx, run, view, cam, tile, now, drawStarFn) {
  const [ex, ey] = run.floor.exit;
  const wx = (ex + 0.5) * tile;
  const wy = (ey + 0.5) * tile;
  const sx = view.x + wx - cam.x;
  const sy = view.y + wy - cam.y;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3.4);
  const inside = sx >= view.x + 18 && sx <= view.x + view.w - 18 && sy >= view.y + 18 && sy <= view.y + view.h - 18;

  if (inside) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, view.y, view.w, view.h);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, tile * 2.4);
    glow.addColorStop(0, `rgba(255, 92, 52, ${0.36 + pulse * 0.14})`);
    glow.addColorStop(1, 'rgba(255, 77, 46, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - tile * 2.4, sy - tile * 2.4, tile * 4.8, tile * 4.8);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = UI_COLORS.exit;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(sx, sy, tile * (0.8 + pulse * 0.12), 0, Math.PI * 2);
    ctx.stroke();

    if (!run.seen[tileIndex(run.floor.maze, ex, ey)]) {
      ctx.fillStyle = UI_COLORS.exit;
      drawStarFn(ctx, sx, sy, 12, 5.2);
    }
    const pillY = Math.min(view.y + view.h - 20, sy + tile * 1.04);
    ctx.fillStyle = 'rgba(16, 12, 26, 0.9)';
    ctx.strokeStyle = UI_COLORS.exit;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(sx - 23, pillY - 9, 46, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff6e8';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', sx, pillY + 3.5);
    ctx.restore();
    return;
  }

  const cx = view.x + view.w / 2;
  const cy = view.y + view.h / 2;
  const ang = Math.atan2(sy - cy, sx - cx);
  const pad = 34;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const tx = dx ? ((dx > 0 ? view.x + view.w - pad : view.x + pad) - cx) / dx : 1e9;
  const ty = dy ? ((dy > 0 ? view.y + view.h - pad : view.y + pad) - cy) / dy : 1e9;
  const k = Math.min(Math.abs(tx), Math.abs(ty));
  const px = cx + dx * k;
  const py = cy + dy * k;

  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = 'rgba(18, 14, 30, 0.92)';
  ctx.strokeStyle = UI_COLORS.exit;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.rotate(ang);
  ctx.fillStyle = UI_COLORS.exit;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(3, -8);
  ctx.lineTo(6, 0);
  ctx.lineTo(3, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff5e6';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', -4, 3.5);
  ctx.restore();
}

function castSourceLight(maze, ox, oy, radius, outSet) {
  const r = Math.ceil(radius);
  const r2 = radius * radius;
  for (let ty = oy - r; ty <= oy + r; ty += 1) {
    for (let tx = ox - r; tx <= ox + r; tx += 1) {
      if (tx < 0 || ty < 0 || tx >= maze.w || ty >= maze.h) continue;
      const dx = tx - ox;
      const dy = ty - oy;
      if (dx * dx + dy * dy > r2) continue;
      if (rayIsUnblocked(maze, ox, oy, tx, ty)) outSet.add(tileIndex(maze, tx, ty));
    }
  }
}

function rayIsUnblocked(maze, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 4;
  for (let i = 1; i < steps; i += 1) {
    const x = Math.floor(x0 + 0.5 + ((x1 - x0) * i) / steps);
    const y = Math.floor(y0 + 0.5 + ((y1 - y0) * i) / steps);
    if (x === x1 && y === y1) return true;
    if (blocksCandleLight(tileAt(maze, x, y))) return false;
  }
  return true;
}
