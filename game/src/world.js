// VOIDLANTERN — Harvest the Light
// world.js — the whole game state and its update rules: the lantern-skiff,
// the void shards, the light motes, waves, combo scoring, lives, the
// shockwave, particles and floating text. Rendering never mutates state;
// this file never draws anything.

import { CONFIG } from './config.js';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(rng, audio) {
  const cfg = CONFIG;
  const W = cfg.width;
  const H = cfg.height;

  const world = {
    mode: 'title',
    time: 0,
    score: 0,
    best: 0,
    lives: cfg.player.startLives,
    wave: 0,
    combo: 0,
    comboTimer: 0,
    player: null,
    bullets: [],
    enemies: [],
    motes: [],
    particles: [],
    texts: [],
    shockwaves: [],
    stars: [],
    shake: 0,
    flash: 0,
    waveState: 'idle',
    waveTimer: 0,
    stats: { shots: 0, kills: 0, motes: 0, nearMisses: 0 },
    seed: 1,
  };

  function makeStars() {
    world.stars = [];
    for (let i = 0; i < 130; i++) {
      world.stars.push({
        x: rng.range(0, W),
        y: rng.range(0, H),
        r: rng.range(0.6, 2.2),
        twinkle: rng.range(0, TAU),
        speed: rng.range(0.2, 0.9),
      });
    }
  }

  function resetPlayer() {
    world.player = {
      x: W / 2,
      y: H / 2,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      radius: cfg.player.radius,
      fireTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invulnerable: 0,
      thrust: 0,
    };
  }

  function reset(seed) {
    world.seed = seed;
    world.mode = 'title';
    world.time = 0;
    world.score = 0;
    world.lives = cfg.player.startLives;
    world.wave = 0;
    world.combo = 0;
    world.comboTimer = 0;
    world.bullets = [];
    world.enemies = [];
    world.motes = [];
    world.particles = [];
    world.texts = [];
    world.shockwaves = [];
    world.shake = 0;
    world.flash = 0;
    world.waveState = 'idle';
    world.waveTimer = 0;
    world.stats = { shots: 0, kills: 0, motes: 0, nearMisses: 0 };
    resetPlayer();
    makeStars();
  }

  function edgeSpawnPoint() {
    const margin = 30;
    const side = rng.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = rng.range(margin, W - margin); y = margin; }
    else if (side === 1) { x = rng.range(margin, W - margin); y = H - margin; }
    else if (side === 2) { x = margin; y = rng.range(margin, H - margin); }
    else { x = W - margin; y = rng.range(margin, H - margin); }
    // Never spawn on top of the lantern.
    const p = world.player;
    if (dist2(x, y, p.x, p.y) < 240 * 240) {
      x = W - x;
      y = H - y;
    }
    return { x, y };
  }

  function spawnEnemy(type, x, y) {
    const def = cfg.enemies[type];
    const speedScale = 1 + (world.wave - 1) * cfg.waves.speedGrowth;
    const enemy = {
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: def.radius,
      hp: def.hp,
      maxHp: def.hp,
      speed: def.speed * speedScale * rng.range(0.9, 1.1),
      score: def.score,
      angle: rng.angle(),
      spin: rng.range(-1.6, 1.6),
      orbitAngle: rng.angle(),
      orbitRadius: rng.range(150, 260),
      nearMissed: false,
      hitFlash: 0,
      seed: rng.range(0, TAU),
    };
    world.enemies.push(enemy);
    return enemy;
  }

  function spawnWave(n) {
    world.wave = n;
    world.waveState = 'fighting';
    const count = Math.min(cfg.waves.baseCount + (n - 1) * cfg.waves.perWave, cfg.waves.maxCount);
    const types = ['chaser'];
    if (n >= 2) types.push('splitter');
    if (n >= 3) types.push('orbiter');
    for (let i = 0; i < count; i++) {
      const p = edgeSpawnPoint();
      const type = rng.pick(types);
      spawnEnemy(type, p.x, p.y);
    }
    addText(W / 2, H / 2 - 120, 'WAVE ' + n, '#fde68a', 44);
  }

  function addText(x, y, text, color, size) {
    // A small sideways jitter so two scores at the same spot never print
    // on top of each other and read as one smudged number.
    const jitter = rng.range(-26, 26);
    world.texts.push({ x: x + jitter, y, text, color, size: size || 18, life: 1.1, maxLife: 1.1 });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = rng.angle();
      const s = rng.range(speed * 0.25, speed);
      world.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: rng.range(0.35, 0.8),
        maxLife: 0.8,
        size: rng.range(2, 5),
        color,
      });
    }
  }

  function dropMote(x, y) {
    if (!rng.chance(cfg.scoring.moteChance)) return;
    const a = rng.angle();
    world.motes.push({
      x,
      y,
      vx: Math.cos(a) * 40,
      vy: Math.sin(a) * 40,
      life: 9,
      pulse: rng.range(0, TAU),
    });
  }

  function awardKill(enemy) {
    world.combo = Math.min(world.combo + cfg.scoring.comboStep, cfg.scoring.comboMax);
    world.comboTimer = cfg.scoring.comboWindow;
    let points = enemy.score * world.combo;
    const p = world.player;
    const close = dist2(enemy.x, enemy.y, p.x, p.y) < cfg.scoring.closeRange * cfg.scoring.closeRange;
    if (close) points *= 2;
    world.score += points;
    world.stats.kills += 1;
    addText(
      enemy.x,
      enemy.y - 14,
      '+' + points + (close ? ' CLOSE!' : ''),
      close ? '#fde68a' : '#e9d5ff',
      close ? 22 : 17,
    );
    audio.kill(world.combo);
  }

  function killEnemy(enemy, award) {
    const index = world.enemies.indexOf(enemy);
    if (index === -1) return;
    world.enemies.splice(index, 1);
    const def = cfg.enemies[enemy.type];
    burst(enemy.x, enemy.y, def.core, cfg.feel.particlesPerKill, 260);
    burst(enemy.x, enemy.y, def.color, 6, 140);
    world.shake = Math.max(world.shake, cfg.feel.shakeOnKill);
    if (award) awardKill(enemy);
    if (enemy.type === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const mini = spawnEnemy('mini', enemy.x + rng.range(-14, 14), enemy.y + rng.range(-14, 14));
        mini.orbitAngle = rng.angle();
      }
    }
    dropMote(enemy.x, enemy.y);
  }

  function fireBullet() {
    const p = world.player;
    const aim = world.aim || { x: p.x, y: p.y - 100 };
    const angle = Math.atan2(aim.y - p.y, aim.x - p.x);
    p.angle = angle;
    world.bullets.push({
      x: p.x + Math.cos(angle) * (p.radius + 8),
      y: p.y + Math.sin(angle) * (p.radius + 8),
      vx: Math.cos(angle) * cfg.player.bulletSpeed,
      vy: Math.sin(angle) * cfg.player.bulletSpeed,
      radius: cfg.player.bulletRadius,
      life: 1.1,
    });
    world.stats.shots += 1;
    audio.shoot();
  }

  function startDash(move) {
    const p = world.player;
    if (p.dashCooldown > 0 || p.dashTimer > 0) return;
    let dx = move.x;
    let dy = move.y;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(p.angle);
      dy = Math.sin(p.angle);
    }
    const len = Math.hypot(dx, dy) || 1;
    p.vx = (dx / len) * cfg.player.dashSpeed;
    p.vy = (dy / len) * cfg.player.dashSpeed;
    p.dashTimer = cfg.player.dashTime;
    p.dashCooldown = cfg.player.dashCooldown;
    p.invulnerable = Math.max(p.invulnerable, cfg.player.dashInvulnerable);
    burst(p.x, p.y, '#fbbf24', 10, 200);
    audio.dash();
  }

  function shockwaveClear() {
    const p = world.player;
    world.shockwaves.push({ x: p.x, y: p.y, r: 10, maxR: cfg.shockwave.radius, life: cfg.shockwave.life, maxLife: cfg.shockwave.life });
    world.flash = 0.55;
    world.shake = Math.max(world.shake, cfg.feel.shakeOnHit);
    // Shards inside the ring shatter with no score; the rest are shoved away.
    for (const enemy of [...world.enemies]) {
      const d = Math.hypot(enemy.x - p.x, enemy.y - p.y);
      if (d < cfg.shockwave.radius) {
        killEnemy(enemy, false);
      } else {
        const push = 260 * (1 - d / (cfg.shockwave.radius * 2.2));
        enemy.vx += ((enemy.x - p.x) / (d || 1)) * push;
        enemy.vy += ((enemy.y - p.y) / (d || 1)) * push;
      }
    }
    world.bullets = [];
  }

  function damagePlayer() {
    const p = world.player;
    if (p.invulnerable > 0 || world.mode !== 'playing') return;
    world.lives -= 1;
    world.combo = 0;
    world.comboTimer = 0;
    audio.hit();
    if (world.lives <= 0) {
      gameOver();
      return;
    }
    p.invulnerable = cfg.player.hitInvulnerable;
    shockwaveClear();
  }

  function gameOver() {
    world.mode = 'gameover';
    world.best = Math.max(world.best, world.score);
    burst(world.player.x, world.player.y, '#fbbf24', 40, 320);
    burst(world.player.x, world.player.y, '#f43f5e', 24, 220);
    world.shake = 18;
    world.flash = 0.7;
    audio.gameOver();
  }

  function startGame() {
    reset(world.seed);
    world.mode = 'playing';
    spawnWave(1);
  }

  function collectMote(mote) {
    const points = cfg.scoring.moteValue * Math.max(world.combo, 1);
    world.score += points;
    world.stats.motes += 1;
    addText(mote.x, mote.y - 10, '+' + points, '#fde68a', 16);
    burst(mote.x, mote.y, '#fbbf24', 6, 120);
    audio.pickup(world.combo);
  }

  function updatePlaying(dt, input) {
    const p = world.player;
    const move = input.moveVector();
    const aim = input.aimPoint();
    world.aim = aim;
    p.angle = Math.atan2(aim.y - p.y, aim.x - p.x);

    if (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) startDash(move);

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
    } else {
      p.vx += move.x * cfg.player.accel * dt;
      p.vy += move.y * cfg.player.accel * dt;
      const drag = Math.exp(-cfg.player.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > cfg.player.maxSpeed) {
        p.vx = (p.vx / speed) * cfg.player.maxSpeed;
        p.vy = (p.vy / speed) * cfg.player.maxSpeed;
      }
    }
    p.x = clamp(p.x + p.vx * dt, p.radius, W - p.radius);
    p.y = clamp(p.y + p.vy * dt, p.radius, H - p.radius);
    if (p.x === p.radius || p.x === W - p.radius) p.vx = 0;
    if (p.y === p.radius || p.y === H - p.radius) p.vy = 0;
    p.thrust = Math.hypot(move.x, move.y);
    p.fireTimer -= dt;
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnerable = Math.max(0, p.invulnerable - dt);

    if (input.firing() && p.fireTimer <= 0) {
      fireBullet();
      p.fireTimer = cfg.player.fireInterval;
    }

    // Bullets fly straight and die at the edge.
    for (const b of [...world.bullets]) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20 || b.life <= 0) {
        world.bullets.splice(world.bullets.indexOf(b), 1);
      }
    }

    // Shards chase, orbit, or drift — each type one readable behaviour.
    for (const e of [...world.enemies]) {
      e.hitFlash = Math.max(0, e.hitFlash - dt * 4);
      e.angle += e.spin * dt;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (e.type === 'orbiter') {
        e.orbitAngle += (e.speed / e.orbitRadius) * dt;
        const tx = p.x + Math.cos(e.orbitAngle) * e.orbitRadius;
        const ty = p.y + Math.sin(e.orbitAngle) * e.orbitRadius;
        e.x += (tx - e.x) * Math.min(1, 3.2 * dt);
        e.y += (ty - e.y) * Math.min(1, 3.2 * dt);
      } else {
        e.vx += (dx / d) * e.speed * dt * 2.4;
        e.vy += (dy / d) * e.speed * dt * 2.4;
        const es = Math.hypot(e.vx, e.vy);
        const cap = e.speed * 1.6;
        if (es > cap) {
          e.vx = (e.vx / es) * cap;
          e.vy = (e.vy / es) * cap;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      e.x = clamp(e.x, e.radius, W - e.radius);
      e.y = clamp(e.y, e.radius, H - e.radius);

      // Near miss: a shard that brushes past without touching pays a bonus.
      const touch = e.radius + p.radius + 4;
      if (!e.nearMissed && d < cfg.scoring.nearMissRange + e.radius + p.radius && d > touch) {
        e.nearMissed = true;
        world.score += cfg.scoring.nearMissValue;
        world.stats.nearMisses += 1;
        addText(p.x, p.y - 34, 'NEAR MISS +' + cfg.scoring.nearMissValue, '#7dd3fc', 16);
      }

      // A shard touching the lantern costs a life.
      if (d < touch) {
        damagePlayer();
        if (world.mode !== 'playing') return;
        // The shard that hit you shatters too, so one hit is never two.
        killEnemy(e, false);
        return;
      }
    }

    // Bullets against shards.
    for (const b of [...world.bullets]) {
      for (const e of [...world.enemies]) {
        const rr = b.radius + e.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          world.bullets.splice(world.bullets.indexOf(b), 1);
          e.hp -= 1;
          e.hitFlash = 1;
          burst(b.x, b.y, '#fde68a', 4, 160);
          if (e.hp <= 0) killEnemy(e, true);
          break;
        }
      }
    }

    // Motes drift, then magnet in when the lantern is near.
    for (const m of [...world.motes]) {
      m.life -= dt;
      m.pulse += dt * 6;
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < cfg.feel.moteMagnetRange) {
        m.vx += (dx / d) * 900 * dt;
        m.vy += (dy / d) * 900 * dt;
      } else {
        m.vx *= Math.exp(-1.5 * dt);
        m.vy *= Math.exp(-1.5 * dt);
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (d < cfg.feel.moteCollectRange) {
        world.motes.splice(world.motes.indexOf(m), 1);
        collectMote(m);
      } else if (m.life <= 0) {
        world.motes.splice(world.motes.indexOf(m), 1);
      }
    }

    // Combo fades if you stop scoring.
    if (world.comboTimer > 0) {
      world.comboTimer -= dt;
      if (world.comboTimer <= 0) world.combo = 0;
    }

    // Wave cleared: bonus, then the next wave rolls in.
    if (world.enemies.length === 0 && world.waveState === 'fighting') {
      world.waveState = 'clear';
      world.waveTimer = 2.0;
      const bonus = cfg.waves.clearBonus + world.wave * 50;
      world.score += bonus;
      addText(W / 2, H / 2 - 70, 'WAVE CLEAR  +' + bonus, '#fde68a', 30);
      audio.waveClear();
    }
    if (world.waveState === 'clear') {
      world.waveTimer -= dt;
      if (world.waveTimer <= 0) spawnWave(world.wave + 1);
    }
  }

  function updateAmbient(dt) {
    // Particles, texts and shockwaves keep animating on every screen.
    for (const pt of [...world.particles]) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-2 * dt);
      pt.vy *= Math.exp(-2 * dt);
      pt.life -= dt;
      if (pt.life <= 0) world.particles.splice(world.particles.indexOf(pt), 1);
    }
    for (const t of [...world.texts]) {
      t.y -= 34 * dt;
      t.life -= dt;
      if (t.life <= 0) world.texts.splice(world.texts.indexOf(t), 1);
    }
    for (const s of [...world.shockwaves]) {
      s.life -= dt;
      s.r += (s.maxR - s.r) * Math.min(1, 9 * dt);
      if (s.life <= 0) world.shockwaves.splice(world.shockwaves.indexOf(s), 1);
    }
    world.shake = Math.max(0, world.shake - cfg.feel.shakeDecay * dt);
    world.flash = Math.max(0, world.flash - dt * 1.8);
    for (const star of world.stars) star.twinkle += dt * star.speed;
  }

  function update(dt, input) {
    world.time += dt;
    updateAmbient(dt);
    if (world.mode === 'playing') updatePlaying(dt, input);
  }

  reset(1);

  return {
    state: world,
    reset,
    startGame,
    spawnWave,
    spawnEnemy,
    killEnemy,
    damagePlayer,
    gameOver,
    update,
    addText,
    burst,
    dropMote,
    hud() {
      return {
        mode: world.mode,
        score: world.score,
        best: world.best,
        lives: world.lives,
        maxLives: cfg.player.startLives,
        wave: world.wave,
        combo: world.combo,
        comboTimer: world.comboTimer,
        comboWindow: cfg.scoring.comboWindow,
        comboMax: cfg.scoring.comboMax,
        dashReady: world.player ? world.player.dashCooldown <= 0 : true,
        enemiesLeft: world.enemies.length,
        motes: world.motes.length,
      };
    },
  };
}
