// Keyboard and mouse. Held keys steer and thrust; one-shot presses (launch,
// pause) are queued as flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. A mouse click plots a
// waypoint on the map, which the renderer draws as a course line.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const TURN_LEFT = new Set(['ArrowLeft', 'KeyA']);
const TURN_RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BOOST = new Set(['ShiftLeft', 'ShiftRight']);
const SCAN = new Set(['KeyE']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false;
  let right = false;
  let thrust = false;
  let boost = false;
  let scan = false;
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (TURN_LEFT.has(event.code)) left = true;
    else if (TURN_RIGHT.has(event.code)) right = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BOOST.has(event.code)) boost = true;
    else if (SCAN.has(event.code)) scan = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (TURN_LEFT.has(event.code)) left = false;
    else if (TURN_RIGHT.has(event.code)) right = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BOOST.has(event.code)) boost = false;
    else if (SCAN.has(event.code)) scan = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    thrust = false;
    boost = false;
    scan = false;
  });
  target.addEventListener('pointerdown', (event) => {
    click = { x: event.clientX, y: event.clientY };
  });

  return {
    /** The steering the pilot is holding right now. */
    control() {
      return {
        turn: (right ? 1 : 0) - (left ? 1 : 0),
        thrust,
        boost,
        scan,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click in screen pixels, once, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
