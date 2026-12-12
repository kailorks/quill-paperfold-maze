// Keyboard and mouse: held movement keys (the latest one pressed wins, and holding repeats steps),
// one-shot action keys, and clicks in canvas pixels.
const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function listenForInput(canvas, handlers) {
  const held = [];
  window.addEventListener('keydown', (e) => {
    handlers.onAny();
    const move = MOVES[e.code];
    if (move) {
      e.preventDefault();
      if (!held.includes(e.code)) held.push(e.code);
      if (!e.repeat) handlers.onMove(move);
      return;
    }
    if (e.repeat) return;
    if (['Space', 'Enter'].includes(e.code)) e.preventDefault();
    handlers.onAction(e.code);
  });
  window.addEventListener('keyup', (e) => {
    const i = held.indexOf(e.code);
    if (i >= 0) held.splice(i, 1);
  });
  window.addEventListener('blur', () => {
    held.length = 0;
  });
  canvas.addEventListener('mousedown', (e) => {
    handlers.onAny();
    const r = canvas.getBoundingClientRect();
    handlers.onClick(e.clientX - r.left, e.clientY - r.top);
  });
  return {
    /** The direction of the most recently pressed key still held, or null. */
    heldMove() {
      return held.length ? MOVES[held[held.length - 1]] : null;
    },
  };
}
