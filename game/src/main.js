// Boot and the one loop for APEX COVE GP: input is read every frame, the race
// advances in fixed 1/60 s steps, and the renderer paints what is there. The
// game moves between title, racing (with its own countdown), paused and the
// results screen. On the title screen the autopilot drives an exhibition race
// behind the lettering.
//
// ?seed=N fixes the rivals' variation. ?shot=start|play|chase|end stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createRace, autopilotControls, EVENT_BOOST, EVENT_BUMP, EVENT_COUNT, EVENT_FINISH, EVENT_GO, EVENT_LAP } from './race.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261203;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function saveBest(player, total) {
  const best = readBest();
  const lap = player.bestLap;
  if (!best || total < best.total) {
    try {
      window.localStorage.setItem(BEST_KEY, JSON.stringify({ total, lap }));
    } catch { /* storage can be off: the best then lasts this visit only */ }
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let exhibition = true;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race.reset();
    exhibition = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Countdown. Three laps, good luck.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function react(events) {
    if (events & EVENT_COUNT) audio.count(false);
    if (events & EVENT_GO) audio.count(true);
    if (events & EVENT_LAP) audio.lap();
    if (events & EVENT_BOOST) audio.boost();
    if (events & EVENT_BUMP) audio.bump();
    if (events & EVENT_FINISH) {
      audio.finish();
      saveBest(race.state.player, race.state.time);
      best = readBest();
      screen = SCREEN_OVER;
      const position = race.state.positions.indexOf(race.state.player) + 1;
      announce(`Finished in position ${position} of 4.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const controls = exhibition ? autopilotControls(race.state) : input.controls();
        react(race.step(STEP, controls));
        if (exhibition && race.state.phase === 'finished') race.reset();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.engine(Math.abs(race.state.player.speed) / 330, screen === SCREEN_PLAY);
    renderer.draw(race.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && !exhibition) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('APEX COVE GP. Press Space or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
