// The cars: one procedural low-poly build per livery (silhouette, spoiler,
// cabin and paint differ, so rivals read apart at a glance) and the shared
// physics step — grip, drift, boost, slipstream, off-track drag, soft walls.
// Every car, player or AI, runs this same step; only the inputs differ.
import { PLAYER, ROAD_HALF_WIDTH } from './config.js';

const UP = new THREE.Vector3(0, 1, 0);

/** Build a car's visible mesh from its livery. Returns { group, wheels, steerWheels, brakeLight }. */
export function buildCarMesh(livery) {
  const group = new THREE.Group();
  group.name = `car-${livery.name.toLowerCase()}`;
  const paint = new THREE.MeshLambertMaterial({ color: livery.color });
  const accentMat = new THREE.MeshLambertMaterial({ color: livery.accent });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x10151f });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x17181c });

  const L = livery.bodyLen;
  const W = livery.bodyW;
  // Main body.
  const body = new THREE.Mesh(new THREE.BoxGeometry(L, 0.55, W), paint);
  body.position.y = 0.62;
  body.castShadow = true;
  group.add(body);
  // Tapered nose.
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.38, W * 0.9), paint);
  nose.position.set(L / 2 + 0.15, 0.55, 0);
  nose.castShadow = true;
  group.add(nose);
  // Accent stripe down the centre.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(L * 0.92, 0.06, 0.34), accentMat);
  stripe.position.set(-0.1, 0.93, 0);
  group.add(stripe);
  // Cabin.
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, W * 0.78), glassMat);
  cabin.position.set(livery.cabinShift, 1.12, 0);
  cabin.castShadow = true;
  group.add(cabin);
  // Spoiler (where the livery has one).
  if (livery.spoiler) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, W * 0.98), accentMat);
    wing.position.set(-L / 2 + 0.12, 1.18, 0);
    wing.castShadow = true;
    group.add(wing);
    [-W * 0.32, W * 0.32].forEach((z) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.1), darkMat);
      strut.position.set(-L / 2 + 0.12, 0.98, z);
      group.add(strut);
    });
  }
  // Headlights (dusk race: they glow) and brake strip.
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
  [-W * 0.28, W * 0.28].forEach((z) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.3), lightMat);
    lamp.position.set(L / 2 + 0.58, 0.6, z);
    group.add(lamp);
  });
  const brakeLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.12, W * 0.8),
    new THREE.MeshBasicMaterial({ color: 0x550000 }),
  );
  brakeLight.position.set(-L / 2 - 0.02, 0.72, 0);
  group.add(brakeLight);
  // Wheels.
  const wheelGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.3, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const wheels = [];
  const steerWheels = [];
  [
    [L / 2 - 0.75, W / 2 - 0.05, true],
    [L / 2 - 0.75, -W / 2 + 0.05, true],
    [-L / 2 + 0.75, W / 2 - 0.05, false],
    [-L / 2 + 0.75, -W / 2 + 0.05, false],
  ].forEach(([x, z, steers]) => {
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.position.set(x, 0.37, z);
    wheel.castShadow = true;
    group.add(wheel);
    wheels.push(wheel);
    if (steers) steerWheels.push(wheel);
  });
  return { group, wheels, steerWheels, brakeLight };
}

/** One car on the track: physics state plus its mesh. */
export function createCar(track, livery, gridSlot) {
  const visual = buildCarMesh(livery);
  const car = {
    livery,
    gridSlot,
    mesh: visual.group,
    wheels: visual.wheels,
    steerWheels: visual.steerWheels,
    brakeLight: visual.brakeLight,
    pos: new THREE.Vector3(),
    heading: 0,
    vel: new THREE.Vector3(),
    speed: 0, // forward speed, m/s
    slipAngle: 0,
    drifting: false,
    offTrack: false,
    boosting: false,
    boost: 0.5, // meter starts half full
    s: 0,
    d: 0,
    lap: 1,
    passedMid: false,
    lastS: 0,
    finished: false,
    finishTimeMs: 0,
    lapStartMs: 0,
    bestLapMs: 0,
    lastLapMs: 0,
    nearestIndex: 0,
    steerVis: 0,
    spin: 0,
  };
  resetCar(track, car, gridSlot);
  return car;
}

/** Put a car on its grid slot, facing down the start straight. */
export function resetCar(track, car, gridSlot) {
  const row = Math.floor(gridSlot / 2);
  const side = gridSlot % 2 === 0 ? -1 : 1;
  const s = track.length - 10 - row * 9;
  const d = side * 3.1;
  const p = track.pointAt(s, new THREE.Vector3());
  const t = track.tangentAt(s, new THREE.Vector3());
  const left = new THREE.Vector3(-t.z, 0, t.x).normalize();
  car.pos.set(p.x + left.x * d, p.y, p.z + left.z * d);
  car.heading = Math.atan2(t.x, t.z);
  car.vel.set(0, 0, 0);
  car.speed = 0;
  car.slipAngle = 0;
  car.drifting = false;
  car.offTrack = false;
  car.boosting = false;
  car.boost = 0.5;
  car.s = s;
  car.d = d;
  car.lap = 1;
  car.passedMid = false;
  car.lastS = s;
  car.finished = false;
  car.finishTimeMs = 0;
  car.lapStartMs = 0;
  car.bestLapMs = 0;
  car.lastLapMs = 0;
  car.nearestIndex = Math.round(s / track.step);
  car.steerVis = 0;
  syncMesh(car);
}

