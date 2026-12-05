// Starlight Survey — input: keyboard flight controls plus mouse waypoints.
//
// Keys: W/Up thrust, A/D or Left/Right turn, S/Down brake, E interact (hold to
// survey, tap to mine/investigate/resupply), T toggle autopilot to the waypoint,
// P pause, H help, M mute, R rescue tug, Enter start/restart, Esc close help.
// Clicking the starfield sets a waypoint; clicking a planet or station sets
// the waypoint on that body so the autopilot follows it as it orbits.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_HELP = 'help';
export const ACTION_MUTE = 'mute';
export const ACTION_RESCUE = 'rescue';
export const ACTION_AUTOPILOT = 'autopilot';

/** Create the input state for a canvas. `toWorld` converts a click to world coordinates. */
export function createInput(canvas, toWorld) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered actions, consumed by the loop
  let waypoint = null;

  const codeFor = (event) => event.code;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(codeFor(event));
    if (event.code === 'Enter' || event.code === 'Space') pressed.add(ACTION_CONFIRM);
    if (event.code === 'KeyP') pressed.add(ACTION_PAUSE);
    if (event.code === 'KeyH') pressed.add(ACTION_HELP);
    if (event.code === 'KeyM') pressed.add(ACTION_MUTE);
    if (event.code === 'KeyR') pressed.add(ACTION_RESCUE);
    if (event.code === 'KeyT') pressed.add(ACTION_AUTOPILOT);
  }

  function onKeyUp(event) {
    keys.delete(codeFor(event));
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const sx = (event.clientX - rect.left) * scaleX;
    const sy = (event.clientY - rect.top) * scaleY;
    waypoint = toWorld(sx, sy);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  const held = (code) => keys.has(code);

  return {
    /** Continuous flight state for this frame. */
    read() {
      return {
        left: held('KeyA') || held('ArrowLeft'),
        right: held('KeyD') || held('ArrowRight'),
        thrust: held('KeyW') || held('ArrowUp'),
        brake: held('KeyS') || held('ArrowDown'),
        interact: held('KeyE'),
      };
    },
    /** Take and clear one edge-triggered action, if any. */
    takeAction() {
      for (const action of pressed) {
        pressed.delete(action);
        return action;
      }
      return null;
    },
    /** Take and clear the latest click waypoint, if any. */
    takeWaypoint() {
      const point = waypoint;
      waypoint = null;
      return point;
    },
    /** The E key is held right now (for the survey channel). */
    interactHeld() {
      return held('KeyE');
    },
  };
}

// The game reads input through this object only, so the autopilot in shots.js
// can drive the same step function with a synthetic input of the same shape.
export function emptyInput() {
  return { left: false, right: false, thrust: false, brake: false, interact: false };
}
