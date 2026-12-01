// VOIDLANTERN — Harvest the Light
// audio.js — every sound is synthesised live with WebAudio oscillators,
// so the game ships no audio files at all. The context is created lazily
// on the first user gesture (browsers block sound before one) and every
// call is a no-op while muted or before that first gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let jingleTimer = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    return true;
  }

  // One short blip: an oscillator swept from one frequency to another,
  // shaped by a quick attack and an exponential decay.
  function blip({ type = 'square', from = 440, to = 220, dur = 0.09, vol = 0.5, delay = 0 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, from), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise({ dur = 0.2, vol = 0.4, delay = 0, lowpass = 1200 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.32;
      return muted;
    },
    shoot() {
      blip({ type: 'square', from: 880, to: 320, dur: 0.07, vol: 0.22 });
    },
    kill(combo) {
      const base = 300 + Math.min(combo, 8) * 45;
      blip({ type: 'triangle', from: base, to: base * 1.6, dur: 0.12, vol: 0.4 });
      noise({ dur: 0.12, vol: 0.22, lowpass: 2400 });
    },
    pickup(combo) {
      const base = 620 + Math.min(combo, 8) * 55;
      blip({ type: 'sine', from: base, to: base * 1.5, dur: 0.1, vol: 0.35 });
      blip({ type: 'sine', from: base * 1.5, to: base * 2, dur: 0.1, vol: 0.22, delay: 0.06 });
    },
    dash() {
      noise({ dur: 0.14, vol: 0.25, lowpass: 3200 });
    },
    hit() {
      noise({ dur: 0.35, vol: 0.55, lowpass: 900 });
      blip({ type: 'sawtooth', from: 180, to: 40, dur: 0.35, vol: 0.4 });
    },
    waveClear() {
      blip({ type: 'sine', from: 523, to: 523, dur: 0.1, vol: 0.3 });
      blip({ type: 'sine', from: 659, to: 659, dur: 0.1, vol: 0.3, delay: 0.09 });
      blip({ type: 'sine', from: 784, to: 784, dur: 0.16, vol: 0.3, delay: 0.18 });
    },
    gameOver() {
      if (jingleTimer) clearTimeout(jingleTimer);
      const notes = [392, 311, 262, 196];
      notes.forEach((freq, i) => {
        blip({ type: 'triangle', from: freq, to: freq * 0.98, dur: 0.34, vol: 0.36, delay: i * 0.22 });
      });
    },
  };
}
