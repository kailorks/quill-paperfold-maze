// Paper made at run time: a tileable sheet of warm paper with fibres and speckles, and a blue
// "memory" sheet for corridors Quill has mapped but cannot see right now.
import { createRandom } from './seeded-random.js';

const cache = new Map();

function makeSheet(base, fibre, speck, seed) {
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  const random = createRandom(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i += 1) {
    g.strokeStyle = fibre;
    g.globalAlpha = 0.08 + random() * 0.12;
    g.lineWidth = 0.6 + random() * 0.8;
    const x = random() * size;
    const y = random() * size;
    const a = random() * Math.PI;
    const l = 3 + random() * 9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 120; i += 1) {
    g.fillStyle = speck;
    g.globalAlpha = 0.1 + random() * 0.2;
    g.fillRect(random() * size, random() * size, 1 + random() * 1.5, 1 + random() * 1.5);
  }
  g.globalAlpha = 1;
  return canvas;
}

/** A repeating fill pattern of warm paper. */
export function paperPattern(ctx) {
  if (!cache.has('paper')) cache.set('paper', ctx.createPattern(makeSheet('#f3e6c6', '#9c7b4a', '#6b5230', 11), 'repeat'));
  return cache.get('paper');
}

/** A repeating fill pattern of wall ink, mottled like a wash. */
export function inkPattern(ctx, top) {
  const key = `ink${top}`;
  if (!cache.has(key)) cache.set(key, ctx.createPattern(makeSheet(top, '#000000', '#ffffff', 29), 'repeat'));
  return cache.get(key);
}
