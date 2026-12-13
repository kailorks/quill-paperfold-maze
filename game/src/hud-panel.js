// The side panel: floor and name, the run clock and floor clock, moves against par, wrong turns,
// share of the floor mapped, the candle's oil, the tool belt (clickable), and Quill's map.
import { FLOOR_PLANS } from './floor-plans.js';
import { drawMinimap, roundRect } from './minimap.js';
import { lightRadius, mappedShare } from './run-state.js';
import { BRASS, COMPASS, EXIT, TEXT, TEXT_DIM } from './palette.js';

/** Floor rules at a glance over the maze: why this floor is harder than the last. */
export function drawFloorBanner(ctx, run, view) {
  const floor = run.floor;
  const chips = [`${floor.plan.cols}×${floor.plan.rows} rooms`, `candle ${floor.plan.light} tiles`];
  if (floor.gate) chips.push('key & gate');
  if (run.smudges.length) chips.push(`${run.smudges.length} ink smudge${run.smudges.length > 1 ? 's' : ''}`);
  if (floor.levers.length) chips.push(`${floor.levers.length} fold lever${floor.levers.length > 1 ? 's' : ''}`);
  const x0 = view.x + 16;
  const y0 = view.y + 14;
  ctx.font = 'bold 15px Georgia, serif';
  const title = `Floor ${floor.index + 1} · ${floor.plan.name}`;
  let w = ctx.measureText(title).width + 24;
  ctx.font = 'bold 11px system-ui, sans-serif';
  const chipW = chips.map((c) => ctx.measureText(c).width + 16);
  w = Math.max(w, chipW.reduce((a, b) => a + b + 6, 0) + 18);
  ctx.fillStyle = 'rgba(10, 13, 26, 0.78)';
  roundRect(ctx, x0, y0, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 90, 54, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(title, x0 + 12, y0 + 22);
  let cx = x0 + 12;
  ctx.font = 'bold 11px system-ui, sans-serif';
  chips.forEach((c, i) => {
    ctx.fillStyle = 'rgba(244, 234, 210, 0.12)';
    roundRect(ctx, cx, y0 + 31, chipW[i], 19, 9);
    ctx.fill();
    ctx.fillStyle = c.includes('smudge') ? '#c9b8ff' : c.includes('lever') ? '#ffd08a' : c.includes('key') ? BRASS : TEXT;
    ctx.fillText(c, cx + 8, y0 + 44);
    cx += chipW[i] + 6;
  });
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

/** Draws the panel and returns the clickable tool buttons as { name, x, y, w, h }. */
export function drawPanel(ctx, run, rect, now) {
  const buttons = [];
  const { x, w } = rect;
  const pad = 20;
  const inner = w - pad * 2;
  const bg = ctx.createLinearGradient(x, 0, x + w, 0);
  bg.addColorStop(0, '#141a33');
  bg.addColorStop(1, '#0f1428');
  ctx.fillStyle = bg;
  ctx.fillRect(x, rect.y, w, rect.h);
  ctx.fillStyle = 'rgba(255, 90, 54, 0.85)';
  ctx.fillRect(x, rect.y, 3, rect.h);

  let y = rect.y + 34;
  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Quill', x + pad, y);
  ctx.fillStyle = TEXT_DIM;
  ctx.font = 'bold 24px Georgia, serif';
  const titleW = ctx.measureText('Quill').width;
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText('& the Paperfold Maze', x + pad + titleW + 8, y);

  y += 32;
  const floor = run.floor;
  ctx.fillStyle = EXIT;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`FLOOR ${floor.index + 1} OF ${FLOOR_PLANS.length}`, x + pad, y);
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(floor.plan.name, x + w - pad, y + 1);
  ctx.textAlign = 'left';

  // Floor progress pips.
  y += 14;
  const pipW = (inner - (FLOOR_PLANS.length - 1) * 5) / FLOOR_PLANS.length;
  for (let i = 0; i < FLOOR_PLANS.length; i += 1) {
    ctx.fillStyle = i < floor.index ? '#f2c14e' : i === floor.index ? EXIT : 'rgba(244,234,210,0.15)';
    ctx.fillRect(x + pad + i * (pipW + 5), y, pipW, 5);
  }

  // The floor's goal, ticked off as it is met.
  y += 26;
  const steps = floor.gate ? [['Find the key', run.hasKey], ['Open the gate', run.hasKey && run.gateOpened], ['Reach the red door', run.state !== 'play']] : [['Map the way', mappedShare(run) > 0.3], ['Reach the red door', run.state !== 'play']];
  ctx.font = 'bold 12px system-ui, sans-serif';
  let gx = x + pad;
  steps.forEach(([label, done], i) => {
    const text = `${done ? '✓' : '○'} ${label}`;
    ctx.fillStyle = done ? '#7dff9a' : i === steps.findIndex((s) => !s[1]) ? '#ffd08a' : TEXT_DIM;
    ctx.fillText(text, gx, y);
    gx += ctx.measureText(text).width + 6;
    if (i < steps.length - 1) {
      ctx.fillStyle = TEXT_DIM;
      ctx.fillText('›', gx, y);
      gx += 12;
    }
  });

  // Clock.
  y += 46;
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 44px ui-monospace, Consolas, monospace';
  ctx.fillText(formatTime(run.time), x + pad, y);
  ctx.fillStyle = TEXT_DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('RUN', x + w - pad, y - 22);
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 18px ui-monospace, Consolas, monospace';
  ctx.fillText(formatTime(run.runTime), x + w - pad, y);
  ctx.textAlign = 'left';

  // Counters.
  y += 16;
  const stats = [
    ['MOVES', `${run.moves}`, `par ${floor.par}`, run.moves > floor.par * 1.35 ? '#ff9b7a' : TEXT],
    ['WRONG TURNS', `${run.wrong}`, `${run.smudged} smudge hit${run.smudged === 1 ? '' : 's'}`, run.wrong + run.smudged > 0 ? '#ff9b7a' : TEXT],
    ['MAPPED', `${Math.round(mappedShare(run) * 100)}%`, 'of floor', TEXT],
  ];
  const colW = inner / 3;
  stats.forEach(([label, value, sub, colour], i) => {
    const cx = x + pad + i * colW;
    ctx.fillStyle = 'rgba(244,234,210,0.06)';
    roundRect(ctx, cx, y, colW - 8, 64, 8);
    ctx.fill();
    ctx.fillStyle = TEXT_DIM;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(label, cx + 10, y + 17);
    ctx.fillStyle = colour;
    ctx.font = 'bold 24px ui-monospace, Consolas, monospace';
    ctx.fillText(value, cx + 10, y + 44);
    ctx.fillStyle = TEXT_DIM;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(sub, cx + 10, y + 58);
  });

  // Candle oil.
  y += 84;
  ctx.fillStyle = TEXT_DIM;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText(`CANDLE OIL · light ${lightRadius(run).toFixed(1)} tiles`, x + pad, y);
  y += 8;
  ctx.fillStyle = 'rgba(244,234,210,0.1)';
  roundRect(ctx, x + pad, y, inner, 12, 6);
  ctx.fill();
  const oil = run.oil / 100;
  const grad = ctx.createLinearGradient(x + pad, 0, x + pad + inner, 0);
  grad.addColorStop(0, '#ff7a3d');
  grad.addColorStop(1, '#ffd35a');
  ctx.fillStyle = oil < 0.25 ? (Math.sin(now * 8) > 0 ? '#ff5a36' : '#a8321c') : grad;
  roundRect(ctx, x + pad, y, Math.max(12, inner * oil), 12, 6);
  ctx.fill();

  // Tool belt.
  y += 28;
  const tools = [
    { name: 'pick', label: 'Pickaxe', key: 'E', count: run.picks, colour: '#c7d0dc', armed: run.pickArmed },
    { name: 'compass', label: 'Compass', key: 'Q', count: run.compasses, colour: COMPASS, armed: run.compassTime > 0 },
    { name: 'key', label: floor.gate ? (run.hasKey ? 'Key held' : 'Find key') : 'No gate', key: '', count: run.hasKey ? 1 : 0, colour: BRASS, armed: false },
  ];
  const toolW = inner / 3;
  tools.forEach((tool, i) => {
    const bx = x + pad + i * toolW;
    const bw = toolW - 8;
    const bh = 54;
    ctx.fillStyle = tool.armed ? 'rgba(56, 224, 200, 0.18)' : 'rgba(244,234,210,0.06)';
    roundRect(ctx, bx, y, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = tool.count > 0 ? tool.colour : 'rgba(244,234,210,0.15)';
    ctx.lineWidth = tool.armed ? 2.5 : 1.2;
    ctx.stroke();
    ctx.fillStyle = tool.count > 0 ? tool.colour : TEXT_DIM;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(tool.label, bx + 9, y + 20);
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 20px ui-monospace, Consolas, monospace';
    ctx.fillText(tool.name === 'key' ? (run.hasKey ? '✓' : '—') : `×${tool.count}`, bx + 9, y + 44);
    if (tool.key) {
      ctx.fillStyle = TEXT_DIM;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`[${tool.key}]`, bx + bw - 8, y + 44);
      ctx.textAlign = 'left';
    }
    buttons.push({ name: tool.name, x: bx, y, w: bw, h: bh });
  });

  // The map takes the rest.
  y += 66;
  const footer = 46;
  const mapRect = { x: x + pad, y, w: inner, h: rect.y + rect.h - y - footer };
  drawMinimap(ctx, run, mapRect, now);

  ctx.fillStyle = TEXT_DIM;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Arrows/WASD move · click a mapped tile to walk', x + pad, rect.y + rect.h - 26);
  ctx.fillText('E pickaxe · Q compass · R restart floor · M big map', x + pad, rect.y + rect.h - 10);
  return buttons;
}
