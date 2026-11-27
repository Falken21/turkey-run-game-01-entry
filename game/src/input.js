// Keyboard and pointer input. Held keys are read as a steering state every step; one-shot
// presses (jump, start or restart, pause) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const DUCK = new Set(['ArrowDown', 'KeyS']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  const held = { left: false, right: false, duck: false, sprint: false };
  let actions = 0;
  let muted = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (DUCK.has(event.code)) held.duck = true;
    else if (SPRINT.has(event.code)) held.sprint = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) muted = !muted;
    } else return;
    if (CONFIRM.has(event.code) && !event.repeat) actions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (DUCK.has(event.code)) held.duck = false;
    else if (SPRINT.has(event.code)) held.sprint = false;
  });
  // A key released while the tab is hidden never sends its keyup: let go of everything.
  window.addEventListener('blur', () => {
    held.left = false;
    held.right = false;
    held.duck = false;
    held.sprint = false;
  });
  // A click or tap starts, restarts, and (mid-run) hops: one gesture a mouse-only player needs.
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM | ACTION_JUMP;
  });

  return {
    /** The held steering state: steer is -1, 0 or 1; duck and sprint are booleans. */
    steering() {
      return {
        steer: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        duck: held.duck,
        sprint: held.sprint,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Whether the player has muted the sound with M. */
    isMuted() {
      return muted;
    },
  };
}
