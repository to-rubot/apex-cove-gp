// The race itself: four cars on the Apex Cove circuit, three laps, checkpoint
// progress measured along the centreline so a lap only counts the long way
// round. Cars are arcade physics — velocity split into forward and lateral
// parts, grip bleeding the lateral part away, less of it while drifting — and
// the rivals steer for a look-ahead point on the racing line with their own
// pace, mistakes and mild rubber-banding.

import { CAR, RACE } from './config.js';
import { BOOST_INDICES, START_INDEX, TRACK, nearestSample, trackDirection, trackPoint } from './track.js';
import { NO_CONTROLS } from './input.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_BOOST = 4;
export const EVENT_BUMP = 8;
export const EVENT_COUNT = 16;
export const EVENT_GO = 32;

const TOTAL = TRACK.points.length;
const HALF = Math.floor(TOTAL / 2);

function wrapDelta(index, from) {
  let delta = index - from;
  if (delta > HALF) delta -= TOTAL;
  if (delta < -HALF) delta += TOTAL;
  return delta;
}

function makeCar(colourIndex, gridSlot) {
  const start = trackPoint(START_INDEX);
  const dir = trackDirection(START_INDEX);
  const side = { x: -dir.y, y: dir.x };
  const row = Math.floor(gridSlot / 2);
  const lane = gridSlot % 2 === 0 ? -17 : 17;
  const back = 26 + row * 40;
  return {
    x: start.x - dir.x * back + side.x * lane,
    y: start.y - dir.y * back + side.y * lane,
    angle: Math.atan2(dir.y, dir.x),
    vx: 0, vy: 0,
    speed: 0,
    sample: START_INDEX,
    lap: 1,
    progress: 0, // samples of forward travel this lap, net of going backwards
    raceProgress: 0, // (lap-1)*TOTAL + progress, for positions
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    lapTimes: [],
    nitro: 55,
    boostTime: 0,
    offroad: false,
    drifting: false,
    colourIndex,
    isPlayer: gridSlot === 0,
    ai: null,
    bumpCooldown: 0,
  };
}

/** Controls for a rival: aim at a look-ahead sample, lift for sharp bends, drift never, nitro when behind. */
function aiControls(car, state) {
  const ai = car.ai;
  const look = car.speed > 240 ? 17 : 12;
  const targetIndex = (car.sample + look) % TOTAL;
  const base = trackPoint(targetIndex);
  const dir = trackDirection(targetIndex);
  const target = {
    x: base.x - dir.y * ai.lineOffset,
    y: base.y + dir.x * ai.lineOffset,
  };
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));
  // Bend sharpness just ahead decides the rival's corner speed: the direction
  // change over the next 9 samples, not the whole corner, or a long corner
  // would read as a wall and the car would brake to a stop in front of it.
  const ahead = trackDirection((car.sample + 9) % TOTAL);
  const here = trackDirection(car.sample);
  const bend = Math.abs(Math.atan2(here.x * ahead.y - here.y * ahead.x, here.x * ahead.x + here.y * ahead.y));
  const cornerSpeed = 338 - bend * 400 * ai.caution;
  const throttle = car.speed < cornerSpeed * ai.pace ? 1 : 0;
  const brake = car.speed > cornerSpeed * ai.pace + 42 ? 1 : 0;
  const leaderGap = state.cars[0] === car ? 0 : 0;
  void leaderGap;
  return { throttle, brake, steer, drift: false, nitro: car.nitro > 70 && Math.abs(diff) < 0.12 };
}

