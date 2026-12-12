// Renders the game's screenshots: serves game/ on a local port, opens each ?shot= scene from
// shots.json in headless Chrome at 1280x800 through the DevTools protocol, waits for
// body[data-ready], and saves a JPEG under the 256 KiB cap (quality steps down until it fits).
//   node tools/shoot.mjs                       -> screenshots/
//   SHOTS_OUT=dir SHOTS_FILE=f.json node tools/shoot.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(repo, 'game');
const out = process.env.SHOTS_OUT ?? join(repo, 'screenshots');
const list = JSON.parse(readFileSync(process.env.SHOTS_FILE ?? join(repo, 'shots.json'), 'utf8'));
const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WIDTH = 1280;
const HEIGHT = 800;
const CAP = 256 * 1024;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = resolve(join(gameDir, path === '/' ? 'index.html' : path));
  if (!file.startsWith(gameDir + sep) || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}).listen(0);
const origin = `http://127.0.0.1:${server.address().port}`;
const port = 9300 + Math.floor(Math.random() * 400);
const profile = join(tmpdir(), `quill-shots-${process.pid}`);
const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${WIDTH},${HEIGHT}`, '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1', 'about:blank'], { stdio: 'ignore' });

async function pageSocketUrl() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is not listening yet
    }
    await pause(120);
  }
  throw new Error('headless Chrome did not open its debugging port');
}

const ws = new WebSocket(await pageSocketUrl());
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text);
  }
});
const send = (method, params = {}) => new Promise((r) => {
  seq += 1;
  pending.set(seq, r);
  ws.send(JSON.stringify({ id: seq, method, params }));
});

try {
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  mkdirSync(out, { recursive: true });
  for (const shot of list) {
    await send('Page.navigate', { url: `${origin}/index.html${shot.query}` });
    let ready = false;
    for (let i = 0; i < 200 && !ready; i += 1) {
      const r = await send('Runtime.evaluate', { expression: `location.search === ${JSON.stringify(shot.query)} && document.body && document.body.dataset.ready === '1'`, returnByValue: true });
      ready = r.result?.result?.value === true;
      if (!ready) await pause(60);
    }
    if (!ready) throw new Error(`${shot.name}: scene never set data-ready (${errors.join(' | ') || 'no error seen'})`);
    let quality = 92;
    let bytes;
    do {
      const r = await send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
      bytes = Buffer.from(r.result.data, 'base64');
      quality -= 4;
    } while (bytes.length > CAP && quality > 40);
    writeFileSync(join(out, shot.name), bytes);
    console.log(`${shot.name}: ${bytes.length} bytes at quality ${quality + 4}`);
  }
  if (errors.length) console.log('page errors:', errors.join('\n'));
} finally {
  ws.close();
  chrome.kill();
  server.close();
  await pause(300);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome may still hold the profile for a moment
  }
}
