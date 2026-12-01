// NEON VOID BLITZ — renderer. One clear job: draw the whole frame from
// state — background, entities, particles and the full HUD — on the canvas.

import { W, H, ARENA_MARGIN, PLAYER, ENEMIES } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawShip(ctx, x, y, angle, color, glow, scale, invuln) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.scale(scale, scale);
  if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(5, 7);
  ctx.lineTo(0, 11);
  ctx.lineTo(-5, 7);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemyShape(ctx, e) {
  const def = e.def;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = def.glow;
  ctx.shadowBlur = e.hitFlash > 0 ? 26 : 14;
  ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : def.color;
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 2;
  const r = e.radius;
  switch (def.shape) {
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.8, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
      break;
    case 'dart': {
      ctx.rotate(e.angle || Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -r - 4); ctx.lineTo(r * 0.7, r); ctx.lineTo(0, r * 0.45); ctx.lineTo(-r * 0.7, r);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'hex':
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + e.t * 0.8;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#04020c';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
      break;
    case 'orb':
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#04020c';
      ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.2, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.2, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'plate':
      ctx.rotate(Math.sin(e.t * 0.7) * 0.25);
      rr(ctx, -r, -r * 0.8, r * 2, r * 1.6, 8);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, 0); ctx.lineTo(r * 0.55, 0);
      ctx.moveTo(0, -r * 0.45); ctx.lineTo(0, r * 0.45);
      ctx.stroke();
      break;
    case 'maw': {
      const pulse = 1 + Math.sin(e.t * 3) * 0.06;
      ctx.scale(pulse, pulse);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#04020c';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff2e4d';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + e.t;
        const px = Math.cos(a) * r * 0.62, py = Math.sin(a) * r * 0.62;
        const qx = Math.cos(a + 0.18) * r * 0.3, qy = Math.sin(a + 0.18) * r * 0.3;
        ctx.moveTo(px, py); ctx.lineTo(qx, qy);
      }
      ctx.lineWidth = 5; ctx.strokeStyle = '#ff2e4d'; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
      break;
    }
  }
  ctx.restore();

  // Name tag + HP bar for tougher enemies (the boss gets the big HUD bar instead).
  if (e.maxHp > 1 && e.type !== 'boss') {
    ctx.save();
    ctx.font = 'bold 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(def.name, e.x, e.y - e.radius - 16);
    const bw = Math.max(30, e.radius * 1.6);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw, 4);
    ctx.fillStyle = def.color;
    ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw * Math.max(0, e.hp / e.maxHp), 4);
    ctx.restore();
  }
}

function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a0424');
  g.addColorStop(0.55, '#05010f');
  g.addColorStop(1, '#0d0220');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Nebula blobs.
  ctx.save();
  ctx.globalAlpha = 0.16;
  const neb = (x, y, r, c) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  neb(220, 180, 260, '#7b2fff');
  neb(1060, 520, 300, '#00b8d4');
  neb(980, 120, 200, '#ff2e88');
  ctx.restore();

  // Grid.
  ctx.save();
  ctx.strokeStyle = 'rgba(80, 40, 200, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();

  // Stars.
  for (const s of state.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
    ctx.globalAlpha = a * s.z;
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Arena frame.
  ctx.save();
  ctx.strokeStyle = 'rgba(46, 230, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#2ee6ff';
  ctx.shadowBlur = 12;
  ctx.strokeRect(ARENA_MARGIN, 58, W - ARENA_MARGIN * 2, H - ARENA_MARGIN - 58);
  ctx.restore();
}

