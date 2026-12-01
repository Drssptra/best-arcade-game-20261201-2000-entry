// NEON VOID BLITZ — world simulation: player, enemies, bullets, loot,
// particles, waves, boss, combos and scoring. Pure state + update; all
// drawing lives in render.js, all sound in audio.js.

import { W, H, ARENA_MARGIN, PLAYER, ENEMIES, POWERUPS, DROP_CHANCE, COMBO_WINDOW, COMBO_MAX, waveComposition, waveClearBonus } from './config.js';
import { sfx } from './audio.js';

export function createState(rng) {
  return {
    rng,
    mode: 'title', // title | playing | paused | over
    time: 0,
    score: 0,
    best: 0,
    kills: 0,
    shotsFired: 0,
    wave: 0,
    waveState: 'idle', // idle | active | clear | boss
    waveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    enemiesLeft: 0,
    combo: 0,
    comboTimer: 0,
    comboBest: 0,
    lives: PLAYER.lives,
    player: null,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    powerups: [],
    particles: [],
    texts: [],
    stars: [],
    shake: 0,
    flash: 0,
    banner: null,
    bannerTimer: 0,
    boss: null,
    autoFire: false,
    demo: false,
    stats: { wavesCleared: 0, gems: 0, powerupsTaken: 0 },
  };
}

export function initStars(state) {
  state.stars = [];
  for (let i = 0; i < 130; i++) {
    state.stars.push({
      x: state.rng.range(0, W), y: state.rng.range(0, H),
      z: state.rng.range(0.2, 1), size: state.rng.range(0.6, 2.2),
      tw: state.rng.range(0, Math.PI * 2),
    });
  }
}

export function spawnPlayer(state) {
  state.player = {
    x: W / 2, y: H - 130, vx: 0, vy: 0,
    angle: -Math.PI / 2, radius: PLAYER.radius,
    fireTimer: 0, shield: 0, invuln: PLAYER.respawnShield,
    rapid: 0, spread: 0, magnet: 0, alive: true, thrust: 0,
  };
}

export function startGame(state) {
  state.score = 0;
  state.kills = 0;
  state.shotsFired = 0;
  state.wave = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.comboBest = 0;
  state.lives = PLAYER.lives;
  state.enemies = [];
  state.bullets = [];
  state.enemyBullets = [];
  state.powerups = [];
  state.particles = [];
  state.texts = [];
  state.boss = null;
  state.shake = 0;
  state.flash = 0;
  state.stats = { wavesCleared: 0, gems: 0, powerupsTaken: 0 };
  spawnPlayer(state);
  state.mode = 'playing';
  nextWave(state);
}

export function nextWave(state) {
  state.wave += 1;
  state.spawnQueue = state.rng ? shuffle(state.spawnQueue = waveComposition(state.wave), state.rng) : waveComposition(state.wave);
  state.spawnTimer = 0.4;
  state.enemiesLeft = state.spawnQueue.length;
  state.waveState = 'active';
  const isBoss = state.wave % 5 === 0;
  setBanner(state, isBoss ? `WAVE ${state.wave} — VOID MAW APPROACHES` : `WAVE ${state.wave}`, isBoss ? '#ff2e4d' : '#2ee6ff');
  if (isBoss) sfx.bossAlarm();
}

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function setBanner(state, text, color) {
  state.banner = { text, color: color || '#2ee6ff' };
  state.bannerTimer = 2.4;
}

export function addText(state, x, y, text, color, size) {
  state.texts.push({ x, y, text, color: color || '#ffffff', size: size || 15, life: 1.1, max: 1.1 });
}

export function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = state.rng.range(0, Math.PI * 2);
    const s = state.rng.range(speed * 0.25, speed);
    state.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: state.rng.range(0.35, 0.9), max: 0.9,
      size: state.rng.range(1.5, 4.5), color,
      drag: 0.92,
    });
  }
}

