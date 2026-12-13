// Full-screen cards: the title page, the "floor cleared" stamp with stars against par, the run
// complete ledger, and the big atlas of the current floor (M).
import { FLOOR_PLANS } from './floor-plans.js';
import { drawMinimap, roundRect } from './minimap.js';
import { formatTime } from './hud-panel.js';
import { mappedShare } from './run-state.js';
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
  ctx.fillText('Find the brass key, pull fold levers, dodge ink smudges, reach the red door.', w / 2, h * 0.565);
  const blink = 0.6 + 0.4 * Math.sin(now * 4);
  ctx.fillStyle = `rgba(255, 210, 120, ${blink})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to begin', w / 2, h * 0.66);
  ctx.fillStyle = TEXT_DIM;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Arrows/WASD move · E pickaxe breaks a wall · Q compass inks the way · M big map · click to walk', w / 2, h * 0.73);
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

/** Paper confetti: scraps and folded birds that tumble down once a floor is cleared. */
function drawConfetti(ctx, w, h, t) {
  const colours = ['#ff5a36', '#f2c14e', '#38e0c8', '#f4ead2', '#7fa6ff'];
  for (let i = 0; i < 70; i += 1) {
    const seed = Math.sin(i * 91.7) * 43758.5453;
    const r = seed - Math.floor(seed);
    const x = (r * 1.3 - 0.15) * w + Math.sin(t * 2 + i) * 18;
    const y = ((t * (90 + r * 160) + i * 37) % (h + 60)) - 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * (1 + r * 3) + i);
    ctx.fillStyle = colours[i % colours.length];
    if (i % 7 === 0) {
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(9, -3);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-4, -2.5, 8, 5);
    }
    ctx.restore();
  }
}

export function drawClearedCard(ctx, run, w, h, now) {
  const r = run.lastResult;
  const done = run.state === 'complete';
  const k = Math.min(1, run.clearedAt / 0.45);
  ctx.fillStyle = `rgba(10, 13, 26, ${0.6 * k})`;
  ctx.fillRect(0, 0, w, h);
  drawConfetti(ctx, w, h, run.clearedAt + 2);
  const cw = 560;
  const ch = 470;
  const cx = (w - cw) / 2;
  const cy = (h - ch) / 2 + (1 - k) * 40;
  ctx.globalAlpha = k;
  ctx.fillStyle = '#c9b48a';
  roundRect(ctx, cx, cy, cw, ch, 14);
  ctx.fill();
  ctx.fillStyle = '#f1e4c4';
  roundRect(ctx, cx + 6, cy + 6, cw - 12, ch - 12, 10);
  ctx.fill();
  // Torn-edge ink line under the title.
  ctx.strokeStyle = 'rgba(26, 35, 80, 0.25)';
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(cx + 40, cy + 108);
  ctx.lineTo(cx + cw - 40, cy + 108);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.fillStyle = EXIT;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(done ? 'THE LAST FOLD IS OPEN' : `FLOOR ${r.floor + 1} OF ${FLOOR_PLANS.length} CLEARED`, w / 2, cy + 44);
  ctx.fillStyle = '#1a2350';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(done ? 'Run complete!' : r.name, w / 2, cy + 90);
  for (let i = 0; i < 3; i += 1) {
    const pop = Math.min(1, Math.max(0, (run.clearedAt - 0.4 - i * 0.25) / 0.2));
    const big = i < r.stars ? 0.6 + 0.4 * pop : 1;
    ctx.fillStyle = i < r.stars ? BRASS : 'rgba(26,35,80,0.15)';
    drawStar(ctx, w / 2 + (i - 1) * 66, cy + 146, 27 * big, 11 * big);
  }
  const rows = done
    ? [['Full run time', formatTime(run.runTime)], ['Total moves', `${run.runMoves}`], ['Wrong turns', `${run.runWrong}`], ['Stars earned', `${run.results.reduce((sum, x) => sum + (x ? x.stars : 0), 0)} / ${FLOOR_PLANS.length * 3}`]]
    : [['Time', formatTime(r.time) + (r.newBest ? '  · new best!' : '')], ['Moves', `${r.moves}  (par ${r.par})`], ['Wrong turns · smudges', `${r.wrong} · ${r.smudged}`], ['Mapped', `${Math.round(r.mapped * 100)}% of floor`]];
  rows.forEach(([label, value], i) => {
    const ry = cy + 208 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(26,35,80,0.65)';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(label, cx + 70, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1a2350';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(value, cx + cw - 70, ry);
  });
  // The run's ledger: one cell per floor with its stars.
  const cellW = (cw - 100) / FLOOR_PLANS.length;
  for (let i = 0; i < FLOOR_PLANS.length; i += 1) {
    const res = run.results[i];
    const bx = cx + 50 + i * cellW;
    const by = cy + 352;
    ctx.fillStyle = res ? 'rgba(242, 193, 78, 0.25)' : i === r.floor + 1 ? 'rgba(255, 90, 54, 0.15)' : 'rgba(26, 35, 80, 0.07)';
    roundRect(ctx, bx + 2, by, cellW - 4, 40, 6);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1a2350';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${i + 1}`, bx + cellW / 2, by + 15);
    ctx.fillStyle = res ? '#b8862a' : 'rgba(26,35,80,0.3)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(res ? '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars) : i === r.floor + 1 ? 'next' : '·', bx + cellW / 2, by + 32);
  }
  // The stamp.
  ctx.save();
  ctx.translate(cx + cw - 78, cy + 150);
  ctx.rotate(-0.22);
  ctx.globalAlpha = k * Math.min(1, Math.max(0, (run.clearedAt - 0.9) / 0.15));
  ctx.strokeStyle = '#c23a2b';
  ctx.lineWidth = 3;
  roundRect(ctx, -58, -20, 116, 40, 6);
  ctx.stroke();
  ctx.fillStyle = '#c23a2b';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(done ? 'ESCAPED' : 'MAPPED', 0, 7);
  ctx.restore();
  ctx.globalAlpha = k;
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(194, 58, 43, ${0.6 + 0.4 * Math.sin(now * 4)})`;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(done ? 'Enter to fold a new maze' : 'Enter for the next floor · R to retry this one', w / 2, cy + ch - 26);
  ctx.globalAlpha = 1;
}

/** The big map (M): the whole floor as inked so far, with a legend and the floor's tally. */
export function drawAtlas(ctx, run, w, h, now) {
  ctx.fillStyle = 'rgba(10, 13, 26, 0.88)';
  ctx.fillRect(0, 0, w, h);
  const side = 270;
  const m = 34;
  drawMinimap(ctx, run, { x: m, y: m + 30, w: w - side - m * 2, h: h - m * 2 - 30 }, now);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(`Quill's map of ${run.floor.plan.name}`, m, m + 14);
  ctx.fillStyle = TEXT_DIM;
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('M or click to close', w - side - m, m + 14);
  const lx = w - side + 4;
  let ly = m + 64;
  ctx.textAlign = 'left';
  ctx.fillStyle = EXIT;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`FLOOR ${run.floor.index + 1} OF ${FLOOR_PLANS.length}`, lx, ly);
  ly += 34;
  const tally = [['Time', formatTime(run.time)], ['Moves', `${run.moves} / par ${run.floor.par}`], ['Mapped', `${Math.round(mappedShare(run) * 100)}%`], ['Wrong turns', `${run.wrong}`], ['Smudge hits', `${run.smudged}`]];
  for (const [label, value] of tally) {
    ctx.fillStyle = TEXT_DIM;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(label, lx, ly);
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 17px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(value, w - m, ly);
    ctx.textAlign = 'left';
    ly += 30;
  }
  ly += 18;
  ctx.fillStyle = EXIT;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('LEGEND', lx, ly);
  ly += 26;
  const legend = [
    ['star', EXIT, 'Red door (exit)'],
    ['dot', BRASS, 'Brass key'],
    ['sq', BRASS, 'Locked gate'],
    ['sq', '#c47f2a', 'Paper fold'],
    ['sq', '#ff7a3d', 'Fold lever'],
    ['dot', '#3d6bff', 'Inkwell (oil)'],
    ['cross', '#c23a2b', 'Dead end walked'],
    ['cross', 'rgba(200,110,90,0.8)', 'Dead end seen'],
    ['trail', 'rgba(61,100,210,0.9)', "Quill's trail"],
  ];
  for (const [shape, colour, label] of legend) {
    ctx.fillStyle = colour;
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3;
    if (shape === 'star') drawStar(ctx, lx + 9, ly - 5, 9, 4);
    else if (shape === 'dot') {
      ctx.beginPath();
      ctx.arc(lx + 9, ly - 5, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'sq') ctx.fillRect(lx + 3, ly - 11, 12, 12);
    else if (shape === 'cross') {
      ctx.beginPath();
      ctx.moveTo(lx + 3, ly - 11);
      ctx.lineTo(lx + 15, ly + 1);
      ctx.moveTo(lx + 15, ly - 11);
      ctx.lineTo(lx + 3, ly + 1);
      ctx.stroke();
    } else ctx.fillRect(lx + 5, ly - 8, 8, 6);
    ctx.fillStyle = TEXT;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(label, lx + 28, ly);
    ly += 27;
  }
}
