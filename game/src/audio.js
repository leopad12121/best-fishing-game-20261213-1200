// Synthesized lagoon sounds: cast whoosh, plop, nibble ticks, the reel's
// click, a splash on the landing, and a soft two-note catch chime.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, filterFreq, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  cast() { noise(0.35, 900, 0.06); },
  plop() { tone(320, 0.18, 'sine', 0.14, 90); noise(0.12, 600, 0.05); },
  nibble() { tone(880, 0.05, 'triangle', 0.05); },
  bite() { tone(520, 0.22, 'triangle', 0.16, 980); noise(0.2, 1400, 0.08); },
  reel() { tone(1500, 0.03, 'square', 0.015); },
  splash() { noise(0.4, 800, 0.14); tone(240, 0.3, 'sine', 0.1, 70); },
  snap() { noise(0.08, 2600, 0.16); tone(190, 0.25, 'sawtooth', 0.06, 60); },
  caught() { tone(523, 0.16, 'triangle', 0.12); tone(784, 0.28, 'triangle', 0.12, null, 0.13); },
  coin() { tone(1320, 0.09, 'square', 0.05); tone(1760, 0.16, 'square', 0.05, null, 0.07); },
  click() { tone(660, 0.05, 'triangle', 0.06); },
};
