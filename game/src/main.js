// Entrypoint for Quill & the Paperfold Maze: binds canvas sizing, animation loop, keyboard and
// mouse routing, hover path previews, and event dispatch to audio and particles.
import { WALL, carvePaperfoldMaze, tileAt } from './maze-generator.js';
import { createSeededRandom } from './seeded-random.js';
import { createMazeRun, planClickWalk, previewHoverWalk, relightMaze, startChapterFloor, tryMoveQuill, updateMazeRun } from './run-state.js';
import { armPaperShears, castAriadneCompass, dropWaxLanternFlare, shearWallShortcut } from './route-tools.js';
import { evaluateCorridorDraft } from './dead-end-sense.js';
import { TILE, cameraFor, renderPaperfoldWorld } from './maze-renderer.js';
import { formatClock, renderCartographerHud, renderChapterBanner } from './hud-panel.js';
import { renderGrandAtlas } from './cartographer-map.js';
import { renderTitleFolio, renderVictoryFolio } from './finish-folio.js';
import { bindMazeControls } from './input.js';
import { playMazeSound, wakeAudioEngine } from './audio-synth.js';
import { clearWorldParticles, emitFloatLabel, emitPaperBurst, updateWorldParticles } from './particles.js';
import { buildCuratedShot } from './scene-shots.js';
import { UI_COLORS } from './palette.js';

