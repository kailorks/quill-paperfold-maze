// Procedural Web Audio sound engine: soft paper footsteps, hollow cold-draft whispers,
// metallic paper-shears snip, wax flare ignition, origami fold swoop, and victory fanfare.

export function wakeAudioEngine() {
  if (!audioCtx) {
    try {
      audioCtx = new AudioContext();
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

export function playMazeSound(event) {
  switch (event.type) {
    case 'step':
      playPaperNoise(0.045, 0.045, 950 + Math.random() * 380);
      break;
    case 'bump':
      playTone(115, 0.08, 'square', 0.045);
      break;
    case 'locked':
      playTone(230, 0.08, 'square', 0.055);
      playTone(175, 0.12, 'square', 0.055, 0.08);
      break;
    case 'draft':
      playPaperNoise(0.24, 0.075, 460);
      playTone(148, 0.22, 'sine', 0.045, 0, -28);
      break;
    case 'deadend':
      playTone(96, 0.34, 'triangle', 0.18, 0, -42);
      playPaperNoise(0.18, 0.12, 390);
      break;
    case 'pickup':
      playTone(event.item === 'key' ? 660 : 880, 0.12, 'triangle', 0.11);
      playTone(event.item === 'key' ? 990 : 1320, 0.18, 'triangle', 0.095, 0.08);
      break;
    case 'unlock':
      playTone(520, 0.1, 'sawtooth', 0.055);
      playTone(780, 0.24, 'triangle', 0.1, 0.06);
      break;
    case 'shear':
      playPaperNoise(0.22, 0.24, 2800);
      playTone(620, 0.09, 'sawtooth', 0.06, 0, -260);
      playTone(980, 0.11, 'triangle', 0.07, 0.06, 180);
      break;
    case 'compass':
      [0, 0.065, 0.13].forEach((d, i) => playTone(580 + i * 210, 0.24, 'sine', 0.08, d));
      break;
    case 'flare':
      playPaperNoise(0.16, 0.11, 1600);
      playTone(440, 0.22, 'triangle', 0.09, 0.03, 180);
      break;
    case 'smudged':
      playTone(185, 0.48, 'sawtooth', 0.085, 0, -125);
      playPaperNoise(0.36, 0.16, 480);
      break;
    case 'fold':
      playPaperNoise(0.28, 0.15, 2900);
      [330, 440, 660, 880].forEach((f, i) => playTone(f, 0.18, 'triangle', 0.075, i * 0.05));
      break;
    case 'arm':
      playTone(420, 0.06, 'square', 0.04);
      break;
    case 'exit':
      [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.34, 'triangle', 0.12, i * 0.095));
      break;
    default:
      break;
  }
}

let audioCtx = null;

function playTone(freq, len, type = 'sine', vol = 0.1, delay = 0, slide = 0) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + len);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

function playPaperNoise(len, vol = 0.14, cutoff = 1200) {
  if (!audioCtx) return;
  const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * len), audioCtx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i += 1) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = audioCtx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(audioCtx.destination);
  src.start();
}
