// Tiny WebAudio synth: sword hits, misses, heals, level-ups and turn
// banners. No audio files, no network — oscillators only.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "triangle", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur = 0.14, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1600;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, "sine", 0.06); },
  move() { tone(300, 0.09, "sine", 0.045, 420); },
  hit() { noiseBurst(0.13, 0.13); tone(180, 0.14, "square", 0.07, 90); },
  crit() { noiseBurst(0.2, 0.16); tone(880, 0.22, "sawtooth", 0.08, 220); },
  miss() { tone(520, 0.16, "sine", 0.06, 240); },
  death() { tone(320, 0.4, "triangle", 0.11, 60); },
  heal() { tone(523, 0.16, "sine", 0.08); tone(784, 0.2, "sine", 0.08, null, 0.1); },
  fire() { noiseBurst(0.34, 0.14); tone(140, 0.3, "sawtooth", 0.06, 60); },
  shield() { tone(440, 0.18, "triangle", 0.09); tone(554, 0.22, "triangle", 0.08, null, 0.08); },
  levelup() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, "triangle", 0.09, null, i * 0.09)); },
  banner() { tone(392, 0.22, "triangle", 0.1); tone(587, 0.3, "triangle", 0.1, null, 0.13); },
  enemyBanner() { tone(196, 0.3, "sawtooth", 0.07); tone(147, 0.36, "sawtooth", 0.07, null, 0.14); },
  victory() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, "triangle", 0.1, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "triangle", 0.1, null, i * 0.18)); },
};
