// Full-screen cards: the title page, the "floor cleared" stamp with stars against par, the run
// complete ledger, and the big atlas of the current floor (M).
import { FLOOR_PLANS } from './floor-plans.js';
import { drawMinimap, roundRect } from './minimap.js';
import { formatTime } from './hud-panel.js';
import { drawStar } from './maze-renderer.js';
import { BRASS, EXIT, NIGHT, TEXT, TEXT_DIM } from './palette.js';

export function drawTitle(ctx, w, h, run, now, backdrop) {
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, w, h);
  if (backdrop) drawBackdropMaze(ctx, backdrop, w, h, now);
  const g = ctx.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.42, w * 0.6);
  g.addColorStop(0, 'rgba(10,13,26,0.2)');
  g.addColorStop(1, 'rgba(10,13,26,0.92)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = EXIT;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('A CANDLELIT MAPPING MAZE · 8 FLOORS', w / 2, h * 0.27);
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('Quill', w / 2, h * 0.38);
  ctx.font = 'italic 34px Georgia, serif';
  ctx.fillText('& the Paperfold Maze', w / 2, h * 0.45);
  ctx.fillStyle = TEXT_DIM;
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Walk the folds by candlelight. Your map inks itself as you go.', w / 2, h * 0.53);
  ctx.fillText('Find the brass key, reach the red door, and beat the clock and par.', w / 2, h * 0.565);
  const blink = 0.6 + 0.4 * Math.sin(now * 4);
  ctx.fillStyle = `rgba(255, 210, 120, ${blink})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to begin', w / 2, h * 0.66);
  ctx.fillStyle = TEXT_DIM;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Arrows/WASD move · E pickaxe breaks a wall · Q compass inks the way · click the map to walk', w / 2, h * 0.73);
  if (run.best.run) {
    ctx.fillStyle = BRASS;
    ctx.fillText(`Best full run ${formatTime(run.best.run)}`, w / 2, h * 0.78);
  }
}

function drawBackdropMaze(ctx, maze, w, h, now) {
  const cell = Math.max(w / maze.w, h / maze.h);
  const drift = (now * 6) % cell;
  ctx.save();
  ctx.translate(-drift, 0);
  for (let y = 0; y < maze.h; y += 1) {
    for (let x = 0; x < maze.w + 1; x += 1) {
      const t = maze.tiles[y * maze.w + (x % maze.w)];
      ctx.fillStyle = t === 0 ? '#e7d8b6' : '#26305e';
      ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
    }
  }
  ctx.restore();
}

export function drawClearedCard(ctx, run, w, h, now) {
  const r = run.lastResult;
  const k = Math.min(1, run.clearedAt / 0.45);
  ctx.fillStyle = `rgba(10, 13, 26, ${0.55 * k})`;
  ctx.fillRect(0, 0, w, h);
  const cw = 520;
  const ch = 400;
  const cx = (w - cw) / 2;
  const cy = (h - ch) / 2 + (1 - k) * 40;
  ctx.globalAlpha = k;
  ctx.fillStyle = '#c9b48a';
  roundRect(ctx, cx, cy, cw, ch, 14);
  ctx.fill();
  ctx.fillStyle = '#f1e4c4';
  roundRect(ctx, cx + 6, cy + 6, cw - 12, ch - 12, 10);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = EXIT;
  ctx.font = 'bold 14px system-ui, sans-serif';
  const done = run.state === 'complete';
  ctx.fillText(done ? 'THE LAST FOLD IS OPEN' : `FLOOR ${r.floor + 1} CLEARED`, w / 2, cy + 44);
  ctx.fillStyle = '#1a2350';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(done ? 'Run complete!' : r.name, w / 2, cy + 88);
  for (let i = 0; i < 3; i += 1) {
    const pop = Math.min(1, Math.max(0, (run.clearedAt - 0.4 - i * 0.25) / 0.2));
    ctx.fillStyle = i < r.stars ? BRASS : 'rgba(26,35,80,0.15)';
    drawStar(ctx, w / 2 + (i - 1) * 62, cy + 140, 24 * (i < r.stars ? 0.6 + 0.4 * pop : 1), 10 * (i < r.stars ? 0.6 + 0.4 * pop : 1));
  }
  const rows = done
    ? [['Full run time', formatTime(run.runTime)], ['Total moves', `${run.runMoves}`], ['Wrong turns', `${run.runWrong}`], ['Stars earned', `${run.results.reduce((s, x) => s + (x ? x.stars : 0), 0)} / ${FLOOR_PLANS.length * 3}`]]
    : [['Time', formatTime(r.time) + (r.newBest ? '  · new best' : '')], ['Moves', `${r.moves}  (par ${r.par})`], ['Wrong turns', `${r.wrong}`], ['Mapped', `${Math.round(r.mapped * 100)}% of floor`]];
  ctx.font = '19px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const ry = cy + 205 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(26,35,80,0.65)';
    ctx.fillText(label, cx + 70, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1a2350';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(value, cx + cw - 70, ry);
    ctx.font = '19px Georgia, serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(194, 58, 43, ${0.6 + 0.4 * Math.sin(now * 4)})`;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(done ? 'Enter to fold a new maze' : 'Enter for the next floor · R to retry this one', w / 2, cy + ch - 28);
  ctx.globalAlpha = 1;
}

export function drawAtlas(ctx, run, w, h, now) {
  ctx.fillStyle = 'rgba(10, 13, 26, 0.82)';
  ctx.fillRect(0, 0, w, h);
  const m = 60;
  drawMinimap(ctx, run, { x: m, y: m, w: w - m * 2, h: h - m * 2 - 20 }, now);
  ctx.textAlign = 'center';
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(`Map of ${run.floor.plan.name} — press M to close`, w / 2, h - 30);
}