/** Write physics state into the visible mesh (position, heading, lean, wheels). */
export function syncMesh(car) {
  car.mesh.position.copy(car.pos);
  car.mesh.rotation.set(0, car.heading, 0);
  // Body lean: roll into corners, pitch under accel/brake, yaw kick in a drift.
  car.mesh.rotation.z = -car.steerVis * 0.05 - car.slipAngle * 0.35;
  car.mesh.rotation.x = 0;
  car.steerWheels.forEach((w) => {
    w.rotation.y = car.steerVis * 0.38;
  });
  car.wheels.forEach((w) => {
    w.rotation.x = car.spin;
  });
}

/**
 * Advance one car one fixed step.
 * input: { throttle 0..1, brake 0..1, steer -1..1, boost bool, handbrake bool }
 * Returns nothing; reads/writes car in place. `slipstream` (0..1) is how much
 * draft the car is getting this step, from the race, and charges boost.
 */
export function stepCar(track, car, dt, input, slipstream) {
  // --- Steering: less bite as speed rises; reversed when rolling backwards.
  // The heading is updated first, so the velocity below is decomposed in the
  // new frame. The tyres also pull the velocity around with the car — most of
  // the turn when planted, little of it in a drift, so the tail steps out.
  const preSpeed = car.vel.length();
  const speedFactor = Math.max(0, Math.min(1, Math.abs(preSpeed) / 12))
    * (1 - 0.55 * Math.min(1, Math.abs(preSpeed) / PLAYER.topSpeed));
  const steerSign = car.vel.dot(new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading))) >= 0 ? 1 : -1;
  const headingBefore = car.heading;
  car.heading += input.steer * PLAYER.steerRate * speedFactor * steerSign * dt;
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 10);
  const deltaHeading = car.heading - headingBefore;

  // --- Drift: hard steer at speed breaks the rear loose (or the handbrake).
  const wantDrift = (input.handbrake || Math.abs(input.steer) > 0.85)
    && Math.abs(car.vel.dot(new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading)))) > PLAYER.driftMinSpeed
    && input.throttle > 0.1;
  car.drifting = wantDrift;
  const follow = car.drifting ? 0.3 : 0.92;
  const turn = deltaHeading * follow;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const vx = car.vel.x * cos + car.vel.z * sin;
  const vz = -car.vel.x * sin + car.vel.z * cos;
  car.vel.x = vx;
  car.vel.z = vz;

  const forward = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
  const fwdSpeed = car.vel.dot(forward);
  const right = new THREE.Vector3(forward.z, 0, -forward.x);
  const latSpeed = car.vel.dot(right);

  // --- Longitudinal: engine, brake, reverse, drag.
  let accel = 0;
  if (input.throttle > 0) accel += PLAYER.accel * input.throttle;
  if (input.brake > 0) {
    accel -= fwdSpeed > 0.5 ? PLAYER.brake * input.brake : -PLAYER.accel * 0.6 * input.brake;
  }
  car.boosting = Boolean(input.boost) && car.boost > 0.02 && fwdSpeed > 5;
  if (car.boosting) {
    accel += PLAYER.boostAccel;
    car.boost = Math.max(0, car.boost - PLAYER.boostDrain * dt);
  }
  if (car.drifting) car.boost = Math.min(1, car.boost + PLAYER.boostChargeDrift * dt);
  if (slipstream > 0.3) car.boost = Math.min(1, car.boost + PLAYER.boostChargeSlip * slipstream * dt);

  const newFwd = fwdSpeed + accel * dt;
  // Drag tuned so the engine's 15 m/s^2 holds ~58 m/s on the straight
  // (15 = v * (0.03 + 0.000068 v^2) at v = 58); boost pushes past 70 m/s.
  const drag = 0.03 + 0.000068 * newFwd * newFwd + (car.offTrack ? PLAYER.offTrackDrag : 0);
  const dampedFwd = newFwd * Math.exp(-drag * dt);
  const grip = car.drifting ? PLAYER.driftGrip : PLAYER.grip;
  const dampedLat = latSpeed * Math.exp(-grip * dt);

  car.vel.copy(forward).multiplyScalar(Math.max(-PLAYER.reverseTop, Math.min(PLAYER.topSpeed * 1.12, dampedFwd)));
  car.vel.addScaledVector(right, dampedLat);
  car.pos.addScaledVector(car.vel, dt);

  // --- Track-relative position, soft walls, off-track ---
  const near = track.nearest(car.pos, car.nearestIndex);
  car.nearestIndex = near.index;
  car.s = near.s;
  car.d = near.d;
  car.offTrack = Math.abs(car.d) > ROAD_HALF_WIDTH;
  if (Math.abs(car.d) > PLAYER.wallLimit) {
    const clamped = Math.sign(car.d) * PLAYER.wallLimit;
    const centre = track.pointAt(car.s, new THREE.Vector3());
    const tan = track.tangentAt(car.s, new THREE.Vector3());
    const left = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    car.pos.set(centre.x + left.x * clamped, centre.y, centre.z + left.z * clamped);
    car.d = clamped;
    // Scrub the outward velocity: the wall eats it.
    const outward = car.vel.dot(left) * Math.sign(car.d);
    if (outward > 0) car.vel.addScaledVector(left, -outward * Math.sign(car.d));
    car.vel.multiplyScalar(0.92);
  }
  // Ride the track's elevation.
  const ground = track.pointAt(car.s, new THREE.Vector3());
  car.pos.y = ground.y;

  car.speed = car.vel.dot(forward);
  const velAngle = Math.atan2(car.vel.x, car.vel.z);
  let slip = velAngle - car.heading;
  while (slip > Math.PI) slip -= Math.PI * 2;
  while (slip < -Math.PI) slip += Math.PI * 2;
  car.slipAngle = slip;
  car.spin += (car.speed / 0.37) * dt;
  car.brakeLight.material.color.setHex(input.brake > 0.1 ? 0xff2222 : 0x550000);
  syncMesh(car);
}
