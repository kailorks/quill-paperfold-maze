// Bookplate title screen and triumphant Victory Folio certificate with origami confetti,
// crimson wax rank seal, embedded miniature route replay map, and eight-chapter star ledger.
import { FLOOR_CHAPTERS } from './floor-plans.js';
import { renderRouteReplayCard, roundRectPath } from './cartographer-map.js';
import { formatClock } from './hud-panel.js';
import { drawStarShape } from './maze-renderer.js';
import { UI_COLORS } from './palette.js';

export function renderTitleFolio(ctx, w, h, run, now, backdrop) {
  ctx.fillStyle = UI_COLORS.night;
  ctx.fillRect(0, 0, w, h);
  if (backdrop) drawDriftingMazeBackdrop(ctx, backdrop, w, h, now);

  const veil = ctx.createRadialGradient(w / 2, h * 0.44, 30, w / 2, h * 0.44, w * 0.62);
  veil.addColorStop(0, 'rgba(12, 16, 34, 0.25)');
  veil.addColorStop(1, 'rgba(10, 14, 28, 0.94)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, w, h);

  // Illuminated parchment bookplate card in the center.
  const cw = Math.min(720, w - 80);
  const ch = Math.min(440, h - 90);
  const cx = (w - cw) / 2;
  const cy = (h - ch) / 2;

  ctx.fillStyle = 'rgba(16, 22, 46, 0.88)';
  roundRectPath(ctx, cx, cy, cw, ch, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 193, 75, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = UI_COLORS.exit;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('AN ORIGINAL CANDLELIT CARTOGRAPHY MAZE · 8 BOOKBINDING CHAPTERS', w / 2, cy + 54);

  ctx.fillStyle = UI_COLORS.text;
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('Quill', w / 2, cy + 132);
  ctx.fillStyle = UI_COLORS.brass;
  ctx.font = 'italic 32px Georgia, serif';
  ctx.fillText('& the Paperfold Maze', w / 2, cy + 174);

  ctx.fillStyle = UI_COLORS.textDim;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Map eight escalating origami chapters by candlelight. Sense cold dead-end drafts,', w / 2, cy + 224);
  ctx.fillText('shear wall shortcuts, pull brass fold levers, ward ink smudges, and reach the red door.', w / 2, cy + 250);

  const pulse = 0.65 + 0.35 * Math.sin(now * 4);
  ctx.fillStyle = `rgba(255, 214, 122, ${pulse})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press Enter or Click Anywhere to Begin', w / 2, cy + 314);

  ctx.fillStyle = UI_COLORS.textDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD/Arrows move · E Paper Shears · Q Ariadne Compass · F Wax Flare · M Grand Atlas', w / 2, cy + 364);
  if (run.best.run) {
    ctx.fillStyle = UI_COLORS.brass;
    ctx.font = 'bold 14px ui-monospace, Consolas, monospace';
    ctx.fillText(`Best full run: ${formatClock(run.best.run)}`, w / 2, cy + 398);
  }
}

export function renderVictoryFolio(ctx, run, w, h, now) {
  const r = run.lastResult;
  const done = run.state === 'complete';
  const k = Math.min(1, run.clearedAt / 0.42);

  ctx.fillStyle = `rgba(10, 14, 28, ${0.62 * k})`;
  ctx.fillRect(0, 0, w, h);
  drawOrigamiConfetti(ctx, w, h, run.clearedAt + 1.8);

  const cw = 720;
  const ch = 490;
  const cx = (w - cw) / 2;
  const cy = (h - ch) / 2 + (1 - k) * 34;

  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = UI_COLORS.parchmentRim;
  roundRectPath(ctx, cx, cy, cw, ch, 16);
  ctx.fill();
  ctx.fillStyle = '#f4e7c6';
  roundRectPath(ctx, cx + 6, cy + 6, cw - 12, ch - 12, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(138, 102, 48, 0.38)';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, cx + 14, cy + 14, cw - 28, ch - 28, 8);
  ctx.stroke();

  // Header & dashed stitching divider.
  ctx.textAlign = 'center';
  ctx.fillStyle = UI_COLORS.exit;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(done ? 'THE GRAND BINDING COMPLETE' : `CHAPTER ${r.floor + 1} OF ${FLOOR_CHAPTERS.length} CLEARED`, w / 2, cy + 44);
  ctx.fillStyle = UI_COLORS.parchmentInk;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(done ? 'Labyrinth Mastered!' : r.name, w / 2, cy + 88);

  ctx.strokeStyle = 'rgba(28, 38, 84, 0.25)';
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(cx + 40, cy + 106);
  ctx.lineTo(cx + cw - 40, cy + 106);
  ctx.stroke();
  ctx.setLineDash([]);

  // Three golden stars centered at top.
  for (let i = 0; i < 3; i += 1) {
    const pop = Math.min(1, Math.max(0, (run.clearedAt - 0.35 - i * 0.22) / 0.2));
    const scale = i < r.stars ? 0.65 + 0.35 * pop : 1;
    ctx.fillStyle = i < r.stars ? UI_COLORS.brass : 'rgba(28, 38, 84, 0.16)';
    drawStarShape(ctx, w / 2 + (i - 1) * 62, cy + 144, 26 * scale, 10.8 * scale);
  }

  // Two-column body: Left = crisp run telemetry, Right = Embedded Route Replay Map!
  const leftX = cx + 38;
  const leftW = 356;
  const rows = done
    ? [
      ['Full Run Time', formatClock(run.runTime)],
      ['Total Moves', `${run.runMoves}`],
      ['Shortcuts Cut', `${run.runShortcuts}`],
      ['Wrong Turns', `${run.runWrong}`],
      ['Total Stars', `${run.results.reduce((s, x) => s + (x ? x.stars : 0), 0)} / ${FLOOR_CHAPTERS.length * 3}`],
    ]
    : [
      ['Time', formatClock(r.time) + (r.newBest ? ' · NEW BEST!' : '')],
      ['Moves', `${r.moves}  (par ${r.par})`],
      ['Shortcuts Cut', `${r.shortcuts} wall${r.shortcuts === 1 ? '' : 's'}`],
      ['Wrong · Smudges', `${r.wrong} · ${r.smudged}`],
      ['Mapped · Oil', `${Math.round(r.mapped * 100)}% · ${r.oilLeft}% oil`],
    ];

  rows.forEach(([label, val], idx) => {
    const ry = cy + 206 + idx * 32;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(28, 38, 84, 0.68)';
    ctx.font = '17px Georgia, serif';
    ctx.fillText(label, leftX, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = label === 'Shortcuts Cut' && r.shortcuts > 0 ? '#a8620c' : UI_COLORS.parchmentInk;
    ctx.font = 'bold 17px ui-monospace, Consolas, monospace';
    ctx.fillText(val, leftX + leftW, ry);
  });

  // Embedded miniature Route Replay Map on the right side of the certificate.
  const replayRect = { x: cx + cw - 294, y: cy + 184, w: 256, h: 174 };
  renderRouteReplayCard(ctx, run, replayRect, now);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(28, 38, 84, 0.65)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('INKED ROUTE REPLAY', replayRect.x + replayRect.w / 2, replayRect.y - 6);

  // Eight-chapter bookbinding star ledger along the bottom.
  const stripX = cx + 38;
  const stripW = cw - 76;
  const cellW = stripW / FLOOR_CHAPTERS.length;
  for (let i = 0; i < FLOOR_CHAPTERS.length; i += 1) {
    const res = run.results[i];
    const bx = stripX + i * cellW;
    const by = cy + 378;
    ctx.fillStyle = res ? 'rgba(243, 193, 75, 0.28)' : i === r.floor + 1 ? 'rgba(255, 77, 46, 0.16)' : 'rgba(28, 38, 84, 0.08)';
    roundRectPath(ctx, bx + 2, by, cellW - 4, 42, 6);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = UI_COLORS.parchmentInk;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`Ch.${i + 1}`, bx + cellW / 2, by + 16);
    ctx.fillStyle = res ? '#b67d18' : i === r.floor + 1 ? UI_COLORS.exit : 'rgba(28, 38, 84, 0.34)';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(res ? '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars) : i === r.floor + 1 ? 'NEXT' : '·', bx + cellW / 2, by + 34);
  }

  // Crimson wax rank seal stamp with scalloped rim and crisp typography inside the gold ring.
  ctx.save();
  ctx.translate(cx + cw - 82, cy + 114);
  ctx.rotate(-0.15);
  const stampAlpha = k * Math.min(1, Math.max(0, (run.clearedAt - 0.7) / 0.18));
  ctx.globalAlpha = stampAlpha;
  ctx.fillStyle = '#a8221b';
  ctx.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const rad = i % 2 === 0 ? 44 : 40.5;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c83228';
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8d58a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 32.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff7e4';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(done ? 'S+' : `${r.rank}`, 0, 2);
  ctx.font = 'bold 8.5px system-ui, sans-serif';
  ctx.fillText(done ? 'ESCAPED' : 'MAPPED', 0, 16);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(196, 46, 36, ${0.65 + 0.35 * Math.sin(now * 4)})`;
  ctx.font = 'bold 16.5px system-ui, sans-serif';
  ctx.fillText(done ? 'Press Enter to Bind a New Maze' : 'Press Enter for Next Chapter · R to Retry This Chapter', w / 2, cy + ch - 26);
  ctx.restore();
}

export function drawOrigamiConfetti(ctx, w, h, t) {
  const colors = ['#ff4d2e', '#f3c14b', '#32e6cc', '#f6ecd6', '#7fa6ff'];
  for (let i = 0; i < 72; i += 1) {
    const seed = Math.sin(i * 91.7) * 43758.5453;
    const r = seed - Math.floor(seed);
    const x = (r * 1.28 - 0.14) * w + Math.sin(t * 2.1 + i) * 18;
    const y = ((t * (88 + r * 155) + i * 37) % (h + 60)) - 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * (1 + r * 2.8) + i);
    ctx.fillStyle = colors[i % colors.length];
    if (i % 5 === 0) {
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, -3.5);
      ctx.lineTo(0, 7);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-4.5, -2.5, 9, 5);
    }
    ctx.restore();
  }
}

function drawDriftingMazeBackdrop(ctx, maze, w, h, now) {
  const cell = Math.max(w / maze.w, h / maze.h);
  const drift = (now * 7) % cell;
  ctx.save();
  ctx.translate(-drift, 0);
  for (let y = 0; y < maze.h; y += 1) {
    for (let x = 0; x < maze.w + 1; x += 1) {
      const t = maze.tiles[y * maze.w + (x % maze.w)];
      ctx.fillStyle = t === 0 ? '#ebdcb8' : '#263466';
      ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
    }
  }
  ctx.restore();
}