export function bootstrapPaperfoldMaze() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seedParam = Number(params.get('seed'));

  let width = 0;
  let height = 0;
  let run = shot ? buildCuratedShot(shot, seedParam || 11) : createMazeRun(seedParam || Math.floor(Math.random() * 1e9));
  let atlasOpen = Boolean(run.atlas);
  let hudButtons = [];
  const titleBackdrop = carvePaperfoldMaze(28, 17, createSeededRandom(run.seed + 7));

  const announce = (msg) => {
    statusEl.textContent = msg;
  };

  const computeLayout = () => {
    const panelW = Math.round(Math.min(416, Math.max(336, width * 0.305)));
    return {
      view: { x: 0, y: 0, w: width - panelW, h: height },
      panel: { x: width - panelW, y: 0, w: panelW, h: height },
    };
  };

  const resizeCanvas = () => {
    const dpr = shot ? 1 : Math.min(2, window.devicePixelRatio || 1);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const startNewRun = () => {
    clearWorldParticles();
    atlasOpen = false;
    run = createMazeRun(Math.floor(Math.random() * 1e9));
    startChapterFloor(run, 0);
  };

  const triggerShears = () => {
    if (armPaperShears(run)) {
      run.runShortcuts += 1;
      relightMaze(run);
      evaluateCorridorDraft(run);
    }
  };

  const triggerFlare = () => {
    if (dropWaxLanternFlare(run)) relightMaze(run);
  };

  const controls = bindMazeControls(canvas, {
    onAny: wakeAudioEngine,
    onMove([dx, dy]) {
      if (run.state === 'play' && !atlasOpen) {
        run.walkRoute = [];
        tryMoveQuill(run, dx, dy);
      }
    },
    onAction(code) {
      if (run.state === 'title') {
        if (code === 'Enter' || code === 'Space') startNewRun();
        return;
      }
      if ((run.state === 'cleared' || run.state === 'complete') && run.clearedAt > 0.45) {
        if (code === 'Enter' || code === 'Space') {
          clearWorldParticles();
          if (run.state === 'complete') startNewRun();
          else startChapterFloor(run, run.floorIndex + 1);
        } else if (code === 'KeyR' && run.state === 'cleared') {
          clearWorldParticles();
          startChapterFloor(run, run.floorIndex);
        }
        return;
      }
      if (code === 'KeyM') {
        atlasOpen = !atlasOpen;
        return;
      }
      if (run.state !== 'play' || atlasOpen) return;
      if (code === 'KeyE' || code === 'Space') triggerShears();
      if (code === 'KeyQ') castAriadneCompass(run);
      if (code === 'KeyF') triggerFlare();
      if (code === 'KeyR') {
        clearWorldParticles();
        startChapterFloor(run, run.floorIndex);
      }
    },
    onClick(x, y) {
      if (run.state === 'title') {
        startNewRun();
        return;
      }
      if (run.state === 'cleared' || run.state === 'complete') {
        if (run.clearedAt > 0.45) {
          clearWorldParticles();
          if (run.state === 'complete') startNewRun();
          else startChapterFloor(run, run.floorIndex + 1);
        }
        return;
      }
      if (atlasOpen) {
        atlasOpen = false;
        return;
      }
      const hit = hudButtons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) {
        if (hit.name === 'shears') triggerShears();
        if (hit.name === 'compass') castAriadneCompass(run);
        if (hit.name === 'flare') triggerFlare();
        return;
      }
      const { view } = computeLayout();
      if (x > view.x + view.w) return;
      const cam = cameraFor(run, view);
      const tx = Math.floor((x - view.x + cam.x) / TILE);
      const ty = Math.floor((y - view.y + cam.y) / TILE);
      const dx = tx - run.player.x;
      const dy = ty - run.player.y;
      if (Math.abs(dx) + Math.abs(dy) === 1 && tileAt(run.floor.maze, tx, ty) === WALL && run.shears > 0) {
        if (shearWallShortcut(run, dx, dy)) {
          run.runShortcuts += 1;
          relightMaze(run);
          evaluateCorridorDraft(run);
        }
        return;
      }
      planClickWalk(run, tx, ty);
    },
    onHover(x, y) {
      if (run.state !== 'play' || atlasOpen || x < 0) {
        run.hoverTile = null;
        run.hoverRoute = [];
        return;
      }
      const { view } = computeLayout();
      if (x > view.x + view.w) {
        run.hoverTile = null;
        run.hoverRoute = [];
        return;
      }
      const cam = cameraFor(run, view);
      const tx = Math.floor((x - view.x + cam.x) / TILE);
      const ty = Math.floor((y - view.y + cam.y) / TILE);
      run.hoverTile = [tx, ty];
      previewHoverWalk(run, tx, ty);
    },
  });

  const renderFrame = (now) => {
    const { view, panel } = computeLayout();
    ctx.clearRect(0, 0, width, height);
    if (run.state === 'title') {
      renderTitleFolio(ctx, width, height, run, now, titleBackdrop);
      return;
    }
    renderPaperfoldWorld(ctx, run, view, now);
    renderChapterBanner(ctx, run, view);
    hudButtons = renderCartographerHud(ctx, run, panel, now);
    if (atlasOpen) renderGrandAtlas(ctx, run, width, height, now, formatClock);
    if (run.state === 'cleared' || run.state === 'complete') renderVictoryFolio(ctx, run, width, height, now);
  };

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  window.quillRun = () => run;

  if (shot) {
    renderFrame(1.35);
    document.body.dataset.ready = '1';
    return;
  }

  let prev = performance.now();
  const loop = (ts) => {
    const dt = Math.min(0.05, (ts - prev) / 1000);
    prev = ts;
    if (run.state === 'play' && !atlasOpen) {
      const held = controls.heldMove();
      if (held && run.player.t >= 1 && run.walkRoute.length === 0) tryMoveQuill(run, held[0], held[1]);
    }
    if (!atlasOpen) updateMazeRun(run, dt);
    dispatchRunEvents(run, announce);
    updateWorldParticles(dt);
    renderFrame(ts / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

export function dispatchRunEvents(run, announce) {
  for (const ev of run.events) {
    playMazeSound(ev);
    if (ev.type === 'pickup') {
      const labels = {
        key: 'Brass Key Found!',
        ink: '+46% Candle Oil',
        shears: '+1 Paper Shears',
        compass: '+1 Ariadne Compass',
        flare: '+1 Wax Flare',
      };
      const color = ev.item === 'key' ? UI_COLORS.brass : ev.item === 'compass' ? UI_COLORS.compass : '#bcd8ff';
      emitFloatLabel(ev.x, ev.y, labels[ev.item], color);
      emitPaperBurst(ev.x, ev.y, color, 18, 2.8);
      announce(labels[ev.item]);
    } else if (ev.type === 'deadend') {
      emitFloatLabel(ev.x, ev.y, `Dead End · -${ev.oilLoss}% Oil`, '#ff947a');
      emitPaperBurst(ev.x, ev.y, '#c42e26', 14, 2.4);
      announce('Dead end. A cold draft gutters your candle and stamps the map.');
    } else if (ev.type === 'shear') {
      const note = ev.savedSteps > 0 ? `Shears · -${ev.savedSteps} steps!` : 'Shortcut sheared!';
      emitPaperBurst(ev.x, ev.y, UI_COLORS.brass, 26, 3.6);
      emitFloatLabel(ev.x, ev.y, note, UI_COLORS.brass);
      announce(note);
    } else if (ev.type === 'flare') {
      emitPaperBurst(ev.x, ev.y, UI_COLORS.flareGlow, 20, 2.6);
      emitFloatLabel(ev.x, ev.y, 'Wax Flare lit · Smudges warded', UI_COLORS.flareGlow);
      announce('Wax lantern flare dropped.');
    } else if (ev.type === 'locked') {
      emitFloatLabel(ev.x, ev.y, 'Gate locked · Find brass key', UI_COLORS.brass);
      announce('Locked gate. Find the brass key.');
    } else if (ev.type === 'unlock') {
      emitPaperBurst(ev.x, ev.y, UI_COLORS.okGreen, 22, 3.1);
      emitFloatLabel(ev.x, ev.y, 'Brass Gate Unlocked!', UI_COLORS.okGreen);
    } else if (ev.type === 'smudged') {
      emitPaperBurst(run.player.x, run.player.y, '#33207a', 34, 4.1);
      emitFloatLabel(run.player.x, run.player.y, 'Smudged! -18% Oil & Map Smeared', '#d4c2ff');
      announce('An ink smudge struck Quill.');
    } else if (ev.type === 'fold') {
      emitPaperBurst(run.player.x, run.player.y, UI_COLORS.foldTop, 28, 3.3);
      emitFloatLabel(run.player.x, run.player.y, `Fold Lever · ${ev.shifted} Walls Shifted!`, '#ffd584');
      announce('Fold lever pulled; the paper maze refolded.');
    } else if (ev.type === 'exit') {
      emitPaperBurst(run.player.x, run.player.y, UI_COLORS.exit, 42, 4.6);
      announce(`Chapter cleared with ${ev.stars} stars (${ev.rank}-rank).`);
    } else if (ev.type === 'floor') {
      announce(`Chapter ${ev.index + 1}: ${run.floor.plan.name}`);
    }
  }
  run.events.length = 0;
}

bootstrapPaperfoldMaze();
