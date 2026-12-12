// Little bursts in maze space: paper dust from a broken wall, sparks from a pickup, and the
// floating words ("Dead end", "+ Ink") that tell Quill what just happened.
const bits = [];
const words = [];

export function burst(x, y, colour, count = 14, speed = 3) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    bits.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 0.7 + Math.random() * 0.4, age: 0, colour, size: 2 + Math.random() * 3 });
  }
}

export function floatWord(x, y, text, colour) {
  words.push({ x: x + 0.5, y: y + 0.2, text, colour, age: 0, life: 1.3 });
}

export function updateParticles(dt) {
  for (const b of bits) {
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 6 * dt;
    b.vx *= 0.96;
  }
  for (const w of words) w.age += dt;
  for (let i = bits.length - 1; i >= 0; i -= 1) if (bits[i].age >= bits[i].life) bits.splice(i, 1);
  for (let i = words.length - 1; i >= 0; i -= 1) if (words[i].age >= words[i].life) words.splice(i, 1);
}

export function clearParticles() {
  bits.length = 0;
  words.length = 0;
}

/** Draws in a context already translated so one maze tile is `tile` pixels. */
export function drawParticles(ctx, tile) {
  for (const b of bits) {
    ctx.globalAlpha = Math.max(0, 1 - b.age / b.life);
    ctx.fillStyle = b.colour;
    ctx.fillRect(b.x * tile - b.size / 2, b.y * tile - b.size / 2, b.size, b.size);
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px Georgia, serif';
  for (const w of words) {
    const k = w.age / w.life;
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    const y = (w.y - k * 0.9) * tile;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10, 13, 26, 0.85)';
    ctx.strokeText(w.text, w.x * tile, y);
    ctx.fillStyle = w.colour;
    ctx.fillText(w.text, w.x * tile, y);
  }
  ctx.globalAlpha = 1;
}
