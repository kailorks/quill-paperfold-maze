// Illuminated Cartographer's Folio maps: the live-filling parchment minimap, the fullscreen
// Grand Atlas (M) with route breakdown and legend, and the embedded mini route replay card.
import { EDGE, FOLD_OPEN, FOLD_SHUT, GATE, SHEARED, WALL, tileAt, tileIndex } from './maze-generator.js';
import { FLOOR_CHAPTERS } from './floor-plans.js';
import { smudgePosition } from './ink-smudges.js';
import { drawStarShape, playerPosition } from './maze-renderer.js';
import { mappedShare } from './run-state.js';
import { UI_COLORS } from './palette.js';

export function renderParchmentMinimap(ctx, run, rect, now, options = {}) {
  const { maze, items, exit } = run.floor;
  const pad = options.compact ? 8 : 14;
  const headerH = options.showHeader ? 26 : 0;
  const footerH = options.showHeader ? 22 : 0;
  const availW = rect.w - pad * 2;
  const availH = rect.h - pad * 2 - headerH - footerH;
  const cell = Math.min(availW / maze.w, availH / maze.h);
  const mw = cell * maze.w;
  const mh = cell * maze.h;
  const ox = rect.x + (rect.w - mw) / 2;
  const oy = rect.y + pad + headerH + (availH - mh) / 2;

  // Deckle parchment sheet with embossed double border and brass corner accents.
  ctx.fillStyle = UI_COLORS.parchmentRim;
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, options.compact ? 8 : 11);
  ctx.fill();
  ctx.fillStyle = UI_COLORS.parchment;
  roundRectPath(ctx, rect.x + 3.5, rect.y + 3.5, rect.w - 7, rect.h - 7, options.compact ? 6 : 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 96, 46, 0.35)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, rect.x + 7, rect.y + 7, rect.w - 14, rect.h - 14, 5);
  ctx.stroke();

  // Diagonal hatched unmapped parchment inside the maze bounds.
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, mw, mh);
  ctx.clip();
  ctx.fillStyle = '#e5d4ae';
  ctx.fillRect(ox, oy, mw, mh);
  ctx.strokeStyle = 'rgba(128, 94, 48, 0.22)';
  ctx.lineWidth = 1;
  for (let d = -mh; d < mw; d += 7) {
    ctx.beginPath();
    ctx.moveTo(ox + d, oy + mh);
    ctx.lineTo(ox + d + mh, oy);
    ctx.stroke();
  }
  ctx.restore();

  // Decorative cartographic header, compass rose, and bottom key on the live HUD map.
  if (options.showHeader) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(28, 38, 84, 0.72)';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillText("QUILL'S FOLIO MAP · LIVE", rect.x + 15, rect.y + 24);
    drawWatermarkRose(ctx, rect.x + rect.w - 24, rect.y + 22, 12);
    ctx.strokeStyle = 'rgba(130, 96, 46, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rect.x + 14, rect.y + 33);
    ctx.lineTo(rect.x + rect.w - 40, rect.y + 33);
    ctx.stroke();

    const fy = rect.y + rect.h - 14;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(28, 38, 84, 0.75)';
    ctx.fillText('★ Exit   ━ Trail   ○ Cut   ◆ Fold   ✕ Dead End', rect.x + rect.w / 2, fy);
    ctx.restore();
  } else if (!options.compact && rect.h > 190) {
    drawWatermarkRose(ctx, rect.x + rect.w - 28, rect.y + 28, 16);
  }

  // Ink every revealed tile onto the parchment chart.
  for (let y = 0; y < maze.h; y += 1) {
    for (let x = 0; x < maze.w; x += 1) {
      const at = tileIndex(maze, x, y);
      if (!run.seen[at]) continue;
      const t = tileAt(maze, x, y);
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (t === WALL || t === EDGE) {
        ctx.fillStyle = UI_COLORS.parchmentInk;
      } else if (t === FOLD_SHUT) {
        ctx.fillStyle = '#c77c22';
      } else if (t === FOLD_OPEN) {
        ctx.fillStyle = '#f2cc85';
      } else if (t === SHEARED) {
        ctx.fillStyle = '#fae19c';
      } else if (run.trail[at]) {
        ctx.fillStyle = '#fdf6e4';
      } else {
        ctx.fillStyle = '#f4e9cc';
      }
      ctx.fillRect(px, py, cell + 0.45, cell + 0.45);

      if (t === SHEARED) {
        ctx.strokeStyle = '#d98a16';
        ctx.lineWidth = Math.max(1.4, cell * 0.24);
        ctx.beginPath();
        ctx.moveTo(px + cell * 0.15, py + cell * 0.5);
        ctx.lineTo(px + cell * 0.85, py + cell * 0.5);
        ctx.moveTo(px + cell * 0.5, py + cell * 0.15);
        ctx.lineTo(px + cell * 0.5, py + cell * 0.85);
        ctx.stroke();
      }
      if (t === GATE) {
        ctx.fillStyle = UI_COLORS.brass;
        ctx.fillRect(px, py, cell, cell);
      }
      if (run.floor.deadEnds[at] && t !== WALL && !(x === exit[0] && y === exit[1])) {
        ctx.strokeStyle = run.chalk.has(at) ? '#c82e24' : 'rgba(165, 68, 52, 0.56)';
        ctx.lineWidth = Math.max(1.2, cell * 0.2);
        ctx.beginPath();
        ctx.moveTo(px + cell * 0.2, py + cell * 0.2);
        ctx.lineTo(px + cell * 0.8, py + cell * 0.8);
        ctx.moveTo(px + cell * 0.8, py + cell * 0.2);
        ctx.lineTo(px + cell * 0.2, py + cell * 0.8);
        ctx.stroke();
      }
      const item = items.get(at);
      if (item) {
        ctx.fillStyle = item === 'key' ? UI_COLORS.brass
          : item === 'ink' ? '#3268f0'
            : item === 'compass' ? UI_COLORS.compass
              : item === 'flare' ? '#e85b35' : '#8a5a2b';
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, Math.max(2.3, cell * 0.44), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Continuous inked route ribbon showing Quill's journey across mapped corridors.
  if (run.pathHistory && run.pathHistory.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(42, 92, 218, 0.72)';
    ctx.lineWidth = Math.max(1.6, cell * 0.3);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let down = false;
    for (const [x, y] of run.pathHistory) {
      if (!run.seen[tileIndex(maze, x, y)]) {
        down = false;
        continue;
      }
      const rx = ox + (x + 0.5) * cell;
      const ry = oy + (y + 0.5) * cell;
      if (!down) {
        ctx.moveTo(rx, ry);
        down = true;
      } else {
        ctx.lineTo(rx, ry);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // Highlight Paper Shears shortcuts with radiant golden rings.
  for (const sc of run.shortcuts ?? []) {
    const sx = ox + (sc.x + 0.5) * cell;
    const sy = oy + (sc.y + 0.5) * cell;
    ctx.strokeStyle = '#e89614';
    ctx.lineWidth = Math.max(1.6, cell * 0.25);
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(3.2, cell * 0.72), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Active Wax Lantern Flares.
  for (const f of run.flares ?? []) {
    const fx = ox + (f.x + 0.5) * cell;
    const fy = oy + (f.y + 0.5) * cell;
    ctx.fillStyle = 'rgba(255, 162, 66, 0.35)';
    ctx.beginPath();
    ctx.arc(fx, fy, Math.max(4.5, cell * 1.15), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e85b35';
    ctx.beginPath();
    ctx.arc(fx, fy, Math.max(2.2, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  // Compass thread overlay.
  if (run.compassTime > 0 && run.compassRoute.length > 0) {
    ctx.strokeStyle = UI_COLORS.compass;
    ctx.lineWidth = Math.max(1.8, cell * 0.36);
    ctx.beginPath();
    ctx.moveTo(ox + (run.player.x + 0.5) * cell, oy + (run.player.y + 0.5) * cell);
    for (const [x, y] of run.compassRoute) ctx.lineTo(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell);
    ctx.stroke();
  }

  // Seen fold levers and lit ink smudges.
  for (const [lx, ly] of run.floor.levers) {
    if (!run.seen[tileIndex(maze, lx, ly)]) continue;
    ctx.fillStyle = '#ff7a3d';
    ctx.fillRect(ox + (lx + 0.14) * cell, oy + (ly + 0.14) * cell, cell * 0.72, cell * 0.72);
  }
  for (const s of run.smudges ?? []) {
    if (s.gone > 0 || !run.lit.has(tileIndex(maze, s.x, s.y))) continue;
    const sp = smudgePosition(s);
    ctx.fillStyle = '#140c33';
    ctx.beginPath();
    ctx.arc(ox + (sp.x + 0.5) * cell, oy + (sp.y + 0.5) * cell, Math.max(3, cell * 0.68), 0, Math.PI * 2);
    ctx.fill();
  }

  // Vermilion exit star, always stamped on the parchment.
  const ex = ox + (exit[0] + 0.5) * cell;
  const ey = oy + (exit[1] + 0.5) * cell;
  const pulse = 1 + Math.sin(now * 3.2) * 0.12;
  ctx.fillStyle = 'rgba(255, 77, 46, 0.26)';
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(7.5, cell * 1.65) * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = UI_COLORS.exit;
  drawStarShape(ctx, ex, ey, Math.max(6.2, cell * 1.25), Math.max(2.6, cell * 0.52));

  // Quill marker (omitted on replay-only card if requested).
  if (!options.hidePlayer) {
    const qp = playerPosition(run);
    const qx = ox + (qp.x + 0.5) * cell;
    const qy = oy + (qp.y + 0.5) * cell;
    ctx.fillStyle = UI_COLORS.parchmentInk;
    ctx.beginPath();
    ctx.arc(qx, qy, Math.max(3.6, cell * 0.75), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = UI_COLORS.exit;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(qx, qy, Math.max(6.2, cell * 1.2) + Math.sin(now * 5) * 1.1, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function renderGrandAtlas(ctx, run, w, h, now, formatClockFn) {
  ctx.fillStyle = 'rgba(9, 13, 28, 0.92)';
  ctx.fillRect(0, 0, w, h);

  const sideW = 300;
  const margin = 30;
  const mapRect = { x: margin, y: margin + 38, w: w - sideW - margin * 2.2, h: h - margin * 2 - 38 };
  renderParchmentMinimap(ctx, run, mapRect, now);

  ctx.textAlign = 'left';
  ctx.fillStyle = UI_COLORS.text;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(`Cartographer's Atlas · ${run.floor.plan.name}`, margin, margin + 20);
  ctx.fillStyle = UI_COLORS.textDim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Press M or click to return', mapRect.x + mapRect.w, margin + 20);

  // Right-side illuminated folio ledger panel.
  const px = w - sideW - margin + 10;
  const py = mapRect.y;
  const pw = sideW - 10;
  const ph = mapRect.h;
  ctx.fillStyle = 'rgba(20, 26, 52, 0.94)';
  roundRectPath(ctx, px, py, pw, ph, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 193, 75, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const lx = px + 18;
  const rx = px + pw - 18;
  let ly = py + 30;
  ctx.textAlign = 'left';
  ctx.fillStyle = UI_COLORS.exit;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`CHAPTER ${run.floor.index + 1} OF ${FLOOR_CHAPTERS.length}`, lx, ly);

  ly += 30;
  const pct = Math.round(mappedShare(run) * 100);
  const oilPct = Math.round(run.oil);
  const rows = [
    ['Time', formatClockFn(run.time)],
    ['Moves / Par', `${run.moves} / ${run.floor.par}`],
    ['Floor Mapped', `${pct}%`],
    ['Shortcuts Cut', `${run.shortcuts.length}`],
    ['Wrong Turns', `${run.wrong}`],
    ['Candle Oil', `${oilPct}%`],
  ];
  for (const [label, val] of rows) {
    ctx.fillStyle = UI_COLORS.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, lx, ly);
    ctx.fillStyle = label === 'Shortcuts Cut' && run.shortcuts.length > 0 ? UI_COLORS.brass
      : label === 'Floor Mapped' ? UI_COLORS.compass : UI_COLORS.text;
    ctx.font = 'bold 17px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(val, rx, ly);
    ly += 26;
    if (label === 'Floor Mapped') {
      ctx.fillStyle = 'rgba(246, 236, 214, 0.12)';
      roundRectPath(ctx, lx, ly - 12, pw - 36, 7, 3.5);
      ctx.fill();
      ctx.fillStyle = UI_COLORS.compass;
      roundRectPath(ctx, lx, ly - 12, Math.max(8, (pw - 36) * (pct / 100)), 7, 3.5);
      ctx.fill();
      ly += 10;
    } else if (label === 'Candle Oil') {
      ctx.fillStyle = 'rgba(246, 236, 214, 0.12)';
      roundRectPath(ctx, lx, ly - 12, pw - 36, 7, 3.5);
      ctx.fill();
      ctx.fillStyle = UI_COLORS.brass;
      roundRectPath(ctx, lx, ly - 12, Math.max(8, (pw - 36) * (oilPct / 100)), 7, 3.5);
      ctx.fill();
      ly += 10;
    }
  }

  ly += 14;
  ctx.textAlign = 'left';
  ctx.fillStyle = UI_COLORS.brass;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('ATLAS LEGEND', lx, ly);
  ly += 25;

  const legend = [
    ['star', UI_COLORS.exit, 'Red Door (Exit)'],
    ['line', UI_COLORS.inkTrail, "Quill's Inked Route"],
    ['ring', '#e89614', 'Shears Shortcut'],
    ['dot', UI_COLORS.brass, 'Brass Key / Gate'],
    ['sq', '#c77c22', 'Origami Fold Wall'],
    ['sq', '#ff7a3d', 'Fold Lever'],
    ['flare', '#e85b35', 'Wax Lantern Flare'],
    ['dot', '#3268f0', 'Inkwell (+Oil)'],
    ['cross', '#c82e24', 'Dead End Wax Seal'],
  ];
  for (const [shape, col, label] of legend) {
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.6;
    if (shape === 'star') {
      drawStarShape(ctx, lx + 9, ly - 5, 8.5, 3.8);
    } else if (shape === 'dot') {
      ctx.beginPath();
      ctx.arc(lx + 9, ly - 5, 5.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'ring') {
      ctx.beginPath();
      ctx.arc(lx + 9, ly - 5, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shape === 'flare') {
      ctx.fillStyle = 'rgba(255, 162, 66, 0.35)';
      ctx.beginPath();
      ctx.arc(lx + 9, ly - 5, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(lx + 9, ly - 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'sq') {
      ctx.fillRect(lx + 3, ly - 11, 12, 12);
    } else if (shape === 'line') {
      ctx.beginPath();
      ctx.moveTo(lx + 2, ly - 5);
      ctx.lineTo(lx + 16, ly - 5);
      ctx.stroke();
    } else if (shape === 'cross') {
      ctx.beginPath();
      ctx.moveTo(lx + 4, ly - 10);
      ctx.lineTo(lx + 14, ly);
      ctx.moveTo(lx + 14, ly - 10);
      ctx.lineTo(lx + 4, ly);
      ctx.stroke();
    }
    ctx.fillStyle = UI_COLORS.text;
    ctx.font = '14.5px system-ui, sans-serif';
    ctx.fillText(label, lx + 26, ly);
    ly += 27;
  }
}

export function renderRouteReplayCard(ctx, run, rect, now) {
  renderParchmentMinimap(ctx, run, rect, now, { compact: true, hidePlayer: true });
}

export function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWatermarkRose(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 96, 48, 0.28)';
  ctx.fillStyle = 'rgba(130, 96, 48, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a + 0.35) * r * 0.26, cy + Math.sin(a + 0.35) * r * 0.26);
    ctx.lineTo(cx + Math.cos(a - 0.35) * r * 0.26, cy + Math.sin(a - 0.35) * r * 0.26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
