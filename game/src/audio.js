// WebAudio synth sound effects and a tiny bass-pulse music loop.
// No audio files: every sound is synthesized, so the game loads nothing
// over the network. The context is created lazily on the first user
// gesture (browsers block audio before interaction).

let ctx = null;
let master = null;
let musicTimer = null;
let muted = false;
let musicOn = false;

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  return muted;
}

export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, lowpass) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  shoot() { tone(880, 0.09, 'square', 0.10, 220); },
  enemyShoot() { tone(320, 0.12, 'sawtooth', 0.05, 140); },
  explode(big) {
    noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1600);
    tone(big ? 160 : 220, big ? 0.45 : 0.25, 'sine', 0.35, 40);
  },
  hit() { noise(0.12, 0.25, 2400); tone(140, 0.15, 'sawtooth', 0.2, 60); },
  pickup() { tone(660, 0.09, 'sine', 0.22); setTimeout(() => tone(990, 0.12, 'sine', 0.22), 70); },
  powerup() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.22), i * 60)); },
  waveClear() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.25), i * 90)); },
  bossAlarm() { tone(110, 0.5, 'sawtooth', 0.3, 55); tone(165, 0.5, 'sawtooth', 0.2, 82); },
  gameOver() { [440, 349, 293, 220].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.25), i * 160)); },
  comboLost() { tone(300, 0.2, 'sine', 0.15, 120); },
};

// Minimal dark-synth bass pulse: a looping 8-step pattern at 132 BPM.
const BASS = [55, 0, 55, 65.4, 55, 0, 82.4, 73.4];
let step = 0;
export function startMusic() {
  if (musicOn || muted) return;
  const c = ensureCtx();
  if (!c) return;
  musicOn = true;
  const stepMs = 60000 / 132 / 2;
  musicTimer = setInterval(() => {
    if (muted) return;
    const f = BASS[step % BASS.length];
    step++;
    if (f) tone(f, 0.22, 'sawtooth', 0.10);
    if (step % 16 === 14) tone(1760, 0.06, 'sine', 0.03);
  }, stepMs);
}

export function stopMusic() {
  musicOn = false;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
