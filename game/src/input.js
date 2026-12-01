// Keyboard + mouse + touch input, mapped to canvas coordinates.
// One clear job: turn raw DOM events into a plain input state the world
// update reads each frame.

import { W, H } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: W / 2,
    mouseY: H / 2 - 120,
    mouseDown: false,
    touchX: null,
    touchY: null,
    touchActive: false,
    // Edge-triggered actions, consumed by the main loop each frame.
    pressed: new Set(),
  };

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    return { x, y };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = e.key.toLowerCase();
    if (!e.repeat) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    input.mouseX = p.x; input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e);
    input.mouseX = p.x; input.mouseY = p.y;
    input.mouseDown = true;
    input.pressed.add('click');
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const p = toGame(t);
    input.touchX = p.x; input.touchY = p.y;
    input.touchActive = true;
    input.mouseX = p.x; input.mouseY = p.y;
    input.mouseDown = true;
    input.pressed.add('click');
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const p = toGame(t);
    input.touchX = p.x; input.touchY = p.y;
    input.mouseX = p.x; input.mouseY = p.y;
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    input.touchActive = false;
    input.touchX = null; input.touchY = null;
    input.mouseDown = false;
  }, { passive: false });

  // Movement vector from WASD / arrows, normalised.
  input.moveVector = function moveVector() {
    let x = 0, y = 0;
    if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
    if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) { x /= len; y /= len; }
    return { x, y };
  };

  input.firing = function firing() {
    return input.mouseDown || input.keys.has(' ') || input.keys.has('j') || input.keys.has('z');
  };

  input.consumePressed = function consumePressed() {
    const out = input.pressed;
    input.pressed = new Set();
    return out;
  };

  return input;
}