function spawnEnemy(state, type, x, y) {
  const def = ENEMIES[type];
  const e = {
    type, def, x, y,
    vx: 0, vy: 0, hp: def.hp, maxHp: def.hp,
    radius: def.radius, fireTimer: state.rng.range(1, def.fireInterval || 2),
    t: state.rng.range(0, Math.PI * 2), seed: state.rng.range(0, 100),
    hitFlash: 0, angle: Math.PI / 2,
  };
  if (type === 'boss') { state.boss = e; e.hp = def.hp + state.wave * 6; e.maxHp = e.hp; }
  state.enemies.push(e);
  return e;
}

function spawnFromQueue(state) {
  const type = state.spawnQueue.shift();
  if (!type) return;
  const x = state.rng.range(60, W - 60);
  const y = -40;
  spawnEnemy(state, type, x, y);
}

function dropLoot(state, x, y) {
  if (!state.rng.chance(DROP_CHANCE)) return;
  const total = Object.values(POWERUPS).reduce((s, p) => s + p.weight, 0);
  let roll = state.rng.next() * total;
  let kind = 'gem';
  for (const [k, p] of Object.entries(POWERUPS)) {
    roll -= p.weight;
    if (roll <= 0) { kind = k; break; }
  }
  state.powerups.push({
    kind, x, y, vx: state.rng.range(-30, 30), vy: 46,
    t: 0, life: 11, radius: 13, label: POWERUPS[kind].label, color: POWERUPS[kind].color,
  });
}

function firePlayerBullet(state, angle, speedMul) {
  const p = state.player;
  const bx = p.x + Math.cos(angle) * (p.radius + 8);
  const by = p.y + Math.sin(angle) * (p.radius + 8);
  state.bullets.push({
    x: bx, y: by,
    vx: Math.cos(angle) * PLAYER.bulletSpeed * (speedMul || 1),
    vy: Math.sin(angle) * PLAYER.bulletSpeed * (speedMul || 1),
    radius: PLAYER.bulletRadius, life: 1.1, damage: 1,
  });
  state.shotsFired++;
}

function playerFire(state) {
  const p = state.player;
  const spread = p.spread > 0;
  const base = p.angle;
  firePlayerBullet(state, base);
  if (spread) {
    firePlayerBullet(state, base - 0.16);
    firePlayerBullet(state, base + 0.16);
  }
  sfx.shoot();
  burst(state, p.x + Math.cos(base) * 22, p.y + Math.sin(base) * 22, '#ffe14d', 2, 90);
}

function enemyFire(state, e) {
  const p = state.player;
  if (!p || !p.alive) return;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  const spread = e.type === 'boss' ? 5 : 1;
  for (let i = 0; i < spread; i++) {
    const off = spread === 1 ? 0 : (i - 2) * 0.22;
    state.enemyBullets.push({
      x: e.x + Math.cos(a + off) * (e.radius + 4),
      y: e.y + Math.sin(a + off) * (e.radius + 4),
      vx: Math.cos(a + off) * e.def.bulletSpeed,
      vy: Math.sin(a + off) * e.def.bulletSpeed,
      radius: e.type === 'boss' ? 7 : 5, life: 4, damage: 1,
    });
  }
  sfx.enemyShoot();
}

function killEnemy(state, e, index) {
  const def = e.def;
  const mult = Math.max(1, state.combo);
  const gained = def.score * mult;
  state.score += gained;
  state.kills++;
  state.combo = Math.min(state.combo + 1, COMBO_MAX);
  state.comboTimer = COMBO_WINDOW;
  if (state.combo > state.comboBest) state.comboBest = state.combo;
  addText(state, e.x, e.y - 10, `+${gained}`, def.color, state.combo >= 5 ? 19 : 15);
  if (state.combo >= 5) addText(state, e.x, e.y - 34, `COMBO x${state.combo}`, '#ffe14d', 16);
  burst(state, e.x, e.y, def.color, e.type === 'boss' ? 90 : 26, e.type === 'boss' ? 420 : 300);
  burst(state, e.x, e.y, '#ffffff', 8, 180);
  sfx.explode(e.type === 'boss' || e.type === 'bulwark');
  state.shake = Math.min(14, state.shake + (e.type === 'boss' ? 14 : 5));
  if (e.type === 'boss') {
    state.boss = null;
    state.flash = 0.5;
    dropLoot(state, e.x - 40, e.y);
    dropLoot(state, e.x + 40, e.y);
    dropLoot(state, e.x, e.y + 30);
    setBanner(state, 'VOID MAW DESTROYED!', '#ffe14d');
  } else {
    dropLoot(state, e.x, e.y);
  }
  state.enemies.splice(index, 1);
}

