// Boot and the one loop: the screens (title, countdown, race, paused, finish),
// the chase camera, drift smoke, and the fixed-step race. Staged screenshots
// (?shot=cover|early|late|finish) play the real race forward with the
// autopilot and paint twice, then set window.__shotReady.
import * as config from './config.js';
import { BEST_KEY, CAMERA_FOV, CAMERA_FOV_FAST, LAPS } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createRace } from './race.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE } from './input.js';
import { createHud, formatTime } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { driveAutopilot } from './rivals.js';
import { smokeTexture } from './textures.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const STEP = 1 / 60; // fixed physics step, seconds
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const track = createTrack(seed);
const scene = track.scene;
const race = createRace(track, seed);
for (const car of race.cars) scene.add(car.mesh);

const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 1500);
const cameraPos = new THREE.Vector3(0, 8, -14);
const cameraLook = new THREE.Vector3();

const hud = createHud(track);
const input = createInput(canvas);
const audio = createAudio();

let screen = 'title';
let countdownMs = 0;
let lastLight = -1;
let finishDelayMs = 0;
let bestMs = 0;
try {
  bestMs = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  bestMs = 0;
}
hud.setBest(bestMs);

// --- Drift smoke: a pool of soft sprites above the rear wheels ---
const SMOKE_POOL = 140;
const smokePool = [];
{
  const tex = smokeTexture();
  for (let i = 0; i < SMOKE_POOL; i += 1) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.setScalar(1);
    sprite.visible = false;
    scene.add(sprite);
    smokePool.push({ sprite, life: 0, maxLife: 1, vel: new THREE.Vector3() });
  }
}
let smokeCursor = 0;
function spawnSmoke(x, y, z, strength) {
  const puff = smokePool[smokeCursor];
  smokeCursor = (smokeCursor + 1) % SMOKE_POOL;
  puff.sprite.position.set(x, y, z);
  puff.sprite.visible = true;
  puff.life = 0;
  puff.maxLife = 0.7 + strength * 0.4;
  puff.vel.set((Math.random() - 0.5) * 1.5, 1.2 + Math.random(), (Math.random() - 0.5) * 1.5);
  puff.sprite.material.opacity = 0.5;
  puff.sprite.scale.setScalar(1 + strength);
}
function updateSmoke(dt) {
  for (const puff of smokePool) {
    if (!puff.sprite.visible) continue;
    puff.life += dt;
    if (puff.life >= puff.maxLife) {
      puff.sprite.visible = false;
      puff.sprite.material.opacity = 0;
      continue;
    }
    const k = puff.life / puff.maxLife;
    puff.sprite.position.addScaledVector(puff.vel, dt);
    puff.sprite.scale.setScalar(1 + k * 7);
    puff.sprite.material.opacity = 0.5 * (1 - k);
  }
}

