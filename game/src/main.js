// Quill & the Paperfold Maze: sets up the canvas, runs the frame loop, routes input to the run's
// rules, turns run events into sounds, sparks and words, and lays out the maze view beside the panel.
import { carveMaze, tileAt, WALL } from './maze-generator.js';
import { createRandom } from './seeded-random.js';
import { createRun, startFloor, swingPick, tryMove, updateRun, useCompass, planWalk, breakWall } from './run-state.js';
import { cameraFor, drawMazeView, TILE } from './maze-renderer.js';
import { drawFloorBanner, drawPanel } from './hud-panel.js';
import { drawAtlas, drawClearedCard, drawTitle } from './screens.js';
import { listenForInput } from './input.js';
import { playEvent, wakeAudio } from './sound-effects.js';
import { burst, clearParticles, floatWord, updateParticles } from './particles.js';
import { buildShot } from './scene-shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));

let width = 0;
let height = 0;
let run = shot ? buildShot(shot, seedParam || 1) : createRun(seedParam || Math.floor(Math.random() * 1e9));
let atlas = Boolean(run.atlas);
let buttons = [];
const backdrop = carveMaze(30, 18, createRandom(run.seed + 5));

function resize() {
  const dpr = shot ? 1 : Math.min(2, window.devicePixelRatio || 1);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function layout() {
  const panelW = Math.round(Math.min(420, Math.max(340, width * 0.3)));
  return { view: { x: 0, y: 0, w: width - panelW, h: height }, panel: { x: width - panelW, y: 0, w: panelW, h: height } };
}

function say(text) {
  status.textContent = text;
}

function handleEvents() {
  for (const e of run.events) {
    playEvent(e);
    if (e.type === 'pickup') {
      const words = { key: 'Brass key!', ink: '+ Candle oil', pick: '+ Pickaxe', compass: '+ Compass' };
      floatWord(e.x, e.y, words[e.item], e.item === 'key' ? '#f2c14e' : '#bcd3ff');
      burst(e.x, e.y, e.item === 'key' ? '#f2c14e' : '#7fa6ff', 16, 2.5);
      say(words[e.item]);
    } else if (e.type === 'deadend') {
      floatWord(e.x, e.y, 'Dead end! Candle gutters', '#ff9b7a');
      say('Dead end. The draft gutters your candle; chalked on your map.');
    } else if (e.type === 'break') {
      burst(e.x, e.y, '#d8c9a8', 26, 3.5);
      floatWord(e.x, e.y, 'Crunch!', '#f2c14e');
    } else if (e.type === 'locked') {
      floatWord(e.x, e.y, 'Locked: find the key', '#f2c14e');
      say('The gate is locked. Find the brass key.');
    } else if (e.type === 'unlock') {
      burst(e.x, e.y, '#f2c14e', 20, 3);
      floatWord(e.x, e.y, 'Gate open', '#7dff9a');
    } else if (e.type === 'exit') {
      burst(e.x ?? run.player.x, e.y ?? run.player.y, '#ff5a36', 40, 4.5);
      say(`Floor cleared with ${e.stars} stars.`);
    } else if (e.type === 'smudged') {
      burst(run.player.x, run.player.y, '#2a1d66', 34, 4);
      floatWord(run.player.x, run.player.y, 'Smudged! Map smeared', '#c9b8ff');
      say('An ink smudge hit you: the candle gutters and your map is smeared.');
    } else if (e.type === 'fold') {
      burst(run.player.x, run.player.y, '#e3a447', 24, 3);
      floatWord(run.player.x, run.player.y, 'The maze refolds!', '#ffd08a');
      say('Lever pulled: the paper folds swap, opening new routes and closing others.');
    } else if (e.type === 'floor') {
      say(`Floor ${e.index + 1}: ${run.floor.plan.name}`);
    }
  }
  run.events.length = 0;
}

function beginRun() {
  clearParticles();
  run = createRun(Math.floor(Math.random() * 1e9));
  startFloor(run, 0);
}

const input = listenForInput(canvas, {
  onAny: wakeAudio,
  onMove([dx, dy]) {
    if (run.state === 'play' && !atlas) {
      run.walkRoute = [];
      tryMove(run, dx, dy);
    }
  },
  onAction(code) {
    if (run.state === 'title') {
      if (code === 'Enter' || code === 'Space') beginRun();
      return;
    }
    if ((run.state === 'cleared' || run.state === 'complete') && run.clearedAt > 0.5) {
      if (code === 'Enter' || code === 'Space') {
        clearParticles();
        if (run.state === 'complete') beginRun();
        else startFloor(run, run.floorIndex + 1);
      } else if (code === 'KeyR' && run.state === 'cleared') {
        clearParticles();
        startFloor(run, run.floorIndex);
      }
      return;
    }
    if (code === 'KeyM') atlas = !atlas;
    if (run.state !== 'play' || atlas) return;
    if (code === 'KeyE' || code === 'Space') swingPick(run);
    if (code === 'KeyQ') useCompass(run);
    if (code === 'KeyR') {
      clearParticles();
      startFloor(run, run.floorIndex);
    }
  },
  onClick(x, y) {
    if (run.state === 'title') {
      beginRun();
      return;
    }
    if (run.state === 'cleared' || run.state === 'complete') {
      if (run.clearedAt > 0.5) {
        clearParticles();
        if (run.state === 'complete') beginRun();
        else startFloor(run, run.floorIndex + 1);
      }
      return;
    }
    if (atlas) {
      atlas = false;
      return;
    }
    const hit = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) {
      if (hit.name === 'pick') swingPick(run);
      if (hit.name === 'compass') useCompass(run);
      return;
    }
    const { view } = layout();
    if (x > view.x + view.w) return;
    const cam = cameraFor(run, view);
    const tx = Math.floor((x - view.x + cam.x) / TILE);
    const ty = Math.floor((y - view.y + cam.y) / TILE);
    const dx = tx - run.player.x;
    const dy = ty - run.player.y;
    if (Math.abs(dx) + Math.abs(dy) === 1 && tileAt(run.floor.maze, tx, ty) === WALL && run.picks > 0) {
      breakWall(run, dx, dy);
      return;
    }
    planWalk(run, tx, ty);
  },
});

function draw(now) {
  const { view, panel } = layout();
  ctx.clearRect(0, 0, width, height);
  if (run.state === 'title') {
    drawTitle(ctx, width, height, run, now, backdrop);
    return;
  }
  drawMazeView(ctx, run, view, now);
  drawFloorBanner(ctx, run, view);
  buttons = drawPanel(ctx, run, panel, now);
  if (atlas) drawAtlas(ctx, run, width, height, now);
  if (run.state === 'cleared' || run.state === 'complete') drawClearedCard(ctx, run, width, height, now);
}

resize();
window.addEventListener('resize', resize);

if (shot) {
  const frozen = 1.2;
  draw(frozen);
  document.body.dataset.ready = '1';
} else {
  let last = performance.now();
  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (run.state === 'play' && !atlas) {
      const move = input.heldMove();
      if (move && run.player.t >= 1 && run.walkRoute.length === 0) tryMove(run, move[0], move[1]);
    }
    if (!atlas) updateRun(run, dt);
    handleEvents();
    updateParticles(dt);
    draw(t / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// A read-only handle for automated play-tests (tools/playtest.mjs): the live run, nothing more.
window.quillRun = () => run;
