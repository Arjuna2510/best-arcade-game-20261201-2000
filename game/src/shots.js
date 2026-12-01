// VOIDLANTERN — Harvest the Light
// shots.js — deterministic screenshot presets, driven by ?shot= and ?seed=
// in the URL. Each preset stages one readable moment of the game, then the
// main loop advances it a fixed number of frames and freezes, so the same
// URL always renders the same scene. The presets are only staging: every
// enemy, mote and score they show comes from the game's own state.

// A stand-in for the real input while a preset is staged: the ship holds
// still, aims up-left, and keeps firing so bullets and particles are in
// the air when the frame is taken.
export function stubInput(aimX, aimY, firing) {
  return {
    moveVector() {
      return { x: 0, y: 0 };
    },
    aimPoint() {
      return { x: aimX, y: aimY };
    },
    isDown() {
      return false;
    },
    firing() {
      return firing;
    },
  };
}

export function parseShot(search) {
  const params = new URLSearchParams(search);
  return {
    name: params.get('shot') || '',
    seed: Number(params.get('seed') || '7') || 7,
  };
}

// Stage one preset on a fresh world. Returns how many fixed 1/60s steps
// the caller should run before freezing, and the stub input to run them with.
export function setupShot(world, name, seed) {
  const state = world.state;
  const steps = 40;
  if (name === 'title') {
    world.reset(seed);
    state.best = 4820;
    // A few shards drifting behind the title panel, for depth.
    // (Spawned directly, not as a wave, so no "WAVE 0" banner appears.)
    for (let i = 0; i < 5; i++) {
      const e = world.spawnEnemy('chaser', 150 + i * 220, 620);
      e.vx = 20;
      e.vy = -12;
    }
    world.dropMote(320, 300);
    world.dropMote(960, 260);
    world.dropMote(700, 560);
    return { steps: 0, input: stubInput(640, 300, false) };
  }

  if (name === 'action') {
    world.startGame();
    state.score = 1250;
    state.combo = 3;
    state.comboTimer = 2.4;
    // A second wave's worth of shards already closing in.
    const spots = [
      ['chaser', 220, 180], ['chaser', 1060, 200], ['splitter', 980, 560],
      ['chaser', 300, 640], ['orbiter', 880, 320], ['chaser', 640, 140],
      ['splitter', 180, 420], ['chaser', 1120, 480],
    ];
    for (const [type, x, y] of spots) world.spawnEnemy(type, x, y);
    world.dropMote(760, 420);
    world.dropMote(520, 340);
    world.dropMote(900, 620);
    return { steps, input: stubInput(980, 240, true) };
  }

  if (name === 'hero') {
    world.startGame();
    state.wave = 5;
    state.score = 8640;
    state.combo = 8;
    state.comboTimer = 2.8;
    state.lives = 2;
    // The ring closes in fast; shield the lantern through the staged
    // frames so no hit can eat the combo (or a life) before the freeze.
    state.player.invulnerable = 5;
    // The wave-1 banner startGame printed is stale now: clear it and
    // announce the wave the HUD shows, so the shot never contradicts itself.
    state.texts.length = 0;
    world.addText(640, 280, 'WAVE 5', '#fde68a', 44);
    // The lantern is nearly surrounded: shards closing in from every side.
    const ring = [
      ['chaser', 420, 240], ['chaser', 860, 220], ['orbiter', 980, 420],
      ['splitter', 380, 520], ['chaser', 900, 600], ['orbiter', 300, 380],
      ['chaser', 640, 120], ['splitter', 1080, 640], ['chaser', 180, 240],
      ['mini', 520, 620], ['mini', 780, 640], ['chaser', 1120, 300],
    ];
    for (const [type, x, y] of ring) world.spawnEnemy(type, x, y);
    world.dropMote(560, 300);
    world.dropMote(740, 500);
    world.dropMote(680, 240);
    world.burst(640, 400, '#fbbf24', 18, 240);
    return { steps, input: stubInput(980, 200, true) };
  }

  if (name === 'gameover') {
    world.startGame();
    state.score = 12480;
    state.wave = 6;
    state.best = 12480;
    state.lives = 0;
    // Drop the wave-1 banner so it cannot ghost through the panel.
    state.texts.length = 0;
    world.gameOver();
    return { steps: 24, input: stubInput(640, 300, false) };
  }

  return { steps: 0, input: stubInput(640, 300, false) };
}
