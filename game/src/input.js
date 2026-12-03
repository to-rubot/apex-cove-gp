// Keyboard and mouse input: held driving keys are read as a control bundle each
// step, and one-shot actions (confirm, pause) are queued as bit flags. This is
// the only file that touches DOM events for play.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const DRIVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  ShiftLeft: 'nitro', ShiftRight: 'nitro',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, drift: false, nitro: false };
  let actions = 0;
  let pointerStart = false;

  window.addEventListener('keydown', (event) => {
    const drive = DRIVE_KEYS[event.code];
    if (drive) {
      held[drive] = true;
      event.preventDefault();
    }
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
  });
  window.addEventListener('keyup', (event) => {
    const drive = DRIVE_KEYS[event.code];
    if (drive) held[drive] = false;
  });
  canvas.addEventListener('pointerdown', () => {
    pointerStart = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('blur', () => {
    for (const key of Object.keys(held)) held[key] = false;
  });

  return {
    /** The player's driving controls for one step: throttle/brake, steering, drift, nitro. */
    controls() {
      return {
        throttle: held.up ? 1 : 0,
        brake: held.down ? 1 : 0,
        steer: (held.left ? -1 : 0) + (held.right ? 1 : 0),
        drift: held.drift,
        nitro: held.nitro,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      pointerStart = false;
      return taken;
    },
  };
}

/** Neutral controls, used for the countdown, the title backdrop and autopilots' base. */
export const NO_CONTROLS = { throttle: 0, brake: 0, steer: 0, drift: false, nitro: false };
