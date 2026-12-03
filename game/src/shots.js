// The screenshot scenes behind ?shot=start|play|chase|end. Each one runs the
// real race forward with the autopilot driving the player's car, so every
// frame is a genuine moment of play and the same seed gives the same frame.

import { STEP } from './config.js';
import { autopilotControls, EVENT_FINISH } from './race.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function runSeconds(race, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    race.step(STEP, autopilotControls(race.state));
    if (race.state.phase === 'finished') break;
  }
}

function runUntilFinished(race, limitSeconds) {
  const steps = Math.round(limitSeconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = race.step(STEP, autopilotControls(race.state));
    if (events & EVENT_FINISH) break;
  }
}

/**
 * Set `race` to the named scene and return the screen to draw over it.
 * start: the grid on the title screen. play: lap 1, mid-field, speed up.
 * chase: later in the race with a lap banked. end: the results screen.
 */
export function stageShot(name, race) {
  race.reset();
  if (name === 'play') {
    runSeconds(race, 8.5);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'chase') {
    runSeconds(race, 27);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    runUntilFinished(race, 420);
    return { screen: race.state.phase === 'finished' ? SCREEN_OVER : SCREEN_PLAY };
  }
  runSeconds(race, 0.1);
  return { screen: SCREEN_TITLE };
}
