// Draws the maze view: textured paper corridors with hand-drawn doodles, raised ink walls, paper
// folds and their brass levers, the exit door and key gate, pickups, Quill's ink trail and chalked
// dead ends, the compass route, ink smudges, soft fog over the unmapped dark, the candle's glow,
// the exit beacon (marked even through fog) and an edge marker pointing to it when off screen.
import { EDGE, FOLD_OPEN, FOLD_SHUT, GATE, WALL, tileAt, tileIndex } from './maze-generator.js';
import { lightRadius } from './run-state.js';
import { drawParticles } from './particles.js';
import { drawSmudges } from './ink-smudges.js';
import { drawDoodle, drawStartStamp } from './floor-doodles.js';
import { inkPattern, paperPattern } from './paper-texture.js';
import { BRASS, CHALK, COMPASS, EXIT, EXIT_GLOW, NIGHT, PAPER_LINE, wallColours } from './palette.js';

export const TILE = 44;
const LIFT = 13; // how far wall tops stand above the paper
const FOLD_TOP = '#e3a447';
const FOLD_FRONT = '#a8661f';

let fogCanvas = null;

const ease = (t) => 1 - (1 - t) * (1 - t);
const solid = (t) => t === WALL || t === EDGE || t === FOLD_SHUT;

/** Quill's drawn position in tiles (between steps while moving). */
export function playerPosition(run) {
  const p = run.player;
  const k = ease(p.t);
  return { x: p.fromX + (p.x - p.fromX) * k, y: p.fromY + (p.y - p.fromY) * k };
}

/** Where the view's top-left sits in maze pixels. */
export function cameraFor(run, view) {
  const { maze } = run.floor;
  const pos = playerPosition(run);
  const fit = (span, size, centre) => (span <= size ? (span - size) / 2 : Math.min(span - size, Math.max(0, centre - size / 2)));
  return { x: fit(maze.w * TILE, view.w, (pos.x + 0.5) * TILE), y: fit(maze.h * TILE + LIFT, view.h, (pos.y + 0.5) * TILE) - LIFT };
}

export function drawMazeView(ctx, run, view, now) {
  const { maze } = run.floor;
  const cam = cameraFor(run, view);
  const shake = run.shake > 0 ? run.shake * 10 : 0;
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x, view.y, view.w, view.h);
  ctx.clip();
  ctx.fillStyle = NIGHT;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  ctx.translate(Math.round(view.x - cam.x + sx), Math.round(view.y - cam.y + sy));

  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const x1 = Math.min(maze.w - 1, Math.ceil((cam.x + view.w) / TILE) + 1);
  const y1 = Math.min(maze.h - 1, Math.ceil((cam.y + view.h) / TILE) + 2);

  drawPaper(ctx, run, x0, y0, x1, y1, now);
  drawWalls(ctx, run, x0, y0, x1, y1);
  drawCompassRoute(ctx, run, now);
  drawWalkRoute(ctx, run);
  drawSmudges(ctx, run, TILE, now);
  drawQuill(ctx, run, now);
  drawFog(ctx, run);
  drawCandle(ctx, run, now);
  drawExitBeacon(ctx, run, now);
  drawParticles(ctx, TILE);
  ctx.restore();

  if (run.stun > 0) {
    ctx.fillStyle = `rgba(18, 12, 46, ${Math.min(0.55, run.stun * 0.7)})`;
    ctx.fillRect(view.x, view.y, view.w, view.h);
  }
  drawExitPointer(ctx, run, view, cam, now);
}