function stepCar(car, controls, dt, random) {
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let lateralSpeed = car.vx * -forwardY + car.vy * forwardX;

  const boosting = car.boostTime > 0;
  const nitroActive = (controls.nitro && car.nitro > 0 && forwardSpeed > 40) || boosting;
  if (controls.nitro && car.nitro > 0 && forwardSpeed > 40) car.nitro = Math.max(0, car.nitro - CAR.nitroBurn * dt);
  if (car.boostTime > 0) car.boostTime -= dt;

  const maxSpeed = boosting ? CAR.nitroMaxSpeed + 30 : nitroActive ? CAR.nitroMaxSpeed : CAR.maxSpeed;
  if (controls.throttle) forwardSpeed += CAR.accel * (nitroActive ? 1.45 : 1) * dt;
  if (controls.brake) forwardSpeed -= (forwardSpeed > 8 ? CAR.brake : CAR.accel * 0.55) * dt;
  forwardSpeed -= forwardSpeed * CAR.drag * dt;
  forwardSpeed -= Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed), CAR.rollingDrag * dt);
  if (car.offroad) {
    forwardSpeed -= forwardSpeed * CAR.offroadDrag * dt;
    if (forwardSpeed > CAR.offroadMaxSpeed) forwardSpeed = Math.max(CAR.offroadMaxSpeed, forwardSpeed - 320 * dt);
  }
  forwardSpeed = Math.max(-CAR.reverseMax, Math.min(maxSpeed, forwardSpeed));

  const speedRatio = Math.min(1, Math.abs(forwardSpeed) / CAR.maxSpeed);
  car.drifting = Boolean(controls.drift && Math.abs(forwardSpeed) > 120 && controls.steer !== 0);
  if (Math.abs(forwardSpeed) > 4) {
    const steerAuthority = car.drifting ? 1.35 : 1;
    car.angle += controls.steer * CAR.steerRate * steerAuthority * Math.sign(forwardSpeed) * Math.min(1, Math.abs(forwardSpeed) / 130) * dt;
  }
  const grip = car.drifting ? CAR.driftGrip : CAR.grip;
  lateralSpeed -= lateralSpeed * Math.min(1, grip * dt);
  if (car.drifting) car.nitro = Math.min(100, car.nitro + CAR.nitroFromDrift * dt);

  const newForwardX = Math.cos(car.angle);
  const newForwardY = Math.sin(car.angle);
  car.vx = newForwardX * forwardSpeed + -newForwardY * lateralSpeed;
  car.vy = newForwardY * forwardSpeed + newForwardX * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = forwardSpeed;
  car.nitroActive = nitroActive;

  // Progress along the centreline.
  const near = nearestSample(car.x, car.y, car.sample);
  const delta = wrapDelta(near.index, car.sample);
  if (Math.abs(delta) <= 30) {
    car.progress += delta;
    car.sample = near.index;
  }
  car.offroad = near.distance > 50;
  car.raceProgress = (car.lap - 1) * TOTAL + car.progress;

  // Boost pads: crossing one with the pad under the car lights the boost.
  for (const padIndex of BOOST_INDICES) {
    if (near.index === padIndex && near.distance < 34 && car.boostTime <= 0) {
      car.boostTime = CAR.boostPadTime;
      car.nitro = Math.min(100, car.nitro + CAR.nitroFromPad * 0.4);
      if (car.isPlayer) car.padFlash = 0.5;
    }
  }
  void random;
}

