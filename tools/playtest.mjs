// Plays the real game in headless Chrome with real key presses and mouse clicks: starts a run from the
// title, uses the compass and pickaxe, click-walks, and walks floors to their exit (key first), checking
// the clock, move counter, map and floor advance as it goes. Exits 1 on any failed check or page error.
//   node tools/playtest.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(repo, 'game');
const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = resolve(join(gameDir, path === '/' ? 'index.html' : path));
  if (!file.startsWith(gameDir + sep) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}).listen(0);
const port = 9700 + Math.floor(Math.random() * 200);
const profile = join(tmpdir(), `quill-play-${process.pid}`);
const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1280,800', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let wsUrl;
for (let i = 0; i < 100 && !wsUrl; i += 1) {
  try {
    wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch {
    await pause(120);
  }
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description);
});
const send = (method, params = {}) => new Promise((r) => {
  seq += 1;
  pending.set(seq, r);
  ws.send(JSON.stringify({ id: seq, method, params }));
});
const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
const KEYS = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, KeyE: 69, KeyQ: 81, KeyM: 77, KeyR: 82 };
async function press(code) {
  const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: KEYS[code] });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: KEYS[code] });
}
async function click(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
let failed = 0;
function check(ok, what) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed += 1;
}

// The route Quill should walk next: the key while the gate is locked, then the exit (BFS in the page).
const ROUTE = `(() => {
  const run = window.quillRun(); const m = run.floor.maze;
  const target = !run.hasKey && run.floor.key ? run.floor.key : run.floor.exit;
  const open = (x, y) => { const t = m.tiles[y * m.w + x]; return t === 0 || t === 5 || (t === 3 && run.hasKey); };
  const prev = new Map(); const start = run.player.y * m.w + run.player.x; prev.set(start, -1); const q = [start];
  while (q.length) { const at = q.shift(); const x = at % m.w, y = (at - x) / m.w;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const n = (y + dy) * m.w + x + dx; if (!prev.has(n) && open(x + dx, y + dy)) { prev.set(n, at); q.push(n); } } }
  let at = target[1] * m.w + target[0]; const steps = [];
  while (prev.has(at) && prev.get(at) !== -1) { const p = prev.get(at); const d = at - p; steps.push(d === 1 ? 'ArrowRight' : d === -1 ? 'ArrowLeft' : d > 0 ? 'ArrowDown' : 'ArrowUp'); at = p; }
  return steps.reverse();
})()`;