// --- Camera: chase the player, widen the lens with speed, shiver off-road ---
function positionCamera(dt, timeMs) {
  const player = race.player;
  const fwd = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
  // Far enough back and high enough that the whole player car stays in frame
  // with road ahead of it: the car is the subject, not the bumper. The look
  // point stays close to the car so it sits in the lower third, not on the
  // bottom edge.
  const desired = player.pos.clone().addScaledVector(fwd, -13);
  desired.y = player.pos.y + 6.2;
  // Tight follow (12/s): at 50 m/s a looser chase lags ~10 m behind the car
  // and shrinks it to a speck; this keeps the car big in the lower third.
  const k = 1 - Math.exp(-12 * dt);
  cameraPos.lerp(desired, Math.max(k, 0.08));
  const look = player.pos.clone().addScaledVector(fwd, 14);
  look.y = player.pos.y + 2.2;
  cameraLook.lerp(look, Math.max(k, 0.1));
  // Deterministic shiver (a function of the race clock, so staged shots are stable).
  const shiver = player.offTrack || player.drifting ? 0.09 : 0;
  const sx = Math.sin(timeMs * 0.11) * shiver;
  const sy = Math.cos(timeMs * 0.13) * shiver;
  camera.position.set(cameraPos.x + sx, cameraPos.y + sy, cameraPos.z);
  camera.lookAt(cameraLook.x + sx, cameraLook.y + sy, cameraLook.z);
  const speedRatio = Math.min(1, Math.abs(player.speed) / 58);
  const fov = CAMERA_FOV + (CAMERA_FOV_FAST - CAMERA_FOV) * speedRatio;
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// --- Screens ---
function toTitle() {
  screen = 'title';
  race.reset();
  hud.setScreen('title');
  hud.setBest(bestMs);
  statusEl.textContent = `${config.GAME_TITLE}: press Enter to race.`;
}
function toCountdown() {
  screen = 'countdown';
  race.reset();
  countdownMs = 0;
  lastLight = -1;
  hud.setScreen('countdown');
  hud.countdown(3);
  statusEl.textContent = 'Get ready.';
}
function toResults() {
  screen = 'finish';
  const player = race.player;
  const rows = [...race.cars]
    .sort((a, b) => a.position - b.position)
    .map((c) => ({
      name: c.livery.name, position: c.position, lap: c.lap,
      finished: c.finished, timeMs: c.finishTimeMs,
    }));
  hud.showResults({ position: player.position, totalMs: player.finishTimeMs, bestLapMs: player.bestLapMs, rows });
  hud.setScreen('finish');
  audio.finishFanfare();
  if (player.finishTimeMs > 0 && (bestMs === 0 || player.finishTimeMs < bestMs)) {
    bestMs = player.finishTimeMs;
    try {
      window.localStorage.setItem(BEST_KEY, String(bestMs));
    } catch {
      // Storage can be off: the best time then lasts this visit only.
    }
  }
  statusEl.textContent = `Race complete: ${player.position === 1 ? 'you won' : `you finished ${player.position} of ${race.cars.length}`}.`;
}

// --- One fixed physics step: race, smoke, HUD, audio ---
const ZERO_INPUT = { throttle: 0, brake: 0, steer: 0, boost: false, handbrake: false };
function advance(dt, playerInput) {
  const events = race.step(dt, playerInput);
  for (const car of race.cars) {
    if (car.drifting && !car.finished) {
      const fwd = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
      const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
      for (const side of [-1, 1]) {
        const wx = car.pos.x - fwd.x * (car.livery.bodyLen / 2) + right.x * 0.85 * side;
        const wz = car.pos.z - fwd.z * (car.livery.bodyLen / 2) + right.z * 0.85 * side;
        spawnSmoke(wx, car.pos.y + 0.4, wz, 0.7);
      }
    }
  }
  for (const event of events) {
    if (event.type === 'lap' && event.car === race.player) {
      if (event.lap <= LAPS) {
        audio.lapChime();
        hud.flash(event.lap === LAPS ? 'FINAL LAP' : `LAP ${event.lap}/${LAPS}`, `LAP TIME ${formatTime(event.lapMs)}`);
      }
    }
    if (event.type === 'finish' && event.car === race.player) {
      finishDelayMs = 1200;
    }
  }
  updateSmoke(dt);
  positionCamera(dt, race.timeMs);
  hud.update(dt, { player: race.player, cars: race.cars, timeMs: race.timeMs });
  const player = race.player;
  audio.update(
    Math.min(1, Math.abs(player.speed) / 58),
    player.drifting,
    player.boosting,
    screen === 'race',
  );
}

function render() {
  positionCamera(1 / 60, race.timeMs);
  renderer.render(scene, camera);
}

// --- Shot mode: stage one scene and stop (capture.mjs waits for __shotReady) ---
if (shot) {
  screen = 'race';
  hud.setScreen('race');
  const api = {
    track,
    race,
    reset() {
      race.reset();
      race.step(0, ZERO_INPUT);
    },
    step(dt, playerInput) {
      advance(dt, playerInput);
    },
    render() {
      render();
    },
    showTitleBackdrop() {
      hud.setScreen('title');
      document.getElementById('hud').classList.remove('hidden');
      document.getElementById('title-screen').classList.add('backdrop');
    },
    showResults() {
      toResults();
    },
  };
  race.step(0, ZERO_INPUT);
  stageShot(shot, api);
} else {
  // --- Interactive loop ---
  race.step(0, ZERO_INPUT);
  toTitle();
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let frameDt = (now - last) / 1000;
    last = now;
    if (frameDt > 0.25) frameDt = 0.25;
    const actions = input.takeActions();
    if (actions.has(ACTION_MUTE)) {
      audio.toggleMute();
    }
    if (screen === 'title' && actions.has(ACTION_CONFIRM)) {
      audio.unlock();
      toCountdown();
    } else if (screen === 'finish' && (actions.has(ACTION_CONFIRM) || actions.has(ACTION_RESTART))) {
      toCountdown();
    } else if (screen === 'paused' && (actions.has(ACTION_PAUSE) || actions.has(ACTION_CONFIRM))) {
      screen = 'race';
      hud.setScreen('race');
    } else if ((screen === 'race' || screen === 'countdown') && actions.has(ACTION_PAUSE)) {
      screen = 'paused';
      hud.setScreen('paused');
    } else if (screen === 'paused' && actions.has(ACTION_RESTART)) {
      toCountdown();
    }

    if (screen === 'countdown') {
      countdownMs += frameDt * 1000;
      const light = 3 - Math.floor(countdownMs / 1000);
      if (light !== lastLight && light >= 0) {
        lastLight = light;
        hud.countdown(light);
        audio.countdownBeep(light === 0);
        if (light === 0) {
          screen = 'race';
          hud.setScreen('race');
          window.setTimeout(() => hud.countdown(-1), 700);
        }
      }
      render();
    } else if (screen === 'race') {
      accumulator += frameDt;
      let steps = 0;
      while (accumulator >= STEP && steps < 12) {
        advance(STEP, input.drive());
        accumulator -= STEP;
        steps += 1;
      }
      if (steps === 12) accumulator = 0;
      if (finishDelayMs > 0) {
        finishDelayMs -= frameDt * 1000;
        if (finishDelayMs <= 0) toResults();
      }
      render();
    } else {
      render();
    }
  }
  requestAnimationFrame(frame);
}

// --- Debug / play-test hooks (also how capture.mjs reads the game) ---
window.__duskline = {
  state() {
    return { screen, seed, ...race.state() };
  },
  /** Where the chase camera and the player car are, and where the player
   * projects on screen (NDC y: -1 bottom, +1 top). */
  cameraProbe() {
    const v = race.player.pos.clone();
    v.y += 0.6;
    v.project(camera);
    return {
      camera: camera.position.toArray().map((n) => Math.round(n * 10) / 10),
      player: race.player.pos.toArray().map((n) => Math.round(n * 10) / 10),
      playerNdc: [Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100],
      fov: camera.fov,
    };
  },
  /** Step the physics with the autopilot, without rendering. */
  fastForward(seconds) {
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps; i += 1) {
      const input = driveAutopilot(track, race.player, STEP, {
        timeMs: race.timeMs, playerProgress: race.player.progress,
      });
      advance(STEP, input);
    }
    return race.state();
  },
};
