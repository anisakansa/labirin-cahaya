// Keyboard and mouse: WASD and arrows walk, Enter or Space or a click starts,
// P or Escape pauses, B blasts a wall with a bomb, M mutes, R restarts the
// level. Clicking a maze cell during play walks the shortest path there.
// The module only reports what happened; main.js decides what it means.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BOMB = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const DIRECTION_KEYS = {
  ArrowUp: { dx: 0, dy: -1 },
  KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let click = null;

  function keyDirection(event) {
    return DIRECTION_KEYS[event.code] ?? null;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    const direction = keyDirection(event);
    if (direction !== null) {
      held.add(event.code);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyB') actions |= ACTION_BOMB;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  });

  return {
    /** The direction of the keys held down now, or null. */
    direction() {
      for (const code of held) {
        const direction = DIRECTION_KEYS[code];
        if (direction !== undefined) return direction;
      }
      return null;
    },
    /** One-shot actions since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer click in canvas pixels, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
