// The rival drivers: each one steers at a point on the racing line ahead,
// brakes for the corner speed the curvature allows, drifts the hairpin, and
// rubber-bands gently to the player so the field stays close for a whole race.
// The same driver steers the player in staged screenshots (the autopilot).
import { PLAYER } from './config.js';
import { createRandom } from './random.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Per-car AI state; race.js attaches one to every non-player car. */
export function createAIState(seed) {
  const rng = createRandom(seed);
  return { rng, mistakeUntil: 0, nextMistakeAt: 9000 + rng() * 12000 };
}

/**
 * One AI decision. `ctx` carries the race clock, the player's progress (for
 * the rubber band) and the car's skill. Returns a car input
 * { throttle, brake, steer, boost, handbrake }.
 */
export function driveAI(track, car, dt, ctx) {
  // The autopilot also steers the player in staged shots and fast-forwards:
  // a car with no AI state yet gets a deterministic one.
  if (!car.aiState) car.aiState = createAIState(424242);
  const ai = car.aiState;
  const now = ctx.timeMs;

  // --- Where to aim: the racing line a little ahead, on this car's own lane
  // (each driver holds a different lateral offset, so the field spreads
  // across the road instead of queuing on one line and grinding together).
  const ahead = car.s + 16;
  const aim = track.pointAt(ahead, new THREE.Vector3());
  const tan = track.tangentAt(ahead, new THREE.Vector3());
  const left = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  const lane = ((car.gridSlot ?? 0) % 3 - 1) * 2.4;
  const line = Math.max(-5.5, Math.min(5.5, track.racingLine(ahead) + lane));
  aim.addScaledVector(left, line);
  const desired = Math.atan2(aim.x - car.pos.x, aim.z - car.pos.z);
  let steer = clamp(angleDiff(desired, car.heading) * 2.4, -1, 1);

  // --- How fast: the corner ahead sets the limit ---
  const kappa = Math.abs(track.curvatureAt(car.s + 24));
  const cornerSpeed = Math.sqrt(24 / Math.max(kappa, 0.004));
  let target = Math.min(PLAYER.topSpeed * ctx.skill, cornerSpeed);

  // --- Rubber band: reel a leader in, let a straggler catch up ---
  const gap = ctx.playerProgress - car.progress;
  if (gap > 80) target *= 1.045;
  else if (gap < -80) target *= 0.955;

  // --- Mistakes: a brief loose spell every ~15-25 s, never a crash ---
  if (now > ai.nextMistakeAt) {
    ai.mistakeUntil = now + 1200;
    ai.nextMistakeAt = now + 15000 + ai.rng() * 15000;
  }
  if (now < ai.mistakeUntil) {
    steer = clamp(steer + (ai.rng() - 0.5) * 0.55, -1, 1);
    target *= 0.86;
  }

  const speed = Math.max(0, car.speed);
  const throttle = speed < target ? 1 : 0;
  const brake = speed > target + 2 ? clamp((speed - target) / 8, 0, 1) : 0;
  const handbrake = kappa > 0.03 && speed > 20 && throttle > 0;
  const boost = kappa < 0.008 && speed > 30 && car.boost > 0.6;

  return { throttle, brake, steer, boost, handbrake };
}

/** The autopilot for staged shots: the same driver, at full skill, no band. */
export function driveAutopilot(track, car, dt, ctx) {
  return driveAI(track, car, dt, { ...ctx, skill: 1.0, playerProgress: car.progress });
}
