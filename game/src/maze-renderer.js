// Papercraft world renderer: extruded stacked-page walls with gilded bevels and cast shadows,
// pleated origami folds, sheared torn-paper shortcuts, continuous calligraphy trail, cold-draft
// cul-de-sac cues, wax flares, ornate vermilion exit archway, and Quill with fluttering plume.
import { EDGE, FOLD_OPEN, FOLD_SHUT, GATE, SHEARED, WALL, tileAt, tileIndex } from './maze-generator.js';
import { currentLightRadius } from './run-state.js';
import { FLARE_WARD_RADIUS, canShearWall } from './route-tools.js';
import { drawWorldParticles } from './particles.js';
import { drawInkSmudges } from './ink-smudges.js';
import { drawCandleAtmosphere, drawExitBeaconAndPointer } from './candle-lighting.js';
import { blueprintFogPattern, drawCartographerDoodle, drawCompassStartStamp, inkWashPattern, vellumPattern } from './paper-texture.js';
import { UI_COLORS, chapterThemeFor } from './palette.js';

export function renderPaperfoldWorld(ctx, run, view, now) {
  const { maze } = run.floor;
  const theme = chapterThemeFor(run.floorIndex);
  const cam = cameraFor(run, view);
  const shake = run.shake > 0 ? run.shake * 9 : 0;
  const sx = shake ? (Math.sin(now * 97) * shake) : 0;
  const sy = shake ? (Math.cos(now * 83) * shake) : 0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x, view.y, view.w, view.h);
  ctx.clip();
  ctx.fillStyle = blueprintFogPattern(ctx, theme);
  ctx.fillRect(view.x, view.y, view.w, view.h);

  ctx.translate(Math.round(view.x - cam.x + sx), Math.round(view.y - cam.y + sy));

  const bounds = {
    x0: Math.max(0, Math.floor(cam.x / TILE) - 1),
    y0: Math.max(0, Math.floor(cam.y / TILE) - 1),
    x1: Math.min(maze.w - 1, Math.ceil((cam.x + view.w) / TILE) + 1),
    y1: Math.min(maze.h - 1, Math.ceil((cam.y + view.h) / TILE) + 2),
  };

  drawVellumFloors(ctx, run, bounds, theme, now);
  drawCalligraphyTrail(ctx, run);
  drawHoverAndWalkGuides(ctx, run, now);
  drawOrigamiWalls(ctx, run, bounds, theme, now);
  drawCompassThread(ctx, run, now);
  drawWaxFlares(ctx, run, now);
  drawInkSmudges(ctx, run, TILE, now);
  drawQuillSprite(ctx, run, now);
  drawCandleAtmosphere(ctx, run, playerPosition(run), TILE, currentLightRadius(run), now);
  drawWorldParticles(ctx, TILE);
  ctx.restore();

  if (run.draftFlash > 0) {
    const grad = ctx.createRadialGradient(
      view.x + view.w / 2, view.y + view.h / 2, view.h * 0.28,
      view.x + view.w / 2, view.y + view.h / 2, view.w * 0.65,
    );
    grad.addColorStop(0, 'rgba(91, 141, 255, 0)');
    grad.addColorStop(1, `rgba(42, 74, 168, ${run.draftFlash * 0.45})`);
    ctx.fillStyle = grad;
    ctx.fillRect(view.x, view.y, view.w, view.h);
  }
  if (run.stun > 0) {
    ctx.fillStyle = `rgba(18, 10, 42, ${Math.min(0.5, run.stun * 0.62)})`;
    ctx.fillRect(view.x, view.y, view.w, view.h);
  }
  drawExitBeaconAndPointer(ctx, run, view, cam, TILE, now, drawStarShape);
}

export function playerPosition(run) {
  const p = run.player;
  const k = 1 - (1 - p.t) * (1 - p.t);
  return { x: p.fromX + (p.x - p.fromX) * k, y: p.fromY + (p.y - p.fromY) * k };
}

