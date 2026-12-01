// NEON VOID BLITZ — boot, game loop and mode state machine.
// One clear job: own the frame loop, read input edges, and hand the world
// to update() and render() each frame.

import { W, H, BEST_KEY } from './config.js';
import { makeRng, liveRng } from './random.js';
import { createInput } from './input.js';
import { createState, initStars, spawnPlayer, startGame, update } from './world.js';
import { render } from './render.js';
import { setupShot } from './shots.js';
import { unlockAudio, toggleMute, startMusic, stopMusic, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotKind = params.get('shot');
const seedParam = params.get('seed');
const rng = shotKind ? makeRng(Number(seedParam || 1337)) : liveRng;

const state = createState(rng);
initStars(state);
spawnPlayer(state);
state.mode = 'title';
try {
  const saved = Number(localStorage.getItem(BEST_KEY) || '0');
  if (Number.isFinite(saved) && saved > 0) state.best = saved;
} catch (e) { /* private mode */ }

const input = createInput(canvas);

if (shotKind) {
  setupShot(state, shotKind);
} else {
  // Title screen ambience: a few drifters drifting behind the title.
  state.enemies = [];
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;

  const pressed = input.consumePressed();
  const wantStart = pressed.has('enter') || pressed.has('click') || pressed.has(' ');
  const wantPause = pressed.has('p') || pressed.has('escape');
  const wantRestart = pressed.has('r');
  if (pressed.has('m')) {
    const m = toggleMute();
    if (m) stopMusic(); else if (state.mode === 'playing') startMusic();
  }

  if (state.mode === 'title' && wantStart) {
    unlockAudio();
    startMusic();
    startGame(state);
  } else if (state.mode === 'playing' && wantPause) {
    state.mode = 'paused';
    stopMusic();
  } else if (state.mode === 'paused' && (wantPause || wantStart)) {
    state.mode = 'playing';
    unlockAudio();
    startMusic();
  } else if (state.mode === 'paused' && wantRestart) {
    unlockAudio();
    startMusic();
    startGame(state);
  } else if (state.mode === 'over' && wantStart) {
    unlockAudio();
    startMusic();
    startGame(state);
  } else if (state.mode === 'playing' && wantRestart) {
    startGame(state);
  }

  // First click anywhere also unlocks audio.
  if (pressed.has('click')) unlockAudio();

  update(state, dt, input);
  render(ctx, state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Keep the best score fresh if the player quits mid-run.
window.addEventListener('beforeunload', () => {
  try {
    if (state.score > state.best) localStorage.setItem(BEST_KEY, String(state.score));
  } catch (e) { /* private mode */ }
});
