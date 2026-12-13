// Every sound is synthesised with Web Audio when it plays: soft paper steps, a dull thud at a
// dead end, a chime for pickups, a crunch for the pickaxe, and a rising fanfare at the door.
let audio = null;

export function wakeAudio() {
  if (!audio) {
    try {
      audio = new AudioContext();
    } catch {
      audio = null;
    }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}

function tone(freq, length, type = 'sine', volume = 0.12, delay = 0, slide = 0) {
  if (!audio) return;
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

function noise(length, volume = 0.15, cutoff = 1200) {
  if (!audio) return;
  const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * length), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = audio.createBufferSource();
  src.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = audio.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(audio.destination);
  src.start();
}

/** Plays the sound for one run event. */
export function playEvent(event) {
  switch (event.type) {
    case 'step':
      noise(0.05, 0.05, 900 + Math.random() * 400);
      break;
    case 'bump':
      tone(110, 0.09, 'square', 0.05);
      break;
    case 'locked':
      tone(220, 0.08, 'square', 0.06);
      tone(180, 0.12, 'square', 0.06, 0.08);
      break;
    case 'deadend':
      tone(95, 0.35, 'triangle', 0.2, 0, -40);
      noise(0.18, 0.12, 400);
      break;
    case 'pickup':
      tone(event.item === 'key' ? 660 : 880, 0.12, 'triangle', 0.12);
      tone(event.item === 'key' ? 990 : 1320, 0.18, 'triangle', 0.1, 0.08);
      break;
    case 'unlock':
      tone(520, 0.1, 'sawtooth', 0.06);
      tone(780, 0.25, 'triangle', 0.1, 0.06);
      break;
    case 'break':
      noise(0.3, 0.3, 2200);
      tone(140, 0.2, 'square', 0.08, 0, -60);
      break;
    case 'compass':
      [0, 0.07, 0.14].forEach((d, i) => tone(600 + i * 200, 0.25, 'sine', 0.08, d));
      break;
    case 'smudged':
      tone(180, 0.5, 'sawtooth', 0.09, 0, -120);
      noise(0.4, 0.18, 500);
      break;
    case 'fold':
      noise(0.25, 0.14, 3000);
      [330, 440, 660].forEach((f, i) => tone(f, 0.2, 'triangle', 0.08, i * 0.06));
      break;
    case 'arm':
      tone(400, 0.06, 'square', 0.04);
      break;
    case 'exit':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, i * 0.1));
      break;
    default:
      break;
  }
}
