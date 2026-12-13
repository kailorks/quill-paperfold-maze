// Responsive keyboard and mouse input: latest-held movement priority stack, one-shot action
// keys (Shears, Compass, Wax Flare, Atlas, Restart), mouse clicks, and live hover tracking.

export function bindMazeControls(canvas, handlers) {
  const held = [];

  window.addEventListener('keydown', (ev) => {
    handlers.onAny();
    const move = MOVE_KEYS[ev.code];
    if (move) {
      ev.preventDefault();
      if (!held.includes(ev.code)) held.push(ev.code);
      if (!ev.repeat) handlers.onMove(move);
      return;
    }
    if (ev.repeat) return;
    if (ev.code === 'Space' || ev.code === 'Enter') ev.preventDefault();
    handlers.onAction(ev.code);
  });

  window.addEventListener('keyup', (ev) => {
    const idx = held.indexOf(ev.code);
    if (idx >= 0) held.splice(idx, 1);
  });

  window.addEventListener('blur', () => {
    held.length = 0;
  });

  canvas.addEventListener('mousedown', (ev) => {
    if (ev.button !== 0) return;
    handlers.onAny();
    const rect = canvas.getBoundingClientRect();
    handlers.onClick(ev.clientX - rect.left, ev.clientY - rect.top);
  });

  canvas.addEventListener('mousemove', (ev) => {
    if (!handlers.onHover) return;
    const rect = canvas.getBoundingClientRect();
    handlers.onHover(ev.clientX - rect.left, ev.clientY - rect.top);
  });

  canvas.addEventListener('mouseleave', () => {
    if (handlers.onHover) handlers.onHover(-1, -1);
  });

  return {
    heldMove() {
      return held.length > 0 ? MOVE_KEYS[held[held.length - 1]] : null;
    },
  };
}

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};