function drawPaper(ctx, run, x0, y0, x1, y1, now) {
  const { maze, deadEnds, items, exit, start, levers } = run.floor;
  const paper = paperPattern(ctx);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const t = tileAt(maze, x, y);
      if (t === WALL || t === EDGE) continue;
      const at = tileIndex(maze, x, y);
      if (!run.seen[at]) continue;
      const px = x * TILE;
      const py = y * TILE;
      ctx.fillStyle = paper;
      ctx.fillRect(px, py, TILE, TILE);
      if ((x + y) % 2) {
        ctx.fillStyle = 'rgba(120, 90, 40, 0.04)';
        ctx.fillRect(px, py, TILE, TILE);
      }
      ctx.strokeStyle = PAPER_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      if (solid(tileAt(maze, x, y - 1))) {
        const shade = ctx.createLinearGradient(0, py, 0, py + 12);
        shade.addColorStop(0, 'rgba(40, 28, 14, 0.32)');
        shade.addColorStop(1, 'rgba(40, 28, 14, 0)');
        ctx.fillStyle = shade;
        ctx.fillRect(px, py, TILE, 12);
      }
      if (t === FOLD_OPEN) drawFlatFold(ctx, px, py);
      drawDoodle(ctx, x, y, px, py, TILE, run.floorIndex);
      if (x === start[0] && y === start[1]) drawStartStamp(ctx, px, py, TILE);
      if (run.trail[at]) drawFootprints(ctx, px, py, run.trail[at]);
      if (deadEnds[at]) drawDeadEndMark(ctx, px, py, run.chalk.has(at));
      const item = items.get(at);
      if (item) drawItem(ctx, item, px, py, now);
      if (levers.some(([lx, ly]) => lx === x && ly === y)) drawLever(ctx, px, py, run.folded, now);
      if (t === GATE) drawGate(ctx, px, py, run.hasKey, now);
      if (x === exit[0] && y === exit[1]) drawExitDoor(ctx, px, py, now);
    }
  }
}