export function cameraFor(run, view) {
  const { maze } = run.floor;
  const pos = playerPosition(run);
  const clamp = (span, size, center) => (
    span <= size ? (span - size) / 2 : Math.min(span - size, Math.max(0, center - size / 2))
  );
  return {
    x: clamp(maze.w * TILE, view.w, (pos.x + 0.5) * TILE),
    y: clamp(maze.h * TILE + WALL_LIFT, view.h, (pos.y + 0.5) * TILE) - WALL_LIFT,
  };
}

export function drawOrigamiWalls(ctx, run, bounds, theme, now) {
  const { maze } = run.floor;
  const inkPat = inkWashPattern(ctx, theme.wallTop);
  const foldWave = run.foldPulse > 0 ? Math.sin(run.foldPulse * Math.PI) : 0;

  for (let y = bounds.y0; y <= bounds.y1; y += 1) {
    for (let x = bounds.x0; x <= bounds.x1; x += 1) {
      const t = tileAt(maze, x, y);
      if (!isSolidWall(t)) continue;
      if (!run.seen[tileIndex(maze, x, y)]) continue;
      const px = x * TILE;
      const py = y * TILE;
      const isFold = t === FOLD_SHUT;
      const lift = isFold ? Math.round(WALL_LIFT * (1 - foldWave * 0.45)) : WALL_LIFT;

      // Extruded stacked book-page front wall face.
      if (!isSolidWall(tileAt(maze, x, y + 1))) {
        ctx.fillStyle = isFold ? UI_COLORS.foldFront : theme.wallFront;
        ctx.fillRect(px, py + TILE - lift, TILE, lift);
        // Fine horizontal page-stack lines on the vertical face.
        ctx.strokeStyle = isFold ? 'rgba(255, 232, 180, 0.28)' : 'rgba(255, 240, 210, 0.14)';
        ctx.lineWidth = 1;
        for (let r = 3; r < lift - 1; r += 3.5) {
          ctx.beginPath();
          ctx.moveTo(px + 1, py + TILE - lift + r);
          ctx.lineTo(px + TILE - 1, py + TILE - lift + r);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(px, py + TILE - 2, TILE, 2);
      }

      // Wall crown top face.
      ctx.fillStyle = isFold ? UI_COLORS.foldTop : t === EDGE ? theme.wallFront : inkPat;
      ctx.fillRect(px, py - lift, TILE, TILE);

      if (isFold) {
        // Pleated origami triangle highlight & brass crease rivet.
        ctx.fillStyle = UI_COLORS.foldLight;
        ctx.beginPath();
        ctx.moveTo(px + 1, py - lift + 1);
        ctx.lineTo(px + TILE - 1, py - lift + 1);
        ctx.lineTo(px + 1, py - lift + TILE - 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = UI_COLORS.foldFront;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + TILE - 1, py - lift + 1);
        ctx.lineTo(px + 1, py - lift + TILE - 1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 248, 224, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 2, py - lift + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = UI_COLORS.brassDark;
        ctx.beginPath();
        ctx.arc(px + TILE / 2, py - lift + TILE / 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      // Architectural top bevel highlight & recessed gilt trim along exposed edges.
      const nOpen = !isSolidWall(tileAt(maze, x, y - 1));
      const sOpen = !isSolidWall(tileAt(maze, x, y + 1));
      const wOpen = !isSolidWall(tileAt(maze, x - 1, y));
      const eOpen = !isSolidWall(tileAt(maze, x + 1, y));

      ctx.fillStyle = theme.wallEdge;
      if (nOpen) ctx.fillRect(px, py - lift, TILE, 3);
      if (wOpen) ctx.fillRect(px, py - lift, 2.5, TILE);
      if (eOpen) ctx.fillRect(px + TILE - 2.5, py - lift, 2.5, TILE);
      if (sOpen) ctx.fillRect(px, py - lift + TILE - 2, TILE, 2);

      // Subtle gilded book-binding hairline inset on exposed edges for crisp silhouette reading.
      ctx.fillStyle = theme.wallTrim;
      ctx.globalAlpha = 0.34;
      if (nOpen) ctx.fillRect(px + 3, py - lift + 5, TILE - 6, 1.2);
      if (sOpen) ctx.fillRect(px + 3, py - lift + TILE - 6, TILE - 6, 1.2);
      if (wOpen) ctx.fillRect(px + 5, py - lift + 3, 1.2, TILE - 6);
      if (eOpen) ctx.fillRect(px + TILE - 6, py - lift + 3, 1.2, TILE - 6);
      ctx.globalAlpha = 1;

      // Live Paper Shears target highlight if armed or hovered.
      const hoveredCut = run.hoverTile && run.hoverTile[0] === x && run.hoverTile[1] === y && canShearWall(run, x, y);
      const armedCut = run.shearsArmed && canShearWall(run, x, y);
      if (hoveredCut || armedCut) {
        const pulse = 0.55 + 0.45 * Math.sin(now * 8);
        ctx.strokeStyle = `rgba(245, 190, 79, ${pulse})`;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(px + 3, py - lift + 3, TILE - 6, TILE - 6);
        ctx.setLineDash([]);
      }
    }
  }
}

export function drawQuillSprite(ctx, run, now) {
  const pos = playerPosition(run);
  const p = run.player;
  const moving = p.t < 1;
  const hop = moving ? Math.sin(p.t * Math.PI) * 5.5 : Math.sin(now * 2.6) * 1.4;
  const squash = 1 + p.bump * 0.16;
  const cx = (pos.x + 0.5) * TILE + p.facing[0] * p.bump * 4;
  const cy = (pos.y + 0.5) * TILE - hop + p.facing[1] * p.bump * 4;

  // Ground contact shadow.
  ctx.fillStyle = 'rgba(18, 12, 8, 0.34)';
  ctx.beginPath();
  ctx.ellipse((pos.x + 0.5) * TILE, (pos.y + 0.5) * TILE + 15, 14.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.26 * squash, 1.26 / squash);
  if (run.stun > 0) ctx.rotate(Math.sin(now * 32) * 0.14);

  // Flowing vermilion-and-gold calligraphy quill plume.
  const sway = Math.sin(now * 4.2) * 1.6 - p.facing[0] * 2.4;
  ctx.fillStyle = '#e84534';
  ctx.beginPath();
  ctx.moveTo(1, -11);
  ctx.quadraticCurveTo(15 + sway, -28, 9 + sway, -34);
  ctx.quadraticCurveTo(2 + sway * 0.4, -22, -3, -11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6c95e';
  ctx.beginPath();
  ctx.moveTo(5 + sway * 0.5, -24);
  ctx.quadraticCurveTo(11 + sway, -29, 9 + sway, -34);
  ctx.quadraticCurveTo(5 + sway * 0.6, -29, 3 + sway * 0.4, -23);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#751b14';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.quadraticCurveTo(7 + sway * 0.5, -23, 9 + sway, -33);
  ctx.stroke();

  // Leather satchel with rolled parchment map.
  ctx.fillStyle = '#b97b32';
  ctx.fillRect(-15, 1, 9, 8);
  ctx.fillStyle = '#f6ead0';
  ctx.fillRect(-17, -2, 4.5, 12.5);
  ctx.strokeStyle = '#8b5a22';
  ctx.lineWidth = 1;
  ctx.strokeRect(-17, -2, 4.5, 12.5);

  // Round Prussian-ink body with glossy specular highlight.
  ctx.fillStyle = '#18214d';
  ctx.beginPath();
  ctx.arc(0, 0, 12.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a4fa8';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#2d4092';
  ctx.beginPath();
  ctx.arc(-3, -4, 7.6, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes tracking facing direction.
  const fx = p.facing[0] * 3.8;
  const fy = p.facing[1] * 2.8;
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath();
  ctx.arc(fx - 3.8, fy - 1, 3.7, 0, Math.PI * 2);
  ctx.arc(fx + 3.8, fy - 1, 3.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a0d1c';
  ctx.beginPath();
  ctx.arc(fx - 3.8 + p.facing[0], fy - 1 + p.facing[1], 1.85, 0, Math.PI * 2);
  ctx.arc(fx + 3.8 + p.facing[0], fy - 1 + p.facing[1], 1.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 130, 118, 0.45)';
  ctx.beginPath();
  ctx.arc(fx - 7.5, fy + 3.8, 2.1, 0, Math.PI * 2);
  ctx.arc(fx + 7.5, fy + 3.8, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Brass pocket candle whose flame leans away from cold dead-end drafts.
  const draftLean = (run.draftTension ?? 0) * 4.2 * (p.facing[0] ? -p.facing[0] : -1);
  ctx.fillStyle = '#d9a43c';
  ctx.fillRect(9.2, 5, 7.2, 2.4);
  ctx.fillStyle = '#f8f0df';
  ctx.fillRect(10.4, -2, 4.8, 7.5);
  const flick = 1 + Math.sin(now * 19) * 0.16;
  ctx.fillStyle = run.draftTension > 0.45 ? '#9ac5ff' : '#ffcf58';
  ctx.beginPath();
  ctx.ellipse(12.8 + draftLean * 0.35, -6, 2.8 * flick, 4.7 * flick, draftLean * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff9df';
  ctx.beginPath();
  ctx.ellipse(12.8 + draftLean * 0.2, -5.2, 1.3 * flick, 2.2 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawStarShape(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? innerR : outerR;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function isSolidWall(t) {
  return t === WALL || t === EDGE || t === FOLD_SHUT;
}

function drawVellumFloors(ctx, run, bounds, theme, now) {
  const { maze, deadEnds, items, exit, start, levers, culDeSacDepth } = run.floor;
  const paperPat = vellumPattern(ctx, theme);

  for (let y = bounds.y0; y <= bounds.y1; y += 1) {
    for (let x = bounds.x0; x <= bounds.x1; x += 1) {
      const t = tileAt(maze, x, y);
      if (t === WALL || t === EDGE) continue;
      const at = tileIndex(maze, x, y);
      if (!run.seen[at]) continue;
      const px = x * TILE;
      const py = y * TILE;

      ctx.fillStyle = paperPat;
      ctx.fillRect(px, py, TILE, TILE);
      if ((x + y) % 2) {
        ctx.fillStyle = 'rgba(128, 94, 44, 0.045)';
        ctx.fillRect(px, py, TILE, TILE);
      }
      ctx.strokeStyle = theme.paperGrid;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

      // Soft directional wall shadows cast south and east onto the paper floor.
      if (isSolidWall(tileAt(maze, x, y - 1))) {
        const s = ctx.createLinearGradient(0, py, 0, py + 13);
        s.addColorStop(0, 'rgba(26, 18, 12, 0.34)');
        s.addColorStop(1, 'rgba(26, 18, 12, 0)');
        ctx.fillStyle = s;
        ctx.fillRect(px, py, TILE, 13);
      }
      if (isSolidWall(tileAt(maze, x - 1, y))) {
        const s = ctx.createLinearGradient(px, 0, px + 8, 0);
        s.addColorStop(0, 'rgba(26, 18, 12, 0.22)');
        s.addColorStop(1, 'rgba(26, 18, 12, 0)');
        ctx.fillStyle = s;
        ctx.fillRect(px, py, 8, TILE);
      }

      // Cold-draft dead-end foreshadowing tint on blind cul-de-sac tiles before Quill hits the wall.
      if (culDeSacDepth && culDeSacDepth[at] >= 0 && culDeSacDepth[at] <= 2 && run.lit.has(at) && !run.chalk.has(at)) {
        const fade = (3 - culDeSacDepth[at]) * 0.08;
        ctx.fillStyle = `rgba(62, 98, 198, ${fade})`;
        ctx.fillRect(px, py, TILE, TILE);
        const drift = (now * 22 + x * 7 + y * 5) % TILE;
        ctx.strokeStyle = `rgba(92, 134, 232, ${0.22 + fade})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px + 6, py + drift);
        ctx.quadraticCurveTo(px + TILE * 0.5, py + drift - 4, px + TILE - 6, py + drift);
        ctx.stroke();
      }

      if (t === FOLD_OPEN) drawFlatFoldTile(ctx, px, py, run.foldPulse);
      if (t === SHEARED) drawShearedShortcutTile(ctx, maze, x, y, px, py);
      drawCartographerDoodle(ctx, x, y, px, py, TILE, run.floorIndex);
      if (x === start[0] && y === start[1]) drawCompassStartStamp(ctx, px, py, TILE);
      if (deadEnds[at] && !(x === exit[0] && y === exit[1]) && !(x === start[0] && y === start[1])) {
        drawDeadEndWaxMark(ctx, px, py, run.chalk.has(at));
      }
      const item = items.get(at);
      if (item) drawFloorPickup(ctx, item, px, py, now);
      if (levers.some(([lx, ly]) => lx === x && ly === y)) drawBrassFoldLever(ctx, px, py, run.folded, now);
      if (t === GATE) drawBrassPortcullis(ctx, px, py, run.hasKey, now);
      if (x === exit[0] && y === exit[1]) drawVermilionExitArch(ctx, px, py, now);
    }
  }
}

function drawCalligraphyTrail(ctx, run) {
  const pts = run.pathHistory;
  if (!pts || pts.length < 2) return;
  const { maze } = run.floor;
  ctx.save();
  ctx.strokeStyle = 'rgba(42, 86, 206, 0.34)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let penDown = false;
  for (let i = 0; i < pts.length; i += 1) {
    const [x, y] = pts[i];
    if (!run.seen[tileIndex(maze, x, y)]) {
      penDown = false;
      continue;
    }
    const cx = (x + 0.5) * TILE;
    const cy = (y + 0.5) * TILE;
    if (!penDown) {
      ctx.moveTo(cx, cy);
      penDown = true;
    } else {
      ctx.lineTo(cx, cy);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawHoverAndWalkGuides(ctx, run, now) {
  if (run.hoverRoute && run.hoverRoute.length > 0 && run.walkRoute.length === 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(47, 98, 214, 0.35)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo((run.player.x + 0.5) * TILE, (run.player.y + 0.5) * TILE);
    for (const [x, y] of run.hoverRoute) ctx.lineTo((x + 0.5) * TILE, (y + 0.5) * TILE);
    ctx.stroke();
    ctx.restore();
  }
  if (run.walkRoute.length > 0) {
    ctx.fillStyle = 'rgba(47, 98, 214, 0.65)';
    for (const [x, y] of run.walkRoute) {
      ctx.beginPath();
      ctx.arc((x + 0.5) * TILE, (y + 0.5) * TILE, 3.8 + Math.sin(now * 6) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawShearedShortcutTile(ctx, maze, x, y, px, py) {
  // Golden stitched breach + torn paper fringe teeth along the cut edges.
  ctx.fillStyle = 'rgba(245, 190, 79, 0.28)';
  ctx.fillRect(px, py, TILE, TILE);
  const horizontalCut = isSolidWall(tileAt(maze, x, y - 1)) || isSolidWall(tileAt(maze, x, y + 1));

  ctx.save();
  ctx.fillStyle = '#fff5db';
  ctx.strokeStyle = '#7e4e12';
  ctx.lineWidth = 1.6;
  if (horizontalCut) {
    drawTornEdge(ctx, px, py + 1.5, px + TILE, py + 1.5, 1);
    drawTornEdge(ctx, px, py + TILE - 1.5, px + TILE, py + TILE - 1.5, -1);
    ctx.strokeStyle = '#d48712';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(px + 2, py + TILE / 2);
    ctx.lineTo(px + TILE - 2, py + TILE / 2);
    ctx.stroke();
  } else {
    drawTornEdgeVert(ctx, px + 1.5, py, py + TILE, 1);
    drawTornEdgeVert(ctx, px + TILE - 1.5, py, py + TILE, -1);
    ctx.strokeStyle = '#d48712';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 2);
    ctx.lineTo(px + TILE / 2, py + TILE - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTornEdge(ctx, x0, y, x1, _y2, dir) {
  ctx.beginPath();
  ctx.moveTo(x0, y);
  const steps = 6;
  for (let i = 0; i < steps; i += 1) {
    const mid = x0 + ((i + 0.5) / steps) * (x1 - x0);
    const end = x0 + ((i + 1) / steps) * (x1 - x0);
    ctx.lineTo(mid, y + dir * 5.5);
    ctx.lineTo(end, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTornEdgeVert(ctx, x, y0, y1, dir) {
  ctx.beginPath();
  ctx.moveTo(x, y0);
  const steps = 6;
  for (let i = 0; i < steps; i += 1) {
    const mid = y0 + ((i + 0.5) / steps) * (y1 - y0);
    const end = y0 + ((i + 1) / steps) * (y1 - y0);
    ctx.lineTo(x + dir * 5.5, mid);
    ctx.lineTo(x, end);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawFlatFoldTile(ctx, px, py, pulse) {
  const glow = pulse > 0 ? 0.25 * pulse : 0;
  ctx.fillStyle = `rgba(230, 166, 66, ${0.24 + glow})`;
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = 'rgba(156, 93, 24, 0.85)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 4);
  ctx.lineTo(px + TILE - 4, py + TILE - 4);
  ctx.stroke();
  if (pulse > 0.05) {
    ctx.strokeStyle = `rgba(255, 214, 118, ${pulse * 0.9})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE / 2, TILE * (0.45 + (1 - pulse) * 0.55), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawDeadEndWaxMark(ctx, px, py, walked) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  if (walked) {
    ctx.fillStyle = 'rgba(196, 46, 38, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c42e26';
    ctx.lineWidth = 4;
  } else {
    ctx.strokeStyle = 'rgba(162, 68, 52, 0.52)';
    ctx.lineWidth = 2.2;
  }
  const r = walked ? 8.5 : 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r);
  ctx.lineTo(cx + r, cy + r);
  ctx.moveTo(cx + r, cy - r);
  ctx.lineTo(cx - r, cy + r);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawBrassFoldLever(ctx, px, py, folded, now) {
  const cx = px + TILE / 2;
  const cy = py + TILE * 0.62;
  const pulse = 0.5 + 0.5 * Math.sin(now * 5);
  ctx.fillStyle = 'rgba(235, 168, 62, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 17 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 26, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7c531c';
  ctx.fillRect(cx - 11, cy - 2, 22, 8);
  ctx.strokeStyle = UI_COLORS.brass;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const ang = folded ? 0.62 : -0.62;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(ang) * 16, cy - Math.cos(ang) * 16);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#ff7b3b';
  ctx.beginPath();
  ctx.arc(cx + Math.sin(ang) * 16, cy - Math.cos(ang) * 16, 4.8 + pulse * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

function drawWaxFlares(ctx, run, now) {
  const { maze } = run.floor;
  for (const f of run.flares) {
    if (!run.seen[tileIndex(maze, f.x, f.y)]) continue;
    const cx = (f.x + 0.5) * TILE;
    const cy = (f.y + 0.5) * TILE;
    const pulse = 0.5 + 0.5 * Math.sin(now * 5 + f.x);

    // Subtle repulsion ward boundary ring against Ink Smudges.
    ctx.save();
    ctx.strokeStyle = `rgba(255, 174, 72, ${0.26 + pulse * 0.14})`;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, FLARE_WARD_RADIUS * TILE * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crimson wax seal disk + warm brass lantern core.
    ctx.fillStyle = '#c4332a';
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd278';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#ffcf5c';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3, 4.2 + pulse * 0.8, 7.2 + pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, 2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFloorPickup(ctx, item, px, py, now) {
  const bob = Math.sin(now * 3.4 + px) * 2.2;
  const cx = px + TILE / 2;
  const cy = py + TILE / 2 + bob;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 6;
  ctx.translate(cx, cy);
  ctx.scale(1.18, 1.18);

  if (item === 'key') {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
    glow.addColorStop(0, 'rgba(243, 193, 75, 0.65)');
    glow.addColorStop(1, 'rgba(243, 193, 75, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-20, -20, 40, 40);
    ctx.strokeStyle = UI_COLORS.brass;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(-6, 0, 5.8, 0, Math.PI * 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(12, 0);
    ctx.moveTo(8, 0);
    ctx.lineTo(8, 6);
    ctx.moveTo(12, 0);
    ctx.lineTo(12, 5);
    ctx.stroke();
  } else if (item === 'ink') {
    ctx.fillStyle = '#1b3b94';
    ctx.fillRect(-7.5, -3.5, 15, 12.5);
    ctx.fillStyle = '#5c8cff';
    ctx.fillRect(-4.5, -8.5, 9, 5.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(-5.5, -1.5, 3, 7.5);
  } else if (item === 'shears') {
    // Crossing gilded paper-shears blades.
    ctx.strokeStyle = '#d7e0ec';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 5);
    ctx.lineTo(8, -9);
    ctx.moveTo(-6, -5);
    ctx.lineTo(8, 9);
    ctx.stroke();
    ctx.strokeStyle = UI_COLORS.brass;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-7.5, 6.5, 3.6, 0, Math.PI * 2);
    ctx.arc(-7.5, -6.5, 3.6, 0, Math.PI * 2);
    ctx.stroke();
  } else if (item === 'compass') {
    ctx.fillStyle = '#1d364a';
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = UI_COLORS.compass;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = UI_COLORS.compass;
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(3, 0);
    ctx.lineTo(-3, 0);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'flare') {
    ctx.fillStyle = '#c4332a';
    ctx.beginPath();
    ctx.arc(0, 2, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd25a';
    ctx.beginPath();
    ctx.ellipse(0, -4, 3.2, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBrassPortcullis(ctx, px, py, unlocked, now) {
  ctx.fillStyle = 'rgba(34, 22, 10, 0.42)';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = unlocked ? UI_COLORS.okGreen : UI_COLORS.brass;
  ctx.lineWidth = 3.4;
  for (let i = 1; i <= 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(px + (TILE * i) / 5, py + 3);
    ctx.lineTo(px + (TILE * i) / 5, py + TILE - 3);
    ctx.stroke();
  }
  ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
  ctx.fillStyle = unlocked ? UI_COLORS.okGreen : UI_COLORS.brass;
  ctx.globalAlpha = 0.78 + 0.22 * Math.sin(now * 4.5);
  ctx.beginPath();
  ctx.arc(px + TILE / 2, py + TILE / 2, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawVermilionExitArch(ctx, px, py, now) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(now * 0.42);
  ctx.fillStyle = 'rgba(255, 174, 88, 0.24)';
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(TILE * 1.45, -6.5);
    ctx.lineTo(TILE * 1.45, 6.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, TILE * 1.5);
  glow.addColorStop(0, UI_COLORS.exitGlow);
  glow.addColorStop(1, 'rgba(255, 77, 46, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - TILE, py - TILE, TILE * 3, TILE * 3);

  // Outer crimson lacquer arch.
  ctx.fillStyle = UI_COLORS.exit;
  ctx.beginPath();
  ctx.moveTo(px + 4, py + TILE - 2);
  ctx.lineTo(px + 4, py + 16);
  ctx.arc(cx, py + 16, TILE / 2 - 4, Math.PI, 0);
  ctx.lineTo(px + TILE - 4, py + TILE - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd584';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Warm golden illuminated interior doorway.
  ctx.fillStyle = '#ffe7b8';
  ctx.beginPath();
  ctx.moveTo(px + 10, py + TILE - 2);
  ctx.lineTo(px + 10, py + 17);
  ctx.arc(cx, py + 17, TILE / 2 - 10, Math.PI, 0);
  ctx.lineTo(px + TILE - 10, py + TILE - 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff5dc';
  drawStarShape(ctx, cx, py + 6.5, 5.5, 2.4);
}

function drawCompassThread(ctx, run, now) {
  if (run.compassTime <= 0 || run.compassRoute.length === 0) return;
  const fade = Math.min(1, run.compassTime / 1.5);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = UI_COLORS.compass;
  ctx.shadowColor = UI_COLORS.compass;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 4.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -now * 34;
  ctx.beginPath();
  ctx.moveTo((run.player.x + 0.5) * TILE, (run.player.y + 0.5) * TILE);
  for (const [x, y] of run.compassRoute) ctx.lineTo((x + 0.5) * TILE, (y + 0.5) * TILE);
  ctx.stroke();
  ctx.setLineDash([]);
  const tip = run.compassRoute[run.compassRoute.length - 1];
  ctx.fillStyle = UI_COLORS.compass;
  ctx.beginPath();
  ctx.arc((tip[0] + 0.5) * TILE, (tip[1] + 0.5) * TILE, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const TILE = 42;
export const WALL_LIFT = 14;