function damagePlayer(state) {
  const p = state.player;
  if (!p || !p.alive || p.invuln > 0) return;
  if (p.shield > 0) {
    p.shield = 0;
    p.invuln = 1.2;
    burst(state, p.x, p.y, '#2ee6ff', 30, 320);
    sfx.hit();
    addText(state, p.x, p.y - 26, 'SHIELD DOWN', '#2ee6ff', 16);
    return;
  }
  p.alive = false;
  burst(state, p.x, p.y, '#2ee6ff', 60, 420);
  burst(state, p.x, p.y, '#ffffff', 24, 260);
  sfx.explode(true);
  state.shake = 16;
  state.flash = 0.4;
  state.lives -= 1;
  if (state.combo > 0) { addText(state, p.x, p.y - 30, 'COMBO LOST', '#ff5da2', 16); sfx.comboLost(); }
  state.combo = 0;
  state.comboTimer = 0;
  if (state.lives <= 0) {
    gameOver(state);
  } else {
    setTimeout(() => {
      if (state.mode === 'playing' && state.lives > 0) spawnPlayer(state);
    }, 900);
  }
}

function gameOver(state) {
  state.mode = 'over';
  sfx.gameOver();
  if (state.score > state.best) state.best = state.score;
  try { localStorage.setItem('neon-void-blitz-best', String(state.best)); } catch (e) { /* private mode */ }
}

function applyPowerup(state, kind) {
  const p = state.player;
  const def = POWERUPS[kind];
  state.stats.powerupsTaken++;
  if (kind === 'rapid') p.rapid = def.seconds;
  else if (kind === 'spread') p.spread = def.seconds;
  else if (kind === 'shield') p.shield = def.seconds;
  else if (kind === 'magnet') p.magnet = def.seconds;
  else if (kind === 'bomb') {
    state.flash = 0.6;
    state.shake = 18;
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.type !== 'boss') killEnemy(state, e, i);
      else { e.hp -= 25; e.hitFlash = 0.2; }
    }
    state.enemyBullets = [];
    sfx.explode(true);
  } else if (kind === 'life') {
    state.lives = Math.min(5, state.lives + 1);
  } else if (kind === 'gem') {
    state.score += 250 * Math.max(1, state.combo);
    state.stats.gems++;
  }
  if (kind !== 'gem') addText(state, p.x, p.y - 30, def.label + '!', def.color, 18);
  sfx.powerup();
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

