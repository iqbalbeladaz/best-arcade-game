// Keyboard and pointer input. Held keys give a steering vector; one-shot presses (start,
// restart, pause, dash, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse steers too: moving it
// points the moth at the cursor, and clicking dashes that way.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  // Where the pointer is in canvas pixels, and when it last moved: the moth follows it only
  // while the mouse is the freshest control, so keys always win the moment they are pressed.
  const pointer = { x: 0, y: 0, movedAt: -Infinity, active: false };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_DASH;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.movedAt = performance.now();
    pointer.active = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.movedAt = performance.now();
    pointer.active = true;
    actions |= ACTION_CONFIRM | ACTION_DASH;
    event.preventDefault();
  });

  return {
    /**
     * The steering vector for this frame, in field coordinates: keys give a unit direction,
     * otherwise the pointer gives a direction toward the cursor (scaled down as the moth
     * closes in, so it settles instead of orbiting). `now` is performance.now().
     */
    steer(now, mothX, mothY, toFieldX, toFieldY) {
      const kx = (right ? 1 : 0) - (left ? 1 : 0);
      const ky = (down ? 1 : 0) - (up ? 1 : 0);
      if (kx !== 0 || ky !== 0) {
        const length = Math.hypot(kx, ky);
        return { x: kx / length, y: ky / length };
      }
      if (pointer.active && now - pointer.movedAt < 900) {
        const fx = toFieldX(pointer.x);
        const fy = toFieldY(pointer.y);
        const dx = fx - mothX;
        const dy = fy - mothY;
        const distance = Math.hypot(dx, dy);
        if (distance > 24) {
          const strength = Math.min(1, distance / 160);
          return { x: (dx / distance) * strength, y: (dy / distance) * strength };
        }
      }
      return { x: 0, y: 0 };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
