// World-space particles and pill-backed callouts: fluttering origami scraps, golden sparks,
// ink splatters, and readable floating feedback labels ("Shears · -16 steps!", "Maze refolded!").

export function emitPaperBurst(x, y, color, count = 16, speed = 3.2) {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const v = speed * (0.45 + Math.random() * 0.75);
    particles.push({
      x: x + 0.5,
      y: y + 0.5,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 1.1,
      rot: Math.random() * 6.28,
      vrot: (Math.random() - 0.5) * 9,
      life: 0.72 + Math.random() * 0.45,
      age: 0,
      color,
      size: 3 + Math.random() * 3.8,
      triangle: i % 3 === 0,
    });
  }
}

export function emitFloatLabel(x, y, text, color) {
  labels.push({ x: x + 0.5, y: y - 0.15, text, color, age: 0, life: 1.5 });
}

export function updateWorldParticles(dt) {
  for (const p of particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 5.8 * dt;
    p.vx *= 0.95;
    p.rot += p.vrot * dt;
  }
  for (const l of labels) l.age += dt;
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    if (particles[i].age >= particles[i].life) particles.splice(i, 1);
  }
  for (let i = labels.length - 1; i >= 0; i -= 1) {
    if (labels[i].age >= labels[i].life) labels.splice(i, 1);
  }
}

export function clearWorldParticles() {
  particles.length = 0;
  labels.length = 0;
}

export function drawWorldParticles(ctx, tile) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.translate(p.x * tile, p.y * tile);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.triangle) {
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.lineTo(p.size, -p.size * 0.4);
      ctx.lineTo(0, p.size * 0.8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const l of labels) {
    const k = l.age / l.life;
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    const lx = l.x * tile;
    const ly = (l.y - k * 0.85) * tile;
    const padX = 12;
    const tw = ctx.measureText(l.text).width;
    ctx.fillStyle = 'rgba(12, 16, 34, 0.9)';
    ctx.strokeStyle = l.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(lx - tw / 2 - padX, ly - 15, tw + padX * 2, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, lx, ly + 2);
  }
  ctx.restore();
}

const particles = [];
const labels = [];
