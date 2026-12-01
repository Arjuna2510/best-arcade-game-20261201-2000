// VOIDLANTERN — Harvest the Light
// rng.js — a tiny deterministic seeded generator (mulberry32) so a wave,
// a screenshot preset, or a whole run can be replayed from one number.
// Nothing here touches Math.random, so the game is fully reproducible.

export function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    angle() {
      return this.next() * Math.PI * 2;
    },
    chance(p) {
      return this.next() < p;
    },
  };
}

// A stable 32-bit hash of a short string, so a named preset ("hero")
// always seeds the same way without the caller remembering a number.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
