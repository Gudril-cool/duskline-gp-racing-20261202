// Keyboard and mouse: arrows/WASD to drive, Shift to boost, Space to drift,
// P to pause, Enter to start, R to restart, M to mute. The title and results
// screens also have clickable buttons, so a mouse alone can start a race.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'boost', ShiftRight: 'boost',
  Space: 'handbrake',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set(); // edge-triggered actions, consumed each frame
  let onConfirm = null;
  let onPause = null;
  let onRestart = null;
  let onMute = null;

  function keyDown(event) {
    if (event.repeat) return;
    const action = KEYMAP[event.code];
    if (action) {
      held.add(action);
      event.preventDefault();
    }
    if (event.code === 'Enter' || event.code === 'Space') pressed.add(ACTION_CONFIRM);
    if (event.code === 'KeyP' || event.code === 'Escape') pressed.add(ACTION_PAUSE);
    if (event.code === 'KeyR') pressed.add(ACTION_RESTART);
    if (event.code === 'KeyM') pressed.add(ACTION_MUTE);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function keyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }

  function blur() {
    held.clear();
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);

  // Clickable buttons on the overlays (start / race again / mute).
  function bindButton(id, action) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', (event) => {
      event.preventDefault();
      pressed.add(action);
    });
  }
  bindButton('btn-start', ACTION_CONFIRM);
  bindButton('btn-again', ACTION_RESTART);
  bindButton('btn-mute', ACTION_MUTE);

  // Touch steering: drag left/right half of the screen to steer, hold the
  // right side to throttle. Kept minimal: desktop keyboard is the main way.
  let touchSteer = 0;
  let touchThrottle = false;
  canvas.addEventListener('touchstart', (event) => {
    const touch = event.changedTouches[0];
    const x = touch.clientX / window.innerWidth;
    touchSteer = x < 0.5 ? -1 : 1;
    touchThrottle = x >= 0.5;
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    touchSteer = 0;
    touchThrottle = false;
  });

  /** The driving input for this frame: -1..1 steer, 0..1 throttle/brake. */
  function drive() {
    const steer = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0) + touchSteer;
    return {
      throttle: held.has('up') || touchThrottle ? 1 : 0,
      brake: held.has('down') ? 1 : 0,
      steer: Math.max(-1, Math.min(1, steer)),
      boost: held.has('boost'),
      handbrake: held.has('handbrake'),
    };
  }

  /** Take and clear this frame's edge-triggered actions. */
  function takeActions() {
    const actions = new Set(pressed);
    pressed.clear();
    return actions;
  }

  return { drive, takeActions, held, onConfirm, onPause, onRestart, onMute };
}
