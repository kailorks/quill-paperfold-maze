// Procedural paper-and-ink textures cached on offscreen canvases: warm deckle vellum,
// chapter ink wash, architectural blueprint fog paper, and hand-drawn cartographer floor marks.
import { createSeededRandom } from './seeded-random.js';

export function vellumPattern(ctx, theme) {
  const key = `vellum:${theme.paper}`;
  if (!patternCache.has(key)) {
    patternCache.set(key, ctx.createPattern(buildPaperSheet(theme.paper, '#987544', '#694e2c', 17), 'repeat'));
  }
  return patternCache.get(key);
}

export function inkWashPattern(ctx, wallTop) {
  const key = `ink:${wallTop}`;
  if (!patternCache.has(key)) {
    patternCache.set(key, ctx.createPattern(buildPaperSheet(wallTop, '#080b18', '#ffffff', 41), 'repeat'));
  }
  return patternCache.get(key);
}

export function blueprintFogPattern(ctx, theme) {
  const key = `fog:${theme.fogBg}:${theme.fogLine}`;
  if (!patternCache.has(key)) {
    patternCache.set(key, ctx.createPattern(buildBlueprintFog(theme.fogBg, theme.fogLine), 'repeat'));
  }
  return patternCache.get(key);
}

export function drawCartographerDoodle(ctx, x, y, px, py, tile, floorIndex) {
  const roll = hashTile(x, y, floorIndex + 5);
  if (roll > 0.14) return;
  const kind = Math.floor(hashTile(x, y, 13) * 5);
  const cx = px + tile * (0.28 + hashTile(x, y, 7) * 0.44);
  const cy = py + tile * (0.28 + hashTile(x, y, 11) * 0.44);
  ctx.strokeStyle = 'rgba(72, 62, 112, 0.24)';
  ctx.fillStyle = 'rgba(72, 62, 112, 0.24)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (kind === 0) {
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      ctx.lineTo(cx + Math.cos(a) * 4.8, cy + Math.sin(a) * 4.8);
    }
    ctx.closePath();
  } else if (kind === 1) {
    for (let i = 0; i < 16; i += 1) {
      const a = i * 0.72;
      ctx.lineTo(cx + Math.cos(a) * i * 0.34, cy + Math.sin(a) * i * 0.34);
    }
  } else if (kind === 2) {
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx + 5, cy);
    ctx.moveTo(cx + 1.5, cy - 3.5);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx + 1.5, cy + 3.5);
  } else if (kind === 3) {
    for (let i = 0; i < 4; i += 1) {
      ctx.moveTo(cx - 4.5 + i * 2.8, cy - 4.5);
      ctx.lineTo(cx - 4.5 + i * 2.8, cy + 4.5);
    }
    ctx.moveTo(cx - 6, cy + 3.5);
    ctx.lineTo(cx + 5.5, cy - 3.5);
  } else {
    ctx.arc(cx, cy, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 5.5, cy + 2.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.stroke();
}

export function drawCompassStartStamp(ctx, px, py, tile) {
  const cx = px + tile / 2;
  const cy = py + tile / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(186, 56, 42, 0.56)';
  ctx.fillStyle = 'rgba(186, 56, 42, 0.56)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.35, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * tile * 0.4, cy + Math.sin(a) * tile * 0.4);
    ctx.lineTo(cx + Math.cos(a + 0.34) * tile * 0.1, cy + Math.sin(a + 0.34) * tile * 0.1);
    ctx.lineTo(cx + Math.cos(a - 0.34) * tile * 0.1, cy + Math.sin(a - 0.34) * tile * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

const patternCache = new Map();

function buildPaperSheet(base, fibre, speck, seed) {
  const size = 160;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const rng = createSeededRandom(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 240; i += 1) {
    g.strokeStyle = fibre;
    g.globalAlpha = 0.06 + rng() * 0.1;
    g.lineWidth = 0.6 + rng() * 0.8;
    const x = rng() * size;
    const y = rng() * size;
    const a = rng() * Math.PI;
    const len = 3 + rng() * 9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  for (let i = 0; i < 110; i += 1) {
    g.fillStyle = speck;
    g.globalAlpha = 0.08 + rng() * 0.14;
    g.fillRect(rng() * size, rng() * size, 1 + rng() * 1.4, 1 + rng() * 1.4);
  }
  g.globalAlpha = 1;
  return c;
}

function buildBlueprintFog(bg, line) {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, size, size);
  g.strokeStyle = line;
  g.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + size, size);
    g.stroke();
  }
  g.globalAlpha = 0.55;
  g.strokeRect(0.5, 0.5, size - 1, size - 1);
  g.beginPath();
  g.moveTo(size / 2, 0);
  g.lineTo(size / 2, size);
  g.moveTo(0, size / 2);
  g.lineTo(size, size / 2);
  g.stroke();
  g.globalAlpha = 1;
  return c;
}

function hashTile(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
