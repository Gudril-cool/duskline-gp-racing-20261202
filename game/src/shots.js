// The shot director: four staged scenes, each one played forward from a fresh
// race by the autopilot for a fixed number of physics steps, so the frame is
// what a real race looks like at that moment — and the same seed always gives
// the same frame. main.js supplies the `api` (reset / step / render / overlays).
import { driveAutopilot } from './rivals.js';

const STEP = 1 / 60;

/** Simulate `seconds` of race with the autopilot driving the player. */
function simulate(api, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = driveAutopilot(api.track, api.race.player, STEP, {
      timeMs: api.race.timeMs, playerProgress: api.race.player.progress,
    });
    api.step(STEP, input);
  }
}

/** Simulate until `done(race)` is true, or `maxSeconds` pass. */
function simulateUntil(api, done, maxSeconds) {
  const maxSteps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    const input = driveAutopilot(api.track, api.race.player, STEP, {
      timeMs: api.race.timeMs, playerProgress: api.race.player.progress,
    });
    api.step(STEP, input);
    if (done(api.race)) return true;
  }
  return false;
}

/**
 * Stage one screenshot scene, then paint it twice and set window.__shotReady.
 * Names: cover (title over a live pack), early (lap 1 mid-pack), late (lap 3,
 * hairpin drift, pack tight), finish (results screen with the final order).
 */
export function stageShot(name, api) {
  const { track, race } = api;
  if (name === 'cover') {
    api.reset();
    simulate(api, 14);
    api.showTitleBackdrop();
  } else if (name === 'early') {
    api.reset();
    simulate(api, 26);
  } else if (name === 'late') {
    api.reset();
    // Lap 3, onto the open western sweeper (the hairpin's camera clips into
    // the mountainside, so the spectacular state is staged here instead):
    // the autopilot steers the corner while the handbrake is held, so the
    // frame shows a real drift — smoke, pack, boost lit — with open ground
    // behind the camera.
    simulateUntil(api, (r) => r.player.lap === 3 && r.player.s > track.length * 0.62, 180);
    for (let i = 0; i < 72; i += 1) {
      const input = driveAutopilot(api.track, api.race.player, STEP, {
        timeMs: api.race.timeMs, playerProgress: api.race.player.progress,
      });
      // Drift without spending boost: the meter charges through the drift
      // and reads full in the frame.
      api.step(STEP, { ...input, boost: false, handbrake: true });
    }
  } else if (name === 'finish') {
    api.reset();
    simulateUntil(api, (r) => r.player.finished, 420);
    // Let the trailing pack cross the line too (they are ~1.5-2 s back),
    // so the results screen shows the whole tight field with times,
    // not "LAP 3" for every rival.
    simulate(api, 4);
    api.showResults();
  } else {
    api.reset();
    simulate(api, 10);
  }
  api.render();
  api.render();
  window.__shotReady = true;
}
