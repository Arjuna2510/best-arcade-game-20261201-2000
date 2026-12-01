// VOIDLANTERN — Harvest the Light
// render.js — everything the eye sees, drawn on one canvas: the void,
// the starfield, the lantern glow, the shards, the motes, the shockwave.
// It reads world state only; it never changes it.

import { CONFIG } from './config.js';

const TAU = Math.PI * 2;

function shardPath(ctx, radius, seed, angle) {
  const points = 7;
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = angle + (i / points) * TAU;
    const wobble = 0.72 + 0.28 * Math.sin(seed * 3 + i * 2.4);
    const r = radius * wobble;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawBackground(ctx, world) {
  const cfg = CONFIG;
  const grad = ctx.createLinearGradient(0, 0, 0, cfg.height);
  grad.addColorStop(0, cfg.palette.voidTop);
  grad.addColorStop(1, cfg.palette.voidBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cfg.width, cfg.height);

  // Faint drift lines, like the ribs of the void.
  ctx.strokeStyle = cfg.palette.grid;
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const y = (i / 8) * cfg.height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cfg.width, y);
    ctx.stroke();
  }
  for (let i = 1; i < 12; i++) {
    const x = (i / 12) * cfg.width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, cfg.height);
    ctx.stroke();
  }

  // Twinkling stars.
  for (const star of world.stars) {
    const alpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(star.twinkle));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ddd6fe';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMotes(ctx, world) {
  for (const mote of world.motes) {
    const pulse = 0.75 + 0.25 * Math.sin(mote.pulse);
    const glow = ctx.createRadialGradient(mote.x, mote.y, 0, mote.x, mote.y, 22);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
    glow.addColorStop(0.4, 'rgba(251, 191, 36, 0.25)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, 22, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, 5, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawEnemies(ctx, world) {
  for (const enemy of world.enemies) {
    const def = CONFIG.enemies[enemy.type];
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    // A dark shard with a glowing rim: the eye finds the nearest threat first.
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#1e1033';
    shardPath(ctx, enemy.radius, enemy.seed, enemy.angle);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.5;
    shardPath(ctx, enemy.radius, enemy.seed, enemy.angle);
    ctx.stroke();
    // Bright core, flashing white on a hit.
    ctx.fillStyle = enemy.hitFlash > 0.4 ? '#ffffff' : def.core;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.34, 0, TAU);
    ctx.fill();
    // Splitters wear a second ring so their hp reads at a glance.
    if (enemy.type === 'splitter' && enemy.hp > 1) {
      ctx.strokeStyle = def.core;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius * 0.62, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBullets(ctx, world) {
  for (const b of world.bullets) {
    const angle = Math.atan2(b.vy, b.vx);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(angle);
    ctx.shadowColor = '#fde68a';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 3.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayer(ctx, world) {
  const p = world.player;
  if (!p || world.mode === 'gameover') return;
  const blink = p.invulnerable > 0 && Math.floor(world.time * 14) % 2 === 0;
  if (blink) return;

  ctx.save();
  ctx.translate(p.x, p.y);

  // The lantern's warm halo: the brightest thing on screen.
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 130);
  halo.addColorStop(0, 'rgba(245, 158, 11, 0.34)');
  halo.addColorStop(0.5, 'rgba(245, 158, 11, 0.10)');
  halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, TAU);
  ctx.fill();

  ctx.rotate(p.angle);
  // Thrust flame when moving.
  if (p.thrust > 0.1 || p.dashTimer > 0) {
    const flame = 14 + Math.random() * 8;
    ctx.fillStyle = p.dashTimer > 0 ? '#fde68a' : '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-14 - flame, 0);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
  }
  // The skiff: a slim hull with a glowing lantern at its heart.
  ctx.shadowColor = '#fbbf24';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.arc(2, 0, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(2, 0, 4.5, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Dash cooldown ring under the ship.
  if (p.dashCooldown > 0) {
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 10, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.dashCooldown / CONFIG.player.dashCooldown));
    ctx.stroke();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShockwaves(ctx, world) {
  for (const s of world.shockwaves) {
    const alpha = Math.max(0, s.life / s.maxLife);
    ctx.strokeStyle = `rgba(253, 230, 138, ${alpha})`;
    ctx.lineWidth = 5 * alpha + 1;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(139, 92, 246, ${alpha * 0.6})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 0.82, 0, TAU);
    ctx.stroke();
  }
}

function drawTexts(ctx, world) {
  ctx.textAlign = 'center';
  for (const t of world.texts) {
    const alpha = Math.max(0, Math.min(1, t.life / (t.maxLife * 0.5)));
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${t.size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillStyle = t.color;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 6;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

export function render(ctx, world) {
  const cfg = CONFIG;
  ctx.save();
  // Screen shake: a random offset that shrinks as the shake decays.
  if (world.shake > 0.2) {
    const mag = world.shake;
    ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
  }
  drawBackground(ctx, world);
  drawMotes(ctx, world);
  drawEnemies(ctx, world);
  drawBullets(ctx, world);
  drawPlayer(ctx, world);
  drawParticles(ctx, world);
  drawShockwaves(ctx, world);
  drawTexts(ctx, world);
  ctx.restore();

  // Hit flash: a warm wash over the whole frame.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(251, 191, 36, ${world.flash * 0.28})`;
    ctx.fillRect(0, 0, cfg.width, cfg.height);
  }
}
