// VOIDLANTERN — Harvest the Light
// input.js — keyboard + mouse + touch, kept as plain state the game loop
// polls once a frame. Edge-triggered actions (pause, mute, restart) go
// through listeners so a held key never fires twice.

export function createInput(canvas) {
  const keys = new Set();
  const listeners = new Map();
  const mouse = { x: 640, y: 400, down: false, inside: false };
  const touch = { active: false, x: 640, y: 400 };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function fire(code) {
    const list = listeners.get(code);
    if (list) for (const fn of list) fn();
  }

  function onKeyDown(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      keys.add(code);
      fire(code);
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const p = canvasPoint(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    const p = canvasPoint(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.inside = true;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onTouchStart(event) {
    event.preventDefault();
    const t = event.touches[0];
    const p = canvasPoint(t.clientX, t.clientY);
    touch.active = true;
    touch.x = p.x;
    touch.y = p.y;
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
  }

  function onTouchMove(event) {
    event.preventDefault();
    const t = event.touches[0];
    const p = canvasPoint(t.clientX, t.clientY);
    touch.x = p.x;
    touch.y = p.y;
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onTouchEnd(event) {
    event.preventDefault();
    touch.active = false;
    mouse.down = false;
  }

  function onBlur() {
    keys.clear();
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });

  // The aim point: the mouse when it has moved, otherwise the last touch,
  // otherwise straight ahead of the ship.
  function aimPoint() {
    return { x: mouse.x, y: mouse.y };
  }

  // WASD or arrows, as a normalised -1..1 vector.
  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  return {
    keys,
    mouse,
    touch,
    aimPoint,
    moveVector,
    isDown(code) {
      return keys.has(code);
    },
    firing() {
      return mouse.down || keys.has('Space');
    },
    on(code, fn) {
      if (!listeners.has(code)) listeners.set(code, []);
      listeners.get(code).push(fn);
    },
  };
}
