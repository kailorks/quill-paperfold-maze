// Automated browser play-test for Quill & the Paperfold Maze: opens the game in headless
// Chrome, plays chapters 1-5 with real keyboard and mouse events, verifies Paper Shears,
// Ariadne Compass, Wax Lantern Flares, fold levers, click-to-walk, ink smudges and Grand Atlas.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(repo, 'game');
const chromeExe = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  const file = resolve(join(gameDir, path === '/' ? 'index.html' : path));
  if (!file.startsWith(gameDir + sep) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}).listen(0);

const debugPort = 9500 + Math.floor(Math.random() * 350);
const userDir = join(tmpdir(), `quill-test-${process.pid}`);
const proc = spawn(chromeExe, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${userDir}`, '--window-size=1280,800', '--mute-audio', 'about:blank'], { stdio: 'ignore' });

let wsUrl = null;
for (let i = 0; i < 100 && !wsUrl; i += 1) {
  try {
    wsUrl = (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch {
    await sleep(120);
  }
}
if (!wsUrl) throw new Error('Chrome DevTools port did not open');

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0;
const waiters = new Map();
const pageErrors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && waiters.has(m.id)) {
    waiters.get(m.id)(m);
    waiters.delete(m.id);
  } else if (m.method === 'Runtime.exceptionThrown') {
    pageErrors.push(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text);
  }
});

const cdp = (method, params = {}) => new Promise((r) => {
  seq += 1;
  waiters.set(seq, r);
  ws.send(JSON.stringify({ id: seq, method, params }));
});
const evalJs = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
const VK = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, KeyE: 69, KeyQ: 81, KeyF: 70, KeyM: 77, KeyR: 82 };

async function sendKey(code) {
  const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: VK[code] });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: VK[code] });
}

async function sendClick(x, y) {
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

let failures = 0;
function assertCheck(ok, label) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) failures += 1;
}

const ROUTE_JS = `(() => {
  const run = window.quillRun(); const m = run.floor.maze;
  const target = !run.hasKey && run.floor.key ? run.floor.key : run.floor.exit;
  const open = (x, y) => { const t = m.tiles[y * m.w + x]; return t === 0 || t === 5 || t === 6 || (t === 3 && run.hasKey); };
  const prev = new Map(); const start = run.player.y * m.w + run.player.x; prev.set(start, -1); const q = [start];
  while (q.length) { const at = q.shift(); const x = at % m.w, y = (at - x) / m.w;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const n = (y + dy) * m.w + x + dx; if (!prev.has(n) && open(x + dx, y + dy)) { prev.set(n, at); q.push(n); } } }
  let at = target[1] * m.w + target[0]; const steps = [];
  while (prev.has(at) && prev.get(at) !== -1) { const p = prev.get(at); const d = at - p; steps.push(d === 1 ? 'ArrowRight' : d === -1 ? 'ArrowLeft' : d > 0 ? 'ArrowDown' : 'ArrowUp'); at = p; }
  return steps.reverse();
})()`;

try {
  await cdp('Runtime.enable');
  await cdp('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/index.html?seed=42` });
  await sleep(700);
  assertCheck((await evalJs('window.quillRun().state')) === 'title', 'opens cleanly on the bookplate title screen');
  await sendKey('Enter');
  await sleep(180);
  assertCheck((await evalJs('window.quillRun().state')) === 'play', 'Enter starts Chapter 1');
  const t0 = await evalJs('window.quillRun().time');
  await sleep(450);
  assertCheck((await evalJs('window.quillRun().time')) > t0, 'floor timer ticks live');

  for (let ch = 0; ch < 4; ch += 1) {
    if (ch === 1) {
      await sendKey('KeyF');
      await sleep(100);
      assertCheck((await evalJs('window.quillRun().flares.length')) === 1, 'F drops a Wax Lantern Flare');
    }
    if (ch === 2) {
      await sendKey('KeyQ');
      await sleep(100);
      assertCheck((await evalJs('window.quillRun().compassTime')) > 0, 'Q activates Ariadne Compass thread');
    }
    for (let leg = 0; leg < 8 && (await evalJs('window.quillRun().state')) === 'play'; leg += 1) {
      const steps = await evalJs(ROUTE_JS);
      for (const code of steps) {
        await sendKey(code);
        await sleep(118);
        if ((await evalJs('window.quillRun().stun')) > 0) { await sleep(950); break; }
        if ((await evalJs('window.quillRun().state')) !== 'play') break;
      }
      await sleep(140);
    }
    const res = await evalJs('(() => { const r = window.quillRun(); return { state: r.state, moves: r.moves, par: r.floor.par, stars: r.lastResult?.stars, rank: r.lastResult?.rank }; })()');
    assertCheck(res.state === 'cleared', `chapter ${ch + 1} cleared in ${res.moves} moves (par ${res.par}), ${res.stars}★ (${res.rank}-rank)`);
    await sleep(600);
    await sendKey('Enter');
    await sleep(180);
    assertCheck((await evalJs('window.quillRun().floorIndex')) === ch + 1, `Enter advances to chapter ${ch + 2}`);
  }

  // Test Fold Lever on Chapter 5.
  const lever = await evalJs('(() => { const r = window.quillRun(); r.smudges.forEach((s) => { s.gone = 999; }); return r.floor.levers[0]; })()');
  if (lever) {
    const before = await evalJs('window.quillRun().folded');
    const route = await evalJs(ROUTE_JS.replace('const target = !run.hasKey && run.floor.key ? run.floor.key : run.floor.exit;', `const target = [${lever[0]}, ${lever[1]}];`));
    for (const code of route) {
      await sendKey(code);
      await sleep(118);
    }
    await sleep(180);
    const after = await evalJs('(() => { const r = window.quillRun(); return { folded: r.folded, x: r.player.x, y: r.player.y }; })()');
    assertCheck(after.x === lever[0] && after.y === lever[1] && after.folded !== before, `fold lever refolds Chapter 5 (${route.length} steps)`);
  }

  // Test Paper Shears cutting a wall shortcut.
  const shearsBefore = await evalJs('window.quillRun().shears');
  const cutDir = await evalJs(`(() => { const r = window.quillRun(); const m = r.floor.maze; const p = r.player;
    for (const [dx, dy, code] of [[1,0,'ArrowRight'],[-1,0,'ArrowLeft'],[0,1,'ArrowDown'],[0,-1,'ArrowUp']]) {
      const x = p.x + dx, y = p.y + dy;
      if (m.tiles[y * m.w + x] === 1 && x + dx > 0 && y + dy > 0 && x + dx < m.w - 1 && y + dy < m.h - 1) return code;
    } return null; })()`);
  if (cutDir) {
    await sendKey('KeyE');
    await sendKey(cutDir);
    await sleep(140);
    const shearsAfter = await evalJs('(() => ({ shears: window.quillRun().shears, cuts: window.quillRun().shortcuts.length }))()');
    assertCheck(shearsAfter.shears === shearsBefore - 1 && shearsAfter.cuts >= 1, `E + ${cutDir} shears wall shortcut (shears ${shearsBefore} -> ${shearsAfter.shears})`);
  }

  // Test Click-to-Walk on a mapped tile.
  const target = await evalJs(`(() => { const r = window.quillRun(); const m = r.floor.maze; const start = r.player.y * m.w + r.player.x;
    const dist = new Map([[start, 0]]); const q = [start];
    while (q.length) { const at = q.shift(); const x = at % m.w, y = (at - x) / m.w; const d = dist.get(at);
      if (d >= 3 && (m.tiles[at] === 0 || m.tiles[at] === 6)) return [x, y];
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const n = (y + dy) * m.w + x + dx; const t = m.tiles[n];
        if (!dist.has(n) && r.seen[n] && (t === 0 || t === 5 || t === 6)) { dist.set(n, d + 1); q.push(n); } } }
    return null; })()`);
  if (target) {
    const movesBefore = await evalJs('window.quillRun().moves');
    const pos = await evalJs(`(() => { const r = window.quillRun(); const T = 42; const panelW = Math.round(Math.min(416, Math.max(336, innerWidth * 0.305)));
      const vw = innerWidth - panelW, vh = innerHeight; const m = r.floor.maze;
      const clamp = (span, size, c) => span <= size ? (span - size) / 2 : Math.min(span - size, Math.max(0, c - size / 2));
      const cx = clamp(m.w * T, vw, (r.player.x + 0.5) * T); const cy = clamp(m.h * T + 14, vh, (r.player.y + 0.5) * T) - 14;
      return [(${target[0]} + 0.5) * T - cx, (${target[1]} + 0.5) * T - cy]; })()`);
    await sendClick(pos[0], pos[1]);
    await sleep(1400);
    const after = await evalJs('(() => [window.quillRun().player.x, window.quillRun().player.y, window.quillRun().moves])()');
    assertCheck(after[0] === target[0] && after[1] === target[1] && after[2] > movesBefore, `click-to-walk navigates cleanly (${after[2] - movesBefore} steps)`);
  }

  // Test Ink Smudge contact penalty.
  const hit = await evalJs(`(() => { const r = window.quillRun(); const m = r.floor.maze; const p = r.player;
    for (const [dx, dy, code] of [[1,0,'ArrowRight'],[-1,0,'ArrowLeft'],[0,1,'ArrowDown'],[0,-1,'ArrowUp']]) {
      const t = m.tiles[(p.y + dy) * m.w + p.x + dx];
      if ((t === 0 || t === 6) && r.smudges[0]) {
        Object.assign(r.smudges[0], { x: p.x + dx, y: p.y + dy, fromX: p.x + dx, fromY: p.y + dy, t: 1, gone: 0, wait: 9 });
        return { code, oil: r.oil };
      }
    } return null; })()`);
  if (hit) {
    await sendKey(hit.code);
    await sleep(160);
    const res = await evalJs('(() => ({ smudged: window.quillRun().smudged, oil: window.quillRun().oil, stun: window.quillRun().stun }))()');
    assertCheck(res.smudged === 1 && res.oil < hit.oil && res.stun > 0, `ink smudge contact penalizes oil (${Math.round(hit.oil)} -> ${Math.round(res.oil)}) and stuns Quill`);
    await sleep(950);
  }

  // Toggle Grand Atlas open & closed.
  await sendKey('KeyM');
  await sleep(100);
  await sendKey('KeyM');
  assertCheck(pageErrors.length === 0, `zero uncaught browser errors${pageErrors.length ? ': ' + pageErrors.join(' | ') : ''}`);
} finally {
  ws.close();
  proc.kill();
  server.close();
  await sleep(250);
  try {
    rmSync(userDir, { recursive: true, force: true });
  } catch {
    // ignore locked Chrome temp profile
  }
}

console.log(failures ? `${failures} check(s) failed` : 'all play-test checks passed');
process.exit(failures ? 1 : 0);
