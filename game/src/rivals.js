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
  const speed = Math.max(0, car.speed);

  // --- Where to aim: the racing line, speed-scaled ahead, so the steering
  // stays smooth at 200 km/h instead of chasing a point 0.3 s away. The
  // line is averaged over two samples so a kink in the curvature cannot
  // yank the wheel. The autopilot holds the racing line itself; rivals keep
  // their own lane so the pack spreads across the road instead of queuing
  // on one line and grinding together. ---
  const look = clamp(speed * 0.9, 18, 48);
  const ahead = car.s + look;
  const aim = track.pointAt(ahead, new THREE.Vector3());
  const tan = track.tangentAt(ahead, new THREE.Vector3());
  const left = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  const lane = ctx.racingLine ? 0 : ((car.gridSlot ?? 0) % 3 - 1) * 2.4;
  const line = Math.max(-5.5, Math.min(5.5,
    (track.racingLine(ahead) + track.racingLine(ahead + 30)) / 2 + lane));
  aim.addScaledVector(left, line);
  const desired = Math.atan2(aim.x - car.pos.x, aim.z - car.pos.z);
  let steer = clamp(angleDiff(desired, car.heading) * 2.2, -1, 1);

  // --- How fast: the tightest corner in the braking window sets the limit,
  // so the car brakes before the corner instead of arriving too hot and
  // running wide onto the dirt. ---
  let kappa = 0;
  for (let ds = 8; ds <= 56; ds += 8) {
    kappa = Math.max(kappa, Math.abs(track.curvatureAt(car.s + ds)));
  }
  const cornerSpeed = Math.sqrt(24 / Math.max(kappa, 0.004)) * (ctx.cornerFactor ?? 1);
  let target = Math.min(PLAYER.topSpeed * ctx.skill, cornerSpeed);

  // --- Rubber band: reel a leader in, let a straggler catch up ---
  const gap = ctx.playerProgress - car.progress;
  if (gap > 60) target *= 1.05;
  else if (gap < -60) target *= 0.95;

  // --- Mistakes: a brief loose spell, rarer and gentler than before, and
  // never in the final lap — the pack stays together to the flag. ---
  if (car.lap < 3 && now > ai.nextMistakeAt) {
    ai.mistakeUntil = now + 1000;
    ai.nextMistakeAt = now + 20000 + ai.rng() * 15000;
  }
  if (now < ai.mistakeUntil) {
    steer = clamp(steer + (ai.rng() - 0.5) * 0.55, -1, 1);
    target *= 0.9;
  }

  const throttle = speed < target ? 1 : 0;
  const brake = speed > target + 2 ? clamp((speed - target) / 8, 0, 1) : 0;
  // Handbrake only when slow enough to rotate; at full speed it just scrubs
  // pace (the staged drift shot holds the handbrake itself, unaffected).
  const handbrake = kappa > 0.03 && speed > 20 && speed < 30 && throttle > 0;
  const boost = kappa < 0.008 && speed > 30 && car.boost > 0.6;

  return { throttle, brake, steer, boost, handbrake };
}

/** The autopilot for staged shots: the same driver, at full skill, on the
 * racing line itself, no band — and braking later into corners, the way an
 * expert driver would, so a staged race it drives ends on the podium. */
export function driveAutopilot(track, car, dt, ctx) {
  return driveAI(track, car, dt, {
    ...ctx, skill: 1.0, playerProgress: car.progress, racingLine: true,
    cornerFactor: 1.06,
  });
}
