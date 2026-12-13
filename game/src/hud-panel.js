// Cartographer's side HUD and chapter banner: live timers, move/par pace, wrong-turn cost,
// candle oil and cold-draft sensing bar, clickable tool belt (Shears, Compass, Wax Flare),
// and the oversized live-filling parchment minimap.
import { FLOOR_CHAPTERS } from './floor-plans.js';
import { renderParchmentMinimap, roundRectPath } from './cartographer-map.js';
import { currentLightRadius, mappedShare } from './run-state.js';
import { UI_COLORS } from './palette.js';

export function renderChapterBanner(ctx, run, view) {
  const floor = run.floor;
  const chips = [
    `${floor.plan.cols}×${floor.plan.rows}`,
    `candle ${floor.plan.light.toFixed(1)}`,
  ];
  if (floor.gate) chips.push(run.hasKey ? 'key held ✓' : 'brass key');
  if (run.smudges.length) chips.push(`${run.smudges.length} smudge${run.smudges.length > 1 ? 's' : ''}`);
  if (floor.levers.length) chips.push(`${floor.levers.length} fold lever${floor.levers.length > 1 ? 's' : ''}`);

  const x0 = view.x + 14;
  const y0 = view.y + 12;
  ctx.font = 'bold 16px Georgia, serif';
  const heading = `Ch. ${floor.index + 1} · ${floor.plan.name}`;
  let w = ctx.measureText(heading).width + 26;
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  const chipW = chips.map((c) => ctx.measureText(c).width + 16);
  w = Math.max(w, chipW.reduce((sum, n) => sum + n + 6, 0) + 18);

  ctx.save();
  ctx.fillStyle = 'rgba(12, 16, 34, 0.86)';
  roundRectPath(ctx, x0, y0, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 193, 75, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = UI_COLORS.text;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(heading, x0 + 12, y0 + 23);

  let cx = x0 + 12;
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  chips.forEach((chip, i) => {
    ctx.fillStyle = 'rgba(246, 236, 214, 0.12)';
    roundRectPath(ctx, cx, y0 + 32, chipW[i], 19, 9);
    ctx.fill();
    ctx.fillStyle = chip.includes('smudge') ? '#d5beff'
      : chip.includes('lever') ? '#ffd088'
        : chip.includes('key') ? (run.hasKey ? UI_COLORS.okGreen : UI_COLORS.brass)
          : UI_COLORS.text;
    ctx.fillText(chip, cx + 8, y0 + 45);
    cx += chipW[i] + 6;
  });

  // Live cold-draft cue badge if Quill senses a looming blind cul-de-sac.
  if (run.draftTension >= 0.45) {
    const warnX = x0 + w + 10;
    ctx.fillStyle = 'rgba(22, 36, 86, 0.9)';
    roundRectPath(ctx, warnX, y0 + 10, 152, 36, 9);
    ctx.fill();
    ctx.strokeStyle = UI_COLORS.draftCool;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#b9d4ff';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText('COLD DRAFT AHEAD', warnX + 12, y0 + 26);
    ctx.fillStyle = 'rgba(220, 235, 255, 0.78)';
    ctx.font = '10.5px system-ui, sans-serif';
    ctx.fillText('Dead end? Turn back', warnX + 12, y0 + 40);
  }
  ctx.restore();
}

export function renderCartographerHud(ctx, run, rect, now) {
  const buttons = [];
  const { x, w } = rect;
  const pad = 18;
  const inner = w - pad * 2;

  const bg = ctx.createLinearGradient(x, 0, x + w, 0);
  bg.addColorStop(0, UI_COLORS.panelDark);
  bg.addColorStop(1, UI_COLORS.panelDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(x, rect.y, w, rect.h);

  // Gilded bookbinding spine border between maze and folio panel.
  ctx.fillStyle = UI_COLORS.exit;
  ctx.fillRect(x, rect.y, 3, rect.h);
  ctx.fillStyle = 'rgba(243, 193, 75, 0.45)';
  ctx.fillRect(x + 4, rect.y, 1, rect.h);

  let y = rect.y + 30;
  ctx.textAlign = 'left';
  ctx.fillStyle = UI_COLORS.text;
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillText('Quill', x + pad, y);
  const quillW = ctx.measureText('Quill').width;
  ctx.fillStyle = UI_COLORS.textDim;
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('& the Paperfold Maze', x + pad + quillW + 7, y);

  y += 28;
  const floor = run.floor;
  ctx.fillStyle = UI_COLORS.exit;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`CHAPTER ${floor.index + 1} OF ${FLOOR_CHAPTERS.length}`, x + pad, y);
  ctx.fillStyle = UI_COLORS.text;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(floor.plan.name, x + w - pad, y + 1);
  ctx.textAlign = 'left';

  // 8-chapter progress pips.
  y += 11;
  const pipW = (inner - (FLOOR_CHAPTERS.length - 1) * 4) / FLOOR_CHAPTERS.length;
  for (let i = 0; i < FLOOR_CHAPTERS.length; i += 1) {
    ctx.fillStyle = i < floor.index ? UI_COLORS.brass : i === floor.index ? UI_COLORS.exit : 'rgba(246, 236, 214, 0.16)';
    roundRectPath(ctx, x + pad + i * (pipW + 4), y, pipW, 5, 2.5);
    ctx.fill();
  }

  // Objective checklist strip.
  y += 22;
  const steps = floor.gate
    ? [['Key', run.hasKey], ['Gate', run.hasKey && run.gateOpened], ['Red Door', run.state !== 'play']]
    : [['Map Maze', mappedShare(run) > 0.3], ['Red Door', run.state !== 'play']];
  ctx.font = 'bold 12px system-ui, sans-serif';
  let gx = x + pad;
  const activeIdx = steps.findIndex((s) => !s[1]);
  steps.forEach(([label, done], i) => {
    const txt = `${done ? '✓' : '○'} ${label}`;
    ctx.fillStyle = done ? UI_COLORS.okGreen : i === activeIdx ? '#ffd284' : UI_COLORS.textDim;
    ctx.fillText(txt, gx, y);
    gx += ctx.measureText(txt).width + 6;
    if (i < steps.length - 1) {
      ctx.fillStyle = UI_COLORS.textDim;
      ctx.fillText('›', gx, y);
      gx += 11;
    }
  });
  if (run.shortcuts.length > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = UI_COLORS.brass;
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(`✂ ${run.shortcuts.length} cut${run.shortcuts.length > 1 ? 's' : ''}`, x + w - pad, y);
    ctx.textAlign = 'left';
  }

  // Big monospaced floor clock & total run clock.
  y += 42;
  ctx.fillStyle = UI_COLORS.text;
  ctx.font = 'bold 42px ui-monospace, Consolas, monospace';
  ctx.fillText(formatClock(run.time), x + pad, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = UI_COLORS.textDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('TOTAL RUN', x + w - pad, y - 21);
  ctx.fillStyle = UI_COLORS.text;
  ctx.font = 'bold 17px ui-monospace, Consolas, monospace';
  ctx.fillText(formatClock(run.runTime), x + w - pad, y - 1);
  ctx.textAlign = 'left';

  // Three compact telemetry stat cards.
  y += 12;
  const pct = Math.round(mappedShare(run) * 100);
  const cards = [
    ['MOVES', `${run.moves}`, `par ${floor.par}`, run.moves <= floor.par ? UI_COLORS.okGreen : run.moves > floor.par * 1.3 ? '#ff9878' : UI_COLORS.text],
    ['WRONG', `${run.wrong}`, `${run.smudged} smudge${run.smudged === 1 ? '' : 's'}`, run.wrong + run.smudged > 0 ? '#ff9878' : UI_COLORS.text],
    ['MAPPED', `${pct}%`, 'of chapter', UI_COLORS.compass],
  ];
  const cardW = (inner - 12) / 3;
  cards.forEach(([label, val, sub, color], i) => {
    const cx = x + pad + i * (cardW + 6);
    ctx.fillStyle = 'rgba(246, 236, 214, 0.065)';
    roundRectPath(ctx, cx, y, cardW, 58, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 236, 214, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = UI_COLORS.textDim;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(label, cx + 9, y + 15);
    ctx.fillStyle = color;
    ctx.font = 'bold 22px ui-monospace, Consolas, monospace';
    ctx.fillText(val, cx + 9, y + 39);
    ctx.fillStyle = UI_COLORS.textDim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(sub, cx + 9, y + 52);
  });

  // Candle oil gauge with flickering low-oil and draft warning readout.
  y += 74;
  ctx.fillStyle = run.draftTension >= 0.45 ? '#9ac5ff' : UI_COLORS.textDim;
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  const oilLabel = run.draftTension >= 0.45
    ? `CANDLE OIL · COLD DRAFT! (${currentLightRadius(run).toFixed(1)} tiles)`
    : `CANDLE OIL · reach ${currentLightRadius(run).toFixed(1)} tiles`;
  ctx.fillText(oilLabel, x + pad, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = UI_COLORS.text;
  ctx.fillText(`${Math.round(run.oil)}%`, x + w - pad, y);
  ctx.textAlign = 'left';

  y += 7;
  ctx.fillStyle = 'rgba(246, 236, 214, 0.11)';
  roundRectPath(ctx, x + pad, y, inner, 11, 5.5);
  ctx.fill();
  const oilRatio = Math.max(0, Math.min(1, run.oil / 100));
  const oilGrad = ctx.createLinearGradient(x + pad, 0, x + pad + inner, 0);
  oilGrad.addColorStop(0, '#ff6a33');
  oilGrad.addColorStop(1, '#ffd45e');
  ctx.fillStyle = oilRatio < 0.25 ? (Math.sin(now * 9) > 0 ? UI_COLORS.exit : '#992818') : oilGrad;
  roundRectPath(ctx, x + pad, y, Math.max(11, inner * oilRatio), 11, 5.5);
  ctx.fill();

  // Three route-changing tools clickable belt: Paper Shears, Ariadne Compass, Wax Flare.
  y += 22;
  const tools = [
    { name: 'shears', label: 'Shears', key: 'E', count: run.shears, color: UI_COLORS.brass, active: run.shearsArmed },
    { name: 'compass', label: 'Compass', key: 'Q', count: run.compasses, color: UI_COLORS.compass, active: run.compassTime > 0 },
    { name: 'flare', label: 'Wax Flare', key: 'F', count: run.flareCharges, color: UI_COLORS.flareGlow, active: run.flares.length > 0 },
  ];
  const toolW = (inner - 12) / 3;
  tools.forEach((tool, i) => {
    const bx = x + pad + i * (toolW + 6);
    const bh = 50;
    ctx.fillStyle = tool.active ? 'rgba(243, 193, 75, 0.16)' : 'rgba(246, 236, 214, 0.065)';
    roundRectPath(ctx, bx, y, toolW, bh, 8);
    ctx.fill();
    ctx.strokeStyle = tool.count > 0 || tool.active ? tool.color : 'rgba(246, 236, 214, 0.14)';
    ctx.lineWidth = tool.active ? 2.2 : 1.2;
    ctx.stroke();

    ctx.fillStyle = tool.count > 0 || tool.active ? tool.color : UI_COLORS.textDim;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(tool.label, bx + 8, y + 18);
    ctx.fillStyle = UI_COLORS.text;
    ctx.font = 'bold 19px ui-monospace, Consolas, monospace';
    ctx.fillText(`×${tool.count}`, bx + 8, y + 41);
    ctx.fillStyle = UI_COLORS.textDim;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`[${tool.key}]`, bx + toolW - 7, y + 41);
    ctx.textAlign = 'left';
    buttons.push({ name: tool.name, x: bx, y, w: toolW, h: bh });
  });

  // Oversized edge-to-edge Parchment Minimap filling the lower half of the HUD.
  y += 60;
  const footerH = 42;
  const mapRect = { x: x + pad, y, w: inner, h: Math.max(150, rect.y + rect.h - y - footerH) };
  renderParchmentMinimap(ctx, run, mapRect, now, { showHeader: true });

  ctx.fillStyle = UI_COLORS.textDim;
  ctx.font = '11.5px system-ui, sans-serif';
  ctx.fillText('WASD/Arrows move · Click mapped tile to walk', x + pad, rect.y + rect.h - 24);
  ctx.fillText('E shears · Q compass · F wax flare · M atlas · R retry', x + pad, rect.y + rect.h - 9);
  return buttons;
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