export function update(state, dt, input) {
  state.time += dt;
  if (state.bannerTimer > 0) state.bannerTimer -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);

  // Starfield drift (all modes).
  for (const s of state.stars) {
    s.y += dt * 14 * s.z;
    s.tw += dt * 2;
    if (s.y > H + 4) { s.y = -4; s.x = state.rng.range(0, W); }
  }

  // Particles and floating texts always animate.
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= pt.drag; pt.vy *= pt.drag;
  }
  for (let i = state.texts.length - 1; i >= 0; i--) {
    const t = state.texts[i];
    t.life -= dt;
    t.y -= dt * 34;
    if (t.life <= 0) state.texts.splice(i, 1);
  }

  if (state.mode !== 'playing') return;

  // Combo decay (frozen in staged screenshot scenes so the frame keeps its combo).
  if (!state.demo && state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0 && state.combo > 0) {
      state.combo = 0;
      sfx.comboLost();
    }
  }

  // Wave spawning.
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnFromQueue(state);
      state.spawnTimer = Math.max(0.22, 0.85 - state.wave * 0.05);
    }
  }

  const p = state.player;

  // --- Player ---
  if (p && p.alive) {
    const mv = input.moveVector();
    p.vx += mv.x * PLAYER.accel * dt;
    p.vy += mv.y * PLAYER.accel * dt;
    p.vx *= Math.pow(PLAYER.drag, dt * 60);
    p.vy *= Math.pow(PLAYER.drag, dt * 60);
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) { p.vx *= PLAYER.maxSpeed / sp; p.vy *= PLAYER.maxSpeed / sp; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(ARENA_MARGIN + p.radius, Math.min(W - ARENA_MARGIN - p.radius, p.x));
    p.y = Math.max(ARENA_MARGIN + 64 + p.radius, Math.min(H - ARENA_MARGIN - p.radius, p.y));
    p.thrust = Math.hypot(mv.x, mv.y);
    // Aim at the mouse (or touch point); demo mode auto-aims at nearest enemy.
    if (state.demo) {
      let best = null, bd = Infinity;
      for (const e of state.enemies) {
        const d = dist2(p.x, p.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) p.angle = Math.atan2(best.y - p.y, best.x - p.x);
      else p.angle = -Math.PI / 2;
    } else {
      p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
    }
    if (p.invuln > 0) p.invuln -= dt;
    if (p.rapid > 0) p.rapid -= dt;
    if (p.spread > 0) p.spread -= dt;
    if (p.shield > 0) p.shield -= dt;
    if (p.magnet > 0) p.magnet -= dt;

    // Fire.
    p.fireTimer -= dt;
    const wantFire = state.demo || state.autoFire || input.firing();
    if (wantFire && p.fireTimer <= 0) {
      playerFire(state);
      p.fireTimer = p.rapid > 0 ? PLAYER.fireInterval * 0.55 : PLAYER.fireInterval;
    }

    // Engine trail.
    if (p.thrust > 0.1 && state.rng.chance(0.6)) {
      state.particles.push({
        x: p.x - Math.cos(p.angle) * 16, y: p.y - Math.sin(p.angle) * 16,
        vx: -p.vx * 0.1 + state.rng.range(-20, 20), vy: -p.vy * 0.1 + state.rng.range(-20, 20),
        life: 0.35, max: 0.35, size: state.rng.range(1.5, 3.5), color: '#2ee6ff', drag: 0.9,
      });
    }
  }

  // --- Enemies ---
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.t += dt;
    if (e.hitFlash > 0) e.hitFlash -= dt;
    const def = e.def;
    const px = p && p.alive ? p.x : W / 2;
    const py = p && p.alive ? p.y : H - 130;
    switch (def.behaviour) {
      case 'drift':
        e.y += def.speed * dt;
        e.x += Math.sin(e.t * 1.4 + e.seed) * 26 * dt;
        break;
      case 'zigzag':
        e.y += def.speed * dt;
        e.x += Math.sin(e.t * 6 + e.seed) * 170 * dt;
        break;
      case 'sine':
        e.y += def.speed * dt;
        e.x += Math.cos(e.t * 2.2 + e.seed) * 130 * dt;
        break;
      case 'strafe': {
        const targetX = Math.max(80, Math.min(W - 80, px + Math.sin(e.t * 0.8 + e.seed) * 220));
        e.x += (targetX - e.x) * dt * 1.4;
        const targetY = 150 + Math.sin(e.t * 0.5 + e.seed) * 60;
        e.y += (targetY - e.y) * dt * 1.2;
        break;
      }
      case 'advance':
        e.y += def.speed * dt;
        e.angle = Math.atan2(py - e.y, px - e.x);
        break;
      case 'boss': {
        const targetX = W / 2 + Math.sin(e.t * 0.6) * 320;
        e.x += (targetX - e.x) * dt * 1.1;
        e.y += (150 - e.y) * dt * 0.8;
        e.angle = Math.atan2(py - e.y, px - e.x);
        break;
      }
    }
    // Enemy fire.
    if (def.fireInterval > 0 && e.y > 40 && e.y < H - 60) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        enemyFire(state, e);
        e.fireTimer = def.fireInterval * state.rng.range(0.85, 1.2);
      }
    }
    // Drifted past the bottom: wrap to top with a small score penalty, or despawn.
    if (e.y > H + 60) {
      if (e.type === 'boss') { e.y = -60; }
      else {
        state.enemies.splice(i, 1);
        state.score = Math.max(0, state.score - 25);
        continue;
      }
    }
    e.x = Math.max(20, Math.min(W - 20, e.x));
  }

  // --- Player bullets ---
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
      state.bullets.splice(i, 1);
      continue;
    }
    // Hit enemies.
    for (let j = state.enemies.length - 1; j >= 0; j--) {
      const e = state.enemies[j];
      const rr = e.radius + b.radius;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        state.bullets.splice(i, 1);
        e.hp -= b.damage;
        e.hitFlash = 0.12;
        burst(state, b.x, b.y, e.def.color, 4, 140);
        if (e.hp <= 0) killEnemy(state, e, j);
        else sfx.hit();
        break;
      }
    }
  }

  // --- Enemy bullets ---
  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const b = state.enemyBullets[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
      state.enemyBullets.splice(i, 1);
      continue;
    }
    if (p && p.alive && p.invuln <= 0) {
      const rr = p.radius + b.radius - 3;
      if (dist2(b.x, b.y, p.x, p.y) < rr * rr) {
        state.enemyBullets.splice(i, 1);
        damagePlayer(state);
      }
    }
  }

  // --- Enemy / player collision ---
  if (p && p.alive && p.invuln <= 0) {
    for (let j = state.enemies.length - 1; j >= 0; j--) {
      const e = state.enemies[j];
      const rr = e.radius + p.radius - 4;
      if (dist2(p.x, p.y, e.x, e.y) < rr * rr) {
        e.hp -= 2;
        e.hitFlash = 0.15;
        if (e.hp <= 0) killEnemy(state, e, j);
        damagePlayer(state);
        break;
      }
    }
  }

  // --- Power-ups ---
  for (let i = state.powerups.length - 1; i >= 0; i--) {
    const u = state.powerups[i];
    u.t += dt;
    u.life -= dt;
    if (u.life <= 0) { state.powerups.splice(i, 1); continue; }
    // Magnet pull.
    if (p && p.alive && p.magnet > 0) {
      const d = Math.hypot(p.x - u.x, p.y - u.y);
      if (d < 260 && d > 1) {
        u.x += (p.x - u.x) / d * 320 * dt;
        u.y += (p.y - u.y) / d * 320 * dt;
      }
    } else {
      u.y += u.vy * dt;
      u.x += u.vx * dt;
      u.vx *= 0.98;
    }
    if (u.y > H + 20) { state.powerups.splice(i, 1); continue; }
    if (p && p.alive) {
      const rr = p.radius + u.radius + 6;
      if (dist2(p.x, p.y, u.x, u.y) < rr * rr) {
        state.powerups.splice(i, 1);
        applyPowerup(state, u.kind);
      }
    }
  }

  // --- Wave cleared? ---
  if (state.waveState === 'active' && state.spawnQueue.length === 0 && state.enemies.length === 0) {
    state.waveState = 'clear';
    const bonus = waveClearBonus(state.wave);
    state.score += bonus;
    state.stats.wavesCleared++;
    addText(state, W / 2, H / 2 - 40, `WAVE ${state.wave} CLEAR  +${bonus}`, '#ffe14d', 26);
    sfx.waveClear();
    state.waveTimer = 2.2;
  }
  if (state.waveState === 'clear') {
    state.waveTimer -= dt;
    if (state.waveTimer <= 0 && state.mode === 'playing') nextWave(state);
  }
}