function drawHud(ctx, state) {
  const p = state.player;
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // Top bar background.
  ctx.fillStyle = 'rgba(4, 2, 12, 0.72)';
  ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = 'rgba(46, 230, 255, 0.35)';
  ctx.fillRect(0, 52, W, 2);

  // SCORE (top-left, big).
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8d9bb5';
  ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SCORE', 28, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), 28, 44);

  // HI-SCORE.
  ctx.fillStyle = '#8d9bb5';
  ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText('BEST', 220, 18);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText(String(Math.max(state.best, state.score)).padStart(6, '0'), 220, 42);

  // WAVE (top-centre).
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8d9bb5';
  ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText('WAVE', W / 2, 18);
  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(String(state.wave), W / 2, 44);

  // Objective under wave.
  ctx.fillStyle = '#c9d6ff';
  ctx.font = '13px "Segoe UI", Arial, sans-serif';
  const remaining = state.enemies.length + state.spawnQueue.length;
  const objective = state.mode === 'playing'
    ? (state.waveState === 'clear' ? 'WAVE CLEAR!' : `DESTROY ALL HOSTILES — ${remaining} LEFT`)
    : state.mode === 'title' ? 'BLAST THE VOID · SURVIVE THE WAVES' : '—';
  ctx.fillText(objective, W / 2, 72);

  // COMBO (right of wave).
  if (state.combo >= 2) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = '#ff9d2e'; ctx.shadowBlur = 12;
    ctx.fillText(`COMBO x${state.combo}`, 760, 40);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 225, 77, 0.55)';
    ctx.fillRect(760, 46, 90 * (state.comboTimer / 2.5), 4);
  }

  // LIVES (top-right, ship icons).
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8d9bb5';
  ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText('LIVES', W - 28, 18);
  for (let i = 0; i < Math.max(0, state.lives); i++) {
    drawShip(ctx, W - 40 - i * 30, 36, -Math.PI / 2, '#2ee6ff', '#2ee6ff', 0.62, 0);
  }
  if (p && p.shield > 0) {
    ctx.fillStyle = '#2ee6ff';
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`SHIELD ${Math.ceil(p.shield)}s`, W - 28, 62);
  }

  // Boss HP bar.
  if (state.boss) {
    const b = state.boss;
    const bw = 420;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2e4d';
    ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText('VOID MAW', W / 2, 96);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    rr(ctx, W / 2 - bw / 2, 102, bw, 10, 5); ctx.fill();
    ctx.fillStyle = '#ff2e4d';
    ctx.shadowColor = '#ff0044'; ctx.shadowBlur = 10;
    rr(ctx, W / 2 - bw / 2, 102, bw * Math.max(0, b.hp / b.maxHp), 10, 5); ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Active power-up timers (bottom-left).
  if (p && p.alive) {
    const timers = [];
    if (p.rapid > 0) timers.push(['RAPID FIRE', p.rapid, 12, '#ffe14d']);
    if (p.spread > 0) timers.push(['SPREAD SHOT', p.spread, 12, '#ff9d2e']);
    if (p.magnet > 0) timers.push(['MAGNET', p.magnet, 10, '#ff5da2']);
    ctx.textAlign = 'left';
    timers.forEach(([label, left, total, color], i) => {
      const y = H - 24 - i * 22;
      ctx.fillStyle = color;
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(label, 34, y);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(150, y - 10, 110, 7);
      ctx.fillStyle = color;
      ctx.fillRect(150, y - 10, 110 * Math.max(0, left / total), 7);
    });
    ctx.fillStyle = '#8d9bb5';
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    ctx.fillText('WASD move · MOUSE aim · CLICK / SPACE fire · P pause · M mute', 34, H - 8);
  }

  // Wave banner.
  if (state.banner && state.bannerTimer > 0) {
    const a = Math.min(1, state.bannerTimer / 0.4);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = state.banner.color;
    ctx.font = 'bold 40px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = state.banner.color;
    ctx.shadowBlur = 24;
    ctx.fillText(state.banner.text, W / 2, H / 2 - 120);
    ctx.restore();
  }
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 2, 12, 0.55)';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 74px "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = '#2ee6ff'; ctx.shadowBlur = 34;
  ctx.fillText('NEON VOID', W / 2, 210);
  ctx.fillStyle = '#ff5da2';
  ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = 34;
  ctx.fillText('BLITZ', W / 2, 290);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('A NEON ARENA SHOOTER — BLAST THE WAVES. CHASE THE COMBO.', W / 2, 340);

  // Enemy roster strip.
  const roster = ['drifter', 'stinger', 'weaver', 'spitter', 'bulwark', 'boss'];
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  roster.forEach((type, i) => {
    const def = ENEMIES[type];
    const x = W / 2 + (i - 2.5) * 150;
    const dotR = Math.min(def.radius * 0.8, 24);
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(x, 400, dotR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(def.name, x, 440);
    ctx.fillStyle = '#8d9bb5';
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`${def.score} PTS`, x, 460);
    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  });

  ctx.fillStyle = '#c9d6ff';
  ctx.font = '16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('WASD / ARROWS — move      MOUSE — aim      CLICK / SPACE — fire', W / 2, 510);
  ctx.fillText('Grab loot: RAPID FIRE · SPREAD SHOT · SHIELD · MAGNET · NOVA BOMB', W / 2, 538);
  ctx.fillText('Boss VOID MAW every 5th wave · 3 lives · best score is saved', W / 2, 566);

  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 18;
  ctx.fillText('PRESS ENTER OR CLICK TO START', W / 2, 626);
  ctx.restore();

  if (state.best > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`BEST SCORE: ${state.best}`, W / 2, 668);
    ctx.restore();
  }
}