try {
  await send('Runtime.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/index.html?seed=42` });
  await pause(800);
  check((await evaluate('window.quillRun().state')) === 'title', 'opens on the title page');
  await press('Enter');
  await pause(200);
  check((await evaluate('window.quillRun().state')) === 'play', 'Enter starts floor 1');
  const before = await evaluate('window.quillRun().time');
  await pause(500);
  check((await evaluate('window.quillRun().time')) > before, 'the floor clock runs');

  for (let floor = 0; floor < 4; floor += 1) {
    if (floor === 2) {
      await press('KeyQ');
      await pause(100);
      check((await evaluate('window.quillRun().compassTime')) > 0, 'Q lights the compass route');
    }
    for (let leg = 0; leg < 8 && (await evaluate('window.quillRun().state')) === 'play'; leg += 1) {
      const steps = await evaluate(ROUTE);
      for (const code of steps) {
        await press(code);
        await pause(125);
        if ((await evaluate('window.quillRun().stun')) > 0) { await pause(1000); break; }
        if ((await evaluate('window.quillRun().state')) !== 'play') break;
      }
      await pause(150);
    }
    const r = await evaluate('(() => { const r = window.quillRun(); return { state: r.state, moves: r.moves, par: r.floor.par, stars: r.lastResult && r.lastResult.stars }; })()');
    check(r.state === 'cleared', `floor ${floor + 1} cleared in ${r.moves} moves (par ${r.par}), ${r.stars} stars`);
    await pause(700);
    await press('Enter');
    await pause(200);
    check((await evaluate('window.quillRun().floorIndex')) === floor + 1, `Enter goes on to floor ${floor + 2}`);
  }

  // Fold lever: walk onto floor 5's lever and check the folds swap.
  const lever = await evaluate(`(() => { const r = window.quillRun(); r.smudges.forEach((s) => { s.gone = 999; }); return r.floor.levers[0]; })()`);
  if (lever) {
    const foldBefore = await evaluate('window.quillRun().folded');
    const route = await evaluate(ROUTE.replace("const target = !run.hasKey && run.floor.key ? run.floor.key : run.floor.exit;", `const target = [${lever[0]}, ${lever[1]}];`));
    for (const code of route) {
      await press(code);
      await pause(125);
    }
    await pause(200);
    const r = await evaluate('(() => { const r = window.quillRun(); return { folded: r.folded, x: r.player.x, y: r.player.y }; })()');
    check(r.x === lever[0] && r.y === lever[1] && r.folded !== foldBefore, `stepping on the fold lever refolds the maze (${route.length} steps)`);
  }
  // Pickaxe: face a breakable wall and press E.
  const picksBefore = await evaluate('window.quillRun().picks');
  const dir = await evaluate(`(() => { const r = window.quillRun(); const m = r.floor.maze; const p = r.player;
    for (const [dx, dy, code] of [[1,0,'ArrowRight'],[-1,0,'ArrowLeft'],[0,1,'ArrowDown'],[0,-1,'ArrowUp']]) {
      const x = p.x + dx, y = p.y + dy; if (m.tiles[y * m.w + x] === 1 && x + dx > 0 && y + dy > 0 && x + dx < m.w - 1 && y + dy < m.h - 1) return code; } return null; })()`);
  if (dir) {
    await press('KeyE');
    await press(dir);
    await pause(150);
    check((await evaluate('window.quillRun().picks')) === picksBefore - 1, `E then ${dir} breaks a wall (pickaxe ${picksBefore} -> ${picksBefore - 1})`);
  }
  // Click-to-walk: click a seen floor tile a few steps away.
  // A mapped tile 3-6 steps away over mapped corridor (a breadth-first search in the page).
  const target = await evaluate(`(() => { const r = window.quillRun(); const m = r.floor.maze; const start = r.player.y * m.w + r.player.x;
    const dist = new Map([[start, 0]]); const q = [start];
    while (q.length) { const at = q.shift(); const x = at % m.w, y = (at - x) / m.w; const d = dist.get(at);
      if (d >= 3 && m.tiles[at] === 0) return [x, y];
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const n = (y + dy) * m.w + x + dx; const t = m.tiles[n];
        if (!dist.has(n) && r.seen[n] && (t === 0 || t === 5)) { dist.set(n, d + 1); q.push(n); } } }
    return null; })()`);
  if (target) {
    const px = await evaluate(`(() => { const r = window.quillRun(); return null; })()`);
    void px;
    const movesBefore = await evaluate('window.quillRun().moves');
    const screen = await evaluate(`(() => { const r = window.quillRun(); const w = innerWidth, h = innerHeight; const panelW = Math.round(Math.min(420, Math.max(340, w * 0.3))); return [w - panelW, h]; })()`);
    // Reproduce the camera: centre on Quill, clamped to the maze.
    const pos = await evaluate(`(() => { const r = window.quillRun(); const T = 44; const vw = ${screen[0]}, vh = ${screen[1]}; const m = r.floor.maze;
      const fit = (span, size, c) => span <= size ? (span - size) / 2 : Math.min(span - size, Math.max(0, c - size / 2));
      const cx = fit(m.w * T, vw, (r.player.x + 0.5) * T); const cy = fit(m.h * T + 13, vh, (r.player.y + 0.5) * T) - 13;
      return [(${target[0]} + 0.5) * T - cx, (${target[1]} + 0.5) * T - cy]; })()`);
    await click(pos[0], pos[1]);
    await pause(1500);
    const after = await evaluate('(() => { const r = window.quillRun(); return [r.player.x, r.player.y, r.moves]; })()');
    check(after[0] === target[0] && after[1] === target[1] && after[2] > movesBefore, `clicking a mapped tile walks Quill there (${after[2] - movesBefore} steps)`);
  }
  // Ink smudge: put one in Quill's way and walk into it.
  const hit = await evaluate(`(() => { const r = window.quillRun(); const m = r.floor.maze; const p = r.player;
    for (const [dx, dy, code] of [[1,0,'ArrowRight'],[-1,0,'ArrowLeft'],[0,1,'ArrowDown'],[0,-1,'ArrowUp']]) {
      const t = m.tiles[(p.y + dy) * m.w + p.x + dx]; if (t === 0 && r.smudges[0]) { Object.assign(r.smudges[0], { x: p.x + dx, y: p.y + dy, fromX: p.x + dx, fromY: p.y + dy, t: 1, gone: 0, wait: 9 }); return { code, oil: r.oil }; } } return null; })()`);
  if (hit) {
    await press(hit.code);
    await pause(150);
    const r = await evaluate('(() => { const r = window.quillRun(); return { smudged: r.smudged, oil: r.oil, stun: r.stun }; })()');
    check(r.smudged === 1 && r.oil < hit.oil && r.stun > 0, `walking into an ink smudge costs oil (${Math.round(hit.oil)} -> ${Math.round(r.oil)}) and stuns Quill`);
    await pause(1100);
  }
  await press('KeyM');
  await pause(100);
  await press('KeyM');
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
} finally {
  ws.close();
  chrome.kill();
  server.close();
  await pause(300);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // profile still locked
  }
}
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
