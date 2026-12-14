// Bannerfall sound: every effect is a WebAudio oscillator, no audio files.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain || 0.08, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain, delay) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.05, 880); },
  move() { tone(220, 0.09, 'sine', 0.035, 180); noiseBurst(0.05, 0.02); },
  step() { noiseBurst(0.04, 0.018); },
  swing() { noiseBurst(0.12, 0.05); tone(320, 0.12, 'sawtooth', 0.02, 90); },
  bow() { tone(900, 0.14, 'triangle', 0.045, 240); },
  magic() { tone(520, 0.28, 'sine', 0.06, 1240); tone(780, 0.22, 'triangle', 0.04, 1560, 0.05); },
  hit() { noiseBurst(0.14, 0.11); tone(140, 0.16, 'square', 0.05, 70); },
  crit() { noiseBurst(0.2, 0.14); tone(980, 0.2, 'square', 0.05, 180); tone(1470, 0.16, 'triangle', 0.05, 2200, 0.03); },
  miss() { tone(480, 0.16, 'sine', 0.04, 210); },
  heal() { tone(523, 0.24, 'sine', 0.05); tone(659, 0.24, 'sine', 0.05, null, 0.09); tone(784, 0.34, 'sine', 0.055, null, 0.18); },
  guard() { tone(196, 0.2, 'triangle', 0.07, 147); tone(392, 0.18, 'triangle', 0.04, null, 0.04); },
  death() { tone(330, 0.5, 'sawtooth', 0.05, 55); noiseBurst(0.3, 0.06, 0.05); },
  turnPlayer() { tone(440, 0.12, 'triangle', 0.05); tone(660, 0.16, 'triangle', 0.05, null, 0.1); },
  turnEnemy() { tone(220, 0.16, 'triangle', 0.06); tone(185, 0.22, 'triangle', 0.06, null, 0.12); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.07, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.06, null, i * 0.18)); },
  denied() { tone(160, 0.14, 'square', 0.04, 120); },
};
