// Ember Vale: keyboard and mouse, read fresh every frame. The game never reads input
// anywhere else, so a screenshot autopilot can drive the same fields.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_COOK = 8;
export const ACTION_BANDAGE = 16;
export const ACTION_RESTART = 32;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const CRAFT_KEYS = { Digit1: 'campfire', Digit2: 'torch', Digit3: 'spear', Digit4: 'shelter', Digit5: 'bandage', Digit6: 'cloak' };

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false };
  let actions = 0;
  let craftId = null;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyQ') actions |= ACTION_EAT;
    if (event.code === 'KeyF') actions |= ACTION_COOK;
    if (event.code === 'KeyB') actions |= ACTION_BANDAGE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'KeyM') window.dispatchEvent(new CustomEvent('embervale:mute'));
    if (CRAFT_KEYS[event.code] !== undefined) craftId = CRAFT_KEYS[event.code];
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
    actions |= ACTION_CONFIRM;
  }

  function onMouseUp() {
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
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** The movement vector this frame, from held keys. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const dir = MOVE_KEYS[code];
        if (dir !== undefined) {
          x += dir[0];
          y += dir[1];
        }
      }
      return { x, y };
    },
    /** The mouse position in canvas pixels. */
    mouse() {
      return { x: mouse.x, y: mouse.y };
    },
    /** Whether the mouse button is held. */
    mouseDown() {
      return mouse.down;
    },
    /** True once when the mouse was clicked since the last call. */
    takeClick() {
      const was = mouse.clicked;
      mouse.clicked = false;
      return was;
    },
    /** One-shot actions pressed since the last call (confirm, pause, eat, cook, bandage, restart). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A craft key pressed since the last call, or null. */
    takeCraft() {
      const taken = craftId;
      craftId = null;
      return taken;
    },
  };
}
