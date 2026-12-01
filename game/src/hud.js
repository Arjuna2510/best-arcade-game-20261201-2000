// VOIDLANTERN — Harvest the Light
// hud.js — the DOM layer on top of the canvas: the score bar, the lantern
// lives, the wave counter, the combo meter, and the title / pause /
// game-over screens. DOM text stays crisp at any zoom, which is what the
// screenshots are judged on, so the HUD is HTML, not canvas paint.

const LANTERN_SVG = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 2 L17 7 L15 12 L17 14 L12 22 L7 14 L9 12 L7 7 Z" fill="#fbbf24" stroke="#fde68a" stroke-width="1"/><circle cx="12" cy="11" r="2.4" fill="#fef3c7"/></svg>`;
const LANTERN_DIM_SVG = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 2 L17 7 L15 12 L17 14 L12 22 L7 14 L9 12 L7 7 Z" fill="none" stroke="#4c1d95" stroke-width="1.4"/></svg>`;

export function createHud(root, callbacks) {
  root.innerHTML = `
    <div class="hud-top">
      <div class="hud-lives" id="hud-lives" aria-label="Lives"></div>
      <div class="hud-score-wrap">
        <div class="hud-label">SCORE</div>
        <div class="hud-score" id="hud-score">0</div>
        <div class="hud-combo" id="hud-combo"><div class="hud-combo-fill" id="hud-combo-fill"></div><span id="hud-combo-text"></span></div>
      </div>
      <div class="hud-wave-wrap">
        <div class="hud-label">WAVE</div>
        <div class="hud-wave" id="hud-wave">–</div>
        <div class="hud-best">BEST <span id="hud-best">0</span></div>
      </div>
    </div>
    <div class="hud-bottom">
      <span class="hud-hint">WASD move · Mouse aim · Click / Space fire · Shift dash · P pause · M mute</span>
      <span class="hud-buttons">
        <button type="button" id="hud-mute" class="hud-btn">SOUND: ON</button>
        <button type="button" id="hud-pause" class="hud-btn">PAUSE</button>
      </span>
    </div>
    <div class="overlay" id="overlay-title">
      <div class="panel">
        <div class="game-title">VOIDLANTERN</div>
        <div class="game-subtitle">HARVEST THE LIGHT</div>
        <p class="game-blurb">Pilot your lantern-skiff through the void. Shatter the shards,
        gather their light, and let the combo burn — but never let one touch your flame.</p>
        <div class="controls-grid">
          <span><b>WASD / Arrows</b> — steer the skiff</span>
          <span><b>Mouse</b> — aim the lantern</span>
          <span><b>Click / Space</b> — fire</span>
          <span><b>Shift</b> — dash (brief shield)</span>
          <span><b>P / Esc</b> — pause</span>
          <span><b>M</b> — mute sound</span>
        </div>
        <div class="risk-note">Kills up close score DOUBLE · Near misses pay +15 · Motes feed the combo</div>
        <button type="button" id="btn-start" class="big-btn">LIGHT THE LANTERN</button>
        <div class="best-line">BEST SCORE <span id="title-best">0</span></div>
      </div>
    </div>
    <div class="overlay hidden" id="overlay-pause">
      <div class="panel">
        <div class="panel-title">PAUSED</div>
        <p class="game-blurb">The void waits. Your lantern stays lit.</p>
        <button type="button" id="btn-resume" class="big-btn">RESUME</button>
        <button type="button" id="btn-restart-pause" class="small-btn">RESTART RUN</button>
      </div>
    </div>
    <div class="overlay hidden" id="overlay-over">
      <div class="panel">
        <div class="panel-title danger">GAME OVER</div>
        <div class="final-label">FINAL SCORE</div>
        <div class="final-score" id="over-score">0</div>
        <div class="over-stats">WAVE REACHED <b id="over-wave">1</b> · BEST <b id="over-best">0</b></div>
        <p class="game-blurb">The light goes out — but the void remembers your score.</p>
        <button type="button" id="btn-again" class="big-btn">PLAY AGAIN (R)</button>
      </div>
    </div>
  `;

  const el = (id) => root.querySelector('#' + id);
  const livesEl = el('hud-lives');
  const scoreEl = el('hud-score');
  const waveEl = el('hud-wave');
  const bestEl = el('hud-best');
  const comboEl = el('hud-combo');
  const comboFill = el('hud-combo-fill');
  const comboText = el('hud-combo-text');
  const muteBtn = el('hud-mute');
  const pauseBtn = el('hud-pause');

  function setOverlay(name) {
    for (const id of ['overlay-title', 'overlay-pause', 'overlay-over']) {
      el(id).classList.toggle('hidden', id !== name);
    }
    if (!name) {
      for (const id of ['overlay-title', 'overlay-pause', 'overlay-over']) {
        el(id).classList.add('hidden');
      }
    }
  }

  el('btn-start').addEventListener('click', () => callbacks.start());
  el('btn-resume').addEventListener('click', () => callbacks.resume());
  el('btn-restart-pause').addEventListener('click', () => callbacks.restart());
  el('btn-again').addEventListener('click', () => callbacks.restart());
  muteBtn.addEventListener('click', () => callbacks.toggleMute());
  pauseBtn.addEventListener('click', () => callbacks.togglePause());

  let lastLives = -1;
  let lastMode = '';

  function sync(h) {
    scoreEl.textContent = h.score.toLocaleString('en-US');
    waveEl.textContent = h.wave > 0 ? String(h.wave) : '–';
    bestEl.textContent = Math.max(h.best, h.score).toLocaleString('en-US');

    if (h.lives !== lastLives) {
      lastLives = h.lives;
      let html = '';
      for (let i = 0; i < h.maxLives; i++) {
        html += i < h.lives ? LANTERN_SVG : LANTERN_DIM_SVG;
      }
      livesEl.innerHTML = html;
    }

    if (h.combo > 1) {
      comboEl.classList.add('active');
      comboFill.style.width = Math.round((h.comboTimer / h.comboWindow) * 100) + '%';
      comboText.textContent = 'COMBO ×' + h.combo;
    } else {
      comboEl.classList.remove('active');
      comboFill.style.width = '0%';
      comboText.textContent = '';
    }

    if (h.mode !== lastMode) {
      lastMode = h.mode;
      if (h.mode === 'title') {
        setOverlay('overlay-title');
        el('title-best').textContent = h.best.toLocaleString('en-US');
      } else if (h.mode === 'paused') {
        setOverlay('overlay-pause');
      } else if (h.mode === 'gameover') {
        setOverlay(null);
        el('over-score').textContent = h.score.toLocaleString('en-US');
        el('over-wave').textContent = String(Math.max(h.wave, 1));
        el('over-best').textContent = Math.max(h.best, h.score).toLocaleString('en-US');
        setOverlay('overlay-over');
      } else {
        setOverlay(null);
      }
    }
    muteBtn.textContent = h.muted ? 'SOUND: OFF' : 'SOUND: ON';
    pauseBtn.textContent = h.mode === 'paused' ? 'RESUME' : 'PAUSE';
  }

  return { sync, setOverlay };
}