function drawFootprints(ctx, px, py, count) {
  ctx.fillStyle = count > 1 ? 'rgba(40, 70, 170, 0.32)' : 'rgba(40, 70, 170, 0.2)';
  ctx.beginPath();
  ctx.ellipse(px + TILE * 0.4, py + TILE * 0.58, 2.6, 3.4, 0, 0, Math.PI * 2);
  ctx.ellipse(px + TILE * 0.6, py + TILE * 0.44, 2.6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A seen dead end is pencilled with a faint cross; one Quill walked into is chalked bold. */
function drawDeadEndMark(ctx, px, py, walked) {
  const c = TILE / 2;
  const r = walked ? 10 : 7;
  ctx.strokeStyle = walked ? '#c23a2b' : 'rgba(150, 70, 50, 0.5)';
  ctx.lineWidth = walked ? 4.5 : 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px + c - r, py + c - r);
  ctx.lineTo(px + c + r, py + c + r);
  ctx.moveTo(px + c + r, py + c - r);
  ctx.lineTo(px + c - r, py + c + r);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

/** A fold lying flat: the crease and its outline show it can stand up again. */
function drawFlatFold(ctx, px, py) {
  ctx.fillStyle = 'rgba(227, 164, 71, 0.22)';
  ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
  ctx.strokeStyle = 'rgba(168, 102, 31, 0.8)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 4);
  ctx.lineTo(px + TILE - 4, py + TILE - 4);
  ctx.stroke();
}

function drawLever(ctx, px, py, folded, now) {
  const cx = px + TILE / 2;
  const cy = py + TILE * 0.62;
  ctx.fillStyle = 'rgba(40, 26, 10, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5520';
  ctx.fillRect(cx - 12, cy - 2, 24, 8);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const a = folded ? 0.6 : -0.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(a) * 16, cy - Math.cos(a) * 16);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#ff7a3d';
  ctx.beginPath();
  ctx.arc(cx + Math.sin(a) * 16, cy - Math.cos(a) * 16, 4.5 + Math.sin(now * 5) * 0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawItem(ctx, item, px, py, now) {
  const bob = Math.sin(now * 3 + px) * 2;
  const cx = px + TILE / 2;
  const cy = py + TILE / 2 + bob;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 6;
  ctx.translate(cx, cy);
  ctx.scale(1.2, 1.2);
  if (item === 'key') {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, 'rgba(242, 193, 78, 0.55)');
    glow.addColorStop(1, 'rgba(242, 193, 78, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-22, -22, 44, 44);
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-6, 0, 6, 0, Math.PI * 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(12, 0);
    ctx.moveTo(8, 0);
    ctx.lineTo(8, 6);
    ctx.moveTo(12, 0);
    ctx.lineTo(12, 5);
    ctx.stroke();
  } else if (item === 'ink') {
    ctx.fillStyle = '#1d3a8a';
    ctx.fillRect(-8, -4, 16, 13);
    ctx.fillStyle = '#5b86ff';
    ctx.fillRect(-5, -9, 10, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(-6, -2, 3, 8);
  } else if (item === 'pick') {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(6, -6);
    ctx.stroke();
    ctx.strokeStyle = '#c7d0dc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(6, -6, 9, Math.PI * 0.7, Math.PI * 1.85);
    ctx.stroke();
  } else if (item === 'compass') {
    ctx.fillStyle = '#20384a';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COMPASS;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COMPASS;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(3, 0);
    ctx.lineTo(-3, 0);
    ctx.fill();
  }
  ctx.restore();
}

function drawGate(ctx, px, py, unlocked, now) {
  ctx.fillStyle = 'rgba(40, 26, 10, 0.35)';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3.5;
  for (let i = 1; i <= 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(px + (TILE * i) / 5, py + 3);
    ctx.lineTo(px + (TILE * i) / 5, py + TILE - 3);
    ctx.stroke();
  }
  ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
  ctx.fillStyle = unlocked ? '#7dff9a' : BRASS;
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(now * 4);
  ctx.beginPath();
  ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawExitDoor(ctx, px, py, now) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  // Light rays turning slowly behind the door.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(now * 0.4);
  ctx.fillStyle = 'rgba(255, 170, 90, 0.22)';
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(TILE * 1.5, -7);
    ctx.lineTo(TILE * 1.5, 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE * 1.4);
  glow.addColorStop(0, EXIT_GLOW);
  glow.addColorStop(1, 'rgba(255, 90, 54, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - TILE, py - TILE, TILE * 3, TILE * 3);
  ctx.fillStyle = EXIT;
  ctx.beginPath();
  ctx.moveTo(px + 6, py + TILE - 3);
  ctx.lineTo(px + 6, py + 16);
  ctx.arc(cx, py + 16, TILE / 2 - 6, Math.PI, 0);
  ctx.lineTo(px + TILE - 6, py + TILE - 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe2b0';
  ctx.beginPath();
  ctx.moveTo(px + 12, py + TILE - 3);
  ctx.lineTo(px + 12, py + 17);
  ctx.arc(cx, py + 17, TILE / 2 - 12, Math.PI, 0);
  ctx.lineTo(px + TILE - 12, py + TILE - 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  drawStar(ctx, cx, py + 5, 5, 2.2);
}

export function drawStar(ctx, cx, cy, r, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? inner : r;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawWalls(ctx, run, x0, y0, x1, y1) {
  const { maze } = run.floor;
  const [top, front, edge] = wallColours(run.floorIndex);
  const ink = inkPattern(ctx, top);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const t = tileAt(maze, x, y);
      if (!solid(t)) continue;
      if (!run.seen[tileIndex(maze, x, y)]) continue;
      const px = x * TILE;
      const py = y * TILE;
      const fold = t === FOLD_SHUT;
      if (!solid(tileAt(maze, x, y + 1))) {
        ctx.fillStyle = fold ? FOLD_FRONT : front;
        ctx.fillRect(px, py + TILE - LIFT, TILE, LIFT);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.lineWidth = 1;
        for (let i = 4; i < TILE; i += 6) {
          ctx.beginPath();
          ctx.moveTo(px + i, py + TILE - LIFT + 2);
          ctx.lineTo(px + i - 4, py + TILE - 1);
          ctx.stroke();
        }
      }
      ctx.fillStyle = fold ? FOLD_TOP : t === EDGE ? front : ink;
      ctx.fillRect(px, py - LIFT, TILE, TILE);
      if (fold) {
        ctx.fillStyle = 'rgba(255, 240, 200, 0.35)';
        ctx.beginPath();
        ctx.moveTo(px, py - LIFT);
        ctx.lineTo(px + TILE, py - LIFT);
        ctx.lineTo(px, py - LIFT + TILE);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = FOLD_FRONT;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + TILE, py - LIFT);
        ctx.lineTo(px, py - LIFT + TILE);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = edge;
      if (!solid(tileAt(maze, x, y - 1))) ctx.fillRect(px, py - LIFT, TILE, 3);
      if (!solid(tileAt(maze, x - 1, y))) ctx.fillRect(px, py - LIFT, 2, TILE);
      if (!solid(tileAt(maze, x + 1, y))) ctx.fillRect(px + TILE - 2, py - LIFT, 2, TILE);
    }
  }
}

function drawCompassRoute(ctx, run, now) {
  if (run.compassTime <= 0 || run.compassRoute.length === 0) return;
  const fade = Math.min(1, run.compassTime / 1.5);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = COMPASS;
  ctx.shadowColor = COMPASS;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.setLineDash([10, 9]);
  ctx.lineDashOffset = -now * 30;
  ctx.beginPath();
  ctx.moveTo((run.player.x + 0.5) * TILE, (run.player.y + 0.5) * TILE);
  for (const [x, y] of run.compassRoute) ctx.lineTo((x + 0.5) * TILE, (y + 0.5) * TILE);
  ctx.stroke();
  ctx.setLineDash([]);
  const last = run.compassRoute[run.compassRoute.length - 1];
  ctx.fillStyle = COMPASS;
  ctx.beginPath();
  ctx.arc((last[0] + 0.5) * TILE, (last[1] + 0.5) * TILE, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWalkRoute(ctx, run) {
  ctx.fillStyle = 'rgba(61, 139, 255, 0.55)';
  for (const [x, y] of run.walkRoute) {
    ctx.beginPath();
    ctx.arc((x + 0.5) * TILE, (y + 0.5) * TILE, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Quill: a round ink-blot cartographer with a red quill feather, a satchel map and a candle. */
function drawQuill(ctx, run, now) {
  const pos = playerPosition(run);
  const p = run.player;
  const moving = p.t < 1;
  const hop = moving ? Math.sin(p.t * Math.PI) * 6 : Math.sin(now * 2.4) * 1.4;
  const squash = 1 + p.bump * 0.18;
  const cx = (pos.x + 0.5) * TILE + p.facing[0] * p.bump * 4;
  const cy = (pos.y + 0.5) * TILE - hop + p.facing[1] * p.bump * 4;
  ctx.fillStyle = 'rgba(20, 15, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse((pos.x + 0.5) * TILE, (pos.y + 0.5) * TILE + 16, 15, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.3 * squash, 1.3 / squash);
  if (run.stun > 0) ctx.rotate(Math.sin(now * 30) * 0.12);
  // feather
  ctx.fillStyle = '#e8483a';
  ctx.beginPath();
  ctx.moveTo(2, -12);
  ctx.quadraticCurveTo(16, -30, 10, -34);
  ctx.quadraticCurveTo(4, -22, -2, -12);
  ctx.fill();
  ctx.strokeStyle = '#7a1d16';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.quadraticCurveTo(8, -24, 10, -33);
  ctx.stroke();
  // satchel with a rolled map
  ctx.fillStyle = '#c98a3c';
  ctx.fillRect(-15, 2, 9, 8);
  ctx.fillStyle = '#f3e6c6';
  ctx.fillRect(-17, -1, 4, 12);
  // body
  ctx.fillStyle = '#1a2350';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d3c86';
  ctx.beginPath();
  ctx.arc(-3, -4, 8, 0, Math.PI * 2);
  ctx.fill();
  const fx = p.facing[0] * 4;
  const fy = p.facing[1] * 3;
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.arc(fx - 4, fy - 1, 3.8, 0, Math.PI * 2);
  ctx.arc(fx + 4, fy - 1, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a0d1a';
  ctx.beginPath();
  ctx.arc(fx - 4 + p.facing[0], fy - 1 + p.facing[1], 1.9, 0, Math.PI * 2);
  ctx.arc(fx + 4 + p.facing[0], fy - 1 + p.facing[1], 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 120, 120, 0.45)';
  ctx.beginPath();
  ctx.arc(fx - 8, fy + 4, 2.2, 0, Math.PI * 2);
  ctx.arc(fx + 8, fy + 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // candle held to the side
  ctx.fillStyle = '#f6eedd';
  ctx.fillRect(10, -2, 5, 9);
  const flick = 1 + Math.sin(now * 17) * 0.15;
  ctx.fillStyle = '#ffcf5a';
  ctx.beginPath();
  ctx.ellipse(12.5, -6, 2.6 * flick, 4.4 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (run.pickArmed) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.strokeRect((pos.x - 1) * TILE + 2, (pos.y - 1) * TILE + 2, TILE * 3 - 4, TILE * 3 - 4);
    ctx.setLineDash([]);
  }
}

/** Fog: one pixel per tile, scaled up smoothly so the unmapped dark has soft edges. */
function drawFog(ctx, run) {
  const { maze } = run.floor;
  if (!fogCanvas || fogCanvas.width !== maze.w || fogCanvas.height !== maze.h) {
    fogCanvas = document.createElement('canvas');
    fogCanvas.width = maze.w;
    fogCanvas.height = maze.h;
  }
  const fctx = fogCanvas.getContext('2d');
  const img = fctx.createImageData(maze.w, maze.h);
  for (let i = 0; i < maze.tiles.length; i += 1) {
    const lit = run.lit.has(i);
    const remembered = run.seen[i] && !lit;
    img.data[i * 4] = remembered ? 20 : 10;
    img.data[i * 4 + 1] = remembered ? 28 : 13;
    img.data[i * 4 + 2] = remembered ? 70 : 26;
    img.data[i * 4 + 3] = lit ? 0 : remembered ? 60 : 255;
  }
  fctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fogCanvas, 0, 0, maze.w * TILE, maze.h * TILE);
  // Wall tops overhang their row by LIFT: cover the dark above the top border too.
  ctx.fillStyle = NIGHT;
  ctx.fillRect(-TILE * 40, -TILE * 40, maze.w * TILE + TILE * 80, TILE * 40 - LIFT);
}

function drawCandle(ctx, run, now) {
  const pos = playerPosition(run);
  const cx = (pos.x + 0.5) * TILE;
  const cy = (pos.y + 0.5) * TILE;
  const r = lightRadius(run) * TILE * (1 + Math.sin(now * 9) * 0.015);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  warm.addColorStop(0, 'rgba(255, 190, 90, 0.26)');
  warm.addColorStop(0.55, 'rgba(255, 150, 60, 0.09)');
  warm.addColorStop(1, 'rgba(255, 140, 50, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  const dim = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.1);
  dim.addColorStop(0, 'rgba(10, 13, 26, 0)');
  dim.addColorStop(1, 'rgba(10, 13, 26, 0.28)');
  ctx.fillStyle = dim;
  ctx.fillRect(cx - r * 3, cy - r * 3, r * 6, r * 6);
}

/** The way out is marked: a vermilion beacon over the exit shows even through the unmapped dark. */
function drawExitBeacon(ctx, run, now) {
  const [ex, ey] = run.floor.exit;
  const cx = (ex + 0.5) * TILE;
  const cy = (ey + 0.5) * TILE;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, TILE * 2.4);
  glow.addColorStop(0, `rgba(255, 100, 60, ${0.4 + pulse * 0.15})`);
  glow.addColorStop(1, 'rgba(255, 90, 54, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - TILE * 2.4, cy - TILE * 2.4, TILE * 4.8, TILE * 4.8);
  ctx.restore();
  ctx.strokeStyle = EXIT;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(cx, cy, TILE * (0.78 + pulse * 0.12), 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (!run.seen[tileIndex(run.floor.maze, ex, ey)]) {
    ctx.fillStyle = EXIT;
    drawStar(ctx, cx, cy, 12, 5);
  }
}

/** When the exit is off screen, a vermilion marker on the view's edge points to it. */
function drawExitPointer(ctx, run, view, cam, now) {
  const [ex, ey] = run.floor.exit;
  const tx = view.x + (ex + 0.5) * TILE - cam.x;
  const ty = view.y + (ey + 0.5) * TILE - cam.y;
  const m = 34;
  if (tx > view.x + m && tx < view.x + view.w - m && ty > view.y + m && ty < view.y + view.h - m) return;
  const cx = view.x + view.w / 2;
  const cy = view.y + view.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  const k = Math.min((view.w / 2 - m) / Math.abs(dx || 1e-6), (view.h / 2 - m) / Math.abs(dy || 1e-6));
  const px = cx + dx * k;
  const py = cy + dy * k;
  const a = Math.atan2(dy, dx);
  const pulse = 1 + Math.sin(now * 4) * 0.08;
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = 'rgba(10, 13, 26, 0.75)';
  ctx.beginPath();
  ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = EXIT;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.rotate(a);
  ctx.fillStyle = EXIT;
  ctx.beginPath();
  ctx.moveTo(33, 0);
  ctx.lineTo(24, -8);
  ctx.lineTo(24, 8);
  ctx.closePath();
  ctx.fill();
  ctx.rotate(-a);
  ctx.fillStyle = CHALK;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', 0, 4);
  ctx.restore();
}
