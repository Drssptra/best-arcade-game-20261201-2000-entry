// Screenshot scenes: deterministic, dense mid-action setups driven by the
// ?shot= URL parameter. The game itself runs live from each setup, so the
// captured frame is a real render of the game's own code — never a mockup.
//   ?shot=action  — wave 4, combo x12, arena full of enemies, bullets, loot
//   ?shot=boss    — wave 5 boss fight, VOID MAW with HP bar, escorts, loot
//   ?shot=end     — game-over screen with a final score and run stats
//   ?shot=start   — title screen with the enemy roster
// A fixed seed keeps the layout reproducible.

import { W, H, ENEMIES } from './config.js';
import { spawnPlayer, startGame, nextWave, setBanner, addText, burst } from './world.js';

function placeEnemy(state, type, x, y, tough) {
  const def = ENEMIES[type];
  const e = {
    type, def, x, y, vx: 0, vy: 0, hp: def.hp, maxHp: def.hp,
    radius: def.radius, fireTimer: state.rng.range(0.6, 2),
    t: state.rng.range(0, Math.PI * 2), seed: state.rng.range(0, 100),
    hitFlash: 0, angle: Math.PI / 2,
  };
  // Staged scenes: escorts are tougher so the frame stays crowded.
  if (tough) { e.hp = 8; e.maxHp = 8; }
  if (type === 'boss') { state.boss = e; e.hp = 120; e.maxHp = 120; }
  state.enemies.push(e);
  return e;
}

function placePowerup(state, kind, x, y, color, label) {
  state.powerups.push({
    kind, x, y, vx: 0, vy: 30, t: 0, life: 11, radius: 13, label, color,
  });
}

function seedBullets(state, n) {
  const p = state.player;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + state.rng.range(-0.5, 0.5);
    const d = state.rng.range(60, 420);
    state.bullets.push({
      x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d,
      vx: Math.cos(a) * 780, vy: Math.sin(a) * 780,
      radius: 5, life: 1.1, damage: 1,
    });
  }
  for (let i = 0; i < 6; i++) {
    const e = state.enemies[Math.floor(state.rng.next() * state.enemies.length)];
    if (!e) break;
    const a = state.rng.range(0, Math.PI * 2);
    state.enemyBullets.push({
      x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 30,
      vx: Math.cos(a) * 220, vy: Math.sin(a) * 220,
      radius: 5, life: 4, damage: 1,
    });
  }
}

function seedParticles(state) {
  burst(state, 640, 260, '#ff5da2', 26, 300);
  burst(state, 420, 320, '#2ee6ff', 20, 260);
  burst(state, 880, 200, '#ffb02e', 20, 260);
}

export function setupShot(state, kind) {
  state.demo = true;
  state.autoFire = true;
  if (kind === 'start') {
    state.mode = 'title';
    state.best = 12480;
    return;
  }
  if (kind === 'end') {
    startGame(state);
    state.wave = 6;
    state.score = 24860;
    state.best = 24860;
    state.kills = 214;
    state.comboBest = 14;
    state.stats = { wavesCleared: 5, gems: 9, powerupsTaken: 17 };
    state.shotsFired = 640;
    state.lives = 0;
    state.mode = 'over';
    state.banner = null;
    state.bannerTimer = 0;
    state.player.alive = false;
    state.enemies = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.powerups = [];
    return;
  }
  if (kind === 'boss') {
    startGame(state);
    state.wave = 5;
    state.waveState = 'active';
    state.score = 18230;
    state.best = 18230;
    state.combo = 9;
    state.comboTimer = 2.5;
    state.comboBest = 12;
    state.kills = 96;
    state.lives = 2;
    state.player.x = W / 2; state.player.y = H - 150;
    state.player.shield = 6;
    state.player.spread = 8;
    state.player.invuln = 999; // screenshot scene: the pilot holds the line
    state.spawnQueue = [];
    placeEnemy(state, 'boss', W / 2, 170);
    placeEnemy(state, 'weaver', 300, 260, true);
    placeEnemy(state, 'weaver', 980, 260, true);
    placeEnemy(state, 'spitter', 220, 380, true);
    placeEnemy(state, 'spitter', 1060, 380, true);
    placeEnemy(state, 'stinger', 420, 300, true);
    placeEnemy(state, 'stinger', 860, 300, true);
    placeEnemy(state, 'drifter', 540, 200, true);
    placeEnemy(state, 'drifter', 740, 200, true);
    placePowerup(state, 'shield', 700, 470, '#2ee6ff', 'SHIELD');
    placePowerup(state, 'rapid', 560, 430, '#ffe14d', 'RAPID FIRE');
    placePowerup(state, 'gem', 640, 520, '#b78cff', 'VOID GEM');
    seedBullets(state, 10);
    seedParticles(state);
    addText(state, 640, 300, '+1500', '#ff2e4d', 19);
    addText(state, 420, 280, 'COMBO x9', '#ffe14d', 16);
    setBanner(state, 'WAVE 5 — VOID MAW APPROACHES', '#ff2e4d');
    return;
  }
  // Default: action.
  startGame(state);
  state.wave = 4;
  state.waveState = 'active';
  state.score = 12480;
  state.best = 12480;
  state.combo = 12;
  state.comboTimer = 2.5;
  state.comboBest = 12;
  state.kills = 87;
  state.lives = 3;
  state.player.x = W / 2; state.player.y = H - 170;
  state.player.rapid = 9;
  state.player.spread = 7;
  state.spawnQueue = ['drifter', 'stinger', 'weaver', 'drifter'];
  placeEnemy(state, 'drifter', 300, 190);
  placeEnemy(state, 'drifter', 700, 150);
  placeEnemy(state, 'stinger', 480, 260);
  placeEnemy(state, 'stinger', 830, 290);
  placeEnemy(state, 'weaver', 560, 210);
  placeEnemy(state, 'weaver', 960, 180);
  placeEnemy(state, 'spitter', 220, 330);
  placeEnemy(state, 'spitter', 1060, 320);
  placeEnemy(state, 'bulwark', 640, 170);
  placeEnemy(state, 'drifter', 380, 120);
  placeEnemy(state, 'stinger', 760, 120);
  placeEnemy(state, 'weaver', 150, 220);
  placePowerup(state, 'rapid', 520, 420, '#ffe14d', 'RAPID FIRE');
  placePowerup(state, 'spread', 760, 450, '#ff9d2e', 'SPREAD SHOT');
  placePowerup(state, 'gem', 640, 380, '#b78cff', 'VOID GEM');
  placePowerup(state, 'shield', 880, 500, '#2ee6ff', 'SHIELD');
  seedBullets(state, 14);
  seedParticles(state);
  addText(state, 700, 190, '+1200', '#ff5da2', 19);
  addText(state, 480, 240, 'COMBO x12', '#ffe14d', 16);
  setBanner(state, 'WAVE 4', '#2ee6ff');
}
