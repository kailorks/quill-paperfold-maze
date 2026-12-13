// Dead-end sixth sense: identifies blind cul-de-sac branches before Quill reaches the wall,
// drives the cold-draft foreshadowing cue (flame bend, paper curl, soft draft whisper), and
// applies the candle oil and wrong-turn penalty if Quill walks all the way into an empty tip.
import { DIRECTIONS, isPassageTile, tileAt, tileIndex } from './maze-generator.js';

export function analyzeDeadEndBranches(floor) {
  const { maze, start, exit, items, levers } = floor;
  const total = maze.w * maze.h;
  const degree = new Uint8Array(total);
  const pruned = new Uint8Array(total);
  const depthToTip = new Int16Array(total).fill(-1);
  const tipOf = new Int32Array(total).fill(-1);

  const protectedTile = (at, x, y) => (
    (x === start[0] && y === start[1])
    || (x === exit[0] && y === exit[1])
    || items.has(at)
    || levers.some(([lx, ly]) => lx === x && ly === y)
  );

  const queue = [];
  for (let y = 1; y < maze.h - 1; y += 1) {
    for (let x = 1; x < maze.w - 1; x += 1) {
      const at = tileIndex(maze, x, y);
      if (!isPassageTile(tileAt(maze, x, y))) continue;
      let deg = 0;
      for (const [dx, dy] of DIRECTIONS) {
        if (isPassageTile(tileAt(maze, x + dx, y + dy))) deg += 1;
      }
      degree[at] = deg;
      if (deg === 1 && !protectedTile(at, x, y)) {
        pruned[at] = 1;
        depthToTip[at] = 0;
        tipOf[at] = at;
        queue.push(at);
      }
    }
  }

  for (let head = 0; head < queue.length; head += 1) {
    const curr = queue[head];
    const cx = curr % maze.w;
    const cy = (curr - cx) / maze.w;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = cx + dx;
      const ny = cy + dy;
      const next = tileIndex(maze, nx, ny);
      if (pruned[next] || !isPassageTile(tileAt(maze, nx, ny))) continue;
      if (degree[next] > 0) degree[next] -= 1;
      if (degree[next] <= 1 && !protectedTile(next, nx, ny)) {
        pruned[next] = 1;
        depthToTip[next] = depthToTip[curr] + 1;
        tipOf[next] = tipOf[curr];
        queue.push(next);
      }
    }
  }

  floor.culDeSacDepth = depthToTip;
  floor.culDeSacTip = tipOf;
}

export function evaluateCorridorDraft(run) {
  const { maze, culDeSacDepth, culDeSacTip } = run.floor;
  const p = run.player;
  const here = tileIndex(maze, p.x, p.y);
  const aheadX = p.x + p.facing[0];
  const aheadY = p.y + p.facing[1];
  const ahead = tileIndex(maze, aheadX, aheadY);

  let tension = 0;
  let tipTile = -1;
  if (culDeSacDepth && culDeSacDepth[here] >= 0 && culDeSacDepth[here] <= 3) {
    const tip = culDeSacTip[here];
    if (!run.chalk.has(tip)) {
      tension = Math.max(tension, 1 - culDeSacDepth[here] * 0.24);
      tipTile = tip;
    }
  }
  if (aheadX >= 0 && aheadY >= 0 && aheadX < maze.w && aheadY < maze.h && culDeSacDepth) {
    const d = culDeSacDepth[ahead];
    if (d >= 0 && d <= 2) {
      const tip = culDeSacTip[ahead];
      if (!run.chalk.has(tip)) {
        const nextTension = 0.85 - d * 0.22;
        if (nextTension > tension) {
          tension = nextTension;
          tipTile = tip;
        }
      }
    }
  }

  const prev = run.draftTension ?? 0;
  run.draftTension = Math.max(0, Math.min(1, tension));
  run.draftTip = tipTile;
  if (run.draftTension >= 0.52 && prev < 0.52 && tipTile >= 0) {
    run.events.push({ type: 'draft', x: p.x, y: p.y });
  }
}

export function triggerDeadEndPenalty(run, at, x, y) {
  run.chalk.add(at);
  run.wrong += 1;
  run.runWrong += 1;
  run.shake = 0.28;
  run.draftFlash = 0.7;
  run.oil = Math.max(0, run.oil - DEAD_END_OIL_LOSS);
  run.events.push({ type: 'deadend', x, y, oilLoss: DEAD_END_OIL_LOSS });
}

export const DEAD_END_OIL_LOSS = 10;