export function createRace(random) {
  const cars = [makeCar(0, 0)];
  for (let index = 0; index < RACE.rivals; index += 1) {
    const car = makeCar(index + 1, index + 1);
    car.ai = {
      pace: 0.9 + index * 0.045 + random() * 0.03,
      caution: 0.92 + random() * 0.22,
      lineOffset: -14 + random() * 28,
      wobble: random() * Math.PI * 2,
    };
    cars.push(car);
  }
  const player = cars[0];

  const state = {
    cars,
    player,
    phase: 'countdown', // countdown -> racing -> finished
    countdownLeft: RACE.countdown,
    lastCount: 4,
    time: 0,
    positions: [...cars],
    message: '',
    messageTime: 0,
    sparks: [],
  };

  function reset() {
    const fresh = [makeCar(0, 0)];
    for (let index = 0; index < RACE.rivals; index += 1) {
      const car = makeCar(index + 1, index + 1);
      car.ai = cars[index + 1].ai;
      fresh.push(car);
    }
    state.cars = cars;
    for (let index = 0; index < cars.length; index += 1) Object.assign(cars[index], fresh[index]);
    state.player = cars[0];
    state.phase = 'countdown';
    state.countdownLeft = RACE.countdown;
    state.lastCount = 4;
    state.time = 0;
    state.positions = [...cars];
    state.message = '';
    state.messageTime = 0;
    state.sparks.length = 0;
  }

  function sortPositions() {
    state.positions = [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.raceProgress - a.raceProgress;
    });
  }

  /** Advance the whole race one fixed step. `playerControls` drives cars[0]. */
  function step(dt, playerControls) {
    let events = 0;
    if (state.phase === 'countdown') {
      state.countdownLeft -= dt;
      const count = Math.ceil(state.countdownLeft);
      if (count < state.lastCount && count >= 1) { state.lastCount = count; events |= EVENT_COUNT; }
      if (state.countdownLeft <= 0) {
        state.phase = 'racing';
        for (const car of state.cars) car.lapStart = 0;
        events |= EVENT_GO;
      }
      return events;
    }
    if (state.phase === 'finished') return events;

    state.time += dt;
    if (state.messageTime > 0) state.messageTime -= dt;

    for (const car of state.cars) {
      const controls = car.isPlayer ? playerControls : aiControls(car, state);
      const wasProgress = car.progress;
      stepCar(car, controls, dt, random);
      // Lap crossing: progress wraps past a full loop of samples.
      if (!car.finished && car.progress >= TOTAL) {
        car.progress -= TOTAL;
        car.lastLap = state.time - car.lapStart;
        car.lapStart = state.time;
        car.lapTimes.push(car.lastLap);
        if (!car.bestLap || car.lastLap < car.bestLap) car.bestLap = car.lastLap;
        if (car.lap >= RACE.laps) {
          car.finished = true;
          car.finishTime = state.time;
          if (car.isPlayer) {
            state.phase = 'finished';
            events |= EVENT_FINISH;
          }
        } else {
          car.lap += 1;
          if (car.isPlayer) {
            state.message = `LAP ${car.lap} — ${formatTime(car.lastLap)}`;
            state.messageTime = 2.4;
            events |= EVENT_LAP;
          }
        }
      } else if (!car.finished && car.progress < -TOTAL * 0.5) {
        car.progress = wasProgress; // never let a spin erase half a lap
      }
      if (car.padFlash > 0) { car.padFlash -= dt; if (car.isPlayer) events |= EVENT_BOOST; }
      if (car.bumpCooldown > 0) car.bumpCooldown -= dt;
    }

    // Simple car-to-car bumps: overlapping circles push apart and trade a little speed.
    for (let a = 0; a < state.cars.length; a += 1) {
      for (let b = a + 1; b < state.cars.length; b += 1) {
        const first = state.cars[a];
        const second = state.cars[b];
        const dx = second.x - first.x;
        const dy = second.y - first.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.01 && dist < 30) {
          const push = (30 - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          first.x -= nx * push; first.y -= ny * push;
          second.x += nx * push; second.y += ny * push;
          first.vx -= nx * 22; first.vy -= ny * 22;
          second.vx += nx * 22; second.vy += ny * 22;
          if ((first.isPlayer || second.isPlayer) && first.bumpCooldown <= 0 && second.bumpCooldown <= 0) {
            first.bumpCooldown = 0.5; second.bumpCooldown = 0.5;
            events |= EVENT_BUMP;
            state.sparks.push({ x: (first.x + second.x) / 2, y: (first.y + second.y) / 2, life: 0.35 });
          }
        }
      }
    }
    for (let index = state.sparks.length - 1; index >= 0; index -= 1) {
      state.sparks[index].life -= dt;
      if (state.sparks[index].life <= 0) state.sparks.splice(index, 1);
    }
    sortPositions();
    return events;
  }

  reset();
  return { state, reset, step };
}

export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(3).padStart(6, '0')}`;
}

/** An autopilot for the player car, used by the title backdrop and the staged screenshots. */
export function autopilotControls(state) {
  const car = state.player;
  if (state.phase === 'countdown') return NO_CONTROLS;
  const look = car.speed > 240 ? 16 : 11;
  const targetIndex = (car.sample + look) % TOTAL;
  const target = trackPoint(targetIndex);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.8));
  const ahead = trackDirection((car.sample + 9) % TOTAL);
  const here = trackDirection(car.sample);
  const bend = Math.abs(Math.atan2(here.x * ahead.y - here.y * ahead.x, here.x * ahead.x + here.y * ahead.y));
  const cornerSpeed = 336 - bend * 390;
  return {
    throttle: car.speed < cornerSpeed ? 1 : 0,
    brake: car.speed > cornerSpeed + 46 ? 1 : 0,
    steer,
    drift: Math.abs(diff) > 0.55 && car.speed > 235,
    nitro: car.nitro > 65 && Math.abs(diff) < 0.1,
  };
}
