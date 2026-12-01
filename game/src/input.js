// Keyboard and mouse input for VOID BLOOM. Held keys steer and fire;
// one-shot presses (confirm, pause, mute, nova) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost and
// never counted twice. The mouse steers the skiff toward the pointer and
// fires while held; a right-click spends the nova.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_NOVA = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const FIRE = new Set(['Space']);
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const NOVA = new Set(['KeyX']);
const GAME_KEYS = new Set([...LEFT, ...RIGHT, ...UP, ...DOWN, ...FIRE, ...CONFIRM, ...PAUSE, ...MUTE, ...NOVA]);

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false, fire: false };
  let actions = 0;
  const pointer = { x: 640, y: 480, active: false, down: false, movedAt: -1 };

  window.addEventListener('keydown', (event) => {
    if (!GAME_KEYS.has(event.code)) return;
    event.preventDefault();
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (FIRE.has(event.code)) held.fire = true;
    if (!event.repeat) {
      if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
      if (MUTE.has(event.code)) actions |= ACTION_MUTE;
      if (NOVA.has(event.code)) actions |= ACTION_NOVA;
    }
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (FIRE.has(event.code)) held.fire = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur so the skiff never flies off on its own.
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = held.fire = false;
    pointer.down = false;
  });

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointer.x = ((event.clientX - rect.left) / rect.width) * 1280;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 720;
    pointer.active = true;
    pointer.movedAt = performance.now();
  }
  canvas.addEventListener('pointermove', toField);
  canvas.addEventListener('pointerdown', (event) => {
    toField(event);
    if (event.button === 2) actions |= ACTION_NOVA;
    else {
      pointer.down = true;
      actions |= ACTION_CONFIRM;
    }
  });
  window.addEventListener('pointerup', () => { pointer.down = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Steering from held keys: each axis -1, 0 or 1. */
    moveX() { return (held.right ? 1 : 0) - (held.left ? 1 : 0); },
    moveY() { return (held.down ? 1 : 0) - (held.up ? 1 : 0); },
    /** True while Space or the left mouse button is held. */
    firing() { return held.fire || pointer.down; },
    /** The pointer in field coordinates, or null before it first moves. */
    pointer() { return pointer.active ? pointer : null; },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
