// The race itself: the grid, the clock, laps, positions, slipstreams and
// contact between cars. It knows nothing about rendering or input devices —
// main.js feeds it a player input and reads back positions and events.
import { CAR_COUNT, LAPS, LIVERIES } from './config.js';
import { createCar, resetCar, stepCar } from './car.js';
import { createAIState, driveAI } from './rivals.js';

const COLLIDE_DIST = 4.6;

/** Rank score: finished cars first (earlier finish wins), then progress. */
function rankScore(car) {
  return car.finished ? 1e12 - car.finishTimeMs : car.progress;
}

export function createRace(track, seed) {
  const cars = LIVERIES.slice(0, CAR_COUNT).map((livery, i) => {
    const car = createCar(track, livery, i);
    car.aiState = livery.player ? null : createAIState(seed + i * 7919 + 13);
    car.progress = raceProgress(car);
    return car;
  });
  const player = cars[0];

  const race = {
    track,
    cars,
    player,
    timeMs: 0, // race clock: runs only while the flag is green
    started: false,
    events: [],
  };

  function reset() {
    race.cars.forEach((car, i) => {
      resetCar(track, car, i);
      if (!car.livery.player) car.aiState = createAIState(seed + i * 7919 + 13);
    });
    race.cars.forEach((car) => {
      car.progress = raceProgress(car);
    });
    race.timeMs = 0;
    race.started = false;
    race.events = [];
  }

  /**
   * Race progress, measured from the grid (s = L - 10), not from the line:
   * a car 10 m past the line is at 20, a car still on the grid is at 0, so
   * positions, rubber bands and slipstreams stay true across the start line.
   */
  function raceProgress(car) {
    const L = track.length;
    const s0 = L - 10;
    return (car.lap - 1) * L + ((((car.s - s0) % L) + L) % L);
  }
  /** Slipstream: 1 when tucked right behind another car, fading to 0 by 14 m. */
  function slipstreamFor(car) {
    let best = 0;
    for (const other of race.cars) {
      if (other === car) continue;
      const gap = other.progress - car.progress;
      if (gap > 0.5 && gap < 14 && Math.abs(other.d - car.d) < 4) {
        best = Math.max(best, 1 - gap / 14);
      }
    }
    return best;
  }

  /** Push overlapping cars apart; position only — no speed tax, so a
   * side-by-side rub does not brake both cars to a standstill. */
  function resolveCollisions() {
    for (let i = 0; i < race.cars.length; i += 1) {
      for (let j = i + 1; j < race.cars.length; j += 1) {
        const a = race.cars[i];
        const b = race.cars[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < COLLIDE_DIST && dist > 0.01) {
          const push = (COLLIDE_DIST - dist) / 2;
          const nx = dx / dist;
          const nz = dz / dist;
          a.pos.x -= nx * push;
          a.pos.z -= nz * push;
          b.pos.x += nx * push;
          b.pos.z += nz * push;
        }
      }
    }
  }

  function crossLine(car) {
    const L = track.length;
    if (car.lastS > L - 40 && car.s < 40) {
      // Crossed the line forwards.
      if (car.passedMid) {
        car.lap += 1;
        const lapMs = race.timeMs - car.lapStartMs;
        car.lastLapMs = lapMs;
        if (lapMs > 0 && (car.bestLapMs === 0 || lapMs < car.bestLapMs)) car.bestLapMs = lapMs;
        car.lapStartMs = race.timeMs;
        car.passedMid = false;
        race.events.push({ type: 'lap', car, lap: car.lap, lapMs });
        if (car.lap > LAPS && !car.finished) {
          car.finished = true;
          car.finishTimeMs = race.timeMs;
          race.events.push({ type: 'finish', car, timeMs: race.timeMs });
        }
      }
    } else if (car.lastS < 40 && car.s > L - 40 && car.lap > 1) {
      // Rolled backwards over the line: undo the lap.
      car.lap -= 1;
      car.passedMid = false;
    }
    if (car.s > L * 0.55 && car.lastS < L * 0.55) car.passedMid = true;
    car.lastS = car.s;
  }

  /**
   * One fixed step. `playerInput` is the human's input (or the autopilot's
   * when staging a shot); AI cars drive themselves. Returns the step's events.
   */
  function step(dt, playerInput) {
    race.events = [];
    race.timeMs += dt * 1000;
    race.lastInput = { ...playerInput };
    for (const car of race.cars) {
      if (car.finished) continue;
      const input = car.livery.player
        ? playerInput
        : driveAI(track, car, dt, { timeMs: race.timeMs, skill: car.livery.skill, playerProgress: player.progress });
      stepCar(track, car, dt, input, slipstreamFor(car));
      crossLine(car);
      car.progress = raceProgress(car);
    }
    resolveCollisions();
    const order = [...race.cars].sort((a, b) => rankScore(b) - rankScore(a));
    order.forEach((car, i) => {
      car.position = i + 1;
    });
    return race.events;
  }

  function state() {
    return {
      timeMs: race.timeMs,
      trackLength: Math.round(track.length),
      playerLap: player.lap,
      playerPosition: player.position,
      playerSpeedKmh: Math.round(Math.abs(player.speed) * 3.6),
      playerS: Math.round(player.s),
      playerProgress: Math.round(player.progress),
      lastInput: race.lastInput,
      kappaAhead: Math.round(track.curvatureAt(player.s + 24) * 1000) / 1000,
      finished: race.cars.filter((c) => c.finished).length,
      cars: race.cars.map((c) => ({
        name: c.livery.name, lap: c.lap, pos: c.position,
        speedKmh: Math.round(Math.abs(c.speed) * 3.6),
        velMs: Math.round(c.vel.length() * 10) / 10,
        slipDeg: Math.round((c.slipAngle * 180) / Math.PI),
        d: Math.round(c.d * 10) / 10, drifting: c.drifting,
        finished: c.finished, finishMs: c.finishTimeMs, boost: Math.round(c.boost * 100),
      })),
    };
  }

  // Return the race object itself (methods attached), never a spread copy:
  // step() mutates timeMs/events on this object, and main.js reads them live.
  race.reset = reset;
  race.step = step;
  race.state = state;
  return race;
}