function drawPaused(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 2, 12, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 52px "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = '#2ee6ff'; ctx.shadowBlur = 24;
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Press P or ESC to resume · R to restart', W / 2, H / 2 + 34);
  ctx.fillStyle = '#8d9bb5';
  ctx.font = '16px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Score ${state.score} · Wave ${state.wave} · Kills ${state.kills}`, W / 2, H / 2 + 66);
  ctx.restore();
}

function drawGameOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 2, 12, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff2e4d';
  ctx.font = 'bold 60px "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = '#ff0044'; ctx.shadowBlur = 28;
  ctx.fillText('GAME OVER', W / 2, 210);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#8d9bb5';
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText('FINAL SCORE', W / 2, 268);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px "Segoe UI", Arial, sans-serif';
  ctx.fillText(String(state.score), W / 2, 326);

  const isBest = state.score >= state.best && state.score > 0;
  if (isBest) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 14;
    ctx.fillText('★ NEW BEST SCORE ★', W / 2, 362);
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`BEST: ${state.best}`, W / 2, 362);
  }

  ctx.fillStyle = '#c9d6ff';
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  const acc = state.shotsFired > 0 ? Math.round((state.kills / state.shotsFired) * 100) : 0;
  ctx.fillText(`Waves cleared: ${state.stats.wavesCleared}    Kills: ${state.kills}    Best combo: x${state.comboBest}    Gems: ${state.stats.gems}`, W / 2, 412);
  ctx.fillText(`Shots fired: ${state.shotsFired}    Power-ups taken: ${state.stats.powerupsTaken}`, W / 2, 442);

  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY AGAIN', W / 2, 520);
  ctx.restore();
}

export function render(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  drawBackground(ctx, state);

  // Power-ups.
  for (const u of state.powerups) {
    const blink = u.life < 3 ? (Math.floor(u.life * 6) % 2 === 0 ? 0.35 : 1) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(u.x, u.y);
    ctx.shadowColor = u.color; ctx.shadowBlur = 16;
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(0, 0, u.radius, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#04020c';
    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(u.kind === 'life' ? '1UP' : u.kind === 'bomb' ? '✦' : u.kind === 'gem' ? '◆' : u.kind[0].toUpperCase(), 0, 1);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
    ctx.save();
    ctx.font = 'bold 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(u.label, u.x, u.y + u.radius + 14);
    ctx.restore();
  }

  // Enemies.
  for (const e of state.enemies) drawEnemyShape(ctx, e);

  // Player.
  const p = state.player;
  if (p && p.alive && state.mode !== 'title') {
    if (p.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(46, 230, 255, 0.7)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#2ee6ff'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 12, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    drawShip(ctx, p.x, p.y, p.angle, '#2ee6ff', '#00b8d4', 1, p.invuln);
    // Aim reticle.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    const rx = p.x + Math.cos(p.angle) * 44, ry = p.y + Math.sin(p.angle) * 44;
    ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx - 11, ry); ctx.lineTo(rx - 4, ry); ctx.moveTo(rx + 4, ry); ctx.lineTo(rx + 11, ry);
    ctx.moveTo(rx, ry - 11); ctx.lineTo(rx, ry - 4); ctx.moveTo(rx, ry + 4); ctx.lineTo(rx, ry + 11);
    ctx.stroke();
    ctx.restore();
  }

  // Bullets (additive glow).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of state.bullets) {
    ctx.fillStyle = '#ffe14d';
    ctx.shadowColor = '#ffb02e'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of state.enemyBullets) {
    ctx.fillStyle = '#ff5da2';
    ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Particles.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Floating score texts.
  ctx.save();
  ctx.textAlign = 'center';
  for (const t of state.texts) {
    ctx.globalAlpha = Math.max(0, t.life / t.max);
    ctx.fillStyle = t.color;
    ctx.font = `bold ${t.size}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();

  // HUD + mode overlays.
  if (state.mode !== 'title') drawHud(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx, state);
  if (state.mode === 'over') drawGameOver(ctx, state);

  // Damage flash.
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 46, 77, ${state.flash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}
