// VOIDLANTERN — Harvest the Light
// config.js — every tunable number for the game lives here, in one place,
// so balancing the feel never means hunting through the update loop.

export const CONFIG = {
  // Arena: one fixed screen, 1280 x 800, the size the screenshots are taken at.
  width: 1280,
  height: 800,

  // The lantern-skiff you pilot.
  player: {
    radius: 16,
    accel: 2600,
    maxSpeed: 360,
    drag: 4.2,
    fireInterval: 0.15,
    bulletSpeed: 760,
    bulletRadius: 5,
    dashSpeed: 980,
    dashTime: 0.16,
    dashCooldown: 1.1,
    dashInvulnerable: 0.28,
    hitInvulnerable: 2.0,
    startLives: 3,
  },

  // Void shards. Each type is one clear behaviour the player can read at a glance.
  enemies: {
    chaser:   { radius: 18, hp: 1, speed: 95,  score: 100, color: '#8b5cf6', core: '#c4b5fd' },
    splitter: { radius: 26, hp: 2, speed: 62,  score: 150, color: '#d946ef', core: '#f0abfc' },
    orbiter:  { radius: 15, hp: 1, speed: 170, score: 200, color: '#38bdf8', core: '#bae6fd' },
    mini:     { radius: 11, hp: 1, speed: 150, score: 50,  color: '#a78bfa', core: '#ddd6fe' },
  },

  // Waves: how many shards a wave opens with, and how fast they get.
  waves: {
    baseCount: 5,
    perWave: 3,
    speedGrowth: 0.07,
    maxCount: 34,
    clearBonus: 250,
  },

  // Scoring: risk pays. A kill close to the lantern scores double.
  scoring: {
    moteValue: 25,
    moteChance: 0.7,
    closeRange: 190,
    nearMissRange: 46,
    nearMissValue: 15,
    comboWindow: 3.0,
    comboMax: 8,
    comboStep: 1,
  },

  // The shockwave that clears the screen when a shard hits you.
  shockwave: {
    radius: 300,
    life: 0.55,
  },

  // Feel: shake, particles, floating text.
  feel: {
    shakeOnHit: 14,
    shakeOnKill: 3,
    shakeDecay: 26,
    particlesPerKill: 14,
    moteMagnetRange: 130,
    moteCollectRange: 26,
  },

  // Look: the void is deep indigo, the light is warm gold.
  palette: {
    voidTop: '#0a0618',
    voidBottom: '#150a2e',
    grid: 'rgba(139, 92, 246, 0.10)',
    gold: '#fbbf24',
    goldBright: '#fde68a',
    lantern: '#f59e0b',
    text: '#f5f3ff',
    dim: '#a78bfa',
    danger: '#f43f5e',
  },
};
