// Hand-drawn marks on the paper floor: small ink doodles (stars, swirls, arrows, tally marks)
// scattered by a hash of each tile, so every corridor looks drawn by hand and is recognisable
// when Quill passes it again. The start room carries a compass-rose stamp.

/** A stable pseudo-random number in [0, 1) for a tile. */
function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Draws the tile's doodle, if it has one; (px, py) is its top-left and t its size. */
export function drawDoodle(ctx, x, y, px, py, t, floorIndex) {
  const roll = tileHash(x, y, floorIndex + 3);
  if (roll > 0.16) return;
  const kind = Math.floor(tileHash(x, y, 9) * 5);
  const cx = px + t * (0.3 + tileHash(x, y, 5) * 0.4);
  const cy = py + t * (0.3 + tileHash(x, y, 6) * 0.4);
  ctx.strokeStyle = 'rgba(70, 60, 120, 0.28)';
  ctx.fillStyle = 'rgba(70, 60, 120, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (kind === 0) {
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      ctx.lineTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5);
    }
    ctx.closePath();
  } else if (kind === 1) {
    for (let i = 0; i < 18; i += 1) {
      const a = i * 0.7;
      ctx.lineTo(cx + Math.cos(a) * i * 0.35, cy + Math.sin(a) * i * 0.35);
    }
  } else if (kind === 2) {
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx + 6, cy);
    ctx.moveTo(cx + 2, cy - 4);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx + 2, cy + 4);
  } else if (kind === 3) {
    for (let i = 0; i < 4; i += 1) {
      ctx.moveTo(cx - 5 + i * 3, cy - 5);
      ctx.lineTo(cx - 5 + i * 3, cy + 5);
    }
    ctx.moveTo(cx - 7, cy + 4);
    ctx.lineTo(cx + 6, cy - 4);
  } else {
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 6, cy + 3, 1.4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.stroke();
}

/** The compass-rose stamp on the start room. */
export function drawStartStamp(ctx, px, py, t) {
  const cx = px + t / 2;
  const cy = py + t / 2;
  ctx.strokeStyle = 'rgba(194, 58, 43, 0.55)';
  ctx.fillStyle = 'rgba(194, 58, 43, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, t * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * t * 0.42, cy + Math.sin(a) * t * 0.42);
    ctx.lineTo(cx + Math.cos(a + 0.35) * t * 0.1, cy + Math.sin(a + 0.35) * t * 0.1);
    ctx.lineTo(cx + Math.cos(a - 0.35) * t * 0.1, cy + Math.sin(a - 0.35) * t * 0.1);
    ctx.closePath();
    ctx.fill();
  }
}
