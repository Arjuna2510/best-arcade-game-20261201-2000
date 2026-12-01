// VOIDLANTERN — Harvest the Light
// main.js — boot and the game loop. It wires input, audio, world, render
// and HUD together, owns the mode transitions (title / playing / paused /
// game over), and freezes a deterministic frame when ?shot= is present so
// screenshots are reproducible.

import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld } from './world.js';
import { render } from './render.js';
import { createHud } from './hud.js';
import { parseShot, setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.width;
canvas.height = CONFIG.height;

const shot = parseShot(window.location.search);
const rng = createRng(shot.seed);
const audio = createAudio();
const input = createInput(canvas);
const world = createWorld(rng, audio);
const hud = createHud(document.getElementById('hud'), {
  start() {
    audio.unlock();
    world.startGame();
  },
  resume() {
    world.state.mode = 'playing';
  },
  restart() {
    audio.unlock();
    world.startGame();
  },
  toggleMute() {
    audio.unlock();
    audio.toggleMute();
  },
  togglePause() {
    const mode = world.state.mode;
    if (mode === 'playing') world.state.mode = 'paused';
    else if (mode === 'paused') world.state.mode = 'playing';
  },
});

function syncHud() {
  const h = world.hud();
  h.muted = audio.isMuted();
  hud.sync(h);
}

input.on('KeyP', () => {
  const mode = world.state.mode;
  if (mode === 'playing') world.state.mode = 'paused';
  else if (mode === 'paused') world.state.mode = 'playing';
});
input.on('Escape', () => {
  const mode = world.state.mode;
  if (mode === 'playing') world.state.mode = 'paused';
  else if (mode === 'paused') world.state.mode = 'playing';
});
input.on('KeyM', () => {
  audio.unlock();
  audio.toggleMute();
  syncHud();
});
input.on('KeyR', () => {
  const mode = world.state.mode;
  if (mode === 'gameover' || mode === 'paused' || mode === 'playing') {
    audio.unlock();
    world.startGame();
  }
});
input.on('Enter', () => {
  if (world.state.mode === 'title') {
    audio.unlock();
    world.startGame();
  } else if (world.state.mode === 'gameover') {
    audio.unlock();
    world.startGame();
  }
});
input.on('Space', () => {
  if (world.state.mode === 'title') {
    audio.unlock();
    world.startGame();
  }
});
canvas.addEventListener('mousedown', () => {
  audio.unlock();
  if (world.state.mode === 'title') world.startGame();
});

// A frozen screenshot frame: stage the preset, advance it a fixed number
// of 1/60s steps, render once, and stop. No animation loop runs, so the
// same URL always shows the same moment.
if (shot.name) {
  const staged = setupShot(world, shot.name, shot.seed);
  const dt = 1 / 60;
  for (let i = 0; i < staged.steps; i++) {
    world.update(dt, staged.input);
  }
  syncHud();
  render(ctx, world.state);
  document.title = 'VOIDLANTERN — shot: ' + shot.name;
  window.__voidlantern = { world, shot: shot.name, frozen: true };
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    world.update(dt, input);
    syncHud();
    render(ctx, world.state);
    requestAnimationFrame(frame);
  }
  world.reset(shot.seed);
  syncHud();
  render(ctx, world.state);
  window.__voidlantern = { world, shot: '', frozen: false };
  requestAnimationFrame(frame);
}
